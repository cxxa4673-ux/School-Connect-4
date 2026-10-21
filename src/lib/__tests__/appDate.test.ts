/**
 * The product's day is Asia/Kolkata — pinned, because getting it wrong is
 * invisible for 23.5 hours a day and then shows a teacher yesterday's register.
 */
import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  appToday,
  dateInAppZone,
  daysBetweenIso,
  isIsoDate,
  recentDays,
} from '../appDate';

/** A real UTC instant, written out so the case reads like the clock. */
const at = (iso: string) => new Date(iso);

describe('dateInAppZone — the IST rollover', () => {
  it('is already tomorrow in Kolkata when UTC has just passed midnight', () => {
    // 2026-10-21 19:00Z = 2026-10-22 00:30 IST
    expect(dateInAppZone(at('2026-10-21T19:00:00Z'))).toBe('2026-10-22');
  });

  it('is still today in Kolkata a moment before midnight IST', () => {
    // 2026-10-21 18:29Z = 2026-10-21 23:59 IST
    expect(dateInAppZone(at('2026-10-21T18:29:00Z'))).toBe('2026-10-21');
  });

  it('agrees with the UTC date in the middle of the Indian day', () => {
    // 2026-10-21 06:30Z = 12:00 IST
    expect(dateInAppZone(at('2026-10-21T06:30:00Z'))).toBe('2026-10-21');
  });

  it('handles a leap day and a year boundary', () => {
    expect(dateInAppZone(at('2028-02-28T20:00:00Z'))).toBe('2028-02-29');
    expect(dateInAppZone(at('2026-12-31T19:00:00Z'))).toBe('2027-01-01');
  });

  it('always answers YYYY-MM-DD, never a locale string', () => {
    for (const iso of ['2026-01-01T00:00:00Z', '2026-07-15T12:34:56Z', '2029-11-09T23:59:59Z']) {
      expect(dateInAppZone(at(iso))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('returns empty string for an invalid date instead of "NaN-NaN-NaN"', () => {
    expect(dateInAppZone(new Date('nope'))).toBe('');
  });
});

describe('appToday', () => {
  it('is the same day dateInAppZone gives for now', () => {
    expect(appToday()).toBe(dateInAppZone(new Date()));
    expect(appToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('addDaysIso / daysBetweenIso / recentDays', () => {
  it('crosses a month end and a leap day without drifting', () => {
    expect(addDaysIso('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysIso('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('is a no-op at zero and refuses junk', () => {
    expect(addDaysIso('2026-10-22', 0)).toBe('2026-10-22');
    expect(addDaysIso('22-10-2026', 3)).toBe('');
    expect(addDaysIso('2026-10-22', Number.NaN)).toBe('');
  });

  it('counts whole days in both directions', () => {
    expect(daysBetweenIso('2026-10-20', '2026-10-22')).toBe(2);
    expect(daysBetweenIso('2026-10-22', '2026-10-20')).toBe(-2);
    expect(daysBetweenIso('nope', '2026-10-20')).toBeNull();
  });

  it('builds the last N days ending today, oldest first, with no gaps', () => {
    const days = recentDays(4, '2026-03-02');
    expect(days).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
    expect(recentDays(0)).toEqual([]);
  });
});

describe('isIsoDate', () => {
  it('accepts only the database shape', () => {
    expect(isIsoDate('2026-10-22')).toBe(true);
    expect(isIsoDate('2026-10-22T00:00:00Z')).toBe(false);
    expect(isIsoDate('22/10/2026')).toBe(false);
    expect(isIsoDate(20261022)).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });
});
