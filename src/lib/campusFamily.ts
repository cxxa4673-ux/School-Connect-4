/**
 * The school ↔ family desk: shapes and rules shared by the API, the browser
 * client and the demo, so the three cannot disagree about what is valid.
 */
import type { StudentFeeLedgerEntry } from '../types';
import { addDaysIso, dateInAppZone, daysBetweenIso, isIsoDate, minutesInAppZone } from './appDate';

export type NoticeAudience = 'all' | 'students' | 'teachers' | 'parents';
export const NOTICE_AUDIENCES: Array<{ id: NoticeAudience; label: string }> = [
  { id: 'all', label: 'Everyone' },
  { id: 'students', label: 'Students' },
  { id: 'teachers', label: 'Teachers' },
  { id: 'parents', label: 'Parents' },
];

export type LeaveReason = 'medical' | 'family' | 'exam' | 'other';
export const LEAVE_REASONS: Array<{ id: LeaveReason; label: string }> = [
  { id: 'medical', label: 'Medical' },
  { id: 'family', label: 'Family event' },
  { id: 'exam', label: 'Olympiad / exam' },
  { id: 'other', label: 'Other' },
];

export type MistakeReason = 'calculation' | 'concept' | 'time' | 'misread';
export const MISTAKE_REASONS: Array<{ id: MistakeReason; label: string; hint: string; color: string }> = [
  { id: 'calculation', label: 'Calculation slip', hint: 'Slow down on the final step and re-check the sign and unit.', color: '#f59e0b' },
  { id: 'concept', label: 'Concept gap', hint: 'Read the formula sheet before the next set.', color: '#f43f5e' },
  { id: 'time', label: 'Time pressure', hint: 'Practise in short timed sets.', color: '#8b5cf6' },
  { id: 'misread', label: 'Misread question', hint: 'Underline "not", "except" and what is asked.', color: '#0ea5e9' },
];

export type MeetingMode = 'call' | 'campus';
/** Start times a parent can ask for. The teacher still confirms each one. */
export const MEETING_TIMES = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30'];
export const MEETING_DAYS_AHEAD = 60;
export const MAX_LEAVE_DAYS = 60;

export type DeskStatus = 'pending' | 'approved' | 'confirmed' | 'declined' | 'cancelled';

export interface CampusNotice {
  id: string;
  batchId: string;
  batchName: string;
  audience: NoticeAudience;
  title: string;
  body: string;
  authorName: string;
  createdAt: string;
}

export interface LeaveNote {
  id: string;
  batchId: string;
  batchName: string;
  studentId: string;
  studentName: string;
  parentName: string;
  fromDate: string;
  toDate: string;
  reason: LeaveReason;
  note: string;
  status: DeskStatus;
  reply: string;
  decidedBy: string;
  createdAt: string;
}

export interface MeetingRequest {
  id: string;
  batchId: string;
  batchName: string;
  studentId: string;
  studentName: string;
  parentName: string;
  teacherId: string;
  teacherName: string;
  date: string;
  time: string;
  mode: MeetingMode;
  topic: string;
  status: DeskStatus;
  reply: string;
  createdAt: string;
}

export interface RemedialPack {
  id: string;
  batchId: string;
  studentId: string;
  studentName: string;
  teacherName: string;
  subject: string;
  chapter: string;
  questionTarget: number;
  includeFormulas: boolean;
  shareWithParent: boolean;
  note: string;
  doneAt: string | null;
  createdAt: string;
}

export interface GuardianContact {
  studentId: string;
  guardianName: string;
  phone: string;
}

/** What a parent may see of a ledger row. Office notes and staff names stay inside. */
export type ParentFeeEntry = Pick<
  StudentFeeLedgerEntry,
  'id' | 'kind' | 'amountInr' | 'date' | 'period' | 'method' | 'reference' | 'monthsCovered'
>;

export interface ParentDesk {
  student: { id: string; name: string };
  campus: { name: string } | null;
  batch: { id: string; name: string } | null;
  fees: ParentFeeEntry[];
  leaveNotes: LeaveNote[];
  meetings: MeetingRequest[];
  teachers: Array<{ id: string; name: string; subject: string }>;
  /** Confirmed slots per teacher, so the form does not offer a taken time. */
  busy: Array<{ teacherId: string; date: string; time: string }>;
  remedial: RemedialPack[];
}

export interface LeaveDraft { fromDate: string; toDate: string; reason: LeaveReason; note: string }
export interface MeetingDraft { teacherId: string; date: string; time: string; mode: MeetingMode; topic: string }
export interface NoticeDraft { audience: NoticeAudience; batchId: string; title: string; body: string }
export interface RemedialDraft {
  studentId: string;
  subject: string;
  chapter: string;
  questionTarget: number;
  includeFormulas: boolean;
  shareWithParent: boolean;
  note: string;
}

/** A real calendar day: `isIsoDate` alone accepts 2026-02-31, which Postgres refuses. */
const realDay = (value: unknown): value is string => isIsoDate(value) && addDaysIso(value, 0) === value;

const known = <T extends string>(list: Array<{ id: T }>, value: unknown): value is T =>
  list.some((item) => item.id === value);

/** One paragraph of typed text: control characters out, length capped. */
export const deskText = (value: unknown, max: number): string =>
  String(value ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max);

/** Same, but keeps the line breaks the writer typed. */
export const deskLines = (value: unknown, max: number): string =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max);

export const studentKey = (value: unknown): string => String(value ?? '').trim().toUpperCase();

