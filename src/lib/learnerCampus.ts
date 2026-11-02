/**
 * The learner's classroom, as the dashboard card reads it.
 *
 * Pure functions only — no React, no fetch. The card, the parent mirror and
 * the tests all share these answers, so "72%" on the student's dashboard and
 * "72%" on the parent's cannot drift apart.
 *
 * The shapes mirror `GET /api/learner/classroom` (src/server/learnerClassroom.ts).
 */

import { dateInAppZone, dateInAppZoneFromIso, minutesInAppZone } from './appDate';

export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface LearnerAttendanceRow {
  date: string;
  status: string;
}

export interface LearnerTimetableSlot {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  subject: string;
  teacherName: string;
  room: string;
  startTime: string | null;
  endTime: string | null;
}

export interface LearnerAssignment {
  id: string;
  title: string;
  subject: string;
  type: string;
  instructions: string;
  setOn: string;
  dueDate: string | null;
  criteria: unknown[];
  createdAt: string;
}

export interface LearnerMark {
  assignmentId: string;
  status: string;
  marks: number | null;
  feedback: string;
}

export interface LearnerSubmission {
  assignmentId: string;
  submittedAt: string;
  note: string;
  filePath: string;
  fileName: string;
  fileSize: number;
}

export interface LearnerBatch {
  id: string;
  name: string;
}

export interface LearnerCampusPayload {
  student: { id: string; name: string };
  campus: { code: string; name: string } | null;
  batch: LearnerBatch | null;
  attendance: LearnerAttendanceRow[];
  timetable: LearnerTimetableSlot[];
  assignments: LearnerAssignment[];
  marks: LearnerMark[];
  submissions: LearnerSubmission[];
  missing?: string[];
}

export interface AttendanceSummary {
  /** Days the school marked a register for this student. */
  marked: number;
  present: number;
  absent: number;
  late: number;
  /** Percent of marked days the student was in class (present + late). */
  percentage: number | null;
  /** Same figure over the last 30 marked days — "abhi kaise chal raha hai". */
  recentPercentage: number | null;
  /** Most recent marked day, ISO date. */
  lastMarkedOn: string | null;
}

const count = (rows: LearnerAttendanceRow[], status: AttendanceStatus): number =>
  rows.filter((row) => row.status === status).length;

/**
 * Attendance as a headteacher would say it: "42 din me se 38 present, 90%".
 *
 * A `late` is still attendance — the student was in the room — so it counts
 * towards the percentage and is reported separately so a 90% made of lates
 * does not look identical to a 90% made of present days.
 */
export function summarizeAttendance(rows: LearnerAttendanceRow[]): AttendanceSummary {
  const clean = (Array.isArray(rows) ? rows : []).filter((row) => row && row.date);
  const present = count(clean, 'present');
  const absent = count(clean, 'absent');
  const late = count(clean, 'late');
  const attended = present + late;
  const marked = clean.length;

  // Rows arrive newest-first from the API, but the summary must not depend on
  // the caller's ordering.
  const sorted = [...clean].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const recent = sorted.slice(0, 30);
  const recentAttended =
    count(recent, 'present') + count(recent, 'late');

  const percent = (top: number, bottom: number): number | null =>
    bottom > 0 ? Math.round((top / bottom) * 100) : null;

  return {
    marked,
    present,
    absent,
    late,
    percentage: percent(attended, marked),
    recentPercentage: percent(recentAttended, recent.length),
    lastMarkedOn: sorted[0]?.date || null,
  };
}

/**
 * Monday = 1 … Sunday = 7 — the convention the timetable table stores.
 * `getDay()` returns Sunday = 0, which is exactly the off-by-one that makes a
 * Monday grid render Sunday's periods.
 */
export function weekdayIndex(date: Date = new Date()): number {
  // The SCHOOL's weekday, not the device's: `getDay()` reads the browser's
  // timezone, so a laptop still on UTC at 00:30 IST asked for yesterday's grid
  // and showed the wrong day's periods. Reading the date back through the app
  // zone and parsing it as UTC midnight keeps the answer a calendar fact.
  const iso = dateInAppZone(date);
  const day = iso ? new Date(`${iso}T00:00:00Z`).getUTCDay() : date.getDay();
  return day === 0 ? 7 : day;
}

export function slotsForDay(
  slots: LearnerTimetableSlot[],
  day: number,
): LearnerTimetableSlot[] {
  return (Array.isArray(slots) ? slots : [])
    .filter((slot) => Number(slot.dayOfWeek) === Number(day))
    .sort((a, b) => a.periodNo - b.periodNo);
}

const minutesOf = (value: string | null): number | null => {
  if (!value || !/^\d{2}:\d{2}/.test(value)) return null;
  const [hours, mins] = value.slice(0, 5).split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(mins)) return null;
  return hours * 60 + mins;
};

