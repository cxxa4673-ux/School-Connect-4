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
  formatAppDate,
  formatAppDateTime,
  isIsoDate,
  mondayOfIso,
  minutesInAppZone,
  recentDays,
  weekdayOfIso,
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

describe('weekdayOfIso / mondayOfIso — the week grid is a calendar fact', () => {
  it('reads the weekday of the DATE, not of the device clock', () => {
    // 2026-10-27 was a Tuesday in Kolkata, whatever timezone the test runs in.
    expect(weekdayOfIso('2026-10-27')).toBe(2);
    expect(weekdayOfIso('2026-10-25')).toBe(0); // Sunday
    expect(weekdayOfIso('2026-10-26')).toBe(1); // Monday
    expect(weekdayOfIso('2026-10-31')).toBe(6); // Saturday
  });

  it('refuses anything that is not a real date key', () => {
    expect(weekdayOfIso('27/10/2026')).toBeNull();
    expect(weekdayOfIso('2026-10-27T00:00:00Z')).toBeNull();
    expect(mondayOfIso('nope')).toBe('');
  });

  it('lands on the Monday of the week — Sunday belongs to the week before', () => {
    expect(mondayOfIso('2026-10-27')).toBe('2026-10-26'); // Tue → Mon
    expect(mondayOfIso('2026-10-26')).toBe('2026-10-26'); // Mon → itself
    expect(mondayOfIso('2026-10-30')).toBe('2026-10-26'); // Fri
    expect(mondayOfIso('2026-10-25')).toBe('2026-10-19'); // Sun → previous Mon
  });

  it('keeps the Mon–Fri columns consecutive across a month end', () => {
    const monday = mondayOfIso('2026-10-01'); // Thu 1 Oct 2026
    expect(monday).toBe('2026-09-28');
    expect([0, 1, 2, 3, 4].map((i) => addDaysIso(monday, i))).toEqual([
      '2026-09-28',
      '2026-09-29',
      '2026-09-30',
      '2026-10-01',
      '2026-10-02',
    ]);
  });
});

describe('minutesInAppZone — the school clock, not the device clock', () => {
  it('reads IST minutes regardless of where the device thinks it is', () => {
    // 09:00 UTC = 14:30 IST
    expect(minutesInAppZone(new Date('2026-10-27T09:00:00Z'))).toBe(14 * 60 + 30);
    // 18:30 UTC = 00:00 IST the next day
    expect(minutesInAppZone(new Date('2026-10-27T18:30:00Z'))).toBe(0);
    // 18:29 UTC = 23:59 IST
    expect(minutesInAppZone(new Date('2026-10-27T18:29:00Z'))).toBe(23 * 60 + 59);
  });

  it('answers 0 for junk instead of NaN (which would silence every comparison)', () => {
    expect(minutesInAppZone(new Date('nope'))).toBe(0);
  });
});

/**
 * "Invalid Date" in the page.
 *
 * `new Date(row.createdAt).toLocaleDateString()` renders the literal string
 * "Invalid Date" when the timestamp cannot be parsed — and `createdAt` arrives
 * from JSONB columns, restored localStorage buckets and hand-edited rows. The
 * parent dashboard, audit log, review list and result cards all printed it.
 */
describe('formatAppDate', () => {
  it('formats a real timestamp in the product day', () => {
    // 2026-10-21T19:00Z is 00:30 on the 22nd in Kolkata.
    expect(formatAppDate('2026-10-21T19:00:00.000Z')).toBe('22 Oct 2026');
  });

  it('returns an em dash instead of "Invalid Date"', () => {
    expect(formatAppDate('not a date')).toBe('—');
    expect(formatAppDate('')).toBe('—');
    expect(formatAppDate(null)).toBe('—');
    expect(formatAppDate(undefined)).toBe('—');
    expect(formatAppDate(Number.NaN)).toBe('—');
    expect(formatAppDate('not a date')).not.toContain('Invalid');
  });

  it('accepts Date and epoch inputs', () => {
    const d = new Date('2026-10-21T19:00:00.000Z');
    expect(formatAppDate(d)).toBe('22 Oct 2026');
    expect(formatAppDate(d.getTime())).toBe('22 Oct 2026');
  });

  it('formatAppDateTime carries the clock and the same guard', () => {
    expect(formatAppDateTime('2026-10-21T19:00:00.000Z')).toMatch(/22 Oct 2026/);
    expect(formatAppDateTime('garbage')).toBe('—');
  });
});
