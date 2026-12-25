import { summarizeAttendance, type LearnerAttendanceRow } from './learnerCampus';

/** Below this percent of marked days the parent is told (school-wide default). */
export const LOW_ATTENDANCE_THRESHOLD = 75;
/** A reading needs this many marked days first — one absence is not a trend. */
export const LOW_ATTENDANCE_MIN_MARKED = 5;

export interface LowAttendanceReading {
  percentage: number;
  marked: number;
}

/**
 * Returns the reading only when attendance is genuinely low: enough marked
 * days, a real percentage, and under the threshold. Pure so the rule is
 * testable without the dashboard.
 */
export function lowAttendanceReading(rows: LearnerAttendanceRow[]): LowAttendanceReading | null {
  // Only real register marks count. summarizeAttendance treats every row as a
  // marked day, so a holiday or blank status would dilute the percentage.
  const marks = (rows || []).filter((r) => r && ['present', 'absent', 'late'].includes(r.status));
  const s = summarizeAttendance(marks);
  if (s.percentage === null || s.marked < LOW_ATTENDANCE_MIN_MARKED) return null;
  if (s.percentage >= LOW_ATTENDANCE_THRESHOLD) return null;
  return { percentage: s.percentage, marked: s.marked };
}
