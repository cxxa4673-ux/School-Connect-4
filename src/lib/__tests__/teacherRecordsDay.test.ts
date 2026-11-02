/**
 * The teacher's "today" is the school's day.
 *
 * `teacherRecords.todayKey()` used to subtract the *device's* UTC offset, so a
 * laptop set to UTC (a lab machine, a VPS-hosted browser, a test runner) opened
 * 27 October while the campus register — which uses `appDate.appToday()`,
 * Asia/Kolkata — showed 28 October. Assignments set "today" were then stamped
 * with a date the register considered yesterday, and the "max = today" guard on
 * the attendance date input let a campus-future day through.
 */
import { describe, expect, it } from 'vitest';
import { todayKey } from '../teacherRecords';
import { dateInAppZone } from '../appDate';

describe('teacher records day key', () => {
  it('matches the app day, not the device day', () => {
    expect(todayKey()).toBe(dateInAppZone());
  });

  it('uses Asia/Kolkata for a late-evening UTC instant (UTC and IST disagree there)', () => {
    const lateUtc = new Date('2026-10-27T20:30:00Z'); // 02:00 IST on the 28th
    expect(todayKey(lateUtc)).toBe('2026-10-28');
  });

  it('keeps the same day for an instant both zones agree on', () => {
    const midday = new Date('2026-10-27T06:00:00Z'); // 11:30 IST
    expect(todayKey(midday)).toBe('2026-10-27');
  });
});
