/**
 * Teacher classroom records — attendance register and assignments.
 *
 * The records themselves live in the `teacher_attendance` / `teacher_assignments`
 * tables (see the migration and `src/services/teacherClassroomService.ts`).
 * This module keeps a per-account browser copy (`sc_teacher_records_<uid>`) as
 * the offline cache and as the store for self-serve installs with no backend.
 * Everything is account-scoped — a second teacher on the same device starts
 * empty, and account deletion removes the bucket.
 *
 * The Gradebook needs no store of its own: it is derived from the submitted
 * attempts the app already records.
 */
import { readAccountScoped, writeAccountScoped } from './accountScopedStorage';
import { dateInAppZone } from './appDate';

export const TEACHER_RECORDS_KEY = 'sc_teacher_records';

export type AttendanceStatus = 'present' | 'absent' | 'late';

/** `{ batchId: { 'YYYY-MM-DD': { studentId: status } } }` */
export type AttendanceLog = Record<string, Record<string, Record<string, AttendanceStatus>>>;

export type AssignmentStatus = 'pending' | 'submitted' | 'graded';

/** The template's Create-assignment "Type" list, in its own order. */
export const ASSIGNMENT_TYPES = ['Homework', 'Practical', 'Test', 'Quiz', 'Essay'] as const;
export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

/** A stored type, or the best honest guess from the title for rows that
 * predate the field / came back from the server without one. */
export function assignmentTypeOf(assignment: Pick<Assignment, 'title' | 'type'>): AssignmentType {
  if (assignment.type && (ASSIGNMENT_TYPES as readonly string[]).includes(assignment.type)) {
    return assignment.type;
  }
  const title = assignment.title.toLowerCase();
  if (title.includes('quiz')) return 'Quiz';
  if (title.includes('test') || title.includes('exam')) return 'Test';
  if (title.includes('practical') || title.includes('write-up') || title.includes('experiment')) return 'Practical';
  if (title.includes('essay') || title.includes('essay')) return 'Essay';
  return 'Homework';
}

/** `gb-type` class suffix for the type chip. */
export function assignmentTypeClass(type: AssignmentType): string {
  return 't-' + type.toLowerCase();
}

export interface AssignmentCriterion {
  id: string;
  label: string;
  maxMarks: number;
}

export interface AssignmentStudentRecord {
  status: AssignmentStatus;
  /** Total marks awarded, capped at the rubric total. Null while ungraded. */
  marks: number | null;
  feedback: string;
}

export interface Assignment {
  id: string;
  batchId: string;
  title: string;
  subject: string;
  /** Homework / Practical / Test / Quiz / Essay — the template's Type. */
  type?: AssignmentType;
  /** The day the work was set (`YYYY-MM-DD`); defaults to the creation day. */
  setOn?: string;
  instructions: string;
  dueDate: string;
  criteria: AssignmentCriterion[];
  /** Keyed by the student's School-Connect ID. */
  records: Record<string, AssignmentStudentRecord>;
  createdAt: string;
  /**
   * True while an assignment created without a server is still local-only.
   * It is retried on the next load and cleared once the server accepts it.
   */
  pendingSync?: boolean;
}

/**
 * One entry on the teacher's week board. A plan is the teacher's own note for a
 * day of a batch — it is not a calendar event, so it carries no period/time: a
 * school's periods are not modelled yet, and inventing a slot would be a fake.
 */
export type LessonStatus = 'draft' | 'ready' | 'taught';

export interface LessonPlan {
  id: string;
  batchId: string;
  /** `YYYY-MM-DD` — the day the plan sits on. */
  date: string;
  title: string;
  /** Free text the teacher types (e.g. `P1 · 08:50`). Never assumed. */
  slot: string;
  objectives: string[];
  resources: string[];
  status: LessonStatus;
  createdAt: string;
}

/** Keep only non-empty trimmed lines from a textarea. */
export const planLines = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Normalise a stored plan.
 *
 * Rows written by the first version of this screen carried `title`, a free-text
 * `notes` blob and a `done` flag. Dropping `notes` would silently lose what the
 * teacher had written, so those lines become the plan's objectives; `done`
 * becomes `taught`. A row with no title is still shown (renaming it to
 * "Untitled plan" is a label, not invented content) — before this guard such a
 * row crashed the board on its sort.
 */
