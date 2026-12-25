/**
 * The institution console's arithmetic.
 *
 * Everything here is a pure function of records the console already holds —
 * no React, no services, no clock of its own. The portal screens call these so
 * the same number cannot be computed two ways in two tabs, and the tests can
 * pin behaviour on fixtures instead of on a rendered tree.
 *
 * Two rules that show up again and again below:
 *
 *   - MISSING IS NOT ZERO. A batch whose register was never taken has
 *     `presentPct: null`, not 0%. A student who has never been marked has no
 *     attendance figure. The dashboards render "—", because "0%" would accuse
 *     a child of absence the school never recorded.
 *   - A COUNTER IS NOT A ROSTER. Faculty comes from the real roster
 *     (`enrolledTeachers`) when there is one, and only falls back to the
 *     legacy `teachers` ID list — same rule the Faculty tab follows.
 */
import type { Batch, EnrolledStudent, Institution, Test } from '../types';

export type AttendanceStatus = 'present' | 'absent' | 'late';

/** One `teacher_attendance` row, camel-cased for the client. */
export interface AttendanceRecord {
  batchId: string;
  studentId: string;
  classDate: string; // YYYY-MM-DD
  status: AttendanceStatus;
}

/** One timetable cell. Mirrors `institution_timetable_slots`. */
export interface TimetableSlot {
  id: string;
  batchId: string;
  dayOfWeek: number; // 1 = Monday … 7 = Sunday
  periodNo: number;
  subject: string;
  teacherId: string;
  teacherName?: string;
  room: string;
  startTime?: string | null;
  endTime?: string | null;
}

/** The slice of a profile the roster needs; a full `UserProfile` satisfies it. */
export interface RosterProfile {
  schoolConnectId?: string;
  name?: string;
  role?: string;
  avatar?: string;
  standardClass?: string;
  linkedChildIds?: string[];
}

export interface RosterRow {
  studentId: string;
  name: string;
  batchId: string;
  batchName: string;
  classLevel: string;
  guardian: string;
  avatar?: string;
  attendancePct: number | null;
}

export interface PortalKpis {
  enrolment: number;
  faculty: number;
  batches: number;
  publishedTests: number;
}

const pct = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

const dayKey = (value: string): string => String(value || '').slice(0, 10);

/** Distinct students actually on the roster — not the counter on the profile. */
export function enrolmentCount(institution: Institution | null | undefined): number {
  const rows = institution?.enrolledStudents || [];
  const ids = new Set<string>();
  for (const row of rows) {
    const id = String(row?.studentId || '').trim().toUpperCase();
    if (id) ids.add(id);
  }
  return ids.size;
}

export function portalKpis(
  institution: Institution | null | undefined,
  tests: Test[] | null | undefined,
): PortalKpis {
  const staff = institution?.enrolledTeachers?.length || 0;
  const legacy = institution?.teachers?.length || 0;
  return {
    enrolment: enrolmentCount(institution),
    faculty: staff || legacy,
    batches: institution?.batches?.length || 0,
    publishedTests: (tests || []).filter((test) => test.status === 'published').length,
  };
}

/** Day-by-day register totals, oldest first. Unmarked days simply do not appear. */
export function attendanceByDate(
  records: AttendanceRecord[] | null | undefined,
): Array<{ date: string; present: number; absent: number; late: number; total: number; presentPct: number | null }> {
  const byDate = new Map<string, { present: number; absent: number; late: number }>();
  for (const record of records || []) {
    const date = dayKey(record?.classDate);
    if (!date) continue;
    const bucket = byDate.get(date) || { present: 0, absent: 0, late: 0 };
    if (record.status === 'present') bucket.present += 1;
    else if (record.status === 'late') bucket.late += 1;
    else if (record.status === 'absent') bucket.absent += 1;
    else continue;
    byDate.set(date, bucket);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, bucket]) => {
      const total = bucket.present + bucket.absent + bucket.late;
      // Late is "in school, not on time": it counts toward attendance, the way
      // a school register does. It is still reported separately.
      return { date, ...bucket, total, presentPct: pct(bucket.present + bucket.late, total) };
    });
}

