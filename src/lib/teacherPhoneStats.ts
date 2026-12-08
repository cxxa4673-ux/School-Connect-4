import type { AttendanceLog, AttendanceStatus } from './teacherRecords';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../types';

/**
 * The faculty phone desk's numbers.
 *
 * Every figure on the supplied teacher designs (class average, students per
 * batch, "needs attention" counts, today's attendance) has to come from rows
 * the teacher can actually see. These helpers are pure so the phone screens
 * cannot quietly drift from the desktop overview, which answers the same
 * questions in `TeacherOverview`.
 *
 * They are also deliberately *honest*: when there is nothing to measure a
 * helper returns `null`, never `0`, so a screen can render "No attempts yet"
 * instead of printing a fake 0% average over an empty class.
 */

export interface BatchAverage {
  id: string;
  name: string;
  standardClass: string;
  students: number;
  attempts: number;
  /** Mean accuracy of this batch's attempts, or null when it has none. */
  average: number | null;
}

/**
 * Per-batch class average, measured only from attempts on the teacher's own
 * tests and matched to the batch through the student's School-Connect ID —
 * the one field both an `EnrolledStudent` row and a `TestAttempt` row carry.
 * A batch nobody has sat a test in reports `average: null`.
 */
export function batchAverages(
  batches: Batch[],
  students: EnrolledStudent[],
  attempts: TestAttempt[],
  tests: Test[] = [],
): BatchAverage[] {
  const ownTestIds = tests.length ? new Set(tests.map((test) => test.id)) : null;
  const measurable = ownTestIds
    ? attempts.filter((attempt) => ownTestIds.has(attempt.testId))
    : attempts;

  return batches
    .map((batch) => {
      const roster = students.filter((student) => student.batchId === batch.id);
      const ids = new Set(roster.map((student) => student.studentId));
      const rows = measurable.filter(
        (attempt) => attempt.userSchoolConnectId && ids.has(attempt.userSchoolConnectId),
      );
      const average = rows.length
        ? Math.round(rows.reduce((sum, attempt) => sum + (attempt.accuracy || 0), 0) / rows.length)
        : null;
      return {
        id: batch.id,
        name: batch.name,
        standardClass: batch.standardClass,
        // A roster can be empty while the batch row still knows its size.
        students: roster.length || Number(batch.studentCount) || 0,
        attempts: rows.length,
        average,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Mean of the per-batch averages that exist, or null when none do. */
export function overallClassAverage(rows: BatchAverage[]): number | null {
  const measured = rows.filter((row): row is BatchAverage & { average: number } => row.average !== null);
  if (!measured.length) return null;
  return Math.round(measured.reduce((sum, row) => sum + row.average, 0) / measured.length);
}

/** Batches whose measured average sits below the teacher's own target. */
export function batchesBelowTarget(rows: BatchAverage[], target: number): BatchAverage[] {
  return rows.filter((row) => row.average !== null && row.average < target);
}

export interface TodayAttendance {
  present: number;
  absent: number;
  late: number;
  /** present + late + absent — the register's denominator, never a guess. */
  marked: number;
  /** Percentage of the marked roster that was in class (present + late). */
  percent: number | null;
}

/**
 * Today's register across every batch, read from the same local record the
 * Attendance tab writes (`TeacherRecords.attendance[today][batch]`).
 */
export function todayAttendance(log: AttendanceLog, today: string): TodayAttendance {
  const counts: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0 };
  const day = log?.[today] || {};
  Object.values(day).forEach((batch) => {
    Object.values(batch || {}).forEach((status) => {
      if (status in counts) counts[status] += 1;
    });
  });
  const marked = counts.present + counts.absent + counts.late;
  return {
    ...counts,
    marked,
    percent: marked ? Math.round(((counts.present + counts.late) / marked) * 100) : null,
  };
}

export interface DoubtSubjectRow {
  subject: string;
  count: number;
  /** The oldest unanswered doubt in this subject, for the "who is waiting" line. */
  oldest: { studentName?: string; title?: string } | null;
}

interface DoubtLike {
  subject?: string;
  studentName?: string;
  title?: string;
}

/**
 * The doubt queue grouped by subject, biggest first — the desk's
 * "Doubt queue by subject" card. Doubts with no subject collect under
 * "General" rather than being dropped.
 */
export function doubtsBySubject(doubts: DoubtLike[]): DoubtSubjectRow[] {
  const bySubject = new Map<string, DoubtSubjectRow>();
  doubts.forEach((doubt) => {
    const subject = (doubt.subject || '').trim() || 'General';
    const row = bySubject.get(subject) || { subject, count: 0, oldest: null };
    row.count += 1;
    if (!row.oldest) {
      row.oldest = { studentName: doubt.studentName, title: doubt.title };
    }
    bySubject.set(subject, row);
  });
  return [...bySubject.values()].sort(
    (a, b) => b.count - a.count || a.subject.localeCompare(b.subject),
  );
}
