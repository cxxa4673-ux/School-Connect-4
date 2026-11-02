/** @vitest-environment jsdom */
/**
 * The money side of the BYOK fix (2026-10-29).
 *
 * Before this, `checkAndConsumeAiQuota()` treated "there is a string in
 * `byokGeminiKey`" as "the student has a working key". Anyone could paste twelve
 * characters and get 200 platform-funded AI runs a day, and — the report that
 * started this — a student whose key had been deleted still saw "Your own key"
 * while a platform provider answered. These tests pin the three rules that
 * close both holes:
 *
 *   1. a key proven invalid is not a source at all;
 *   2. a key without a verdict is still tried once (legacy users), but its
 *      proof is dropped when the key changes;
 *   3. only a verified key is shared with the community pool, and a request a
 *      BYOK unit was wrongly spent on is refunded before the plan is charged.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addToCommunityKeyPool,
  chargePlanForAiReply,
  checkAndConsumeAiQuota,
  clearCampusKeyFailure,
  loadMonetizationConfig,
  markCampusKeyFailure,
  markCommunityKeyVerified,
  saveMonetizationConfig,
  getCommunityKeyPool,
  loadUserSubscription,
  refundByokUsage,
  retireCommunityKey,
  saveUserByokGeminiKey,
  setByokKeyStatus,
} from '../monetizationService';

const KEY = 'AIzaSyQuotaTestKey1234567890abcdefgh';
const OTHER_KEY = 'AIzaSyQuotaTestKeyTwo0987654321zyxw';
const student = {
  id: 'stu-byok-1',
  role: 'student' as const,
  schoolConnectId: 'SC-STU-9001',
  institutionId: undefined,
  standardClass: 'Class 10',
};

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('a dead key stops being a key source', () => {
  it('falls through to the plan when the saved key is marked invalid', () => {
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, {
      state: 'valid',
      checkedAt: new Date().toISOString(),
    });
    expect(checkAndConsumeAiQuota(student, 'aiTools', null, false).byokSource).toBe('user');

    setByokKeyStatus(student.id, { state: 'invalid', checkedAt: new Date().toISOString(), reason: 'API key not valid' });
    const after = checkAndConsumeAiQuota(student, 'aiTools', null, false);
    expect(after.usingByok).toBe(false);
    expect(after.byokSource).toBeUndefined();
  });

  it('still tries a legacy key that has no verdict (and can mark it later)', () => {
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, null);
    const quota = checkAndConsumeAiQuota(student, 'aiChat', null, false);
    expect(quota.usingByok).toBe(true);
    expect(quota.byokSource).toBe('user');
    expect(quota.dailyLimit).toBe(200);
  });

  it('drops a verdict that belonged to a DIFFERENT key', () => {
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, {
      state: 'valid',
      checkedAt: new Date().toISOString(),
    });
    expect(loadUserSubscription(student.id).byokKeyStatus?.state).toBe('valid');

    // New key, no verdict supplied → the old proof must not travel with it.
    saveUserByokGeminiKey(student.id, OTHER_KEY);
    const sub = loadUserSubscription(student.id);
    expect(sub.byokGeminiKey).toBe(OTHER_KEY);
    expect(sub.byokKeyStatus).toBeUndefined();
  });

  it('keeps the proof when the same key is re-saved', () => {
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, {
      state: 'valid',
      checkedAt: new Date().toISOString(),
    });
    saveUserByokGeminiKey(student.id, KEY, true);
    expect(loadUserSubscription(student.id).byokKeyStatus?.state).toBe('valid');
  });
});

describe('refund / charge keep one answer on one ledger', () => {
  it('refundByokUsage returns the unit and never goes below zero', () => {
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, { state: 'valid', checkedAt: new Date().toISOString() });
    checkAndConsumeAiQuota(student, 'aiTools', null, true);
    expect(loadUserSubscription(student.id).byokDailyUsage.aiTools).toBe(1);

    refundByokUsage(student.id, 'aiTools', 'user');
    refundByokUsage(student.id, 'aiTools', 'user');
    const sub = loadUserSubscription(student.id);
    expect(sub.byokDailyUsage.aiTools).toBe(0);
    expect(sub.byokMonthlyUsage.aiTools).toBe(0);
  });

  it('chargePlanForAiReply bills the plan so a platform answer is never free', () => {
    chargePlanForAiReply(student.id, 'aiChat');
    const sub = loadUserSubscription(student.id);
    expect(sub.dailyUsage.aiChat).toBe(1);
    expect(sub.monthlyUsage.aiChat).toBe(1);
  });

  it('does not touch the ledger twice for a community answer', () => {
    // Community consumption lives on the pool entry, so the refund is a no-op
    // and the plan charge is what settles the answer.
    const before = loadUserSubscription(student.id).dailyUsage.aiChat;
    refundByokUsage(student.id, 'aiChat', 'community');
    expect(loadUserSubscription(student.id).dailyUsage.aiChat).toBe(before);
  });
});

describe('the community pool only ever receives keys we have proof for', () => {
  it('marks a verified contribution as verified', () => {
    saveUserByokGeminiKey(student.id, KEY, true, 'a@b.c', student.standardClass, {
      state: 'valid',
      checkedAt: new Date().toISOString(),
    });
    const entry = getCommunityKeyPool().find((e) => e.key === KEY);
    expect(entry).toBeTruthy();
    expect(entry?.verified).toBe(true);
  });

  it('leaves an unverified contribution unverified (so it can be retired first)', () => {
    addToCommunityKeyPool(OTHER_KEY, student.id, 'a@b.c');
    const entry = getCommunityKeyPool().find((e) => e.key === OTHER_KEY);
    expect(entry?.verified).toBeUndefined();
  });

  it('retireCommunityKey removes a key a live request proved dead', () => {
    addToCommunityKeyPool(OTHER_KEY, student.id, 'a@b.c', true);
    expect(getCommunityKeyPool().some((e) => e.key === OTHER_KEY)).toBe(true);
    retireCommunityKey(OTHER_KEY);
    expect(getCommunityKeyPool().some((e) => e.key === OTHER_KEY)).toBe(false);
  });

  it('removing a key also un-shares it', () => {
    saveUserByokGeminiKey(student.id, KEY, true, 'a@b.c', student.standardClass, {
      state: 'valid',
      checkedAt: new Date().toISOString(),
    });
    expect(getCommunityKeyPool().some((e) => e.key === KEY)).toBe(true);
    saveUserByokGeminiKey(student.id, '', false, 'a@b.c', student.standardClass, null);
    expect(getCommunityKeyPool().some((e) => e.key === KEY)).toBe(false);
  });
});

describe('guard rails that must not regress', () => {
  it('refuses a personal key for a Class 1-8 student', () => {
    expect(() => saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', 'Class 5')).toThrow(/Class 9\+/);
  });

  it('a junior without a school licence never picks the own key', () => {
    const junior = { ...student, id: 'stu-junior-1', standardClass: 'Class 5' };
    saveUserByokGeminiKey(junior.id, KEY, false, 'a@b.c', undefined, { state: 'valid', checkedAt: new Date().toISOString() });
    const quota = checkAndConsumeAiQuota(junior, 'aiChat', null, false);
    expect(quota.byokSource).not.toBe('user');
  });
});

describe('a dead campus key stops burning every student’s requests', () => {
  const licensed = { ...student, id: 'stu-campus-1', institutionId: 'SC-INS-7001' };
  const institution = {
    id: 'SC-INS-7001',
    name: 'Test School',
    schoolConnectId: 'SC-INS-7001',
    totalStudents: 50,
    enrolledStudents: [],
  } as any;

  beforeEach(() => {
    const config = loadMonetizationConfig();
    config.institutionLicenses['SC-INS-7001'] = {
      ...config.institutionLicenses['SC-INS-7001'],
      institutionId: 'SC-INS-7001',
      schoolConnectId: 'SC-INS-7001',
      institutionName: 'Test School',
      planMode: 'standard',
      planTier: 'B',
      status: 'active',
      totalSeats: 50,
      startDate: '2026-01-01',
      expiryDate: '2099-01-01',
      seatStates: {},
      monthlySwapMonth: '2026-10',
      schoolByokGeminiKey: KEY,
    } as any;
    saveMonetizationConfig(config, false);
  });

  it('skips the campus key during the cool-down, then offers it again', () => {
    expect(checkAndConsumeAiQuota(licensed, 'aiChat', institution, false).byokSource).toBe('campus');

    markCampusKeyFailure(licensed.id, 'API key not valid');
    const cooling = checkAndConsumeAiQuota(licensed, 'aiChat', institution, false);
    expect(cooling.byokSource).not.toBe('campus');

    // An old failure (outside the 30 min window) is not a permanent ban.
    const sub = loadUserSubscription(licensed.id);
    sub.campusKeyFailedAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    window.localStorage.setItem(`sc_user_subscription_v3_${licensed.id}`, JSON.stringify(sub));
    expect(checkAndConsumeAiQuota(licensed, 'aiChat', institution, false).byokSource).toBe('campus');
  });

  it('clearCampusKeyFailure puts it back immediately', () => {
    markCampusKeyFailure(licensed.id, 'refused');
    clearCampusKeyFailure(licensed.id);
    expect(checkAndConsumeAiQuota(licensed, 'aiChat', institution, false).byokSource).toBe('campus');
  });
});

describe('community keys are proven, never assumed', () => {
  const shared = 'AIzaSySharedPoolKey1234567890abcdef';

  it('an untested shared key is not in the pool at all', () => {
    // Only the verified path contributes — see saveUserByokGeminiKey.
    expect(getCommunityKeyPool().some((e) => e.key === shared)).toBe(false);
  });

  it('a real answer promotes a shared key to verified', () => {
    addToCommunityKeyPool(shared, 'someone-else', 'x@y.z'); // legacy/untested entry
    expect(getCommunityKeyPool().find((e) => e.key === shared)?.verified).toBeUndefined();

    markCommunityKeyVerified(shared);
    expect(getCommunityKeyPool().find((e) => e.key === shared)?.verified).toBe(true);
  });

  it('keeps accepting a verified key it already knows', () => {
    addToCommunityKeyPool(shared, 'someone-else', 'x@y.z', true);
    markCommunityKeyVerified(shared);
    expect(getCommunityKeyPool().find((e) => e.key === shared)?.verified).toBe(true);
  });

  it('ignores an unknown key instead of inventing an entry', () => {
    markCommunityKeyVerified('AIzaSyNeverContributed1234567890');
    expect(getCommunityKeyPool().some((e) => e.key === 'AIzaSyNeverContributed1234567890')).toBe(false);
  });
});

describe('legacy proofs (from the first key check) are not treated as verdicts', () => {
  it('a stale "invalid" without a version does not permanently disable a working key', () => {
    // Written by the old gate: rejected over the AIza prefix, or after a blip.
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, null);
    const sub = loadUserSubscription(student.id);
    window.localStorage.setItem(
      `sc_user_subscription_v3_${student.id}`,
      JSON.stringify({ ...sub, byokKeyStatus: { state: 'invalid', checkedAt: '2026-10-29T10:00:00Z', reason: 'AIza se shuru' } }),
    );

    const quota = checkAndConsumeAiQuota(student, 'aiTools', null, false);
    expect(quota.byokSource).toBe('user'); // still tried; a real refusal will stamp it
  });

  it('a current-version rejection still removes the key as a source', () => {
    saveUserByokGeminiKey(student.id, KEY, false, 'a@b.c', student.standardClass, {
      version: 2,
      state: 'invalid',
      checkedAt: new Date().toISOString(),
      reason: 'Google ne reject kiya',
    } as any);
    const quota = checkAndConsumeAiQuota(student, 'aiTools', null, false);
    expect(quota.byokSource).not.toBe('user');
  });
});
