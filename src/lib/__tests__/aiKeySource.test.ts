import { describe, expect, it } from 'vitest';
import {
  BYOK_SKIPPED_NOTICE,
  describeAiKeySource,
  describeSavedKeyStatus,
  describeSkippedByok,
} from '../aiKeySource';

/**
 * The badge is the only place a student can see WHOSE key answers their
 * question, so a wrong label is not cosmetic — it tells them someone else's
 * allowance is being spent. These tests pin the mapping from the quota result
 * (which the server/monetization engine already computed) onto the four
 * sources a person can act on.
 */
describe('describeAiKeySource', () => {
  it('reports the user’s own key when BYOK came from their account', () => {
    const badge = describeAiKeySource({
      allowed: true,
      usingByok: true,
      byokSource: 'user',
      dailyUsed: 12,
      dailyLimit: 200,
    });

    expect(badge.source).toBe('own');
    expect(badge.label).toMatch(/own key/i);
    expect(badge.detail).toBe('12 / 200 today');
    expect(badge.title).toMatch(/does not use your plan quota/i);
    expect(badge.exhausted).toBe(false);
  });

  it('reports a community key as a shared pool, not the user’s own', () => {
    const badge = describeAiKeySource({
      allowed: true,
      usingByok: true,
      byokSource: 'community',
      dailyUsed: 40,
      dailyLimit: 100,
    });

    expect(badge.source).toBe('community');
    expect(badge.detail).toBe('40 / 100 today');
    expect(badge.title).toMatch(/shared/i);
  });

  it('reports the campus key for institution-configured keys', () => {
    const badge = describeAiKeySource({
      allowed: true,
      usingByok: true,
      byokSource: 'campus',
      dailyUsed: 0,
      dailyLimit: 300,
    });

    expect(badge.source).toBe('campus');
    expect(badge.detail).toBe('0 / 300 today');
    expect(badge.title).toMatch(/campus/i);
  });

  it('falls back to the platform key with the plan allowance meter', () => {
    const badge = describeAiKeySource({ allowed: true, dailyUsed: 3, dailyLimit: 10 });

    expect(badge.source).toBe('platform');
    expect(badge.detail).toBe('3 / 10 today');
    expect(badge.exhausted).toBe(false);
  });

  it('marks the platform key exhausted once the daily allowance is spent', () => {
    const badge = describeAiKeySource({ allowed: false, dailyUsed: 10, dailyLimit: 10 });

    expect(badge.source).toBe('platform');
    expect(badge.exhausted).toBe(true);
    expect(badge.short).toBe('Limit used');
    expect(badge.detail).toMatch(/used up/i);
    expect(badge.title).toMatch(/add your own/i);
  });

  /**
   * The engine falls through to the next source when a key's daily limit is
   * spent, and reports the fallthrough by simply dropping `usingByok`. A badge
   * that guessed from stored keys instead of this flag would claim the student's
   * own key was in use while the platform's was paying.
   */
  it('does not claim BYOK when the engine explicitly did not use it', () => {
    const badge = describeAiKeySource({
      allowed: true,
      usingByok: false,
      dailyUsed: 5,
      dailyLimit: 10,
    });

    expect(badge.source).toBe('platform');
  });

  it('survives a missing or empty quota result', () => {
    for (const input of [null, undefined, {}]) {
      const badge = describeAiKeySource(input);
      expect(badge.source).toBe('platform');
      expect(badge.detail).toBe('on your plan');
      expect(badge.exhausted).toBe(false);
      expect(badge.short.length).toBeGreaterThan(0);
    }
  });

  it('never divides by a zero/absent daily limit', () => {
    const badge = describeAiKeySource({ allowed: true, dailyUsed: 7, dailyLimit: 0 });
    expect(badge.source).toBe('platform');
    expect(badge.detail).toBe('on your plan');
    expect(badge.exhausted).toBe(false);
  });

  it('gives every source a distinct short chip label', () => {
    const shorts = (['user', 'community', 'campus'] as const).map(
      (byokSource) => describeAiKeySource({ usingByok: true, byokSource }).short,
    );
    shorts.push(describeAiKeySource({}).short);
    expect(new Set(shorts).size).toBe(shorts.length);
  });
});

/**
 * The saved-key status line. The bug report: the panel said "Own AI Key
 * Active ✓" about a key that had been deleted in AI Studio, because the label
 * only looked at "is there a non-empty string in storage". Now the label is
 * derived from what the last live check proved.
 */
describe('describeSavedKeyStatus', () => {
  it('ignores a proof written by the old check (it rejected real keys over their prefix)', () => {
    // These entries exist in real browsers: "Key rejected — AIza se shuru…".
    const legacy = describeSavedKeyStatus({ state: 'invalid', checkedAt: '2026-10-29T10:00:00Z', reason: 'AIza se shuru' });
    expect(legacy?.tone).toBe('unverified');
    expect(legacy?.detail).toMatch(/Test key/);
  });

  it('says a saved-but-untested key is untested, not active', () => {
    const status = describeSavedKeyStatus(undefined);
    expect(status?.tone).toBe('unverified');
    expect(status?.label).toMatch(/not tested/i);
    expect(status?.detail).toMatch(/Test key/i);
  });

  it('says exactly which model proved the key', () => {
    const status = describeSavedKeyStatus({ version: 2, state: 'valid', checkedAt: 'now', model: 'gemini-2.5-flash' });
    expect(status?.tone).toBe('valid');
    expect(status?.label).toMatch(/tested/i);
    expect(status?.detail).toContain('gemini-2.5-flash');
  });

  it('shows the rejection reason Google gave', () => {
    const status = describeSavedKeyStatus({ version: 2, state: 'invalid', checkedAt: 'now', reason: 'API key not valid' });
    expect(status?.tone).toBe('invalid');
    expect(status?.label).toMatch(/rejected/i);
    expect(status?.detail).toBe('API key not valid');
  });
});

describe('describeSkippedByok — the key the badge promised did not answer', () => {
  it('stops claiming the saved key was spent, and names the skip', () => {
    // /api/freeai/study refused the shape of the key the quota engine had just
    // counted as BYOK. Leaving the "Your own key" badge up would tell the
    // student their own allowance paid for a run that used the platform key.
    const badge = describeSkippedByok({ allowed: true, usingByok: true, byokSource: 'user', dailyUsed: 4, dailyLimit: 200 });
    expect(badge.source).toBe('platform');
    expect(badge.label).toContain('skipped');
    expect(badge.detail).toBe('saved key skipped');
    expect(badge.title).toBe(BYOK_SKIPPED_NOTICE);
  });

  it('survives an empty quota result', () => {
    const badge = describeSkippedByok(null);
    expect(badge.source).toBe('platform');
    expect(badge.exhausted).toBe(false);
  });
});
