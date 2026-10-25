/** @vitest-environment jsdom */
/**
 * Plan analytics must actually record the funnel and the money that came back.
 *
 * Three things were dead:
 *  - `trackFreeUserStarted()` had no caller, so "Free Conversion Rate" was
 *    always 0 % — it read as "nobody converts" instead of "nobody measured".
 *  - `trackPlanRefund()` had no caller and never reached the server, so revenue
 *    only ever went up and a refunded pass still counted as profit.
 *  - `trackPlanView()` never reached the server either, so the funnel's top
 *    (free users who saw a plan) was local-only and vanished on another device.
 *
 * These tests pin the wiring, not the storage format.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  checkAndConsumeAiQuota,
  getPlanAnalytics,
  getPlatformEarningsSummary,
  trackFreeUserStarted,
  trackFreeToPaidUpgrade,
  trackPlanPurchase,
  trackPlanRefund,
  trackPlanView,
} from '../monetizationService';
import { FREE_USAGE_PLAN_ID } from '../../lib/monetization';

const freeStudent = {
  id: 'stu-funnel-1',
  role: 'student' as const,
  schoolConnectId: 'SC-STU-7001',
  institutionId: undefined,
  standardClass: 'Class 12',
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  fetchMock = vi.fn(() => Promise.reject(new Error('offline')));
  vi.stubGlobal('fetch', fetchMock);
});

const postedEvents = () =>
  fetchMock.mock.calls
    .filter(([url]) => url === '/api/plan-analytics')
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));

describe('free → paid funnel', () => {
  it('records a free user who actually used a paid feature', () => {
    const result = checkAndConsumeAiQuota(freeStudent, 'aiChat', null, true);
    expect(result.allowed).toBe(true);

    const all = getPlanAnalytics();
    expect(all.freeUsersStarted).toBe(1);
    // The reserved row is a measurement, never a sellable plan.
    expect(getPlanAnalytics(FREE_USAGE_PLAN_ID).totalPurchases).toBe(0);
    expect(getPlanAnalytics(FREE_USAGE_PLAN_ID).totalRevenueInr).toBe(0);
    expect(postedEvents()).toContainEqual({ eventType: 'free_user_started', planId: FREE_USAGE_PLAN_ID });
  });

  it('counts one free user once per day, not once per AI message', () => {
    for (let i = 0; i < 5; i += 1) {
      checkAndConsumeAiQuota(freeStudent, 'aiChat', null, true);
    }
    expect(getPlanAnalytics().freeUsersStarted).toBe(1);
  });

  it('does not count a peek (consume = false) as engagement', () => {
    checkAndConsumeAiQuota(freeStudent, 'aiChat', null, false);
    expect(getPlanAnalytics().freeUsersStarted).toBe(0);
  });

  it('turns real engagement plus a purchase into a conversion rate', () => {
    checkAndConsumeAiQuota(freeStudent, 'aiChat', null, true);
    trackFreeToPaidUpgrade('senior_1m');

    const all = getPlanAnalytics();
    expect(all.freeUsersStarted).toBe(1);
    expect(all.freeToPaidUpgrades).toBe(1);
    expect(all.freeConversionRate).toBe(100);
  });

  it('duplicate free-start events are still summed as measurements', () => {
    // Direct calls (two different learners, same day) must both count.
    trackFreeUserStarted(FREE_USAGE_PLAN_ID);
    trackFreeUserStarted(FREE_USAGE_PLAN_ID);
    expect(getPlanAnalytics().freeUsersStarted).toBe(2);
  });

  it('keeps the reserved free-tier row out of the paid-plan slice', () => {
    trackFreeUserStarted(FREE_USAGE_PLAN_ID);
    trackPlanPurchase('senior_1m', 35);
    expect(getPlanAnalytics('senior_1m').freeUsersStarted).toBe(0);
    expect(getPlanAnalytics('senior_1m').totalPurchases).toBe(1);
  });
});

describe('refund bookkeeping', () => {
  it('reports earnings net of refunds and shows what was collected', () => {
    trackPlanPurchase('senior_1m', 100);
    trackPlanRefund('senior_1m', 40);

    const summary = getPlatformEarningsSummary();
    expect(summary.grossRevenueInr).toBe(100);
    expect(summary.refundsInr).toBe(40);
    expect(summary.totalRevenueInr).toBe(60);
  });

  it('mirrors a refund to the server so other devices see it', () => {
    trackPlanRefund('senior_1m', 25);
    expect(postedEvents()).toContainEqual({ eventType: 'refund', planId: 'senior_1m', amountInr: 25 });
  });

  it('never reports negative earnings when refunds exceed sales', () => {
    trackPlanPurchase('senior_1m', 30);
    trackPlanRefund('senior_1m', 300);
    const summary = getPlatformEarningsSummary();
    expect(summary.totalRevenueInr).toBe(0);
    expect(summary.refundsInr).toBe(300);
  });

  it('keeps refunds per plan, not on the global summary', () => {
    trackPlanRefund('senior_1m', 50);
    expect(getPlanAnalytics('senior_1m').totalRefundsInr).toBe(50);
    // A different plan is a different slice of the same money.
    expect(getPlanAnalytics('junior_1m').totalRefundsInr).toBe(0);
  });
});

describe('plan view funnel', () => {
  it('mirrors a plan view to the server', () => {
    trackPlanView('senior_1m');
    expect(getPlanAnalytics('senior_1m').freeUsersSeen).toBe(1);
    expect(postedEvents()).toContainEqual({ eventType: 'free_user_seen', planId: 'senior_1m' });
  });
});