export const normalisePlan = (plan: LessonPlan & { notes?: string; done?: boolean }): LessonPlan => {
  const notes = typeof plan.notes === 'string' ? planLines(plan.notes) : [];
  const objectives = Array.isArray(plan.objectives)
    ? plan.objectives.filter((item): item is string => typeof item === 'string')
    : notes;
  const title = typeof plan.title === 'string' ? plan.title.trim() : '';
  return {
    id: plan.id,
    batchId: plan.batchId,
    date: typeof plan.date === 'string' ? plan.date : '',
    title: title || 'Untitled plan',
    slot: typeof plan.slot === 'string' ? plan.slot.trim() : '',
    objectives,
    resources: Array.isArray(plan.resources)
      ? plan.resources.filter((item): item is string => typeof item === 'string')
      : [],
    status:
      plan.status === 'taught' || plan.status === 'ready' || plan.status === 'draft'
        ? plan.status
        : plan.done
          ? 'taught'
          : 'draft',
    createdAt: typeof plan.createdAt === 'string' ? plan.createdAt : '',
  };
};

/** A stored day key, or `''` when the row cannot be placed on a week. */
export const normalisePlanDay = (value: unknown): string =>
  typeof value === 'string' && ISO_DAY.test(value) ? value : '';

export interface TeacherRecords {
  attendance: AttendanceLog;
  assignments: Assignment[];
  plans: LessonPlan[];
  /**
   * Desk preferences. These belong to the teacher, not to a class: the grade
   * target is the number the class-averages chart draws its line at, and the
   * teacher can move it from the chart's table view.
   */
  settings?: TeacherSettings;
}

export interface TeacherSettings {
  /** Percentage a class average is measured against. 0–100. */
  classTarget: number;
}

/** The desk's default target — a preference, never a measured value. */
export const DEFAULT_CLASS_TARGET = 70;

const empty = (): TeacherRecords => ({
  attendance: {},
  assignments: [],
  plans: [],
  settings: { classTarget: DEFAULT_CLASS_TARGET },
});

/** Clamp a stored/typed target to a whole percentage the chart can draw. */
export const normaliseClassTarget = (value: unknown): number => {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_CLASS_TARGET;
  return Math.min(100, Math.max(0, Math.round(numeric)));
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Read + normalise; a corrupted bucket must never crash a screen. */
export function readTeacherRecords(userId: string): TeacherRecords {
  const raw = readAccountScoped(TEACHER_RECORDS_KEY, userId);
  if (!raw) return empty();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed)) return empty();
    const attendance = isObject(parsed.attendance) ? (parsed.attendance as AttendanceLog) : {};
    const assignments = Array.isArray(parsed.assignments)
      ? (parsed.assignments as Assignment[]).filter(
          (item) => isObject(item) && typeof item.id === 'string' && typeof item.batchId === 'string',
        )
      : [];
    const plans = Array.isArray(parsed.plans)
      ? (parsed.plans as LessonPlan[]).filter(
          (item) =>
            isObject(item) &&
            typeof item.id === 'string' &&
            typeof item.batchId === 'string' &&
            typeof item.date === 'string' &&
            normalisePlanDay(item.date) !== '',
        )
          .map(normalisePlan)
      : [];
    const rawSettings = isObject(parsed.settings) ? parsed.settings : {};
    const settings: TeacherSettings = {
      classTarget: normaliseClassTarget(rawSettings.classTarget),
    };
    return { attendance, assignments, plans, settings };
  } catch {
    return empty();
  }
}

export function writeTeacherRecords(userId: string, records: TeacherRecords): void {
  try {
    writeAccountScoped(TEACHER_RECORDS_KEY, userId, JSON.stringify(records));
  } catch {
    /* private mode / quota — the caller keeps its in-memory copy */
  }
}

/**
 * ISO date (no time) for "today" — in the SCHOOL's day, not the device's.
 *
 * This used to subtract the device's UTC offset, i.e. it answered "what day is
 * it where this laptop is". A register is a fact about the campus, and the
 * institution register (`InstitutionAttendance` → `appDate.appToday()`) already
 * uses Asia/Kolkata. Two answers to "today" in one product means a teacher on a
 * device set to UTC opens 27 October while the campus register shows 28, and a
 * date the register accepts is rejected (or vice versa) as future/past. One
 * answer now: `dateInAppZone`, the same function the rest of the app uses.
 */
export function todayKey(date = new Date()): string {
  return dateInAppZone(date);
}

export const newId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const rubricTotal = (criteria: AssignmentCriterion[]): number =>
  criteria.reduce((sum, criterion) => sum + (Number(criterion.maxMarks) || 0), 0);
