/**
 * The demo campus behind the Registrar pack screens.
 *
 * Why this file exists
 * --------------------
 * The campus console was rebuilt on the Registrar template, but the demo campus
 * it opens on holds eleven coaching students in four JEE/NEET batches. Every
 * template screen — a 652-pupil roster, grades 7–12, houses, fee states, a
 * 30-day attendance line, a full weekly grid — therefore rendered its empty
 * state, and the demo looked nothing like the design it was built from.
 *
 * This module is the missing *school*: one deterministic campus of 652 pupils,
 * six grades, four sections each, guardians, fee states, admissions, staff,
 * register and timetable. It is derived from a seeded PRNG, not stored, so the
 * numbers never change between reloads, never grow localStorage, and the same
 * class list is shown on the dashboard, the roster, the register and the grid.
 *
 * It is read ONLY for the browser-only demo campus (see `isDemoCampus`). A real
 * school on Supabase always sees its own records.
 */
import { dateInAppZone } from '../lib/appDate';

/* ------------------------------------------------------------------ seeded */

/** mulberry32 — tiny, fast, and stable across engines. */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pick = <T,>(list: readonly T[], value: number): T => list[Math.floor(value * list.length) % list.length];

/* ------------------------------------------------------------------- types */

export type DemoFeeState = 'paid' | 'partial' | 'overdue';
export type DemoStudentState = 'Active' | 'Pending' | 'On leave';

export interface DemoStudent {
  id: string;
  name: string;
  /** "Abara, Sofia" — how the roster's Student column files a pupil. */
  sortName: string;
  grade: number;
  section: string;
  /** "7A" */
  classId: string;
  classLabel: string;
  house: 'Anchor' | 'Beacon' | 'Compass' | 'Tide';
  guardianName: string;
  guardianRelation: 'Mother' | 'Father' | 'Guardian';
  guardianPhone: string;
  attendancePct: number;
  feeState: DemoFeeState;
  feeDue: number;
  status: DemoStudentState;
  admittedOn: string;
  documents: 'complete' | 'missing';
  roll: number;
  avatarTone: number;
}

export interface DemoGrade {
  grade: number;
  students: number;
  todayPct: number;
}

export interface DemoTeacher {
  id: string;
  name: string;
  subject: string;
  role: 'Class teacher' | 'Subject teacher' | 'Head of department';
  grades: string;
}

export interface DemoTimetableRow {
  kind: 'period' | 'break' | 'homeroom';
  label: string;
  time: string;
  /** One entry per weekday, Monday first. */
  cells: Array<{ subject: string; teacher: string; room: string } | null>;
}

export interface DemoRegisterRow extends DemoStudent {
  /** undefined = not marked yet, exactly like the template's "unmarked" row. */
  mark: 'present' | 'absent' | 'late' | null;
  reason: string;
}

/* ------------------------------------------------------------------ names */

const FIRST_NAMES = [
  'Apara', 'Hana', 'Isaac', 'Caleb', 'Elijah', 'Lucas', 'Mason', 'Caleb', 'Sofia', 'Harper',
  'Elena', 'Mason', 'Ava', 'Ines', 'Oscar', 'Aarav', 'Diya', 'Vivaan', 'Ananya', 'Kabir',
  'Isha', 'Rohan', 'Meera', 'Aditya', 'Nisha', 'Arjun', 'Tara', 'Dev', 'Kavya', 'Yash',
  'Riya', 'Neel', 'Sara', 'Imran', 'Zoya', 'Nikhil', 'Pooja', 'Rahul', 'Sneha', 'Aryan',
  'Anika', 'Vihaan', 'Myra', 'Reyansh', 'Kiara', 'Advik', 'Aadhya', 'Rudra', 'Prisha', 'Om',
  'Ira', 'Kiaan', 'Nitya', 'Shaurya', 'Tanvi', 'Ved', 'Aisha', 'Kunal', 'Leela', 'Manav',
];

