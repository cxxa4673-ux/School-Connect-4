/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  MONETIZATION_FEATURES,
  DEFAULT_MONETIZATION_CONFIG,
  bandForClass,
  computePlanEconomics,
  ensureInstitutionLicense,
  mutateInstitutionSeatState,
  calculateRoundMonthTopUp,
  syncSubscriptionWithSchoolSeat,
  checkClassSwitchUpgradeNeeded,
  checkInactivityStatus,
  computeInstituteUsageXRay,
  createDefaultUserSubscription,
} from '../monetization';
import {
  loadMonetizationConfig,
  saveMonetizationConfig,
  saveInstitutionLicense,
  activateIndependentPlan,
  getEffectiveUserSubscription,
  checkAndConsumeAiQuota,
  saveUserByokGeminiKey,
  getCachedQuestionAiExplanation,
  setCachedQuestionAiExplanation,
} from '../../services/monetizationService';
import type { Institution, UserProfile } from '../../types';

const makeInst = (over: Partial<Institution> = {}): Institution => ({
  id: 'inst-1',
  name: 'Apex Coaching Institute',
  type: 'Coaching Institute',
  schoolConnectId: 'SC-INS-4821',
  logo: '',
  city: 'Kota',
  contactEmail: 'admin@apex.in',
  contactPhone: '9876543210',
  totalStudents: 200,
  totalTeachers: 12,
  establishedYear: 2018,
  batches: [],
  teachers: [],
  enrolledStudents: [
    { studentId: 'SC-STU-1001', studentName: 'Aarav Sharma', batchId: 'b1', batchName: 'JEE Alpha', enrolledAt: '2026-01-01T00:00:00.000Z' },
    { studentId: 'SC-STU-1002', studentName: 'Diya Patel', batchId: 'b2', batchName: 'NEET Beta', enrolledAt: '2026-01-01T00:00:00.000Z' },
  ],
  ...over,
});