/**
 * Weekly attendance for the overview sparkline, oldest week first.
 *
 * `weeks` counts back from the newest recorded day — not from `Date.now()` —
 * so a school that has not synced this month still sees its own last weeks
 * instead of four empty buckets.
 */
export function attendanceTrend(
  records: AttendanceRecord[] | null | undefined,
  weeks = 4,
): Array<{ weekStart: string; weekEnd: string; label: string; presentPct: number | null; total: number }> {
  const daily = attendanceByDate(records);
  if (!daily.length || weeks <= 0) return [];
  const last = new Date(`${daily[daily.length - 1].date}T00:00:00Z`);
  const buckets: Array<{ weekStart: string; weekEnd: string; label: string; present: number; late: number; total: number }> = [];
  for (let index = weeks - 1; index >= 0; index -= 1) {
    const end = new Date(last);
    end.setUTCDate(end.getUTCDate() - index * 7);
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 6);
    buckets.push({
      weekStart: start.toISOString().slice(0, 10),
      weekEnd: end.toISOString().slice(0, 10),
      label: `${start.getUTCDate()} ${start.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}`,
      present: 0,
      late: 0,
      total: 0,
    });
  }
  for (const day of daily) {
    const bucket = buckets.find((item) => day.date >= item.weekStart && day.date <= item.weekEnd);
    if (!bucket) continue;
    bucket.present += day.present;
    bucket.late += day.late;
    bucket.total += day.total;
  }
  return buckets.map(({ present, late, total, ...rest }) => ({
    ...rest,
    presentPct: pct(present + late, total),
    total,
  }));
}

export function batchAttendanceFor(
  records: AttendanceRecord[] | null | undefined,
  batchId: string,
  date?: string,
): { present: number; absent: number; late: number; total: number; presentPct: number | null } {
  const wantedDate = date ? dayKey(date) : '';
  const rows = (records || []).filter(
    (record) =>
      String(record?.batchId || '') === String(batchId || '') &&
      (!wantedDate || dayKey(record.classDate) === wantedDate),
  );
  let present = 0;
  let absent = 0;
  let late = 0;
  for (const row of rows) {
    if (row.status === 'present') present += 1;
    else if (row.status === 'late') late += 1;
    else if (row.status === 'absent') absent += 1;
  }
  const total = present + absent + late;
  return { present, absent, late, total, presentPct: pct(present + late, total) };
}

/** A student's attendance across the records we hold. `null` when never marked. */
export function studentAttendancePct(
  records: AttendanceRecord[] | null | undefined,
  studentId: string,
): number | null {
  const wanted = String(studentId || '').trim().toUpperCase();
  if (!wanted) return null;
  let present = 0;
  let total = 0;
  for (const record of records || []) {
    if (String(record?.studentId || '').trim().toUpperCase() !== wanted) continue;
    if (record.status === 'present' || record.status === 'late') present += 1;
    else if (record.status === 'absent') {
      /* counted in total */
    } else continue;
    total += 1;
  }
  return pct(present, total);
}

/**
 * Students with `threshold` or more absences, worst first.
 *
 * Absences only — a late arrival is not a follow-up case, and mixing the two
 * would send the office after children who are in school every day.
 */
export function studentsNeedingFollowUp(
  records: AttendanceRecord[] | null | undefined,
  threshold = 3,
): Array<{ studentId: string; absences: number }> {
  const absences = new Map<string, number>();
  for (const record of records || []) {
    if (record?.status !== 'absent') continue;
    const id = String(record.studentId || '').trim().toUpperCase();
    if (!id) continue;
    absences.set(id, (absences.get(id) || 0) + 1);
  }
  return [...absences.entries()]
    .filter(([, count]) => count >= Math.max(1, threshold))
    .map(([studentId, count]) => ({ studentId, absences: count }))
    .sort((a, b) => b.absences - a.absences || a.studentId.localeCompare(b.studentId));
}