type Checked<T> = { ok: true; value: T } | { ok: false; message: string };
const bad = (message: string) => ({ ok: false as const, message });

export function checkNotice(raw: Record<string, unknown>): Checked<NoticeDraft> {
  const title = deskText(raw.title, 121);
  const body = deskLines(raw.body, 2001);
  if (!known(NOTICE_AUDIENCES, raw.audience)) return bad('Choose who this notice is for.');
  if (!title) return bad('Give the notice a title.');
  if (title.length > 120) return bad('Keep the title under 120 characters.');
  if (!body) return bad('Write the notice.');
  if (body.length > 2000) return bad('Keep the notice under 2000 characters.');
  return { ok: true, value: { audience: raw.audience, batchId: String(raw.batchId ?? '').trim(), title, body } };
}

export function checkLeave(raw: Record<string, unknown>, today = dateInAppZone()): Checked<LeaveDraft> {
  const { fromDate, toDate } = raw;
  if (!realDay(fromDate) || !realDay(toDate)) return bad('Choose the first and last day of leave.');
  if (toDate < fromDate) return bad('The last day cannot be before the first day.');
  if ((daysBetweenIso(fromDate, toDate) ?? 0) >= MAX_LEAVE_DAYS) return bad(`One note covers up to ${MAX_LEAVE_DAYS} days.`);
  if (fromDate < addDaysIso(today, -7)) return bad('A leave note can start at most 7 days back.');
  if (fromDate > addDaysIso(today, 180)) return bad('That date is too far ahead.');
  if (!known(LEAVE_REASONS, raw.reason)) return bad('Choose a reason.');
  return { ok: true, value: { fromDate, toDate, reason: raw.reason, note: deskText(raw.note, 500) } };
}

/** False once the slot has started, on the school's clock. */
export function slotIsOpen(date: string, time: string, now = new Date()): boolean {
  const today = dateInAppZone(now);
  if (date !== today) return date > today;
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute > minutesInAppZone(now);
}

export function checkMeeting(raw: Record<string, unknown>, now = new Date()): Checked<MeetingDraft> {
  const teacherId = String(raw.teacherId ?? '').trim();
  const time = String(raw.time ?? '');
  if (!teacherId) return bad('Choose a teacher.');
  if (!realDay(raw.date)) return bad('Choose a date.');
  if (!MEETING_TIMES.includes(time)) return bad('Choose a time.');
  if (!slotIsOpen(raw.date, time, now)) return bad('That time has already passed.');
  if (raw.date > addDaysIso(dateInAppZone(now), MEETING_DAYS_AHEAD)) return bad(`Book within ${MEETING_DAYS_AHEAD} days.`);
  if (raw.mode !== 'call' && raw.mode !== 'campus') return bad('Choose a call or a campus visit.');
  return { ok: true, value: { teacherId, date: raw.date, time, mode: raw.mode, topic: deskText(raw.topic, 200) } };
}

export function checkRemedial(raw: Record<string, unknown>): Checked<RemedialDraft> {
  const studentId = studentKey(raw.studentId);
  const subject = deskText(raw.subject, 60);
  const chapter = deskText(raw.chapter, 120);
  const target = Number(raw.questionTarget);
  if (!studentId) return bad('Choose a student.');
  if (!subject) return bad('Choose the subject.');
  if (!chapter) return bad('Name the chapter to work on.');
  if (!Number.isInteger(target) || target < 0 || target > 50) return bad('Set between 0 and 50 questions.');
  return {
    ok: true,
    value: {
      studentId,
      subject,
      chapter,
      questionTarget: target,
      includeFormulas: raw.includeFormulas === true,
      shareWithParent: raw.shareWithParent === true,
      note: deskText(raw.note, 500),
    },
  };
}

export const isMistakeReason = (value: unknown): value is MistakeReason => known(MISTAKE_REASONS, value);

/**
 * A typed phone number as digits with the country code, or null.
 * A plain 10-digit Indian mobile gets 91; other countries need their + code.
 */
export function normalisePhone(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (!/^[+\d][\d\s().-]*$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, '');
  const international = raw.startsWith('+') || digits.startsWith('00');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (!international) {
    if (/^0[6-9]\d{9}$/.test(digits)) digits = digits.slice(1);
    if (/^[6-9]\d{9}$/.test(digits)) digits = `91${digits}`;
    else if (!/^91[6-9]\d{9}$/.test(digits)) return null;
  }
  if (digits.startsWith('91') && !/^91[6-9]\d{9}$/.test(digits)) return null;
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

export const phoneLabel = (digits: string): string =>
  /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;

export const leaveCovers = (note: LeaveNote, date: string): boolean =>
  note.status !== 'declined' && note.status !== 'cancelled' && note.fromDate <= date && note.toDate >= date;

/** Share of each reason among the mistakes the student has tagged. */
export function mistakeReasonShares(reasons: Record<string, MistakeReason>, questionIds: string[]) {
  const tagged = questionIds.filter((id) => reasons[id]);
  return {
    tagged: tagged.length,
    total: questionIds.length,
    rows: MISTAKE_REASONS.map((reason) => {
      const count = tagged.filter((id) => reasons[id] === reason.id).length;
      return { ...reason, count, percent: tagged.length ? Math.round((count / tagged.length) * 100) : 0 };
    }).sort((a, b) => b.count - a.count),
  };
}

/** Next teaching day: Saturday wraps to Monday, because the grid has no Sunday. */
export const nextTimetableDay = (day: number): number => (day >= 6 ? 1 : day + 1);