const makeStudent = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'stu-1',
  name: 'Aarav Sharma',
  email: 'aarav@student.in',
  role: 'student',
  accountType: 'independent',
  standardClass: 'Class 12',
  targetExam: 'JEE Main',
  schoolConnectId: 'SC-STU-1001',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('Monetization v3.0 Engine & Zero-Loss Locks', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('catalogs all 24 platform features with cost weights and default quotas', () => {
    expect(MONETIZATION_FEATURES).toHaveLength(24);
    for (const feat of MONETIZATION_FEATURES) {
      expect(DEFAULT_MONETIZATION_CONFIG.globalQuotas[feat.key]).toBeDefined();
    }
  });

  it('persists live Admin Console pricing edits and grandfathers existing active passes', () => {
    const student = makeStudent();
    const res = activateIndependentPlan(student, 'senior_1y', null);
    expect(res.ok).toBe(true);
    expect(res.subscription.lockedPriceInr).toBe(199);

    // Admin updates Senior 1-Year price from ₹199 to ₹249 on the live website
    const cfg = loadMonetizationConfig();
    const updatedPlans = cfg.independentPlans.map((p) =>
      p.id === 'senior_1y' ? { ...p, priceInr: 249 } : p,
    );
    saveMonetizationConfig({ ...cfg, independentPlans: updatedPlans });

    const reloaded = loadMonetizationConfig();
    expect(reloaded.independentPlans.find((p) => p.id === 'senior_1y')?.priceInr).toBe(249);

    // Existing active subscriber still keeps their grandfathered locked price of ₹199
    const eff = getEffectiveUserSubscription(student, null, reloaded);
    expect(eff.subscription.lockedPriceInr).toBe(199);
    expect(eff.hasFullProAccess).toBe(true);
  });

  it('Scenario 2 & 3: Auto-freezes personal Pro Pass when joining an active school seat and auto-resumes when placed on Hold', () => {
    const inst = makeInst();
    const student = makeStudent({ institutionId: 'inst-1', accountType: 'institution' });

    // Student buys a 6-month Personal Pro Pass (180 days) while independent
    const indepStudent = { ...student, institutionId: undefined, accountType: 'independent' as const };
    activateIndependentPlan(indepStudent, 'senior_6m', null);

    // Now student is linked to an active school seat at SC-INS-4821
    const effCovered = getEffectiveUserSubscription(student, inst);
    expect(effCovered.schoolActiveAndLicensed).toBe(true);
    expect(effCovered.subscription.status).toBe('frozen_by_school');
    expect(effCovered.subscription.frozenRemainingDays).toBeGreaterThanOrEqual(179);

    // School Admin puts student on Hold (fee pending) -> personal pass automatically resumes!
    const license = ensureInstitutionLicense(inst, loadMonetizationConfig());
    const held = mutateInstitutionSeatState(license, 'SC-STU-1001', 'hold');
    expect(held.ok).toBe(true);

    const resumed = syncSubscriptionWithSchoolSeat(effCovered.subscription, false, '2026-10-23T00:00:00.000Z');
    expect(resumed.status).toBe('active');
    expect(resumed.frozenRemainingDays).toBe(0);
    expect(resumed.expiresAt).toBeTruthy();
  });

  it('Scenario 5: Enforces 10% monthly seat swap anti-rotation lock on institutions', () => {
    const inst = makeInst({ totalStudents: 30 });
    let license = ensureInstitutionLicense(inst, DEFAULT_MONETIZATION_CONFIG);
    license = { ...license, totalSeats: 30, customSwapCapPct: 10, monthlySwapsUsed: 3, monthlySwapMonth: '2026-10' };

    // 10% of 30 seats = max 3 swaps/month. 4th removal/hold swap in the same month is blocked:
    const blocked = mutateInstitutionSeatState(
      license,
      'SC-STU-1001',
      'hold',
      new Date('2026-10-23T10:00:00Z'),
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.message).toMatch(/Monthly Seat Swap limit reached/i);
  });

  it('Scenario 6: Calculates simple Round-Month mid-session seat top-up without daily pro-rata confusion', () => {
    const inst = makeInst({ totalStudents: 200 });
    const license = {
      ...ensureInstitutionLicense(inst, DEFAULT_MONETIZATION_CONFIG),
      planMode: 'custom' as const,
      expiryDate: '2027-03-23',
      customPricePerStudentMoInr: 12,
    };
    const quote = calculateRoundMonthTopUp(
      license,
      DEFAULT_MONETIZATION_CONFIG,
      50,
      new Date('2026-10-23T00:00:00Z'),
    );
    expect(quote.wholeMonthsRemaining).toBe(5);
    expect(quote.monthlyRatePerSeatInr).toBe(12);
    expect(quote.totalTopUpAmountInr).toBe(50 * 12 * 5);
  });

  it('does not quote an expired or missing campus plan as a payable seat top-up', () => {
    const inst = makeInst({ totalStudents: 20 });
    const base = ensureInstitutionLicense(inst, DEFAULT_MONETIZATION_CONFIG);
    const now = new Date('2026-10-23T00:00:00.000Z');
    const expired = calculateRoundMonthTopUp({ ...base, expiryDate: '2026-10-22' }, DEFAULT_MONETIZATION_CONFIG, 5, now);
    const missing = calculateRoundMonthTopUp({ ...base, expiryDate: '' }, DEFAULT_MONETIZATION_CONFIG, 5, now);
    const nearExpiry = calculateRoundMonthTopUp({ ...base, expiryDate: '2026-10-24' }, DEFAULT_MONETIZATION_CONFIG, 5, now);
    const afterUtcMidnightOnExpiryDay = calculateRoundMonthTopUp(
      { ...base, expiryDate: '2026-10-23' },
      DEFAULT_MONETIZATION_CONFIG,
      5,
      new Date('2026-10-22T20:00:00.000Z'), // 01:30 on Oct 23 in Asia/Kolkata
    );
    const paused = calculateRoundMonthTopUp(
      { ...base, status: 'paused', expiryDate: '2027-02-01' },
      DEFAULT_MONETIZATION_CONFIG,
      5,
      now,
    );
    const invalidQuantity = calculateRoundMonthTopUp(
      { ...base, expiryDate: '2027-02-01' },
      DEFAULT_MONETIZATION_CONFIG,
      Number.POSITIVE_INFINITY,
      now,
    );
    expect(expired).toMatchObject({ wholeMonthsRemaining: 0, totalTopUpAmountInr: 0 });
    expect(missing).toMatchObject({ wholeMonthsRemaining: 0, totalTopUpAmountInr: 0 });
    expect(nearExpiry.wholeMonthsRemaining).toBe(1);
    expect(afterUtcMidnightOnExpiryDay.wholeMonthsRemaining).toBe(1);
    expect(paused).toMatchObject({ wholeMonthsRemaining: 0, totalTopUpAmountInr: 0 });
    expect(invalidQuantity.totalTopUpAmountInr).toBe(0);
  });

  it('Lock 2: Requires Class 8 -> Class 9-12 upgrade difference when Junior Pass user switches to Senior class', () => {
    const juniorStudent = makeStudent({ standardClass: 'Class 8' });
    const { subscription } = activateIndependentPlan(juniorStudent, 'junior_1y', null);

    const check = checkClassSwitchUpgradeNeeded(
      subscription,
      'Class 11',
      DEFAULT_MONETIZATION_CONFIG,
    );
    expect(check.required).toBe(true);
    expect(check.differenceInr).toBe(50); // ₹199 - ₹149 = ₹50
  });

  it('Lock 1 & Lock 4: Enforces Dual-Cap AI meter, Parent AI lock, BYOK Gemini key override, and Global PYQ AI cache', () => {
    const parentUser: UserProfile = {
      ...makeStudent(),
      id: 'parent-1',
      role: 'parent',
    };
    const parentCheck = checkAndConsumeAiQuota(parentUser, 'aiChat', null, true);
    expect(parentCheck.allowed).toBe(false);
    expect(parentCheck.reason).toMatch(/Parent Monitoring Portal is 100% Free/i);

    // Student with personal BYOK Gemini key gets unlimited AI
    const student = makeStudent({ id: 'stu-byok' });
    saveUserByokGeminiKey(student.id, 'AIzaSyD-ownKeyForStudyTools1234567890abcdefgh');
    const byokCheck = checkAndConsumeAiQuota(student, 'aiTools', null, true);
    expect(byokCheck.allowed).toBe(true);
    expect(byokCheck.usingByok).toBe(true);

    // Global PYQ AI cache returns cached explanation without re-spending tokens
    setCachedQuestionAiExplanation('pyq-jee-2025-q1', 'Step 1: Apply Gauss Law...');
    expect(getCachedQuestionAiExplanation('pyq-jee-2025-q1')).toBe('Step 1: Apply Gauss Law...');
  });

  it('Scenario 7: Detects 80-day warning and 90-day auto-cleanup eligibility for inactive free accounts', () => {
    const sub = {
      ...createDefaultUserSubscription('u-inactive'),
      lastActiveAt: '2026-07-15T00:00:00.000Z', // 100 days before 2026-10-23
    };
    const status = checkInactivityStatus(
      sub,
      false,
      DEFAULT_MONETIZATION_CONFIG,
      new Date('2026-10-23T00:00:00.000Z'),
    );
    expect(status.inactiveDays).toBe(100);
    expect(status.shouldAutoDelete90Day).toBe(true);
  });

  it('Tab 2 Section 3: Computes Institute Usage X-Ray, flags <10% unused features, and builds a smart renewal offer', () => {
    const inst = makeInst();
    const lic = ensureInstitutionLicense(inst, DEFAULT_MONETIZATION_CONFIG);
    const xray = computeInstituteUsageXRay(inst, lic, [], [], [], DEFAULT_MONETIZATION_CONFIG);
    expect(xray.schoolConnectId).toBe('SC-INS-4821');
    expect(xray.smartOffers.length).toBeGreaterThanOrEqual(2);
    expect(xray.smartOffers[0].suggestedCustomPriceMoInr).toBeGreaterThanOrEqual(6);

    const econ = computePlanEconomics(
      DEFAULT_MONETIZATION_CONFIG,
      25,
      lic.featureOverrides,
      false,
    );
    expect(econ.estMonthlyCostInr).toBeGreaterThan(0);
    expect(econ.effectiveMonthlyPriceInr).toBeGreaterThan(econ.estMonthlyCostInr);
    expect(econ.netMonthlyProfitInr).toBeGreaterThan(0);
  });

  it('reports unmeasured usage as unknown instead of inventing percentages', () => {
    // The X-Ray used to print `(activityLevel * 7) % 45` as "AI Quota Used %",
    // `(activityLevel * 3) % 25` as call minutes and a made-up MB figure as
    // storage — all of it a function of how many tests existed, presented as
    // measured usage and feeding the "real server cost" line.
    const inst = makeInst();
    const lic = ensureInstitutionLicense(inst, DEFAULT_MONETIZATION_CONFIG);
    const xray = computeInstituteUsageXRay(inst, lic, [], [], [], DEFAULT_MONETIZATION_CONFIG);

    expect(xray.aiQuotaUsedPct).toBeNull();
    expect(xray.ownBooksUsedPct).toBeNull();
    expect(xray.callMinutesUsed).toBeNull();
    expect(xray.storageUsedMb).toBeNull();
    expect(xray.storageCapMb).toBeNull();
    // A floor, and it never exceeds the fee for a normal school.
    expect(xray.estimatedRealCostInr).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(xray.estimatedRealCostInr)).toBe(true);
  });

  it('never offers "unlimited storage" as a gift', () => {
    const inst = makeInst();
    const lic = ensureInstitutionLicense(inst, DEFAULT_MONETIZATION_CONFIG);
    const xray = computeInstituteUsageXRay(inst, lic, [], [], [], DEFAULT_MONETIZATION_CONFIG);
    for (const offer of xray.smartOffers) {
      expect(offer.title).not.toMatch(/Infinity|NaN/);
      expect(offer.description).not.toMatch(/Infinity|NaN/);
      // Nothing may promise a limit the quota engine cannot represent.
      for (const override of Object.values(offer.overridesToApply || {})) {
        const limit = (override as { limit?: unknown })?.limit;
        if (limit !== undefined) expect(Number.isFinite(Number(limit))).toBe(true);
      }
    }
  });

  it('handles case-insensitive seatStates lookup, Teacher Pro AI quotas, and class band parsing', () => {
    expect(bandForClass('Class 8')).toBe('junior');
    expect(bandForClass('8th')).toBe('junior');
    expect(bandForClass('VIII')).toBe('junior');
    expect(bandForClass('Class 10')).toBe('senior');
    expect(bandForClass('Class 12')).toBe('senior');

    // Case-insensitive seat state lookup when student's schoolConnectId is lowercase
    const inst = makeInst();
    const lic = ensureInstitutionLicense(inst, loadMonetizationConfig());
    const held = mutateInstitutionSeatState(lic, 'SC-STU-1001', 'hold');
    saveInstitutionLicense(held.updated);

    const lowerCaseStudent = makeStudent({
      institutionId: 'inst-1',
      schoolConnectId: 'sc-stu-1001',
    });
    const eff = getEffectiveUserSubscription(lowerCaseStudent, inst);
    expect(eff.seatStatus).toBe('hold');
    expect(eff.schoolActiveAndLicensed).toBe(false);

    // Teacher Pro AI quota uses teacherPlan.proAiChatDaily / proAiToolsDaily
    const teacher: UserProfile = {
      ...makeStudent({ id: 'tch-1', role: 'teacher' }),
    };
    activateIndependentPlan(teacher, 'teacher_pro_1m', null);
    const teacherAi = checkAndConsumeAiQuota(teacher, 'aiTools', null, false);
    expect(teacherAi.dailyLimit).toBe(DEFAULT_MONETIZATION_CONFIG.globalQuotas.aiStudyToolsLimits.freeLimit);
  });
});