/**
 * Join the roster to the profiles we know about.
 *
 * A roster row is authoritative for WHICH batch a student sits in; the profile
 * only supplies the things the roster never stored (display name, class,
 * avatar, guardian). A student whose profile is not in the snapshot still
 * appears — with their School-Connect ID as the name — because dropping them
 * would silently shrink the roll.
 */
export function buildRoster(
  students: EnrolledStudent[] | null | undefined,
  batches: Batch[] | null | undefined,
  profiles: RosterProfile[] | null | undefined,
  records?: AttendanceRecord[] | null,
): RosterRow[] {
  const batchNames = new Map<string, string>();
  const batchClasses = new Map<string, string>();
  for (const batch of batches || []) {
    const id = String(batch.id || '');
    batchNames.set(id, String(batch.name || ''));
    if (batch.standardClass) batchClasses.set(id, String(batch.standardClass));
  }
  const byId = new Map<string, RosterProfile>();
  for (const profile of profiles || []) {
    const id = String(profile?.schoolConnectId || '').trim().toUpperCase();
    if (id) byId.set(id, profile);
  }
  const parentsByChild = new Map<string, string>();
  for (const profile of profiles || []) {
    if (String(profile?.role || '') !== 'parent') continue;
    for (const child of profile.linkedChildIds || []) {
      const key = String(child || '').trim().toUpperCase();
      if (key && !parentsByChild.has(key)) parentsByChild.set(key, String(profile?.name || ''));
    }
  }

  return (students || []).map((row) => {
    const studentId = String(row?.studentId || '').trim();
    const key = studentId.toUpperCase();
    const profile = byId.get(key);
    const batchId = String(row?.batchId || '');
    return {
      studentId,
      name: String(profile?.name || row?.studentName || studentId || 'Student'),
      batchId,
      batchName: String(row?.batchName || batchNames.get(batchId) || 'Unassigned'),
      // The batch already knows its standard; a profile only refines it.
      classLevel: String(profile?.standardClass || batchClasses.get(batchId) || ''),
      /**
       * The guardian is the linked parent account when there is one, and the
       * name the enrolment recorded otherwise.
       *
       * `EnrolledStudent` carries `guardianName` (the demo school fills it for
       * all 195 children, and the enrol form collects it). Reading only linked
       * parent PROFILES left the column empty for every child except the one
       * deep-data demo family — a roster of "—" under "Primary guardian".
       */
      guardian:
        parentsByChild.get(key) ||
        String((row as EnrolledStudent & { guardianName?: string })?.guardianName || ''),
      avatar: profile?.avatar || undefined,
      attendancePct: studentAttendancePct(records, studentId),
    };
  });
}

/** "12" and "Class 12" both read "Class 12"; "Dropper" stays as it is. */
export function classLabel(value: string): string {
  const text = value.trim();
  return /^\d/.test(text) ? `Class ${text}` : text;
}

export type RosterSortKey = 'name' | 'class' | 'batch' | 'attendance';

export function filterRoster(
  rows: RosterRow[] | null | undefined,
  filters: { query?: string; batchId?: string; classLevel?: string } = {},
): RosterRow[] {
  const query = String(filters.query || '').trim().toLowerCase();
  const batchId = String(filters.batchId || '');
  const classLevel = String(filters.classLevel || '');
  return (rows || []).filter((row) => {
    if (batchId && String(row.batchId) !== batchId) return false;
    if (classLevel && String(row.classLevel) !== classLevel) return false;
    if (!query) return true;
    return (
      row.name.toLowerCase().includes(query) ||
      row.studentId.toLowerCase().includes(query) ||
      row.batchName.toLowerCase().includes(query) ||
      row.guardian.toLowerCase().includes(query)
    );
  });
}