const LAST_NAMES = [
  'Abara', 'Bouchard', 'Boudreau', 'Cormier', 'Duarte', 'Ferguson', 'Haddad', 'Hosseini', 'Kaur', 'Kim',
  'Leblanc', 'MacDonald', 'McKenzie', 'Murphy', 'Nakamura', 'Okafor', 'Patel', 'Quinn', 'Rahman', 'Silva',
  'Thompson', 'Ueda', 'Vasquez', 'Whitfield', 'Yilmaz', 'Zhao', 'Sharma', 'Verma', 'Iyer', 'Nair',
  'Reddy', 'Bose', 'Chawla', 'Desai', 'Gill', 'Jain', 'Kapoor', 'Mehra', 'Sethi', 'Rathore',
];

const HOUSES = ['Anchor', 'Beacon', 'Compass', 'Tide'] as const;
const SECTION_LETTERS = ['A', 'B', 'C', 'D'];
/** 110 + 111 + 113 + 108 + 103 + 107 = 652, the figure in the design. */
const GRADE_SIZES: Record<number, number> = { 7: 110, 8: 111, 9: 113, 10: 108, 11: 103, 12: 107 };

const SUBJECTS = [
  'Mathematics', 'English', 'Science', 'French', 'History', 'Geography',
  'Phys. Ed.', 'Visual Arts', 'Music', 'Computing',
] as const;

const SUBJECT_TEACHERS: Record<string, string> = {
  Mathematics: 'Mr. Lefebvre',
  English: 'Ms. Kowalski',
  Science: 'Dr. Carrington',
  French: 'M. Thibault',
  History: 'Mr. MacLeod',
  Geography: 'Ms. Bergstrom',
  'Phys. Ed.': 'Ms. Hollis',
  'Visual Arts': 'Ms. Castellano',
  Music: 'Ms. Vance',
  Computing: 'Ms. Nair',
};

/** The template's subject colours, by CSS class (see `--subj-*` tokens). */
export const demoSubjectTone: Record<string, string> = {
  Mathematics: 'subj-ma',
  English: 'subj-en',
  Science: 'subj-sc',
  French: 'subj-fr',
  History: 'subj-hi',
  Geography: 'subj-ge',
  'Phys. Ed.': 'subj-pe',
  'Visual Arts': 'subj-ar',
  Music: 'subj-mu',
  Computing: 'subj-cs',
};

/* --------------------------------------------------------------- helpers */

const pad = (value: number): string => String(value).padStart(2, '0');

const iso = (date: Date): string =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/** Today, in the product's own day (Asia/Kolkata), as a UTC-midnight Date. */
export const demoToday = (): Date => {
  const value = dateInAppZone();
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1));
};

