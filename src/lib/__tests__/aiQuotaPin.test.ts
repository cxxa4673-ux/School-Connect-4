/** @vitest-environment jsdom */
/**
 * aiQuotaPin — the run is settled against the key that actually answered.
 *
 * The UI asks the quota engine twice: once with `consume: false` to choose the
 * key for the request, then with `consume: true` after the answer arrives.
 * Without a pin the second call ran the whole selection again — and because a
 * community key is picked at RANDOM, it usually charged a different pool key
 * than the one that answered. The key that did the work kept a free slot, a key
 * that never answered burned one, and a pool key at its limit could still be
 * handed out by the first call.
 */
import { describe, expect, it, beforeEach } from 'vitest';
import {
  addToCommunityKeyPool,
  aiQuotaPinFrom,
  checkAndConsumeAiQuota,
  getCommunityKeyPool,
  saveUserByokGeminiKey,
} from '../../services/monetizationService';
import type { UserProfile } from '../../types';

const KEY_A = 'AIzaSyD-communityKeyAAAAAAAAAAAAAAAAAAAAAAAA1';
const KEY_B = 'AIzaSyD-communityKeyBBBBBBBBBBBBBBBBBBBBBBBB2';

const makeStudent = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'stu-pin',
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

const usedOf = (key: string) => getCommunityKeyPool().find((entry) => entry.key === key)?.dailyUsed ?? -1;

describe('aiQuotaPinFrom', () => {
  it('pins only a real BYOK selection', () => {
    expect(aiQuotaPinFrom({ usingByok: true, byokSource: 'community', byokKey: KEY_A })).toEqual({
      byokSource: 'community',
      byokKey: KEY_A,
    });
    expect(aiQuotaPinFrom({ usingByok: false, byokSource: 'community', byokKey: KEY_A })).toBeNull();
    expect(aiQuotaPinFrom(undefined)).toBeNull();
  });
});

describe('checkAndConsumeAiQuota pinning', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('charges the community key that answered, not a random one', () => {
    addToCommunityKeyPool(KEY_A, 'contrib-a', 'Contributor A');
    addToCommunityKeyPool(KEY_B, 'contrib-b', 'Contributor B');
    const student = makeStudent();
    // 12 rounds: a random re-selection would charge both keys.
    for (let i = 0; i < 12; i++) {
      checkAndConsumeAiQuota(student, 'aiChat', null, true, { byokSource: 'community', byokKey: KEY_A });
    }
    expect(usedOf(KEY_A)).toBe(12);
    expect(usedOf(KEY_B)).toBe(0);
  });

  it('charges the user their own key when that is the pin', () => {
    const student = makeStudent({ id: 'stu-own' });
    const own = 'AIzaSyD-ownKeyForStudyTools1234567890abcdefgh';
    saveUserByokGeminiKey(student.id, own);
    const result = checkAndConsumeAiQuota(student, 'aiTools', null, true, {
      byokSource: 'user',
      byokKey: own,
    });
    expect(result.byokSource).toBe('user');
    expect(result.dailyUsed).toBe(1);
  });

  it('falls back to normal selection when the pinned key is gone', () => {
    addToCommunityKeyPool(KEY_A, 'contrib-a', 'Contributor A');
    const student = makeStudent();
    const result = checkAndConsumeAiQuota(student, 'aiChat', null, true, {
      byokSource: 'community',
      byokKey: 'AIzaSyD-vanishedKeyXXXXXXXXXXXXXXXXXXXXXXXX9',
    });
    // Still allowed, and it settled on the key that IS in the pool.
    expect(result.allowed).toBe(true);
    expect(result.byokKey).toBe(KEY_A);
    expect(usedOf(KEY_A)).toBe(1);
  });

  it('never charges a pinned community key twice for one run', () => {
    addToCommunityKeyPool(KEY_A, 'contrib-a', 'Contributor A');
    const student = makeStudent();
    const peek = checkAndConsumeAiQuota(student, 'aiChat', null, false);
    expect(usedOf(KEY_A)).toBe(0); // a peek costs nothing
    const pin = aiQuotaPinFrom(peek);
    checkAndConsumeAiQuota(student, 'aiChat', null, true, pin);
    expect(usedOf(KEY_A)).toBe(1);
  });
});
