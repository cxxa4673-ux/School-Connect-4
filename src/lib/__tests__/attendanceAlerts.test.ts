import { describe, expect, it } from 'vitest';
import { lowAttendanceReading, LOW_ATTENDANCE_MIN_MARKED, LOW_ATTENDANCE_THRESHOLD } from '../attendanceAlerts';

const rows = (statuses: string[]) =>
  statuses.map((status, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, status }));

describe('lowAttendanceReading', () => {
  it('stays silent until there are enough marked days to be a trend', () => {
    expect(LOW_ATTENDANCE_MIN_MARKED).toBe(5);
    expect(lowAttendanceReading(rows(['absent', 'absent', 'absent', 'absent']))).toBeNull();
  });

  it('fires when present+late falls under the threshold', () => {
    // 2 of 6 attended = 33%
    const reading = lowAttendanceReading(rows(['present', 'absent', 'absent', 'absent', 'late', 'absent']));
    expect(LOW_ATTENDANCE_THRESHOLD).toBe(75);
    expect(reading).toEqual({ percentage: 33, marked: 6 });
  });

  it('does not fire at or above the threshold', () => {
    // 3 of 4 = 75%, exactly the threshold: not low
    expect(lowAttendanceReading(rows(['present', 'present', 'present', 'absent', 'present']))).toBeNull();
    expect(lowAttendanceReading(rows(['present', 'present', 'present', 'present', 'present']))).toBeNull();
  });

  it('ignores rows with statuses that are not a register mark', () => {
    expect(lowAttendanceReading(rows(['holiday', 'holiday', 'holiday', 'holiday', 'holiday', 'holiday']))).toBeNull();
  });
});