export const demoShift = (days: number): Date => {
  const date = demoToday();
  date.setUTCDate(date.getUTCDate() + days);
  return date;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const demoDayLabel = (date: Date): string =>
  `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS_LONG[date.getUTCMonth()]} ${date.getUTCFullYear()}`;

export const demoShortDate = (date: Date): string => `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;

export const demoMonthName = (index: number): string => MONTHS[((index % 12) + 12) % 12];

/* ---------------------------------------------------------------- roster */

const gradeOrder = [7, 8, 9, 10, 11, 12];

let cachedStudents: DemoStudent[] | null = null;

/**
 * The whole roster, generated once.
 *
 * Roll numbers run A→D inside a grade, so `9B` is a contiguous block — the
 * register, the class tiles and the timetable all address the same children.
 */
export function demoStudents(): DemoStudent[] {
  if (cachedStudents) return cachedStudents;
  const rows: DemoStudent[] = [];
  let serial = 0;
  for (const grade of gradeOrder) {
    const size = GRADE_SIZES[grade];
    const perSection = Math.ceil(size / SECTION_LETTERS.length);
    for (let index = 0; index < size; index += 1) {
      const section = SECTION_LETTERS[Math.min(SECTION_LETTERS.length - 1, Math.floor(index / perSection))];
      const roll = (index % perSection) + 1;
      const rand = rng(1000 + grade * 97 + index * 13);
      const first = pick(FIRST_NAMES, rand());
      const last = pick(LAST_NAMES, rand());
      serial += 1;
      const attendancePct = Math.round((88 + rand() * 12) * 10) / 10;
      const feeRoll = rand();
      const feeState: DemoFeeState = feeRoll > 0.62 ? 'paid' : feeRoll > 0.34 ? 'partial' : 'overdue';
      const feeDue =
        feeState === 'paid' ? 0 : Math.round((1 + rand() * 6) * 1100 + 60);
      const stateRoll = rand();
      const status: DemoStudentState =
        stateRoll > 0.965 ? 'On leave' : stateRoll > 0.925 ? 'Pending' : 'Active';
      rows.push({
        id: `HV-${String(26000 + serial)}`,
        name: `${first} ${last}`,
        sortName: `${last}, ${first}`,
        grade,
        section,
        classId: `${grade}${section}`,
        classLabel: `${grade}${section}`,
        house: HOUSES[Math.floor(rand() * HOUSES.length) % HOUSES.length],
        guardianName: `${pick(FIRST_NAMES, rand())} ${last}`,
        guardianRelation: rand() > 0.55 ? 'Mother' : rand() > 0.4 ? 'Father' : 'Guardian',
        guardianPhone: `(902) 555-01${pad(Math.floor(rand() * 80))}`,
        attendancePct,
        feeState,
        feeDue,
        status,
        admittedOn: iso(new Date(Date.UTC(2026, Math.floor(rand() * 9), 2 + Math.floor(rand() * 26)))),
        documents: rand() > 0.62 ? 'missing' : 'complete',
        roll,
        avatarTone: Math.floor(rand() * 6) + 1,
      });
    }
  }
  cachedStudents = rows;
  return rows;
}

/** Students of one class (`9B`) or one grade (`9`). */
export function demoClassStudents(classId: string): DemoStudent[] {
  const rows = demoStudents();
  if (!classId) return rows;
  if (/^\d+$/.test(classId)) return rows.filter((row) => String(row.grade) === classId);
  return rows.filter((row) => row.classId.toLowerCase() === classId.toLowerCase());
}

export const demoClassIds = (): string[] =>
  gradeOrder.flatMap((grade) => SECTION_LETTERS.map((letter) => `${grade}${letter}`));

export const demoGradeOf = (classId: string): number => Number(classId.replace(/[^0-9]/g, '').slice(0, 2));

export const demoSectionOf = (classId: string): string => classId.replace(/[0-9]/g, '');

/** "98 · Ms. Kowalski" style label, using the class's own class teacher. */
export function demoClassLabel(classId: string): string {
  const teacher = demoClassTeacher(classId);
  return `${classId} · ${teacher}`;
}

export function demoClassTeacher(classId: string): string {
  const grade = demoGradeOf(classId);
  const section = SECTION_LETTERS.indexOf(demoSectionOf(classId));
  return ['Ms. Kowalski', 'Mr. Lefebvre', 'Ms. Bergstrom', 'Dr. Carrington'][(grade + section) % 4];
}

export function demoClassRoom(classId: string): string {
  const grade = demoGradeOf(classId);
  const section = SECTION_LETTERS.indexOf(demoSectionOf(classId));
  return `Room ${300 + grade * 10 + section}`;
}

/* --------------------------------------------------------------- figures */

const gradeToday = (): Map<number, { present: number; late: number; absent: number; leave: number }> => {
  // Exactly the design's numbers: 599 present, 16 late, 31 absent, 6 on leave.
  // present + late = 621 of 652 → 95.2%, the figure the template prints.
  const split: Record<number, [number, number, number, number]> = {
    7: [103, 2, 4, 1],
    8: [101, 3, 6, 1],
    9: [105, 2, 4, 2],
    10: [99, 4, 4, 1],
    11: [96, 2, 4, 1],
    12: [101, 3, 3, 0],
  };
  const map = new Map<number, { present: number; late: number; absent: number; leave: number }>();
  for (const grade of gradeOrder) {
    const [present, late, absent, leave] = split[grade];
    map.set(grade, { present, late, absent, leave });
  }
  return map;
};

export function demoGradeStats(): DemoGrade[] {
  const students = demoStudents();
  const today = gradeToday();
  return gradeOrder.map((grade) => {
    const total = students.filter((row) => row.grade === grade).length;
    const day = today.get(grade)!;
    return {
      grade,
      students: total,
      todayPct: Math.round(((day.present + day.late) / Math.max(1, total)) * 1000) / 10,
    };
  });
}

export interface DemoAttendanceDay {
  date: Date;
  pct: number;
  present: number;
  absent: number;
  late: number;
  weekday: boolean;
}

const TREND_SHAPE = [
  95.6, 94.1, 96.9, 97.4, 96.2, 95.5, 94.6, 93.8, 95.1, 96.3,
  95.9, 94.9, 96.6, 97.1, 96.4, 95.2, 96.8, 95.4, 94.7, 96.1,
  95.2,
];

/** The last 30 calendar days, weekends skipped like the register does. */
export function demoAttendanceTrend(days = 30): DemoAttendanceDay[] {
  const out: DemoAttendanceDay[] = [];
  const today = demoToday();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - offset);
    const weekday = date.getUTCDay() !== 0 && date.getUTCDay() !== 6;
    if (!weekday) continue;
    const pct = TREND_SHAPE[out.length % TREND_SHAPE.length];
    const total = 652;
    out.push({
      date,
      pct,
      present: Math.round((pct / 100) * total),
      absent: Math.round(((100 - pct) / 100) * total),
      late: 4 + (out.length % 5) * 2,
      weekday,
    });
  }
  return out;
}

export function demoTodayTotals(): { present: number; late: number; absent: number; leave: number; total: number; pct: number } {
  let present = 0;
  let late = 0;
  let absent = 0;
  let leave = 0;
  for (const day of gradeToday().values()) {
    present += day.present;
    late += day.late;
    absent += day.absent;
    leave += day.leave;
  }
  const total = present + late + absent + leave;
  return { present, late, absent, leave, total, pct: Math.round(((present + late) / total) * 1000) / 10 };
}

export function demoTodayByGrade(): Array<{ grade: number; pct: number }> {
  return demoGradeStats().map((row) => ({ grade: row.grade, pct: row.todayPct }));
}

/** Term 1 fee collection: 12 monthly bars, the current month still filling. */
export function demoFeeMonths(): Array<{ label: string; value: number; current?: boolean }> {
  const values = [182000, 96000, 1620000, 1040000, 388000, 1470000, 1090000, 462000, 43000, 1130000, 0, 121000];
  const today = demoToday();
  const out: Array<{ label: string; value: number; current?: boolean }> = [];
  for (let index = 11; index >= 0; index -= 1) {
    const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - index, 1));
    out.push({
      label: MONTHS[month.getUTCMonth()],
      value: values[11 - index],
      current: index === 0,
    });
  }
  return out;
}

export const demoFees = {
  collected: 2850000,
  billed: 3440000,
  pct: 83,
  pastDue: 588000,
  invoicesPastDue: 167,
};

/* ------------------------------------------------------------ notices etc. */

export interface DemoNotice {
  id: string;
  date: Date;
  tag: 'NOTICE' | 'DEADLINE' | 'EVENT';
  title: string;
  meta: string;
}

export function demoNotices(): DemoNotice[] {
  return [
    { id: 'fire-drill', date: demoShift(1), tag: 'NOTICE', title: 'Fire drill, all buildings', meta: `Fri ${demoShortDate(demoShift(1))} · 10:40 · staff briefing at 08:15` },
    { id: 'conference', date: demoShift(4), tag: 'DEADLINE', title: 'Conference sign-ups close', meta: `Mon ${demoShortDate(demoShift(4))} · 17:00 · families book online` },
    { id: 'ptm', date: demoShift(7), tag: 'EVENT', title: 'Parent–teacher conferences', meta: `Thu ${demoShortDate(demoShift(7))} · 16:00–19:30 · Gym A and B` },
    { id: 'university', date: demoShift(12), tag: 'EVENT', title: 'Grade 12 university applications evening', meta: `Tue ${demoShortDate(demoShift(12))} · 18:30 · Auditorium` },
    { id: 'bursary', date: demoShift(18), tag: 'NOTICE', title: 'Term 2 bursary applications open', meta: `Mon ${demoShortDate(demoShift(18))} · forms from the school office` },
  ];
}

export interface DemoExam {
  id: string;
  date: Date;
  time: string;
  title: string;
  meta: string;
  tone: string;
  inDays: number;
}

export function demoExams(): DemoExam[] {
  const rows: Array<[number, string, string, string, string]> = [
    [4, '08:50', 'Mathematics mid-term', 'Grade 12 · Hall A · 90 min · Ms. Siddiqui', 'subj-ma'],
    [5, '10:55', 'English essay exam', 'Grade 11 · Library · 100 min · Ms. Fortin', 'subj-en'],
    [6, '08:50', 'Science mid-term', 'Grade 12 · Labs 5 and 6 · 90 min · Dr. Menon', 'subj-sc'],
    [7, '13:25', 'French oral assessments', 'Grade 10 · Rooms 401–404 · M. Thibault', 'subj-fr'],
    [11, '09:45', 'Mathematics unit test', 'Grade 9 · Rooms 301–304 · Mr. Lefebvre', 'subj-ma'],
  ];
  return rows.map(([inDays, time, title, meta, tone], index) => ({
    id: `exam-${index}`,
    date: demoShift(inDays),
    time,
    title,
    meta,
    tone,
    inDays,
  }));
}

export function demoRecentAdmissions(limit = 6): DemoStudent[] {
  return [...demoStudents()]
    .sort((a, b) => (a.admittedOn < b.admittedOn ? 1 : a.admittedOn > b.admittedOn ? -1 : 0))
    .slice(0, limit);
}

/* ------------------------------------------------------------------ staff */

let cachedStaff: DemoTeacher[] | null = null;

export function demoStaff(): DemoTeacher[] {
  if (cachedStaff) return cachedStaff;
  const rows: DemoTeacher[] = [];
  const firstNames = ['Laura', 'Marc', 'Adele', 'Peter', 'Nadia', 'Tom', 'Sara', 'Ian', 'Priya', 'Owen'];
  const lastNames = ['Kowalski', 'Lefebvre', 'Carrington', 'Thibault', 'MacLeod', 'Bergstrom', 'Hollis', 'Castellano', 'Vance', 'Nair'];
  SUBJECTS.forEach((subject, index) => {
    rows.push({
      id: `tch-${index}`,
      name: SUBJECT_TEACHERS[subject],
      subject,
      role: index < 4 ? 'Head of department' : 'Subject teacher',
      grades: index % 3 === 0 ? 'Grades 7–12' : index % 2 === 0 ? 'Grades 9–12' : 'Grades 7–9',
    });
  });
  // 48 more teaching and support staff, so the "58 of 62" tile is honest.
  for (let index = 0; index < 48; index += 1) {
    const rand = rng(7000 + index * 7);
    rows.push({
      id: `tch-${index + 10}`,
      name: `${pick(firstNames, rand())} ${pick(lastNames, rand())}`,
      subject: index % 6 === 0 ? 'Learning support' : pick(SUBJECTS, rand()),
      role: 'Subject teacher',
      grades: pick(['Grades 7–8', 'Grades 9–10', 'Grades 11–12'], rand()),
    });
  }
  cachedStaff = rows;
  return rows;
}

export function demoStaffSummary(): { present: number; total: number; note: string } {
  return { present: 58, total: 62, note: '3 on leave, 1 off sick · cover set for 5 lessons' };
}

/* -------------------------------------------------------------- timetable */

export const demoPeriodTimes = [
  { label: 'Period 1', start: '08:50', end: '09:40' },
  { label: 'Period 2', start: '09:45', end: '10:35' },
  { label: 'Period 3', start: '10:55', end: '11:45' },
  { label: 'Period 4', start: '11:50', end: '12:40' },
  { label: 'Period 5', start: '13:25', end: '14:15' },
  { label: 'Period 6', start: '14:20', end: '15:10' },
];

const DAY_TEMPLATES: Record<number, string[]> = {
  // Monday-first, six periods.
  0: ['English', 'Science', 'Mathematics', 'Phys. Ed.', 'Computing', 'Visual Arts'],
  1: ['Computing', 'English', 'Music', 'Geography', 'Visual Arts', 'Mathematics'],
  2: ['History', 'French', 'Phys. Ed.', 'Mathematics', 'Science', 'English'],
  3: ['Mathematics', 'Phys. Ed.', 'Science', 'French', 'English', 'Geography'],
  4: ['Music', 'Mathematics', 'French', 'English', 'History', 'Science'],
};

/**
 * The week for one class, in the template's own shape: a homeroom band, six
 * periods, recess after period 2 and lunch after period 4.
 */
export function demoTimetable(classId: string): DemoTimetableRow[] {
  const grade = demoGradeOf(classId);
  const room = demoClassRoom(classId);
  const teacher = demoClassTeacher(classId);
  const rows: DemoTimetableRow[] = [
    {
      kind: 'homeroom',
      label: 'Homeroom',
      time: '08:30–08:45',
      cells: [0, 1, 2, 3, 4].map(() => ({ subject: `Registration with ${teacher}`, teacher: '', room })),
    },
  ];
  demoPeriodTimes.forEach((period, periodIndex) => {
    rows.push({
      kind: 'period',
      label: period.label,
      time: `${period.start}–${period.end}`,
      cells: [0, 1, 2, 3, 4].map((dayIndex) => {
        const rotation = DAY_TEMPLATES[(dayIndex + grade) % 5];
        const subject = rotation[periodIndex];
        return {
          subject,
          teacher: SUBJECT_TEACHERS[subject] || 'Ms. Hollis',
          room: subject === 'Computing' ? 'Computer lab 1' : subject === 'Phys. Ed.' ? 'Gym B' : subject === 'Science' ? 'Lab 3' : subject === 'Visual Arts' ? 'Art studio 1' : subject === 'Music' ? 'Music room' : room,
        };
      }),
    });
    if (periodIndex === 1) {
      rows.push({ kind: 'break', label: 'Recess', time: '10:35–10:55', cells: [] });
    }
    if (periodIndex === 3) {
      rows.push({ kind: 'break', label: 'Lunch', time: '12:40–13:25', cells: [] });
    }
  });
  return rows;
}

export function demoPeriodsPerWeek(classId: string): Array<{ subject: string; count: number }> {
  const counts = new Map<string, number>();
  for (const row of demoTimetable(classId)) {
    if (row.kind !== 'period') continue;
    for (const cell of row.cells) {
      if (!cell) continue;
      counts.set(cell.subject, (counts.get(cell.subject) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([subject, count]) => ({ subject, count }))
    .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject));
}

export function demoTeachingTeam(classId: string): Array<{ subject: string; teacher: string }> {
  const seen = new Map<string, string>();
  for (const row of demoTimetable(classId)) {
    if (row.kind !== 'period') continue;
    for (const cell of row.cells) {
      if (cell && !seen.has(cell.subject)) seen.set(cell.subject, cell.teacher);
    }
  }
  return [...seen.entries()].map(([subject, teacher]) => ({ subject, teacher }));
}

/* --------------------------------------------------------------- register */

/**
 * The register as the faculty left it this morning.
 *
 * The distribution is the design's own: one absence, one late arrival, and the
 * last two pupils still unmarked because they arrived after the bell. Random
 * marks would have made the register look broken (half the class absent) and
 * the "96.3% in school" line would have meant nothing.
 */
export function demoRegister(classId: string): DemoRegisterRow[] {
  const students = demoClassStudents(classId);
  const absentAt = Math.max(2, Math.round(students.length * 0.28));
  const lateAt = Math.max(3, Math.round(students.length * 0.62));
  return students.map((student, index) => {
    const mark: DemoRegisterRow['mark'] =
      index >= students.length - 2 ? null : index === absentAt ? 'absent' : index === lateAt ? 'late' : 'present';
    return {
      ...student,
      mark,
      reason: mark === 'absent' ? 'Family reason' : mark === 'late' ? 'Other' : '',
    };
  });
}

/** The Mon–Fri strip beside the register, with today highlighted. */
export function demoWeekStrip(classId: string): Array<{ label: string; pct: number | null; current: boolean }> {
  const today = demoToday();
  const monday = new Date(today);
  const shift = (today.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - shift);
  const base = [null, 100, 100, 96.6, 96.6];
  return [0, 1, 2, 3, 4].map((index) => {
    const date = new Date(monday);
    date.setUTCDate(date.getUTCDate() + index);
    const isToday = iso(date) === iso(today);
    const future = date.getTime() > today.getTime();
    return {
      label: `${WEEKDAYS[date.getUTCDay()].slice(0, 3)} ${date.getUTCDate()}`,
      pct: future ? null : isToday ? 96.6 : base[index],
      current: isToday,
    };
  });
}

export function demoNeedsFollowUp(classId: string): DemoStudent[] {
  return demoClassStudents(classId)
    .slice()
    .sort((a, b) => a.attendancePct - b.attendancePct)
    .slice(0, 1);
}

/* ------------------------------------------------------------- formatting */

export const demoMoney = (value: number): string => {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${value}`;
};