/**
 * The next class the student has to turn up for, starting from `now`.
 *
 * Looks at today's remaining periods first, then the next six days. Returns
 * null when the week has no slots at all — the card then says "timetable not
 * set yet" instead of inventing one.
 */
export function nextClass(
  slots: LearnerTimetableSlot[],
  now: Date = new Date(),
): { slot: LearnerTimetableSlot; day: number; inDays: number } | null {
  const list = Array.isArray(slots) ? slots : [];
  if (!list.length) return null;
  const today = weekdayIndex(now);
  // The SCHOOL's clock, not the device's: a slot is "11:00 at the campus", so a
  // student in another timezone must not be told a class that already started is
  // the next one (or that tomorrow's is today's).
  const nowMinutes = minutesInAppZone(now);

  for (let offset = 0; offset < 7; offset += 1) {
    const day = ((today - 1 + offset) % 7) + 1;
    const daySlots = slotsForDay(list, day);
    for (const slot of daySlots) {
      if (offset === 0) {
        const start = minutesOf(slot.startTime);
        // A slot without a time cannot be placed "next" — it is still today's,
        // so the first one after the current period number wins.
        if (start !== null && start < nowMinutes) continue;
      }
      return { slot, day, inDays: offset };
    }
  }
  return null;
}

export type WorkState = 'graded' | 'submitted' | 'pending' | 'overdue';

export interface LearnerWorkItem {
  assignment: LearnerAssignment;
  mark: LearnerMark | null;
  submission: LearnerSubmission | null;
  state: WorkState;
}

/**
 * One row per assignment: what the school asked for, and where the student is
 * with it. `graded` beats `submitted` beats `overdue` beats `pending` — the
 * most advanced thing that has actually happened wins.
 */
export function workItems(payload: {
  assignments: LearnerAssignment[];
  marks: LearnerMark[];
  submissions: LearnerSubmission[];
  today?: string;
}): LearnerWorkItem[] {
  const marks = new Map(
    (payload.marks || []).map((mark) => [mark.assignmentId, mark] as const),
  );
  const submissions = new Map(
    (payload.submissions || []).map((submission) => [submission.assignmentId, submission] as const),
  );
  const today = payload.today || dateInAppZone();

  return (payload.assignments || []).map((assignment) => {
    const mark = marks.get(assignment.id) || null;
    const submission = submissions.get(assignment.id) || null;
    const due = assignment.dueDate;
    const overdue = Boolean(due && due < today);
    const submitted = Boolean(submission) || mark?.status === 'submitted' || mark?.status === 'graded';

    const state: WorkState =
      mark?.status === 'graded'
        ? 'graded'
        : submitted
          ? 'submitted'
          : overdue
            ? 'overdue'
            : 'pending';

    return { assignment, mark, submission, state };
  });
}

export interface WorkSummary {
  total: number;
  submitted: number;
  graded: number;
  pending: number;
  overdue: number;
  /** Submitted ÷ total, 0–100. Null when the batch has no work. */
  submittedPercent: number | null;
}

export function summarizeWork(items: LearnerWorkItem[]): WorkSummary {
  const list = Array.isArray(items) ? items : [];
  const submitted = list.filter((item) => item.state === 'submitted' || item.state === 'graded').length;
  const graded = list.filter((item) => item.state === 'graded').length;
  const pending = list.filter((item) => item.state === 'pending').length;
  const overdue = list.filter((item) => item.state === 'overdue').length;
  return {
    total: list.length,
    submitted,
    graded,
    pending,
    overdue,
    submittedPercent: list.length ? Math.round((submitted / list.length) * 100) : null,
  };
}

/** "3:40 PM" for a stored "15:40". Empty string when the slot has no time. */
export function clockLabel(value: string | null): string {
  const minutes = minutesOf(value);
  if (minutes === null) return '';
  const hours24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

/**
 * "Mon, 21 Oct" — the form the card uses for a dated line.
 *
 * Callers pass BOTH plain `YYYY-MM-DD` dates and full ISO instants (a test's
 * `scheduledAt`, an attempt's `completedAt`). Slicing 10 characters off an
 * instant takes the UTC day, so an event at 02:00 IST was shown as yesterday.
 */
export function shortDate(iso: string | null | undefined): string {
  const raw = dateInAppZoneFromIso(iso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
  const date = new Date(`${raw}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function daysUntil(iso: string | null | undefined, today = new Date()): number | null {
  const raw = dateInAppZoneFromIso(iso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const due = Date.parse(`${raw}T00:00:00Z`);
  const now = Date.parse(`${dateInAppZone(today)}T00:00:00Z`);
  if (!Number.isFinite(due) || !Number.isFinite(now)) return null;
  return Math.round((due - now) / 86400000);
}
