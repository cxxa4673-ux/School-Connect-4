/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AI_HISTORY_TTL_MS, expireStoredStudyHistory, isRecentAiHistory, pruneAiThreads, pruneStudyHistory } from '../aiHistoryRetention';

afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

describe('seven-day AI history retention', () => {
  it('keeps recent records and expires the exact seven-day boundary', () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const entries = [
      { createdAt: now, id: 'new' },
      { createdAt: now - AI_HISTORY_TTL_MS + 1, id: 'recent' },
      { createdAt: now - AI_HISTORY_TTL_MS, id: 'expired' },
      { createdAt: now - AI_HISTORY_TTL_MS - 1, id: 'older' },
    ];
    expect(pruneAiThreads(entries).map((e) => e.id)).toEqual(['new', 'recent']);
    expect(pruneStudyHistory(entries.map((e) => ({ ...e, at: new Date(e.createdAt).toISOString() }))).map((e) => e.id)).toEqual(['new', 'recent']);
    vi.restoreAllMocks();
  });

  it('rejects missing, invalid and future dates instead of retaining them forever', () => {
    for (const date of [undefined, null, '', 'Just now', NaN, Infinity, Date.now() + 60_000]) {
      expect(isRecentAiHistory(date)).toBe(false);
    }
  });

  it('removes expired stored study results without touching another account', () => {
    const recent = { at: new Date().toISOString(), topic: 'Recent result' };
    localStorage.setItem('sc_ai_study_history_alice', JSON.stringify([
      recent, { at: new Date(Date.now() - AI_HISTORY_TTL_MS).toISOString() }, { at: 'invalid' }, null,
    ]));
    localStorage.setItem('sc_ai_study_history_bob', 'untouched');
    expireStoredStudyHistory('alice');
    expect(JSON.parse(localStorage.getItem('sc_ai_study_history_alice')!)).toEqual([recent]);
    expect(localStorage.getItem('sc_ai_study_history_bob')).toBe('untouched');
  });

  it('tolerates corrupt data and unavailable storage', () => {
    localStorage.setItem('sc_ai_study_history_alice', '{bad json');
    expect(() => expireStoredStudyHistory('alice')).not.toThrow();
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => expireStoredStudyHistory('alice')).not.toThrow();
    spy.mockRestore();
  });
});