export const demoCurrency = (value: number): string =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const demoHouseTone = (house: DemoStudent['house']): string => `house-${house.toLowerCase()}`;

/** Month label for the "in N days" pill on exams. */
export const demoInDays = (date: Date): string => {
  const diff = Math.round((date.getTime() - demoToday().getTime()) / 86400000);
  return diff < 0 ? `${Math.abs(diff)}d ago` : diff === 0 ? 'today' : `in ${diff} day${diff === 1 ? '' : 's'}`;
};

/* --------------------------------------------------- teacher's own week */

/** Every teacher the demo campus can show a week for. */
export function demoTeacherNames(): string[] {
  const names = new Set<string>();
  for (const classId of demoClassIds()) names.add(demoClassTeacher(classId));
  for (const name of Object.values(SUBJECT_TEACHERS)) names.add(name);
  return [...names].sort();
}

/** The subject a teacher takes, from the demo campus's own staffing. */
export function demoTeacherSubject(teacher: string): string {
  const entry = Object.entries(SUBJECT_TEACHERS).find(([, name]) => name === teacher);
  return entry ? entry[0] : 'English';
}

/**
 * One teacher's week, in the same grid shape as a class's.
 *
 * A cell is the class that teacher is standing in front of at that slot; the
 * room line carries the class and its room, which is what the office needs
 * when they are covering a lesson. Slots where the teacher has nobody are
 * empty rather than invented.
 */