export function sortRoster(
  rows: RosterRow[] | null | undefined,
  key: RosterSortKey = 'name',
  direction: 'asc' | 'desc' = 'asc',
): RosterRow[] {
  const sign = direction === 'desc' ? -1 : 1;
  const all = rows || [];
  // "Never marked" is an absence of data, not the lowest score: it stays at the
  // bottom whichever way the column is pointing.
  const unknown = key === 'attendance' ? all.filter((row) => row.attendancePct === null) : [];
  const known = key === 'attendance' ? all.filter((row) => row.attendancePct !== null) : all;
  const value = (row: RosterRow): string | number => {
    if (key === 'class') return row.classLevel || '';
    if (key === 'batch') return row.batchName || '';
    if (key === 'attendance') return row.attendancePct ?? 0;
    return row.name || '';
  };
  return [...known]
    .sort((a, b) => {
      const left = value(a);
      const right = value(b);
      if (typeof left === 'number' && typeof right === 'number') {
        return (left - right) * sign || a.name.localeCompare(b.name);
      }
      return String(left).localeCompare(String(right), 'en', { sensitivity: 'base' }) * sign;
    })
    .concat(unknown);
}

export function paginate<T>(
  rows: T[] | null | undefined,
  page = 1,
  size = 25,
): { rows: T[]; page: number; pages: number; total: number; from: number; to: number } {
  const all = rows || [];
  const perPage = Math.max(1, Math.floor(size) || 25);
  const pages = Math.max(1, Math.ceil(all.length / perPage));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (current - 1) * perPage;
  const slice = all.slice(start, start + perPage);
  return {
    rows: slice,
    page: current,
    pages,
    total: all.length,
    from: all.length === 0 ? 0 : start + 1,
    to: start + slice.length,
  };
}

/** One RFC-4180 field. A guardian named `Rao, "Anita"` must not break the file. */
// Quotes only when needed (keeps roster output compact) and neutralises
// spreadsheet formula leads (= + - @) on text, never on real numbers.
const csvField = (value: unknown): string => {
  const raw = String(value ?? '');
  // eslint-disable-next-line no-control-regex
  const text = typeof value !== 'number' && /^[\s\u0000-\u001f]*[=+@-]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function rosterToCsv(rows: RosterRow[] | null | undefined): string {
  const header = ['School-Connect ID', 'Name', 'Class', 'Batch', 'Guardian', 'Attendance %'];
  const lines = [header.join(',')];
  for (const row of rows || []) {
    lines.push(
      [
        row.studentId,
        row.name,
        row.classLevel,
        row.batchName,
        row.guardian,
        row.attendancePct === null ? '' : row.attendancePct,
      ]
        .map(csvField)
        .join(','),
    );
  }
  return lines.join('\r\n');
}

/** Periods each teacher carries, busiest first. Used by the timetable footer. */
export function teacherPeriodLoad(
  slots: TimetableSlot[] | null | undefined,
): Array<{ teacherId: string; periods: number; subjects: string[] }> {
  const load = new Map<string, { periods: number; subjects: Set<string> }>();
  for (const slot of slots || []) {
    const teacherId = String(slot?.teacherId || '').trim();
    if (!teacherId) continue;
    const entry = load.get(teacherId) || { periods: 0, subjects: new Set<string>() };
    entry.periods += 1;
    const subject = String(slot.subject || '').trim();
    if (subject) entry.subjects.add(subject);
    load.set(teacherId, entry);
  }
  return [...load.entries()]
    .map(([teacherId, entry]) => ({ teacherId, periods: entry.periods, subjects: [...entry.subjects] }))
    .sort((a, b) => b.periods - a.periods || a.teacherId.localeCompare(b.teacherId));
}

/** Which slot holds a cell, if any. The grid is a lookup, not a search. */
export function slotAt(
  slots: TimetableSlot[] | null | undefined,
  dayOfWeek: number,
  periodNo: number,
): TimetableSlot | undefined {
  return (slots || []).find(
    (slot) => Number(slot?.dayOfWeek) === Number(dayOfWeek) && Number(slot?.periodNo) === Number(periodNo),
  );
}
