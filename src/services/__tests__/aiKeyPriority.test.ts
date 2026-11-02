/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addToCommunityKeyPool,
  checkAndConsumeAiQuota,
  getCommunityKeyPool,
  saveUserByokGeminiKey,
} from '../monetizationService';
import { describeAiKeySource } from '../../lib/aiKeySource';
import type { UserProfile } from '../../types';

/**
 * "Maine apni key daali, phir bhi community dikha raha hai" (2026-10-27).
 *
 * The BYOK picker used to try the community pool FIRST, so a student who had
 * just saved their own key:
 *   - was answered by somebody else's key,
 *   - was told "community" in the panel (the badge reads this result),
 *   - and never spent their own 200/day allowance at all.
 *
 * It was worse when they had shared their key: `getRandomCommunityKey()` could
 * hand them back their OWN key as a "community" key, spending the shared pool's
 * counter instead of their personal one.
 *
 * The order is now: own key → community (never your own contribution) → campus
 * → plan allowance → booster.
 */

const makeStudent = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'stu-priority',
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

const OTHER_KEY = 'AIzaSyD-somebodyElsesCommunityKey1234567890ab';
const MY_KEY = 'AIzaSyD-myOwnPersonalKey1234567890abcdefghij';

describe('sharing your own key with the pool is opt-in', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('saves the key without putting it in the pool by default', () => {
    // The panel used to ship with the checkbox pre-ticked, so a student pasting
    // their own (possibly paid) key quietly donated it to a global pool where
    // everyone else's usage ate the 200-a-day the panel had just promised them.
    const student = makeStudent();
    saveUserByokGeminiKey(student.id, MY_KEY);
    expect(getCommunityKeyPool()).toHaveLength(0);

    const quota = checkAndConsumeAiQuota(student, 'aiChat', null, false);
    expect(quota.byokSource).toBe('user');
  });

  it('adds it to the pool only when the contributor asks', () => {
    const student = makeStudent();
    saveUserByokGeminiKey(student.id, MY_KEY, true, 'Aarav Sharma', student.standardClass);
    expect(getCommunityKeyPool().map((entry) => entry.key)).toEqual([MY_KEY]);
  });
});

describe('AI key priority', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('answers with the user’s own key even when a community key is available', () => {
    addToCommunityKeyPool(OTHER_KEY, 'someone-else', 'Someone Else');
    const student = makeStudent();
    saveUserByokGeminiKey(student.id, MY_KEY);

    const quota = checkAndConsumeAiQuota(student, 'aiChat', null, true);

    expect(quota.allowed).toBe(true);
    expect(quota.byokSource).toBe('user');
    expect(quota.byokKey).toBe(MY_KEY);
    // …and the badge says "Your own key", which is what the student expected
    // after pasting it in.
    expect(describeAiKeySource(quota).source).toBe('own');
    // The community pool was not touched.
    expect(getCommunityKeyPool()[0].dailyUsed).toBe(0);
  });

  it('never hands a user their own shared key back as a community key', () => {
    const student = makeStudent();
    // Saved AND shared: the key exists in both places.
    saveUserByokGeminiKey(student.id, MY_KEY, true);
    addToCommunityKeyPool(MY_KEY, student.id, student.name);

    const quota = checkAndConsumeAiQuota(student, 'aiChat', null, true);

    expect(quota.byokSource).toBe('user');
    expect(quota.byokKey).toBe(MY_KEY);
    // The shared-pool counter for their own key stayed untouched: their personal
    // allowance is the honest meter for their own key.
    const ownPoolEntry = getCommunityKeyPool().find((e) => e.key === MY_KEY)!;
    expect(ownPoolEntry.dailyUsed).toBe(0);
  });

  it('still lets the field be cleared, and refuses a key that cannot answer', () => {
    const student = makeStudent();
    saveUserByokGeminiKey(student.id, MY_KEY);
    expect(checkAndConsumeAiQuota(student, 'aiChat', null, false).byokSource).toBe('user');

    // Clearing the field is how a key is removed — never an error.
    saveUserByokGeminiKey(student.id, '');
    expect(checkAndConsumeAiQuota(student, 'aiChat', null, false).usingByok).toBe(false);

    // A string the request builders would drop must not be stored as a key.
    expect(() => saveUserByokGeminiKey(student.id, 'not-a-gemini-key-1234')).toThrow(/AIza/);
    expect(checkAndConsumeAiQuota(student, 'aiChat', null, false).usingByok).toBe(false);
  });

  it('never picks a pool entry that is not a sendable key', () => {
    // A junk entry saved before the shape check existed: the pool would have
    // spent its own counter while the platform key answered, and the badge would
    // have said "community".
    addToCommunityKeyPool(OTHER_KEY, 'someone-else', 'Someone Else');
    const pool = getCommunityKeyPool();
    pool.push({ ...pool[0], key: 'not-a-real-gemini-key-1234', contributorId: 'junk' });
    // (the saved copy is only a convenience cache — reset it to what we hold)
    window.localStorage.setItem(
      Object.keys(window.localStorage).find((k) => k.includes('community'))!,
      JSON.stringify(pool),
    );

    const student = makeStudent();
    const quota = checkAndConsumeAiQuota(student, 'aiChat', null, true);

    expect(quota.byokSource).toBe('community');
    expect(quota.byokKey).toBe(OTHER_KEY);
  });

  it('falls back to the community pool once the own key’s daily limit is spent', () => {
    addToCommunityKeyPool(OTHER_KEY, 'someone-else', 'Someone Else');
    const student = makeStudent();
    saveUserByokGeminiKey(student.id, MY_KEY);

    // Burn the personal 200/day allowance across all four AI kinds.
    const sub = window.localStorage;
    const key = Object.keys(sub).find((k) => k.includes('subscription') && k.includes(student.id))!;
    const parsed = JSON.parse(sub.getItem(key) || '{}');
    const state = parsed.subscription ?? parsed;
    state.byokDailyUsage = { aiChat: 200, aiTools: 0, aiPhoto: 0, aiVoice: 0 };
    sub.setItem(key, JSON.stringify(parsed.subscription ? parsed : { subscription: state }));

    const quota = checkAndConsumeAiQuota(student, 'aiChat', null, false);

    expect(quota.byokSource).toBe('community');
    expect(quota.byokKey).toBe(OTHER_KEY);
    expect(describeAiKeySource(quota).source).toBe('community');
  });
});