export function demoTeacherTimetable(teacher: string): DemoTimetableRow[] {
  const subject = demoTeacherSubject(teacher);
  const classes = demoClassIds();
  const rows: DemoTimetableRow[] = [];
  demoPeriodTimes.forEach((period, periodIndex) => {
    rows.push({
      kind: 'period',
      label: period.label,
      time: `${period.start}–${period.end}`,
      cells: [0, 1, 2, 3, 4].map((dayIndex) => {
        const candidates = classes.filter((classId) => {
          const grid = demoTimetable(classId);
          const periodRow = grid.find((row) => row.kind === 'period' && row.label === period.label);
          return periodRow?.cells[dayIndex]?.subject === subject;
        });
        if (candidates.length === 0) return null;
        const classId = candidates[(dayIndex * 3 + periodIndex * 5) % candidates.length];
        return {
          subject,
          teacher,
          room: `${classId} · ${demoClassRoom(classId)}`,
        };
      }),
    });
    if (periodIndex === 1) rows.push({ kind: 'break', label: 'Recess', time: '10:35–10:55', cells: [] });
    if (periodIndex === 3) rows.push({ kind: 'break', label: 'Lunch', time: '12:40–13:25', cells: [] });
  });
  return rows;
}

/** How many lessons a teacher takes this week, per class. */
export function demoTeacherClasses(teacher: string): Array<{ classId: string; count: number }> {
  const counts = new Map<string, number>();
  for (const row of demoTeacherTimetable(teacher)) {
    if (row.kind !== 'period') continue;
    for (const cell of row.cells) {
      if (!cell) continue;
      const classId = cell.room.split(' · ')[0];
      counts.set(classId, (counts.get(classId) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([classId, count]) => ({ classId, count }))
    .sort((a, b) => b.count - a.count || a.classId.localeCompare(b.classId));
}
