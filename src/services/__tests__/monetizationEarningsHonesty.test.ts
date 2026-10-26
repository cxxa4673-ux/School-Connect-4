/** @vitest-environment jsdom */
/**
 * Admin Earnings must add up real money only.
 *
 * The Earnings tab used to derive "AI Booster" income as a flat 5% of plan
 * revenue and fold that guess into the grand total, so the platform owner saw
 * money that nobody had paid. Booster packs are real sales, so they are now
 * recorded when they are granted and counted from those records — and nothing
 * else. These tests pin both halves: the number is real, and a plan pass is not
 * inflated by a phantom booster share.
 *
 * They also pin the churn clamp: the raw ratio
 * `(purchases - activeSubscribers) / purchases` goes negative whenever a live
 * subscriber is not counted in this slice (another plan, a school seat), and a
 * "-40% churn" tile is meaningless.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  activateIndependentPlan,
  getPlanAnalytics,
  getPlatformEarningsSummary,
  purchaseAiBoosterPack,
  trackPlanPurchase,
} from '../monetizationService';
import { AI_BOOSTER_PLAN_ID, DEFAULT_MONETIZATION_CONFIG } from '../../lib/monetization';
import type { UserProfile } from '../../types';

const makeStudent = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'stu-earn-1',
  name: 'Aarav Sharma',
  email: 'aarav@student.in',
  role: 'student',
  accountType: 'independent',
  standardClass: 'Class 12',
  targetExam: 'JEE Main',
  schoolConnectId: 'SC-STU-9001',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  // The analytics sync is fire-and-forget network work; jsdom has no backend.
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));
});

describe('platform earnings — real money only', () => {
  it('reports zero booster revenue until a booster pack is actually sold', () => {
    const planPrice = DEFAULT_MONETIZATION_CONFIG.independentPlans.find((p) => p.id === 'senior_1m')?.priceInr
      ?? DEFAULT_MONETIZATION_CONFIG.independentPlans[0].priceInr;
    trackPlanPurchase('senior_1m', planPrice);

    const summary = getPlatformEarningsSummary();

    expect(summary.boosterRevenueInr).toBe(0);
    // The old code added 5% of plan revenue here, so the total exceeded the
    // plan revenue it actually had.
    expect(summary.totalRevenueInr).toBe(summary.planRevenueInr + summary.storeRevenueInr + summary.seatRevenueInr);
  });

  it('counts a booster pack at the price the user was shown, once per pack', () => {
    const config = DEFAULT_MONETIZATION_CONFIG;
    purchaseAiBoosterPack('stu-earn-1');
    purchaseAiBoosterPack('stu-earn-1');

    const summary = getPlatformEarningsSummary();

    expect(summary.boosterRevenueInr).toBe(config.aiBoosterPriceInr * 2);
    // A top-up is not a subscription, so it never shows up as plan revenue.
    expect(summary.planRevenueInr).toBe(0);
    expect(summary.totalRevenueInr).toBe(config.aiBoosterPriceInr * 2);
  });

  it('keeps booster packs out of the plan leaderboard and the plan summary', () => {
    const student = makeStudent();
    activateIndependentPlan(student, 'senior_1m', null);
    purchaseAiBoosterPack(student.id);

    const summary = getPlatformEarningsSummary();
    expect(summary.topPlans.map((p) => p.planId)).not.toContain(AI_BOOSTER_PLAN_ID);
    expect(summary.monthlyTrend).toHaveLength(1);

    const allPlans = getPlanAnalytics();
    expect(allPlans.totalPurchases).toBe(1);
    expect(allPlans.freeToPaidUpgrades).toBe(1);
  });
});

describe('plan analytics — subscribers and churn', () => {
  const liveSub = (planId: string) => ({
    userId: 'x',
    planId,
    band: 'senior',
    status: 'active',
    lockedPriceInr: 35,
    frozenRemainingDays: 0,
    aiBoosterCredits: 0,
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  });

  it('counts live subscribers written under the real per-user key', () => {
    // This is where saveUserSubscription() actually writes today. Reading only
    // the legacy map made activeSubscribers always 0 → 100% churn on every plan.
    window.localStorage.setItem('sc_user_subscription_v3_a', JSON.stringify(liveSub('senior_1m')));
    window.localStorage.setItem('sc_user_subscription_v3_b', JSON.stringify(liveSub('senior_1m')));
    // Expired / free records must not count.
    window.localStorage.setItem(
      'sc_user_subscription_v3_c',
      JSON.stringify({ ...liveSub('senior_1m'), expiresAt: new Date(Date.now() - 86_400_000).toISOString() }),
    );
    window.localStorage.setItem('sc_user_subscription_v3_d', JSON.stringify({ ...liveSub('senior_1m'), status: 'free' }));

    expect(getPlanAnalytics('senior_1m').activeSubscribers).toBe(2);

    trackPlanPurchase('senior_1m', 35);
    trackPlanPurchase('senior_1m', 35);
    // 2 purchases, 2 live subscribers → nobody churned.
    expect(getPlanAnalytics('senior_1m').churnRate).toBe(0);
  });

  it('does not count a subscriber twice when both keys hold the same user', () => {
    window.localStorage.setItem('sc_user_subscription_v3_a', JSON.stringify(liveSub('senior_1m')));
    window.localStorage.setItem('sc_user_subscription', JSON.stringify({ a: liveSub('senior_1m') }));

    expect(getPlanAnalytics('senior_1m').activeSubscribers).toBe(1);
  });

  it('never reports negative churn when live subscribers sit outside the slice', () => {
    // Two purchases, three live subscribers (e.g. a school-seat subscriber and
    // a pass bought in another band) — the naive ratio is -50%.
    trackPlanPurchase('senior_1m', 35);
    trackPlanPurchase('senior_1m', 35);
    for (const id of ['a', 'b', 'c']) {
      window.localStorage.setItem(`sc_user_subscription_v3_${id}`, JSON.stringify(liveSub('senior_1y')));
    }

    const summary = getPlanAnalytics('senior_1m');
    expect(summary.activeSubscribers).toBe(0);
    expect(summary.churnRate).toBe(100);
    expect(summary.churnRate).toBeGreaterThanOrEqual(0);
    expect(summary.churnRate).toBeLessThanOrEqual(100);
  });
});
