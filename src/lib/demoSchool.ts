/**
 * Demo school — the DATA.
 *
 * A whole Indian school, generated deterministically from the owner's account
 * id: thirteen sections across classes 6–12 (one per class at minimum), 24
 * staff, 195 students, their parents, a fortnight of register, a clash-free
 * timetable, coursework with marks and submissions, a handful of papers, and
 * the chats a school actually has (class groups, doubts, parent–teacher, an
 * office announcement).
 *
 * WHY IT IS PURE
 * --------------
 * No React, no fetch, no `new Date()` unless the caller passes one. Everything
 * here is a function of `(ownerId, today)`, so:
 *
 *   • the same owner always gets the same school (a reload must not reshuffle
 *     the roster — a "fake" that changes on every visit teaches nothing);
 *   • the counts in `docs/DEMO_SCHOOL_DATASET.md` can be asserted in a test
 *     without a database;
 *   • the seed engine (`src/server/demoSchool.ts`) is the only part that has to
 *     be careful about the network.
 *
 * IDs are prefixed (`demo_<8 hex>_…`). That prefix IS the delete strategy: one
 * `delete … where id like 'demo_xxxx_%'` per table removes exactly one account's
 * sandbox and can never touch a real row.
 */

// Type-only: erased at build time, so this module stays dependency-free.
import type { InstituteDesignation } from './designations';
import type { ChatChannel, ChatMessage, Institution, SubjectName } from '../types';
import { buildDemoStudyData, type DemoStudyData } from './demoStudyData';

/** Monday = 1 … Sunday = 7, the convention the timetable and UI both use. */
const MON = 1;

/** Classes in the demo. Every section is 15 students. */
export interface DemoSection {
  key: string;
  name: string;
  standardClass: string;
  stream: 'general' | 'pcm' | 'pcb' | 'commerce';
  subjects: string[];
  room: string;
}

export const DEMO_PER_SECTION = 15;
export const DEMO_SCHOOL_DAYS = 15;

export const DEMO_SECTIONS: DemoSection[] = [
  // Classes 6–12, har class ka apna section. Middle school is single-section
  // (6-A, 7-A, 8-A); seniors branch into streams, which is how a real CBSE
  // school is actually laid out.
  { key: '6a', name: '6-A', standardClass: 'Class 6', stream: 'general', room: 'R-011',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science', 'Sanskrit'] },
  { key: '7a', name: '7-A', standardClass: 'Class 7', stream: 'general', room: 'R-012',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science', 'Sanskrit'] },
  { key: '8a', name: '8-A', standardClass: 'Class 8', stream: 'general', room: 'R-013',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science', 'Sanskrit'] },
  { key: '9a', name: '9-A', standardClass: 'Class 9', stream: 'general', room: 'R-101',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science'] },
  { key: '9b', name: '9-B', standardClass: 'Class 9', stream: 'general', room: 'R-102',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science'] },
  { key: '10a', name: '10-A', standardClass: 'Class 10', stream: 'general', room: 'R-201',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science'] },
  { key: '10b', name: '10-B', standardClass: 'Class 10', stream: 'general', room: 'R-202',
    subjects: ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science', 'Computer Science'] },
  { key: '11a', name: '11-A', standardClass: 'Class 11', stream: 'pcm', room: 'R-301',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Computer Science'] },
  { key: '11b', name: '11-B', standardClass: 'Class 11', stream: 'pcb', room: 'R-302',
    subjects: ['Physics', 'Chemistry', 'Biology', 'English'] },
  { key: '11c', name: '11-C', standardClass: 'Class 11', stream: 'commerce', room: 'R-303',
    subjects: ['Accountancy', 'Business Studies', 'Economics', 'English'] },
  { key: '12a', name: '12-A', standardClass: 'Class 12', stream: 'pcm', room: 'R-401',
    subjects: ['Physics', 'Chemistry', 'Mathematics', 'English', 'Computer Science'] },
  { key: '12b', name: '12-B', standardClass: 'Class 12', stream: 'pcb', room: 'R-402',
    subjects: ['Physics', 'Chemistry', 'Biology', 'English'] },
  { key: '12c', name: '12-C', standardClass: 'Class 12', stream: 'commerce', room: 'R-403',
    subjects: ['Accountancy', 'Business Studies', 'Economics', 'English'] },
];

/**
 * The demo's human titles → the six designations `profiles.institute_designation`
 * allows.
 *
 * THE BUG THIS FIXES: the demo wrote `vice_principal`, `pgt` and `tgt` straight
 * into that column, but the migration's CHECK constraint only accepts
 * `owner, teacher, director, principal, coordinator, administrator`. Postgres
 * answered 23514, the WHOLE `profiles` insert was rejected, and no persona
 * existed — so `/api/demo/persona` replied 409 and "Load demo school" looked
 * like a button that does nothing. The human title still shows: it stays on the
 * faculty roster (`designation`), which is free text inside jsonb.
 */
export const DESIGNATION_FOR_DB: Record<string, InstituteDesignation> = {
  owner: 'owner',
  director: 'director',
  principal: 'principal',
  coordinator: 'coordinator',
  administrator: 'administrator',
  vice_principal: 'principal',
  pgt: 'teacher',
  tgt: 'teacher',
  teacher: 'teacher',
};

/** The value to write to `profiles.institute_designation`, always one of six. */
export function designationForDb(raw: string | undefined): InstituteDesignation {
  const key = String(raw || '').trim().toLowerCase();
  return DESIGNATION_FOR_DB[key] ?? 'teacher';
}

/** Teaching staff, one row per person. `subjects` drives the timetable. */
export const DEMO_STAFF = [
  // The founder heads the school AND teaches English — the design's institution
  // portal is a "Director / Principal" campus, and the 'director' designation
  // carries teaching caps (T1–T3) where 'principal' carries none, so the demo
  // principal's own overview shows the "Founder Teaching Desk" card and the
  // teaching switch actually work in preview.
  { key: 'priya', name: 'Shalini Verma', role: 'institution_admin' as const, designation: 'director', subjects: ['English'], qualification: 'M.Ed, M.A. (English)' },
  { key: 'rakesh', name: 'Rakesh Menon', role: 'institution_admin' as const, designation: 'vice_principal', subjects: [] as string[], qualification: 'M.Sc (Physics), B.Ed' },
  { key: 'arun', name: 'Arun Prakash', role: 'teacher' as const, designation: 'pgt', subjects: ['Physics'], qualification: 'M.Sc (Physics)' },
  { key: 'neha', name: 'Neha Bansal', role: 'teacher' as const, designation: 'pgt', subjects: ['Physics'], qualification: 'M.Sc (Physics), B.Ed' },
  { key: 'raman', name: 'S. Ramanathan', role: 'teacher' as const, designation: 'pgt', subjects: ['Chemistry'], qualification: 'M.Sc (Chemistry)' },
  { key: 'kavita', name: 'Kavita Joshi', role: 'teacher' as const, designation: 'pgt', subjects: ['Chemistry'], qualification: 'M.Sc (Organic Chemistry)' },
  { key: 'imran', name: 'Imran Qureshi', role: 'teacher' as const, designation: 'tgt', subjects: ['Mathematics'], qualification: 'M.Sc (Mathematics)' },
  { key: 'ritu', name: 'Ritu Agarwal', role: 'teacher' as const, designation: 'pgt', subjects: ['Mathematics'], qualification: 'M.Sc (Mathematics), B.Ed' },
  { key: 'ravi', name: 'Ravi Shankar', role: 'teacher' as const, designation: 'tgt', subjects: ['Mathematics'], qualification: 'B.Sc (Mathematics), B.Ed' },
  { key: 'deb', name: 'Debashish Roy', role: 'teacher' as const, designation: 'tgt', subjects: ['Science', 'Physics'], qualification: 'M.Sc (Physics), B.Ed' },
  { key: 'pooja', name: 'Pooja Nair', role: 'teacher' as const, designation: 'tgt', subjects: ['Science'], qualification: 'M.Sc (Zoology), B.Ed' },
  { key: 'meena', name: 'Meenakshi Iyer', role: 'teacher' as const, designation: 'pgt', subjects: ['Biology'], qualification: 'M.Sc (Botany), B.Ed' },
  { key: 'ananya', name: 'Ananya Bose', role: 'teacher' as const, designation: 'tgt', subjects: ['English'], qualification: 'M.A (English), B.Ed' },
  { key: 'vikram', name: 'Vikram Shetty', role: 'teacher' as const, designation: 'pgt', subjects: ['English'], qualification: 'M.A (English)' },
  { key: 'anjali', name: 'Anjali Dutta', role: 'teacher' as const, designation: 'tgt', subjects: ['English'], qualification: 'M.A (English), B.Ed' },
  { key: 'sunita', name: 'Sunita Yadav', role: 'teacher' as const, designation: 'tgt', subjects: ['Hindi', 'Social Science'], qualification: 'M.A (Hindi), B.Ed' },
  { key: 'mohan', name: 'Mohan Lal', role: 'teacher' as const, designation: 'tgt', subjects: ['Hindi', 'Sanskrit'], qualification: 'M.A (Sanskrit), B.Ed' },
  { key: 'gita', name: 'Gita Krishnan', role: 'teacher' as const, designation: 'tgt', subjects: ['Sanskrit'], qualification: 'M.A (Sanskrit)' },
  { key: 'sneha', name: 'Sneha Pillai', role: 'teacher' as const, designation: 'tgt', subjects: ['Social Science'], qualification: 'M.A (History), B.Ed' },
  { key: 'karan', name: 'Karan Malhotra', role: 'teacher' as const, designation: 'pgt', subjects: ['Computer Science'], qualification: 'MCA' },
  { key: 'tarun', name: 'Tarun Bhatt', role: 'teacher' as const, designation: 'tgt', subjects: ['Computer Science'], qualification: 'B.Tech (CSE)' },
  { key: 'sanjay', name: 'Sanjay Gupta', role: 'teacher' as const, designation: 'pgt', subjects: ['Accountancy'], qualification: 'M.Com, CA (Inter)' },
  { key: 'farah', name: 'Farah Khan', role: 'teacher' as const, designation: 'pgt', subjects: ['Business Studies', 'Economics'], qualification: 'MBA' },
  { key: 'alok', name: 'Alok Banerjee', role: 'teacher' as const, designation: 'pgt', subjects: ['Economics'], qualification: 'M.A (Economics)' },
];

const FIRST_NAMES_M = [
  'Aarav', 'Vivaan', 'Aditya', 'Kabir', 'Reyansh', 'Arjun', 'Ishaan', 'Rudra', 'Dev', 'Krishna',
  'Ayaan', 'Atharv', 'Vihaan', 'Rohan', 'Siddharth', 'Nikhil', 'Manav', 'Rahul', 'Yash', 'Harsh',
  'Ankit', 'Sahil', 'Tanmay', 'Pranav', 'Om', 'Veer', 'Dhruv', 'Kunal', 'Aryan', 'Shivansh',
];
const FIRST_NAMES_F = [
  'Ananya', 'Diya', 'Aadhya', 'Saanvi', 'Pari', 'Anika', 'Myra', 'Ira', 'Riya', 'Kiara',
  'Sara', 'Aarohi', 'Navya', 'Meera', 'Ishita', 'Pihu', 'Anvi', 'Tara', 'Nitya', 'Saanvi',
  'Trisha', 'Riya', 'Kavya', 'Naina', 'Sneha', 'Aditi', 'Shreya', 'Vani', 'Mahi', 'Dhriti',
];
const SURNAMES = [
  'Sharma', 'Verma', 'Gupta', 'Nair', 'Iyer', 'Menon', 'Reddy', 'Rao', 'Kulkarni', 'Joshi',
  'Patel', 'Mehta', 'Shah', 'Desai', 'Chatterjee', 'Banerjee', 'Mukherjee', 'Bose', 'Das', 'Ghosh',
  'Singh', 'Kaur', 'Khan', 'Ansari', 'Sheikh', 'Pillai', 'Naidu', 'Chowdhury', 'Mishra', 'Tiwari',
  'Yadav', 'Sahu', 'Panda', 'Behera', 'Kapoor', 'Malhotra', 'Bhatia', 'Sethi', 'Agarwal', 'Bansal',
];

export const DEMO_CHAT_SCRIPTS = {
  homework: [
    'Kal ka homework — Science chapter 4 ke questions 1 se 6. Copy me likhna hai.',
    'Sir, Q5 me diagram banana zaroori hai?',
    'Haan, ray diagram ke saath likhna.',
    'Ok sir, kal tak jama kar dunga.',
  ],
  datesheet: [
    'Half-yearly datesheet aa gayi hai. 18 tarikh se shuru — timetable notice board par hai.',
    'Sir, practical kab honge?',
    'Practical 12 tarikh se, lab me class-wise.',
    'Thank you sir, batane ke liye.',
  ],
  ptm: [
    'PTM is Saturday, 10 AM se 1 PM. Aap dono aana.',
    'Ji sir, hum 11 baje aa jayenge.',
  ],
  doubt: [
    'Sir, Physics me Q14 me image virtual kyun hai? Convex lens hai na?',
    'Convex lens me jab object focal length ke andar ho to image virtual, erect aur magnified banti hai. Q14 me object f ke andar hai — isliye virtual.',
    'Matlab 1/v negative aayega?',
    'Haan — negative distance hi virtual image ka signal hai.',
    'Samajh gaya sir, thank you!',
  ],
  doubtClosed: [
    'Ma’am, Maths me integration by parts ka question samajh nahi aaya.',
    'ILATE rule lagao — inverse, log, algebraic, trig, exponential. Priority order me pehla function u maano.',
    'Ok ma’am, ab try karta hoon.',
    'Kaam ho gaya?',
    'Haan ma’am, solve ho gaya.',
  ],
  parentTeacher: [
    'Namaste, Deepti ki attendance December me kam thi — teen din absent the.',
    'Ji sir, thoda viral fever tha. Ab bilkul theek hai.',
    'Theek hai, main register me note kar leta hoon. Homework ka status bhi thik hai.',
    'Thank you sir, dhyan rakhenge.',
  ],
  parentMaths: [
    'Namaste, Maths me half-yearly ke baad integration thoda kamzor dikh raha hai.',
    'Ji sir, ghar par practice karwa rahe hain. Kaunsa chapter zyada karna chahiye?',
    'Integrals ke basics pahle, phir application of derivatives. Main extra sheet bhej raha hoon.',
    'Thank you sir — sheet mil gayi, aaj hi shuru karwa dete hain.',
  ],
  principal: [
    'Sabhi parents ko suchit kiya jaata hai: winter break 24 December se 2 January tak.',
    'Second term fees ki last date 15 December hai. School office me ya online.',
    'Annual day audition Friday 2 pm, auditorium me.',
  ],
  /**
   * One thread per subject teacher.
   *
   * The plan asks for five subject DMs so the student's message list shows the
   * whole faculty they actually study with — not one Physics thread and silence.
   * Each script is a real doubt that gets answered, because a channel with only
   * "hello" teaches nothing about how the messenger works.
   */
  doubtChemistry: [
    'Sir, Electrochemistry me Nernst equation ka sign kaise decide karein?',
    'Reduction potential ke liye likho to E = E° − (0.0591/n) log Q. Q me products upar, reactants neeche.',
    'Agar cell ka E positive aaye to reaction spontaneous hai?',
    'Haan — positive E matlab ΔG negative, aur reaction khud chalega.',
    'Clear hai sir, ab numericals solve karta hoon.',
  ],
  doubtComputer: [
    'Ma’am, SQL me GROUP BY ke saath WHERE chalega?',
    'Nahi — WHERE grouping se PEHLE filter karta hai. Group ke baad HAVING lagao.',
    'To phir dono ek saath likh sakte hain?',
    'Haan: WHERE condition GROUP BY column HAVING condition. Board me isi order ke marks hain.',
    'Samajh gayi ma’am, thanks.',
  ],
  doubtEnglish: [
    'Ma’am, notice writing me word limit kitna hai?',
    '50 words, box ke andar. Heading, date, salutation, body aur signature — chaar cheezein zaroori hain.',
    'Date format kya rahega?',
    '5 December 2026 — poora likhna hai, 5/12/26 nahi.',
    'Theek hai ma’am.',
  ],
  parentSibling: [
    'Namaste, Class 8 ke half-yearly me Science thoda kam aaya hai — 68%. Kya karein?',
    'Ji, concepts clear hain, par diagram labelling me marks kat rahe hain. Main worksheet bhej deta hoon.',
    'Ghar par roz 20 minute likhwa denge.',
    'Bilkul — hafte me ek baar main check kar lunga. Aur haan, Maths me bahut accha kar raha hai.',
  ],
  parentScience: [
    'Sir, bete ko Science ka practical file poochna tha — kab tak jama karni hai?',
    'Agle somvar tak. 12 experiments likhne hain, format library me upload hai.',
    'Uska handwriting thoda slow hai, extra ek din mil sakta hai?',
    'Ji, ek din aur de dete hain — Tuesday tak. Par observation table khud likhni chahiye.',
  ],
  doubtMathsAlgebra: [
    'Sir, matrices me inverse nikalte waqt adjoint pehle ya determinant?',
    'Pehle determinant — agar |A| = 0 hai to inverse exist hi nahi karta, adjoint nikalna waste hai.',
    'Aur 2×2 me shortcut hai?',
    'Haan: diagonal swap, off-diagonal ka sign badlo, poora 1/|A| se multiply. 3×3 me cofactors hi lagao.',
    'Ab clear hai sir.',
  ],
} as const;

/* -------------------------------------------------------------------------- */
/* Deterministic randomness                                                    */
/* -------------------------------------------------------------------------- */

/** FNV-1a — a stable 32-bit hash, so the same owner always gets the same school. */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — small, fast, and reproducible across engines. */
export function prng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* -------------------------------------------------------------------------- */
/* Shapes                                                                      */
/* -------------------------------------------------------------------------- */

export interface DemoPersona {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'parent' | 'institution_admin';
  accountType: 'institution';
  schoolConnectId: string;
  institutionId: string;
  institutionName: string;
  avatar: string;
  targetExam?: string;
  standardClass?: string;
  bio?: string;
  qualifications?: string;
  linkedChildIds?: string[];
  instituteDesignation?: string;
  notificationPrefs?: Record<string, boolean>;
  createdAt: string;
}

export interface DemoBuiltSchool {
  datasetId: string;
  prefix: string;
  institutionCode: string;
  institutionName: string;
  schoolName: string;
  today: string;
  profiles: DemoPersona[];
  institution: Record<string, unknown>;
  attendance: Record<string, unknown>[];
  assignments: Record<string, unknown>[];
  marks: Record<string, unknown>[];
  submissions: Record<string, unknown>[];
  timetable: Record<string, unknown>[];
  tests: Record<string, unknown>[];
  attempts: Record<string, unknown>[];
  channels: Record<string, unknown>[];
  messages: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  /**
   * The learner's half of the demo (tests, attempts, syllabus, bookmarks,
   * goals, flashcards, sessions, friends, groups, forum, store). Typed, in the
   * app's own camelCase shape, because AppContext/StudyContext render it
   * directly — the campus rows above stay snake_case for the classroom
   * services.
   */
  study: DemoStudyData;
  /** The chat rows in the app's shape, ready for `setChannels`/`setChatMessages`. */
  appChannels: ChatChannel[];
  /** The campus record in the app's `Institution` shape (camelCase, with the
      teacher roster Sidebar/console read). */
  appInstitution: Institution;
  appChatMessages: Record<string, ChatMessage[]>;
  personas: { admin: DemoPersona; teacher: DemoPersona; student: DemoPersona; parent: DemoPersona };
  counts: Record<string, number>;
}

/* -------------------------------------------------------------------------- */
/* Date helpers (pure — the caller says what "today" is)                       */
/* -------------------------------------------------------------------------- */

const iso = (date: Date): string => date.toISOString().slice(0, 10);

/** `count` dates ending at `today`, newest first, Sundays removed. */
export function recentSchoolDays(today: string, count: number): string[] {
  const base = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(base) || count <= 0) return [];
  const days: string[] = [];
  for (let offset = 0; days.length < count && offset < count * 2 + 30; offset += 1) {
    const date = new Date(base - offset * 86_400_000);
    if (date.getUTCDay() === 0) continue; // Sunday
    days.push(iso(date));
  }
  return days;
}

/* -------------------------------------------------------------------------- */
/* The builder                                                                 */
/* -------------------------------------------------------------------------- */

export interface BuildOptions {
  /** The REAL account uid. Sets the seed and the id prefix. */
  ownerId: string;
  /** `<their school> (Demo)` or a fixed fallback. */
  schoolName?: string;
  /** `YYYY-MM-DD` in the school's timezone. */
  today: string;
}

export function buildDemoSchool({ ownerId, schoolName, today }: BuildOptions): DemoBuiltSchool {
  const hex = hashSeed(ownerId).toString(16).padStart(8, '0');
  const prefix = `demo_${hex}`;
  const id = (suffix: string) => `${prefix}_${suffix}`;
  const random = prng(hashSeed(`${ownerId}:school`));
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length) % list.length];

  const institutionCode = `DEMO-${hex.slice(0, 6).toUpperCase()}`;

  /**
   * School-Connect codes that pass the REAL format check.
   *
   * `profiles_052:school_connect_id_format` accepts only
   * `^SC-(STU|PAR|TCH|INS)-([0-9]{4}|[0-9]{6}|[0-9]{8})$` — no letters. The demo
   * used to build `SC-STU-A1B901`, `SC-TCH-…`, `SC-ADM-…`, which is what finally
   * killed the demo when it was still seeded into Postgres (23514,
   * "violates check constraint profiles_school_connect_id_format").
   *
   * The demo is local now and this column never reaches a database, but the app
   * still validity-checks codes in the UI (`src/lib/validate.ts`) and a future
   * export/import would hit the same wall. So the codes are generated in the real
   * format: a stable 8-digit number derived from the owner id, plus a counter.
   */
  let scCounter = 0;
  const nextNumericCode = (): string => {
    scCounter += 1;
    const n = ((hashSeed(`${ownerId}:sc`) + scCounter * 7919) % 90_000_000) + 10_000_000;
    return String(n);
  };
  const finalSchoolName = (schoolName || '').trim() || 'Sunrise Public School (Demo)';
  const datasetId = id('dataset');
  const createdAt = new Date(Date.parse(`${today}T04:00:00Z`)).toISOString();

  /* — Staff ---------------------------------------------------------------- */
  const profiles: DemoPersona[] = [];
  const staffIds = new Map<string, string>(); // staff key -> profile id
  const staffScIds = new Map<string, string>();
  const staffBySubject = new Map<string, string[]>();

  DEMO_STAFF.forEach((person, index) => {
    const profileId = id(`staff_${person.key}`);
    // TCH for every staff member: `ADM` is not an accepted prefix.
    const scId = `SC-TCH-${nextNumericCode()}`;
    staffIds.set(person.key, profileId);
    staffScIds.set(person.key, scId);
    for (const subject of person.subjects) {
      const list = staffBySubject.get(subject) || [];
      list.push(person.key);
      staffBySubject.set(subject, list);
    }
    profiles.push({
      id: profileId,
      name: person.name,
      email: `${person.key}.${hex.slice(0, 4)}@demo.schoolconnect.in`,
      role: person.role,
      accountType: 'institution',
      schoolConnectId: scId,
      institutionId: institutionCode,
      institutionName: finalSchoolName,
      avatar: '',
      targetExam: 'CBSE',
      bio: `${person.qualification} · ${finalSchoolName}`,
      qualifications: person.qualification,
      instituteDesignation: designationForDb(person.designation),
      createdAt,
    });
  });

  const adminKey = 'priya';
  const adminProfile = profiles.find((row) => row.id === staffIds.get(adminKey))!;

  /* — Students ------------------------------------------------------------- */
  interface StudentSeed {
    key: string;
    profile: DemoPersona;
    section: DemoSection;
    ability: number; // 0…1, drives marks and attendance
  }
  const students: StudentSeed[] = [];
  DEMO_SECTIONS.forEach((section) => {
    for (let index = 0; index < DEMO_PER_SECTION; index += 1) {
      const female = random() < 0.48;
      const first = female ? pick(FIRST_NAMES_F) : pick(FIRST_NAMES_M);
      const last = pick(SURNAMES);
      const name = `${first} ${last}`;
      const key = `${section.key}_${index + 1}`;
      const profileId = id(`stu_${key}`);
      const scId = `SC-STU-${nextNumericCode()}`;
      // A spread of abilities, so the gradebook is not 150 identical rows.
      const ability = 0.35 + random() * 0.6;
      const profile: DemoPersona = {
        id: profileId,
        name,
        email: `stu.${key}.${hex.slice(0, 4)}@demo.schoolconnect.in`,
        role: 'student',
        accountType: 'institution',
        schoolConnectId: scId,
        institutionId: institutionCode,
        institutionName: finalSchoolName,
        avatar: '',
        targetExam: section.stream === 'pcm' ? 'JEE Main' : section.stream === 'pcb' ? 'NEET' : 'CBSE',
        standardClass: section.standardClass,
        linkedChildIds: [],
        createdAt,
      };
      students.push({ key, profile, section, ability });
      profiles.push(profile);
    }
  });

  /* — Parents -------------------------------------------------------------- */
  // 100 parents for 150 students: every third student shares a parent with the
  // next one, so "two children" is a real, tested case rather than a claim.
  const parents: DemoPersona[] = [];
  const parentOf = new Map<string, string>(); // student scId -> parent scId
  for (let index = 0; index < students.length; index += 1) {
    const student = students[index];
    const sibling = index % 3 === 0 && students[index + 1] ? students[index + 1] : null;
    const surname = student.profile.name.split(' ').slice(-1)[0];
    const parentFirst = random() < 0.5 ? pick(FIRST_NAMES_F) : pick(FIRST_NAMES_M);
    const parentId = id(`par_${student.key}`);
    // `student.key` is `11a_1`; underscores are not allowed in a School-Connect
    // ID, so strip them before building the parent's.
    const scId = `SC-PAR-${nextNumericCode()}`;
    const children = [student.profile.schoolConnectId, ...(sibling ? [sibling.profile.schoolConnectId] : [])];
    const parent: DemoPersona = {
      id: parentId,
      name: `${parentFirst} ${surname}`,
      email: `par.${student.key}.${hex.slice(0, 4)}@demo.schoolconnect.in`,
      role: 'parent',
      accountType: 'institution',
      schoolConnectId: scId,
      institutionId: institutionCode,
      institutionName: finalSchoolName,
      avatar: '',
      linkedChildIds: children,
      notificationPrefs: { push: true, email: true, weeklyReport: true, doubts: true },
      createdAt,
    };
    parents.push(parent);
    profiles.push(parent);
    for (const child of children) parentOf.set(child, scId);
    if (sibling) index += 1; // consumed as this parent's second child
  }

  /* — The four personas a demo switcher offers ----------------------------- */
  const principal = adminProfile;
  const teacherPersona = profiles.find((row) => row.id === staffIds.get('arun'))!;
  const studentPersona = students.find((row) => row.section.key === '11a')!.profile;
  const parentPersona = parents.find((row) => (row.linkedChildIds || []).includes(studentPersona.schoolConnectId))!;
  // Guarantee the student we hand out has a parent, whatever the sibling maths did.
  const demoParent =
    parentPersona ||
    parents.find((row) => row.linkedChildIds?.includes(studentPersona.schoolConnectId)) ||
    parents[0];

  /**
   * The parent lens shows TWO children: the Student-lens persona (Class 11-A) and
   * a second child in Class 8-A who exists only so the parent has somebody else
   * to switch to. The generator binds both to the same parent record; without this
   * the "switch child" control had one option and the second report card was
   * empty. A Class-8 child is chosen whose current parent already has two
   * children, so moving them here never leaves another parent childless.
   */
  const demoChildIds = (Array.isArray(demoParent.linkedChildIds) ? demoParent.linkedChildIds : [])
    .filter((sc) => sc !== studentPersona.schoolConnectId);
  const siblingCandidates = students
    .filter((row) => row.section.key === '8a')
    .map((row) => ({
      row,
      parent: parents.find((p) => (p.linkedChildIds || []).includes(row.profile.schoolConnectId)),
    }))
    .filter((entry) => entry.parent && entry.parent.id !== demoParent.id);
  const siblingEntry =
    siblingCandidates.find((entry) => (entry.parent?.linkedChildIds || []).length >= 2) ||
    siblingCandidates.find(() => demoChildIds.length > 0) ||
    siblingCandidates[0];
  const siblingSeed = siblingEntry?.row || students.find((row) => row.section.key === '8a') || students[0];
  const siblingPersona = siblingSeed.profile;
  const siblingSection = siblingSeed.section;
  if (siblingEntry?.parent) {
    siblingEntry.parent.linkedChildIds = [
      ...(siblingEntry.parent.linkedChildIds || []).filter((sc) => sc !== siblingPersona.schoolConnectId),
      ...demoChildIds,
    ];
  }
  demoParent.linkedChildIds = [studentPersona.schoolConnectId, siblingPersona.schoolConnectId];

  /* — Batches (institution_profile.batches) -------------------------------- */
  const batches = DEMO_SECTIONS.map((section, sectionIndex) => {
    // The class teacher is a real teacher of one of this section's subjects,
    // rotated per section so the same person is not in charge of everything.
    const eligible = section.subjects
      .map((subject) => staffBySubject.get(subject) || [])
      .flat()
      .filter(Boolean);
    // 11-A is pinned to the demo TEACHER persona (Arun, Physics): the teaching
    // desk resolves its batches from `batches[].teacherId`, so without this the
    // teacher lens would open onto an empty desk while the timetable said he
    // teaches that class.
    // 11-A, 11-B and 12-A belong to Arun (Physics). The teacher lens shows one
    // desk — the gradebook, attendance and planner need more than a single class
    // to be worth opening, and all three sections are PCM/PCB where he teaches.
    const classTeacherKey =
      ['11a', '11b', '12a'].includes(section.key)
        ? 'arun'
        : eligible[sectionIndex % Math.max(1, eligible.length)] || 'ananya';
    const classTeacher = DEMO_STAFF.find((person) => person.key === classTeacherKey) || DEMO_STAFF[2];
    return {
      id: id(`b_${section.key}`),
      name: section.name,
      targetExam: section.stream === 'pcm' ? 'CBSE · JEE' : section.stream === 'pcb' ? 'CBSE · NEET' : 'CBSE',
      standardClass: section.standardClass,
      teacherId: staffScIds.get(classTeacher.key) || '',
      teacherName: classTeacher.name,
      studentCount: DEMO_PER_SECTION,
      totalSeats: 30,
      schedule: 'Mon–Sat · 8:00 AM – 2:10 PM',
      fees: section.stream === 'commerce' ? '₹4,200 / month' : '₹4,800 / month',
      room: section.room,
      // Papers are declared below with `batch_ids`; `assignedTests` mirrors
      // them onto the batch so roster cards ("Assigned CBT Papers", the
      // "Papers" fact, "Next 7 days") see the link from either direction.
      assignedTests: [] as string[],
    };
  });

  // FIELD NAMES ARE THE CONTRACT. `EnrolledStudent`/`EnrolledTeacher` are read by
  // `buildRoster` and `facultyRosterWithOwner`, which look for `enrolledAt`,
  // `teacherName`, `qualifications`, `experience`, `avatar` and `addedAt`. The
  // demo used to write `name`/`qualification`/`joinedAt` instead, so the Faculty
  // tab listed teachers with a BLANK name and "Details pending" beside them.
  // The aliases are kept so older readers (and any stored row) still resolve.
  const enrolledStudents = students.map((student, index) => ({
    studentId: student.profile.schoolConnectId,
    studentName: student.profile.name,
    batchId: id(`b_${student.section.key}`),
    batchName: student.section.name,
    rollNo: String((index % DEMO_PER_SECTION) + 1),
    enrolledAt: createdAt,
    joinedAt: createdAt,
    avatar: student.profile.avatar || '',
    guardianName: parents.find((row) => row.linkedChildIds?.includes(student.profile.schoolConnectId))?.name || '',
  }));

  const enrolledTeachers = DEMO_STAFF.filter((person) => person.role === 'teacher').map((person) => ({
    teacherId: staffScIds.get(person.key) || '',
    teacherName: person.name,
    name: person.name,
    subject: person.subjects[0] || 'Faculty',
    subjects: person.subjects,
    qualifications: person.qualification,
    qualification: person.qualification,
    experience: '—',
    avatar: '',
    addedAt: createdAt,
    joinedAt: createdAt,
    designation: person.designation,
    batches: DEMO_SECTIONS.filter((section) => section.subjects.some((subject) => person.subjects.includes(subject)))
      .map((section) => id(`b_${section.key}`)),
  }));

  /* — Register ------------------------------------------------------------- */
  const days = recentSchoolDays(today, DEMO_SCHOOL_DAYS);
  const attendance: Record<string, unknown>[] = [];
  // Each student has a fixed persona: ~96% (topper), ~89% (normal), ~74%
  // (irregular). A school where everyone is 100% teaches nothing.
  const studentRate = (ability: number) => (ability > 0.8 ? 0.965 : ability > 0.55 ? 0.9 : 0.76);
  for (const student of students) {
    const rate = studentRate(student.ability);
    // Two irregular learners per section (roll 5 and roll 10), absent on a
    // fixed pair of days. The register was so well-behaved that no student
    // ever crossed the design's "Missed Classes Alert (<75%)" line, so the
    // alert card had nothing true to show. These two land around 60% monthly
    // with two classes missed, and the real alert card and the office's
    // "Repeated absence" follow-ups both pick them up.
    const rollNo = Number(student.key.split('_').at(-1));
    const isIrregular = rollNo === 5 || rollNo === 10;
    days.forEach((date, dayIndex) => {
      const draw = random();
      const irregularAbsent = isIrregular && (dayIndex === 3 || dayIndex === 5);
      if (irregularAbsent) {
        attendance.push({
          id: id(`att_${student.key}_${date.replace(/-/g, '')}`),
          teacher_id: staffScIds.get('arun'),
          batch_id: id(`b_${student.section.key}`),
          student_id: student.profile.schoolConnectId,
          class_date: date,
          status: 'absent',
        });
        return;
      }
      // The last three days are COMPLETE — every child has a row, so no batch
      // opens on an unmarked register — but not perfect: the same draw decides
      // present / late / absent. Marking those three days all-present made the
      // office dashboard read "100%, 0 absent, 0 late" for the one day the demo
      // opens on, which is the least believable number in the school.
      if (dayIndex <= 2) {
        // Make today's demo register visibly mixed on every load. Student A
        // arrives present, the parent-only sibling is late, and every section
        // has at least one present + one late learner on the latest date. The
        // remaining statuses still follow the deterministic attendance draw.
        const rollNumber = Number(student.key.split('_').at(-1));
        const seededTodayStatus = dayIndex === 0
          ? student.profile.id === siblingPersona.id
            ? 'late'
            : student.profile.id === studentPersona.id || rollNumber === 1
              ? 'present'
              : rollNumber === 2
                ? 'late'
                : null
          : null;
        attendance.push({
          id: id(`att_${student.key}_${date.replace(/-/g, '')}`),
          teacher_id: staffScIds.get(DEMO_STAFF[2 + (student.key.length % 10)].key) || staffScIds.get('arun'),
          batch_id: id(`b_${student.section.key}`),
          student_id: student.profile.schoolConnectId,
          class_date: date,
          status: seededTodayStatus || (draw > rate + 0.075 ? 'absent' : draw > rate ? 'late' : 'present'),
        });
        return;
      }
      if (draw > rate) {
        attendance.push({
          id: id(`att_${student.key}_${date.replace(/-/g, '')}`),
          teacher_id: staffScIds.get(DEMO_STAFF[2 + (student.key.length % 10)].key) || staffScIds.get('arun'),
          batch_id: id(`b_${student.section.key}`),
          student_id: student.profile.schoolConnectId,
          class_date: date,
          status: draw > rate + 0.055 ? 'absent' : 'late',
        });
        return;
      }
      attendance.push({
        id: id(`att_${student.key}_${date.replace(/-/g, '')}`),
        teacher_id: staffScIds.get('arun'),
        batch_id: id(`b_${student.section.key}`),
        student_id: student.profile.schoolConnectId,
        class_date: date,
        status: 'present',
      });
    });
  }

  /* — Timetable ------------------------------------------------------------ */
  // 34 periods a week per section (Mon–Fri: 6, Sat: 4).
  //
  // Built by GREEDY FILL, one (day, period) at a time: every section claims a
  // subject whose teachers are all still free in that period, choosing the
  // subject it has had least often so far. With 22 teachers and 13 sections
  // that always finds an assignment — and the assertion at the end proves it,
  // so a future change that makes it impossible fails loudly instead of
  // shipping a timetable where one teacher stands in two rooms at once.
  const timetable: Record<string, unknown>[] = [];
  const PERIODS = [
    { no: 1, start: '08:00', end: '08:45' },
    { no: 2, start: '08:45', end: '09:30' },
    { no: 3, start: '09:50', end: '10:35' },
    { no: 4, start: '10:35', end: '11:20' },
    { no: 5, start: '11:40', end: '12:25' },
    { no: 6, start: '12:25', end: '13:10' },
  ];
  const teacherLoad = new Map<string, number>(); // teacherKey -> periods a week
  const taughtCount = new Map<string, number>(); // `${sectionKey}|${subject}` -> count
  const lastTaught = new Map<string, number>(); // `${sectionKey}|${subject}` -> period ordinal
  let periodOrdinal = 0;

  for (let day = MON; day <= 6; day += 1) {
    for (const period of PERIODS) {
      // Saturday is a half day in most Indian schools.
      if (day === 6 && period.no > 4) continue;
      periodOrdinal += 1;
      const freeTeacher = new Set(DEMO_STAFF.filter((person) => person.role === 'teacher').map((p) => p.key));
      // Rotate the order sections claim in, so the same section is not always
      // first pick (which would give it every teacher it wants).
      const order = DEMO_SECTIONS.map((_, index) => (index + periodOrdinal) % DEMO_SECTIONS.length);
      for (const offset of order) {
        const section = DEMO_SECTIONS[offset];
        const candidates = section.subjects
          .map((subject) => ({
            subject,
            teachers: (staffBySubject.get(subject) || []).filter((key) => freeTeacher.has(key)),
            taught: taughtCount.get(`${section.key}|${subject}`) || 0,
            last: lastTaught.get(`${section.key}|${subject}`) || 0,
          }))
          .filter((entry) => entry.teachers.length > 0)
          // Fewest times taught first; then the subject left longest; then the
          // subject with the most spare teachers (keeps rare subjects alive).
          .sort((a, b) =>
            a.taught - b.taught
            || a.last - b.last
            || b.teachers.length - a.teachers.length
            || a.subject.localeCompare(b.subject)
          );
        const chosen = candidates[0];
        if (!chosen) continue; // no free teacher for any subject this period
        // The teacher is the one with the lightest load, so work is spread.
        const teacherKey = chosen.teachers
          .slice()
          .sort((a, b) => (teacherLoad.get(a) || 0) - (teacherLoad.get(b) || 0))[0];
        freeTeacher.delete(teacherKey);
        teacherLoad.set(teacherKey, (teacherLoad.get(teacherKey) || 0) + 1);
        taughtCount.set(`${section.key}|${chosen.subject}`, chosen.taught + 1);
        lastTaught.set(`${section.key}|${chosen.subject}`, periodOrdinal);
        const teacher = DEMO_STAFF.find((person) => person.key === teacherKey)!;
        timetable.push({
          id: id(`tt_${section.key}_${day}_${period.no}`),
          institution_id: institutionCode,
          batch_id: id(`b_${section.key}`),
          day_of_week: day,
          period_no: period.no,
          subject: chosen.subject,
          teacher_id: staffScIds.get(teacherKey) || '',
          teacher_name: teacher.name,
          room: section.room,
          start_time: period.start,
          end_time: period.end,
        });
      }
    }
  }

  /* — Coursework ----------------------------------------------------------- */
  const assignmentTitles: Record<string, string[]> = {
    Physics: ['Ray diagrams worksheet', 'Laws of motion — numericals set 2', 'Current electricity revision sheet'],
    Chemistry: ['Balancing equations practice', 'Periodic trends worksheet', 'Mole concept problems'],
    Mathematics: ['Integration practice set 3', 'Trigonometric identities sheet', 'Coordinate geometry — 20 sums'],
    Biology: ['Human digestive system diagram', 'Cell structure worksheet', 'Genetics pedigree problems'],
    English: ['Letter to the editor — draft', 'Reading comprehension set 4', 'Debate script: technology in schools'],
    Hindi: ['निबंध — विज्ञान और समाज', 'अपठित गद्यांश अभ्यास'],
    'Social Science': ['Map work — rivers of India', 'Civics: fundamental rights notes'],
    'Computer Science': ['Python loops — 10 programs', 'SQL queries worksheet'],
    Accountancy: ['Trial balance practice', 'Depreciation — practical problems'],
    'Business Studies': ['Forms of business organisation — notes', 'Case study: marketing mix'],
    Economics: ['Demand and supply graphs', 'National income numericals'],
    Science: ['Separation techniques worksheet', 'Plant tissues diagram'],
  };
  const RUBRIC = [
    { id: 'r1', label: 'Correct working', maxMarks: 5 },
    { id: 'r2', label: 'Diagram / presentation', maxMarks: 3 },
    { id: 'r3', label: 'Neatness', maxMarks: 1 },
    { id: 'r4', label: 'Submitted on time', maxMarks: 1 },
  ];

  // Middle school gets age-appropriate work — a Class 6 child is not doing
  // integration by parts, and a demo that says so is a demo nobody trusts.
  const juniorTitles: Record<string, string[]> = {
    Mathematics: ['Fractions worksheet — 20 sums', 'LCM and HCF practice', 'Integers: word problems'],
    Science: ['Plant parts — labelled diagram', 'Separation of substances worksheet', 'Motion and measurement sums'],
    English: ['Paragraph writing: my school', 'Comprehension passage 3', 'Articles and prepositions drill'],
    Hindi: ['अनुच्छेद लेखन — मेरा विद्यालय', 'संज्ञा और सर्वनाम अभ्यास', 'अपठित गद्यांश'],
    'Social Science': ['Map work — Indian states', 'Our environment — questions', 'Mughal empire timeline'],
    'Computer Science': ['Scratch — moving sprite', 'MS Word formatting task', 'Input and output devices'],
    Sanskrit: ['शब्दार्थ लेखन', 'सन्धि अभ्यास', 'गद्यांश अनुवाद'],
  };
  const assignments: Record<string, unknown>[] = [];
  const marks: Record<string, unknown>[] = [];
  const submissions: Record<string, unknown>[] = [];

  DEMO_SECTIONS.forEach((section) => {
    const teacherForSection = DEMO_STAFF.find((person) =>
      person.role === 'teacher' && section.subjects.some((subject) => person.subjects.includes(subject))
    )!;
    const subject = section.subjects[Math.floor(random() * section.subjects.length)];
    /**
     * Six pieces of work for the three sections Arun owns (18 on his desk) and
     * four for everybody else. The teacher's assignment board needs a week of
     * real coursework — four items left it looking like a single lesson.
     * Index 0 is still open, the rest are in the past: graded, late, or missed.
     */
    const perSection = ['11a', '11b', '12a'].includes(section.key) ? 6 : 4;
    for (let index = 0; index < perSection; index += 1) {
      const junior = ['Class 6', 'Class 7', 'Class 8'].includes(section.standardClass);
      const titles =
        (junior ? juniorTitles[subject] : assignmentTitles[subject]) || assignmentTitles.Science;
      const title = titles[index % titles.length];
      const setOn = days[Math.min(days.length - 1, 2 + index * 3)];
      const dueDate = iso(new Date(Date.parse(`${setOn}T00:00:00Z`) + (index === 0 ? 4 : 6) * 86_400_000));
      const assignmentId = id(`as_${section.key}_${index + 1}`);
      assignments.push({
        id: assignmentId,
        teacher_id: staffScIds.get(teacherForSection.key) || '',
        batch_id: id(`b_${section.key}`),
        title,
        subject,
        type: index === 3 ? 'Test' : 'Homework',
        set_on: setOn,
        instructions:
          index === 0
            ? 'Sabhi questions copy me likhna hai. Diagram pencil se banayein.'
            : 'NCERT ke examples ke pattern par solve karein.',
        due_date: dueDate,
        criteria: RUBRIC,
        created_at: new Date(Date.parse(`${setOn}T05:00:00Z`)).toISOString(),
      });

      for (const student of students.filter((row) => row.section.key === section.key)) {
        const roll = random();
        const isOpen = index === 0;
        // Newest piece: mostly pending. Older pieces: graded, with a few
        // late submissions and a couple of ungraded ones — the states the
        // gradebook has to be able to show.
        if (isOpen && roll > 0.25) continue;
        if (!isOpen && roll > 0.86) {
          marks.push({
            id: id(`mk_${section.key}_${index + 1}_${student.key}`),
            assignment_id: assignmentId,
            student_id: student.profile.schoolConnectId,
            status: 'submitted',
            marks: null,
            feedback: '',
          });
          continue;
        }
        const submitted = roll < 0.8;
        if (submitted) {
          submissions.push({
            id: id(`sub_${section.key}_${index + 1}_${student.key}`),
            assignment_id: assignmentId,
            institution_id: institutionCode,
            batch_id: id(`b_${section.key}`),
            student_id: student.profile.schoolConnectId,
            note: random() > 0.6 ? 'Copy me solve karke jama kiya hai.' : '',
            file_path: '',
            file_name: '',
            file_size: 0,
            submitted_at: new Date(Date.parse(`${setOn}T09:30:00Z`) + index * 3_600_000).toISOString(),
          });
        }
        const graded = !isOpen && submitted;
        marks.push({
          id: id(`mk_${section.key}_${index + 1}_${student.key}`),
          assignment_id: assignmentId,
          student_id: student.profile.schoolConnectId,
          status: graded ? 'graded' : submitted ? 'submitted' : 'pending',
          marks: graded ? Math.round(student.ability * 9 + random() * 2 - 1) : null,
          feedback: graded
            ? random() > 0.5
              ? 'Achha kaam. Working clear hai.'
              : 'Diagram thoda bada karo, baaki theek hai.'
            : '',
        });
      }
    }
  });

  /* — Tests and attempts --------------------------------------------------- */
  const tests: Record<string, unknown>[] = [];
  const attempts: Record<string, unknown>[] = [];
  // Every paper's subject must exist in the demo question bank
  // (`demoStudyData` seeds Physics / Chemistry / Mathematics). A paper whose
  // subject had no questions was still published, so Start opened the CBT
  // engine on an EMPTY paper with a "run migration 013" message — a dead end
  // in the middle of the demo.
  const paperSpecs = [
    { title: 'Unit Test 2 — Physics', subject: 'Physics', marks: 40, minutes: 60, cls: 'Class 11', key: '11a' },
    { title: 'Half-Yearly Examination — Mathematics', subject: 'Mathematics', marks: 80, minutes: 180, cls: 'Class 10', key: '10a' },
    { title: 'Pre-Board 1 — Chemistry', subject: 'Chemistry', marks: 70, minutes: 180, cls: 'Class 12', key: '12a' },
    { title: 'JEE Main Mock 3', subject: 'All', marks: 300, minutes: 180, cls: 'Class 12', key: '12a' },
    { title: 'NEET Mock 2 — Full Syllabus', subject: 'All', marks: 180, minutes: 120, cls: 'Class 12', key: '12b' },
    { title: 'Unit Test 1 — Mathematics', subject: 'Mathematics', marks: 30, minutes: 45, cls: 'Class 9', key: '9a' },
    { title: 'Periodic Test — Physics', subject: 'Physics', marks: 40, minutes: 60, cls: 'Class 11', key: '11b' },
    { title: 'Half-Yearly — Mathematics', subject: 'Mathematics', marks: 80, minutes: 150, cls: 'Class 10', key: '10b' },
  ];
  paperSpecs.forEach((spec, index) => {
    tests.push({
      id: id(`test_${index + 1}`),
      title: spec.title,
      duration_minutes: spec.minutes,
      total_marks: spec.marks,
      target_exam: spec.cls === 'Class 12' && spec.subject === 'All' ? 'JEE Main' : 'CBSE',
      test_type: spec.minutes >= 120 ? 'Full Mock' : 'Unit Test',
      subject: spec.subject,
      instructions: ['All questions are compulsory.', 'Calculators are not allowed.', 'Write answers in the answer sheet provided.'],
      author_name: teacherPersona.name,
      difficulty: 'Moderate',
      institution_id: institutionCode,
      standard_class: spec.cls,
      class_level: spec.cls,
      batch_ids: [id(`b_${spec.key}`)],
      status: 'published',
      is_public: false,
      created_at: new Date(Date.parse(`${days[days.length - 1]}T06:00:00Z`)).toISOString(),
    });
  });

  // Keep the paper lifecycle visible in the teacher and campus consoles. The
  // scheduled paper has a future opening window; the closed paper has an
  // expired window; the draft is private to its author/staff. All three use
  // real question-bank subjects so Preview never lands on an empty paper.
  const lifecyclePapers = [
    {
      key: 'scheduled', title: 'Physics Unit Test 3 — Opens Tomorrow', subject: 'Physics',
      cls: 'Class 11', batch: '11a', status: 'published', opensInDays: 1, closesInDays: 3,
    },
    {
      key: 'draft', title: 'Chemistry Pre-Board — Draft for Review', subject: 'Chemistry',
      cls: 'Class 12', batch: '12a', status: 'draft', opensInDays: undefined, closesInDays: undefined,
    },
    {
      key: 'closed', title: 'Mathematics Unit Test 1 — Closed', subject: 'Mathematics',
      cls: 'Class 11', batch: '11a', status: 'closed', opensInDays: undefined, closesInDays: -1,
    },
  ] as const;
  lifecyclePapers.forEach((paper, index) => {
    const opensAt = paper.opensInDays === undefined
      ? undefined
      : new Date(Date.parse(`${today}T08:00:00Z`) + paper.opensInDays * 86_400_000).toISOString();
    const closesAt = paper.closesInDays === undefined
      ? undefined
      : new Date(Date.parse(`${today}T08:00:00Z`) + paper.closesInDays * 86_400_000).toISOString();
    tests.push({
      id: id(`test_lifecycle_${paper.key}`),
      title: paper.title,
      duration_minutes: 60,
      total_marks: 40,
      target_exam: 'CBSE',
      test_type: 'Unit Test',
      subject: paper.subject,
      instructions: ['All questions are compulsory.', 'Calculators are not allowed.'],
      author_name: teacherPersona.name,
      difficulty: 'Moderate',
      institution_id: institutionCode,
      standard_class: paper.cls,
      class_level: paper.cls,
      batch_ids: [id(`b_${paper.batch}`)],
      status: paper.status,
      scheduled_at: opensAt,
      closes_at: closesAt,
      is_public: false,
      created_at: new Date(Date.parse(`${today}T06:00:00Z`) - index * 86_400_000).toISOString(),
    });
  });

  // Mirror every paper's `batch_ids` onto the batch's own `assignedTests`,
  // so "Assigned CBT Papers", the "Papers" fact and "Next 7 days" resolve the
  // link from the roster side too.
  tests.forEach((row) => {
    const paperId = String((row as { id?: unknown }).id || '');
    const linked = (row as { batch_ids?: unknown }).batch_ids;
    if (!paperId || !Array.isArray(linked)) return;
    linked.forEach((batchId) => {
      const batch = batches.find((item) => item.id === String(batchId));
      if (batch && !batch.assignedTests.includes(paperId)) batch.assignedTests.push(paperId);
    });
  });

  // Three attempts for the demo student, spread in ability, so the history and
  // the analytics have something true to compute.
  const attemptSpecs = [
    { paper: 0, score: 31, first: '11a' },
    { paper: 5, score: 22, first: '9a' },
    { paper: 1, score: 51, first: '10a' },
  ];
  attemptSpecs.forEach((spec, index) => {
    const paper = paperSpecs[spec.paper];
    const testRow = tests[spec.paper];
    const total = paper.marks;
    const score = Math.round((spec.score / 100) * total);
    const correct = Math.max(1, Math.round(score / (total / 10)));
    attempts.push({
      id: id(`att_try_${index + 1}`),
      test_id: String(testRow.id),
      test_title: paper.title,
      user_id: studentPersona.id,
      user_name: studentPersona.name,
      target_exam: studentPersona.targetExam || 'CBSE',
      started_at: new Date(Date.parse(`${days[2 + index]}T05:30:00Z`)).toISOString(),
      completed_at: new Date(Date.parse(`${days[2 + index]}T07:00:00Z`)).toISOString(),
      total_questions: 10,
      attempted_questions: 10,
      correct_answers: correct,
      incorrect_answers: 10 - correct,
      unattempted: 0,
      score,
      max_score: total,
      accuracy: Math.round((correct / 10) * 100),
      percentile: Math.min(99, 40 + spec.score),
      time_spent_seconds: paper.minutes * 60 - 240,
      subject_scores: { [paper.subject]: { attempted: 10, correct, score, total } },
      question_responses: {},
    });
  });

  /* — Chat ---------------------------------------------------------------- */
  const channels: Record<string, unknown>[] = [];
  const messages: Record<string, unknown>[] = [];
  const stamp = (dayIndex: number, hour: number, minute: number) => {
    const date = days[Math.min(days.length - 1, dayIndex)] || today;
    return new Date(Date.parse(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`)).toISOString();
  };
  const pushThread = (
    channel: Record<string, unknown>,
    script: readonly string[],
    senders: Array<{ id: string; name: string; role: string }>,
    dayIndex: number
  ) => {
    channels.push(channel);
    script.forEach((text, index) => {
      const sender = senders[index % senders.length];
      messages.push({
        id: `${String(channel.id)}_m${index + 1}`,
        channel_id: String(channel.id),
        sender_id: sender.id,
        sender_name: sender.name,
        sender_role: sender.role,
        sender_avatar: '',
        text,
        timestamp: stamp(dayIndex, 9 + Math.floor(index / 2), (index % 2) * 25 + 5),
        attachments: [],
        is_doubt: Boolean(channel.is_doubt_channel),
        is_resolved: Boolean(channel.is_resolved),
        subject: channel.subject || null,
        reactions: {},
      });
    });
  };

  const studentSender = { id: studentPersona.schoolConnectId, name: studentPersona.name, role: 'student' };
  const teacherSender = { id: teacherPersona.schoolConnectId, name: teacherPersona.name, role: 'teacher' };
  const parentSender = { id: demoParent.schoolConnectId, name: demoParent.name, role: 'parent' };
  const principalSender = { id: principal.schoolConnectId, name: principal.name, role: 'institution_admin' };
  const studentBatch = students.find((row) => row.profile.id === studentPersona.id)?.section.name || '11-A';

  // The demo student's class group, a doubt (open), a resolved doubt, a
  // parent–teacher thread and the office announcement.
  pushThread(
    {
      id: id('ch_class_11a'),
      type: 'class_group',
      title: `${studentBatch} · Class Group`,
      subtitle: finalSchoolName,
      standard_class: 'Class 11',
      batch_id: id('b_11a'),
      batch_name: studentBatch,
      teacher_id: teacherPersona.schoolConnectId,
      teacher_name: teacherPersona.name,
      moderator_id: teacherPersona.schoolConnectId,
      participant_ids: [studentPersona.schoolConnectId, teacherPersona.schoolConnectId],
      last_message: DEMO_CHAT_SCRIPTS.homework[3],
      last_message_time: stamp(1, 10, 5),
      unread_count: 1,
      is_doubt_channel: false,
      is_resolved: false,
    },
    DEMO_CHAT_SCRIPTS.homework,
    [teacherSender, studentSender],
    1
  );
  pushThread(
    {
      id: id('ch_doubt_1'),
      type: 'doubt',
      title: 'Physics doubt — virtual image',
      subtitle: 'Unit Test 2 · Q14',
      subject: 'Physics',
      teacher_id: teacherPersona.schoolConnectId,
      teacher_name: teacherPersona.name,
      teacher_subject: 'Physics',
      student_id: studentPersona.schoolConnectId,
      student_name: studentPersona.name,
      participant_ids: [studentPersona.schoolConnectId, teacherPersona.schoolConnectId],
      last_message: DEMO_CHAT_SCRIPTS.doubt[4],
      last_message_time: stamp(0, 11, 30),
      unread_count: 0,
      is_doubt_channel: true,
      is_resolved: false,
    },
    DEMO_CHAT_SCRIPTS.doubt,
    [studentSender, teacherSender],
    0
  );
  pushThread(
    {
      id: id('ch_doubt_2'),
      type: 'doubt',
      title: 'Maths — integration by parts',
      subtitle: 'Resolved',
      subject: 'Mathematics',
      teacher_id: staffScIds.get('ritu') || '',
      teacher_name: 'Ritu Agarwal',
      teacher_subject: 'Mathematics',
      student_id: studentPersona.schoolConnectId,
      student_name: studentPersona.name,
      participant_ids: [studentPersona.schoolConnectId, staffScIds.get('ritu') || ''],
      last_message: DEMO_CHAT_SCRIPTS.doubtClosed[4],
      last_message_time: stamp(3, 16, 40),
      unread_count: 0,
      is_doubt_channel: true,
      is_resolved: true,
    },
    DEMO_CHAT_SCRIPTS.doubtClosed,
    [studentSender, { id: staffScIds.get('ritu') || '', name: 'Ritu Agarwal', role: 'teacher' }],
    3
  );
  // The other four subject teachers — one doubt thread each, so the student's
  // message list mirrors the timetable instead of stopping at Physics.
  const subjectThreads: Array<{
    suffix: string;
    staffKey: string;
    subject: string;
    title: string;
    script: readonly string[];
    day: number;
    unread: number;
  }> = [
    { suffix: 'chem', staffKey: 'raman', subject: 'Chemistry', title: 'Chemistry — Nernst equation ka sign', script: DEMO_CHAT_SCRIPTS.doubtChemistry, day: 1, unread: 2 },
    { suffix: 'cs', staffKey: 'karan', subject: 'Computer Science', title: 'Computer Science — GROUP BY aur HAVING', script: DEMO_CHAT_SCRIPTS.doubtComputer, day: 2, unread: 1 },
    { suffix: 'eng', staffKey: 'ananya', subject: 'English', title: 'English — notice writing format', script: DEMO_CHAT_SCRIPTS.doubtEnglish, day: 4, unread: 0 },
    { suffix: 'maths2', staffKey: 'imran', subject: 'Mathematics', title: 'Maths — matrices me inverse', script: DEMO_CHAT_SCRIPTS.doubtMathsAlgebra, day: 5, unread: 3 },
  ];
  for (const thread of subjectThreads) {
    const staff = DEMO_STAFF.find((person) => person.key === thread.staffKey);
    const staffSc = staffScIds.get(thread.staffKey) || '';
    pushThread(
      {
        id: id(`ch_doubt_${thread.suffix}`),
        type: 'doubt',
        title: thread.title,
        subtitle: thread.subject,
        subject: thread.subject,
        teacher_id: staffSc,
        teacher_name: staff?.name || '',
        teacher_subject: thread.subject,
        student_id: studentPersona.schoolConnectId,
        student_name: studentPersona.name,
        participant_ids: [studentPersona.schoolConnectId, staffSc],
        last_message: thread.script[thread.script.length - 1],
        last_message_time: stamp(thread.day, 17, 10),
        unread_count: thread.unread,
        is_doubt_channel: true,
        is_resolved: false,
      },
      thread.script,
      [studentSender, { id: staffSc, name: staff?.name || '', role: 'teacher' }],
      thread.day
    );
  }
  pushThread(
    {
      id: id('ch_parent_teacher'),
      type: 'student_parent',
      title: `${studentPersona.name} — class teacher`,
      subtitle: finalSchoolName,
      teacher_id: teacherPersona.schoolConnectId,
      teacher_name: teacherPersona.name,
      parent_id: demoParent.schoolConnectId,
      parent_name: demoParent.name,
      student_id: studentPersona.schoolConnectId,
      student_name: studentPersona.name,
      participant_ids: [demoParent.schoolConnectId, teacherPersona.schoolConnectId, studentPersona.schoolConnectId],
      last_message: DEMO_CHAT_SCRIPTS.parentTeacher[3],
      last_message_time: stamp(2, 17, 10),
      unread_count: 0,
      is_doubt_channel: false,
      is_resolved: false,
    },
    DEMO_CHAT_SCRIPTS.parentTeacher,
    [teacherSender, parentSender],
    2
  );
  /**
   * A second parent↔teacher thread. The parent's chat screen groups threads by
   * the subject teacher, and one thread made that whole feature look like a
   * single hard-coded conversation.
   */
  pushThread(
    {
      id: id('ch_parent_maths'),
      type: 'parent_teacher',
      title: `${studentPersona.name} — Maths teacher`,
      subtitle: finalSchoolName,
      subject: 'Mathematics',
      teacher_id: staffScIds.get('ritu') || '',
      teacher_name: 'Ritu Agarwal',
      teacher_subject: 'Mathematics',
      parent_id: demoParent.schoolConnectId,
      parent_name: demoParent.name,
      student_id: studentPersona.schoolConnectId,
      student_name: studentPersona.name,
      participant_ids: [demoParent.schoolConnectId, staffScIds.get('ritu') || '', studentPersona.schoolConnectId],
      last_message: DEMO_CHAT_SCRIPTS.parentMaths[3],
      last_message_time: stamp(1, 19, 5),
      unread_count: 1,
      is_doubt_channel: false,
      is_resolved: false,
    },
    DEMO_CHAT_SCRIPTS.parentMaths,
    [teacherSender, parentSender],
    3
  );
  /**
   * Two threads about the YOUNGER child (Class 8-A).
   *
   * The parent has two children; a chat list that only ever mentions the elder
   * one makes the second child look like a linked ID and nothing more. These use
   * 8-A's own class teacher, read off the batch row the campus already has.
   */
  const siblingTeacherSc = String(
    (batches.find((batch) => batch.id === id('b_8a')) || {}).teacherId || staffScIds.get('pooja') || ''
  );
  const siblingTeacher =
    DEMO_STAFF.find((person) => staffScIds.get(person.key) === siblingTeacherSc) ||
    DEMO_STAFF.find((person) => person.key === 'pooja')!;
  const siblingTeacherSender = { id: siblingTeacherSc, name: siblingTeacher.name, role: 'teacher' as const };
  const siblingScienceSc = staffScIds.get('pooja') || '';
  pushThread(
    {
      id: id('ch_parent_sibling'),
      type: 'parent_teacher',
      title: `${siblingPersona.name} — class teacher (8-A)`,
      subtitle: finalSchoolName,
      subject: 'Science',
      teacher_id: siblingTeacherSc,
      teacher_name: siblingTeacher.name,
      teacher_subject: 'Science',
      parent_id: demoParent.schoolConnectId,
      parent_name: demoParent.name,
      student_id: siblingPersona.schoolConnectId,
      student_name: siblingPersona.name,
      participant_ids: [demoParent.schoolConnectId, siblingTeacherSc, siblingPersona.schoolConnectId],
      last_message: DEMO_CHAT_SCRIPTS.parentSibling[3],
      last_message_time: stamp(2, 18, 20),
      unread_count: 1,
      is_doubt_channel: false,
      is_resolved: false,
    },
    DEMO_CHAT_SCRIPTS.parentSibling,
    [parentSender, siblingTeacherSender],
    2
  );
  pushThread(
    {
      id: id('ch_parent_science'),
      type: 'parent_teacher',
      title: `${siblingPersona.name} — Science teacher (8-A)`,
      subtitle: 'Practical file',
      subject: 'Science',
      teacher_id: siblingScienceSc,
      teacher_name: DEMO_STAFF.find((person) => person.key === 'pooja')?.name || '',
      teacher_subject: 'Science',
      parent_id: demoParent.schoolConnectId,
      parent_name: demoParent.name,
      student_id: siblingPersona.schoolConnectId,
      student_name: siblingPersona.name,
      participant_ids: [demoParent.schoolConnectId, siblingScienceSc],
      last_message: DEMO_CHAT_SCRIPTS.parentScience[3],
      last_message_time: stamp(3, 16, 5),
      unread_count: 0,
      is_doubt_channel: false,
      is_resolved: false,
    },
    DEMO_CHAT_SCRIPTS.parentScience,
    [parentSender, { id: siblingScienceSc, name: DEMO_STAFF.find((person) => person.key === 'pooja')?.name || '', role: 'teacher' }],
    3
  );
  pushThread(
    {
      id: id('ch_notice'),
      type: 'announcement',
      title: `${finalSchoolName} · Notice board`,
      subtitle: 'Principal',
      teacher_id: principal.schoolConnectId,
      teacher_name: principal.name,
      moderator_id: principal.schoolConnectId,
      participant_ids: [
        studentPersona.schoolConnectId,
        parentSender.id,
        teacherPersona.schoolConnectId,
        principal.schoolConnectId,
      ],
      last_message: DEMO_CHAT_SCRIPTS.principal[2],
      last_message_time: stamp(0, 8, 15),
      unread_count: 2,
      is_doubt_channel: false,
      is_resolved: false,
      is_pinned: true,
    },
    DEMO_CHAT_SCRIPTS.principal,
    [principalSender],
    0
  );

  /* — The learner's half: tests history, syllabus, bookmarks, goals, cards,
       sessions, friends, groups, forum and the store ------------------------ */
  const classroomStudents = students.filter((row) => row.section.key === '11a')
    .map((row) => row.profile.id === studentPersona.id ? null : row)
    .filter(Boolean) as StudentSeed[];
  const study = buildDemoStudyData({
    prefix,
    institutionCode,
    institutionName: finalSchoolName,
    days,
    student: {
      id: studentPersona.id,
      name: studentPersona.name,
      schoolConnectId: studentPersona.schoolConnectId,
      standardClass: studentPersona.standardClass || 'Class 11',
      targetExam: studentPersona.targetExam || 'JEE Main',
      batchId: id('b_11a'),
      batchName: '11-A',
      avatar: studentPersona.avatar,
      subjects: DEMO_SECTIONS.find((row) => row.key === '11a')?.subjects || ['Physics', 'Chemistry', 'Mathematics', 'English', 'Computer Science'],
    },
    sibling: {
      id: siblingPersona.id,
      name: siblingPersona.name,
      schoolConnectId: siblingPersona.schoolConnectId,
      standardClass: siblingSection.standardClass,
      targetExam: 'Boards',
      batchId: id(`b_${siblingSection.key}`),
      batchName: siblingSection.name,
      avatar: siblingPersona.avatar,
      subjects: ['Mathematics', 'Science', 'English', 'Social Science', 'Computer Science'],
    },
    subjectTeachers: ([
      ['Physics', 'arun'],
      ['Chemistry', 'raman'],
      ['Mathematics', 'imran'],
      ['English', 'ananya'],
      ['Computer Science', 'karan'],
      ['Biology', 'meena'],
    ] as Array<[SubjectName, string]>).map(([subject, key]) => {
      const person = DEMO_STAFF.find((row) => row.key === key) || DEMO_STAFF[2];
      return {
        subject,
        id: staffIds.get(person.key) || '',
        name: person.name,
        schoolConnectId: staffScIds.get(person.key) || '',
      };
    }),
    teacher: {
      id: teacherPersona.id,
      name: teacherPersona.name,
      schoolConnectId: teacherPersona.schoolConnectId,
    },
    parent: { id: demoParent.id, name: demoParent.name, schoolConnectId: demoParent.schoolConnectId },
    classmates: classroomStudents.map((row) => ({
      id: row.profile.id,
      name: row.profile.name,
      schoolConnectId: row.profile.schoolConnectId,
      avatar: row.profile.avatar,
    })),
    faculty: DEMO_STAFF.map((person) => ({
      id: staffIds.get(person.key) || '',
      name: person.name,
      schoolConnectId: staffScIds.get(person.key) || '',
      subjects: person.subjects,
    })),
    /**
     * Only two classes' curricula are published: Class 11 (the student) and
     * Class 8 (the sibling). Publishing all thirteen sections would add ~1,400
     * syllabus rows, ~7,000 topics and 3,900 library files for classes no lens can
     * open — the storage the plan explicitly rules out.
     */
    focusSections: DEMO_SECTIONS.filter((section) => section.key === '11a' || section.key === '8a')
      .map((section) => ({
        key: section.key,
        name: section.name,
        standardClass: section.standardClass,
        subjects: section.subjects,
      })),
    random,
    papers: tests,
    id,
  });

  /**
   * Membership must be by ACCOUNT ID, not by School-Connect code.
   *
   * `filterScopedChannels` → `canReadChannel` compares `participantIds` with
   * `currentUser.id` (the persona id), exactly like the database's
   * `channel_member_select` policy compares it with `auth.uid()`. The demo wrote
   * SC-IDs there, so every demo channel was filtered out as "not a member" and
   * all four lenses opened an empty messenger while the school had five threads.
   * The codes still travel in `participantSchoolConnectIds`, which is what the
   * UI displays.
   */
  const scToId = new Map(profiles.map((profile) => [profile.schoolConnectId, profile.id]));
  const toId = (value: unknown): string => scToId.get(String(value || '')) || String(value || '');
  const toIdList = (value: unknown): string[] =>
    (Array.isArray(value) ? value : []).map((entry) => toId(entry));

  for (const row of channels) {
    row.participant_ids = toIdList(row.participant_ids);
    row.participant_school_connect_ids = (Array.isArray(row.participant_ids) ? row.participant_ids : []).map((entry) => String(entry));
    for (const key of ['moderator_id', 'teacher_id', 'student_id', 'parent_id']) {
      if (row[key]) row[key] = toId(row[key]);
    }
  }
  for (const row of messages) {
    if (row.sender_id) row.sender_id = toId(row.sender_id);
    if (row.receiver_id) row.receiver_id = toId(row.receiver_id);
  }

  /**
   * The three conversations the student's category tabs actually list.
   *
   * The tabs are typed (`students` → `student_teacher`, `classmates` →
   * `peer_student`, `family` → `student_parent`, `groups` → `class_group`), and
   * the earlier five threads were `class_group` + `doubt` + `student_parent` +
   * `announcement`. A visitor opening Chat landed on the Teachers tab and read
   * "No chats found in this category" — technically true, and useless.
   */
  const classmateOne = classroomStudents[0];
  const directTeacherId = id('ch_student_teacher');
  channels.push({
    id: directTeacherId,
    type: 'student_teacher',
    title: `${teacherPersona.name} · Physics`,
    subtitle: 'Ask a subject doubt 1-on-1',
    subject: 'Physics',
    teacher_id: teacherPersona.id,
    teacher_name: teacherPersona.name,
    teacher_subject: 'Physics',
    student_id: studentPersona.id,
    student_name: studentPersona.name,
    participant_ids: [studentPersona.id, teacherPersona.id],
    moderator_id: teacherPersona.id,
    last_message: 'Kal class me ray diagram dobara karenge — apne doubts leke aana.',
    last_message_time: stamp(1, 12, 40),
    unread_count: 1,
    is_doubt_channel: false,
    is_resolved: false,
  });
  for (let index = 0; index < 6; index += 1) {
    const sender = index % 2 === 0 ? teacherSender : studentSender;
    messages.push({
      id: `${directTeacherId}_m${index + 1}`,
      channel_id: directTeacherId,
      sender_id: sender.id,
      sender_name: sender.name,
      sender_role: sender.role,
      sender_avatar: '',
      text: [
        'Sir, Ray Optics ka Q14 samajh nahi aaya.',
        'Diagram banao — object, mirror, image. Sign convention usi se clear hoga.',
        'Ho gaya sir, ab answer match kar raha hai.',
        'Shabaash. Kal ek aur numerical try karo.',
        'Kal class me ray diagram dobara karenge — apne doubts leke aana.',
        'Ji sir, thank you!',
      ][index],
      timestamp: stamp(1, 10 + Math.floor(index / 2), (index % 2) * 20 + 5),
      attachments: [],
      is_doubt: false,
      is_resolved: false,
      subject: 'Physics',
      reactions: {},
    });
  }

  if (classmateOne) {
    const peerId = id('ch_peer_student');
    channels.push({
      id: peerId,
      type: 'peer_student',
      title: classmateOne.profile.name,
      subtitle: 'Classmate · 11-A',
      student_id: studentPersona.id,
      student_name: studentPersona.name,
      peer_school_connect_id: classmateOne.profile.schoolConnectId,
      participant_ids: [studentPersona.id, classmateOne.profile.id],
      last_message: 'Integrals ka question 7 ka answer mil gaya?',
      last_message_time: stamp(0, 21, 15),
      unread_count: 2,
      is_doubt_channel: false,
      is_resolved: false,
    });
    const peerSender = { id: classmateOne.profile.id, name: classmateOne.profile.name, role: 'student' };
    ['Aaj physics ka paper kaisa gaya?', 'Theek tha — Ray Optics ke 2 question chhoot gaye.', 'Integrals ka question 7 ka answer mil gaya?', 'Haan, 4π/3 aaya. Working bhej raha hoon.'].forEach((text, index) => {
      const sender = index % 2 === 0 ? peerSender : studentSender;
      messages.push({
        id: `${peerId}_m${index + 1}`,
        channel_id: peerId,
        sender_id: sender.id,
        sender_name: sender.name,
        sender_role: sender.role,
        sender_avatar: '',
        text,
        timestamp: stamp(0, 20 + Math.floor(index / 2), (index % 2) * 30 + 5),
        attachments: [],
        is_doubt: false,
        is_resolved: false,
        reactions: {},
      });
    });
  }

  /**
   * The student ↔ parent thread. It exists so the Family tab is not empty and
   * the parent lens has a direct line to their child.
   */
  const familyId = id('ch_student_parent');
  channels.push({
    id: familyId,
    type: 'student_parent',
    title: `${demoParent.name} (Papa)`,
    subtitle: 'Family',
    student_id: studentPersona.id,
    student_name: studentPersona.name,
    parent_id: demoParent.id,
    parent_name: demoParent.name,
    participant_ids: [studentPersona.id, demoParent.id],
    last_message: 'Aaj ka homework complete kar liya?',
    last_message_time: stamp(2, 20, 5),
    unread_count: 0,
    is_doubt_channel: false,
    is_resolved: false,
  });
  ['Aaj ka homework complete kar liya?', 'Haan papa, Physics ke numericals bhi kar liye.', 'Bahut achha. Kal test hai — jaldi so jao.', 'Ji papa, good night!'].forEach((text, index) => {
    const sender = index % 2 === 0 ? parentSender : studentSender;
    messages.push({
      id: `${familyId}_m${index + 1}`,
      channel_id: familyId,
      sender_id: sender.id,
      sender_name: sender.name,
      sender_role: sender.role,
      sender_avatar: '',
      text,
      timestamp: stamp(2, 19 + Math.floor(index / 2), (index % 2) * 30 + 5),
      attachments: [],
      is_doubt: false,
      is_resolved: false,
      reactions: {},
    });
  });

  /**
   * Make the two doubts and the parents' thread match the types the UI uses:
   * a doubt is a `student_teacher` conversation marked `is_doubt_channel`, and
   * the parent↔teacher thread is `parent_teacher` (that is the tab's filter).
   */
  for (const row of channels) {
    if (row.is_doubt_channel && row.type === 'doubt') row.type = 'student_teacher';
    if (row.id === id('ch_parent_teacher')) row.type = 'parent_teacher';
  }

  /**
   * The chat rows in the APP's shape.
   *
   * The school's channels were only ever snake_case, and the demo branch of
   * AppContext loaded the device keys instead of them — so a demo student
   * opened an empty inbox while the school builder had five threads with
   * messages all along.
   */
  const appChannels: ChatChannel[] = channels.map((row) => ({
    id: String(row.id),
    type: String(row.type || 'class_group') as ChatChannel['type'],
    title: String(row.title || 'Conversation'),
    subtitle: String(row.subtitle || ''),
    subject: (row.subject as ChatChannel['subject']) || undefined,
    teacherName: row.teacher_name ? String(row.teacher_name) : undefined,
    teacherId: row.teacher_id ? String(row.teacher_id) : undefined,
    teacherSubject: (row.teacher_subject as ChatChannel['teacherSubject']) || undefined,
    standardClass: row.standard_class ? String(row.standard_class) : undefined,
    batchId: row.batch_id ? String(row.batch_id) : undefined,
    batchName: row.batch_name ? String(row.batch_name) : undefined,
    studentName: row.student_name ? String(row.student_name) : undefined,
    studentId: row.student_id ? String(row.student_id) : undefined,
    parentName: row.parent_name ? String(row.parent_name) : undefined,
    parentId: row.parent_id ? String(row.parent_id) : undefined,
    moderatorId: row.moderator_id ? String(row.moderator_id) : undefined,
    moderatorName: row.moderator_name ? String(row.moderator_name) : undefined,
    participantIds: (row.participant_ids as string[]) || [],
    avatar: '',
    lastMessage: String(row.last_message || ''),
    lastMessageTime: new Date(String(row.last_message_time || createdAt)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    unreadCount: Number(row.unread_count) || 0,
    isDoubtChannel: Boolean(row.is_doubt_channel),
    isResolved: Boolean(row.is_resolved),
    isPinned: Boolean(row.is_pinned),
    institutionId: institutionCode,
  }));

  const appChatMessages: Record<string, ChatMessage[]> = {};
  for (const row of messages) {
    const channelId = String(row.channel_id);
    if (!appChatMessages[channelId]) appChatMessages[channelId] = [];
    appChatMessages[channelId].push({
      id: String(row.id),
      channelId,
      senderId: String(row.sender_id),
      senderName: String(row.sender_name),
      senderRole: String(row.sender_role) as ChatMessage['senderRole'],
      senderAvatar: '',
      text: String(row.text),
      timestamp: new Date(String(row.timestamp)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sentAtIso: String(row.timestamp),
      attachments: [],
      isDoubt: Boolean(row.is_doubt),
      isResolved: Boolean(row.is_resolved),
      subject: (row.subject as ChatMessage['subject']) || undefined,
      reactions: {},
    });
  }

  /* — Audit trail ---------------------------------------------------------- */
  const auditSpecs: Array<[string, string, string]> = [
    ['add_student', 'institution_profile', 'Roster updated — 150 students enrolled'],
    ['add_teacher', 'institution_profile', 'Faculty roster updated — 14 staff linked'],
    ['create_batch', 'institution_profile', 'Batches created for classes 6 to 12'],
    ['publish_test', 'tests', 'Pre-Board 1 — Chemistry published to 12-A'],
    ['publish_test', 'tests', 'Half-Yearly Examination — Mathematics published to 10-A'],
    ['move_student', 'institution_profile', 'A student moved between sections'],
    ['reject_join_request', 'institution_profile', 'A join request was rejected (wrong campus code)'],
    ['add_student', 'institution_profile', 'A student rejoined after a transfer'],
  ];
  // Columns must match `audit_logs` (id, actor_id, actor_role, action,
  // target_table, target_id, before_data, after_data) — `logAdminAction` in
  // dataService writes exactly this shape.
  const auditLogs = auditSpecs.map(([action, entity, summary], index) => ({
    id: id(`audit_${index + 1}`),
    actor_id: principal.id,
    actor_role: 'institution_admin',
    action,
    target_table: entity,
    target_id: id(`audit_entity_${index + 1}`),
    before_data: null,
    after_data: { summary },
    created_at: stamp(Math.min(days.length - 1, index), 7 + index, 15),
    demo_owner: ownerId,
  }));

  /* — The institution row -------------------------------------------------- */
  // Admissions — a school office that shows an empty "join requests" tab looks
  // broken, so three requests are waiting and one was refused (with the reason
  // a real office would give). They are snapshots only: no auth account is
  // created for them, approval/rejection updates this demo roster locally, and
  // the whole list disappears with the dataset.
  const joinRequests = [
    {
      id: id('jr_1'),
      studentId: id('jr_1_student'),
      studentName: 'Harsh Vardhan Singh',
      studentSchoolConnectId: `SC-STU-${nextNumericCode()}`,
      studentClass: 'Class 11',
      studentTargetExam: 'JEE Main',
      studentCity: 'Kolkata',
      studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=harsh-vardhan-singh',
      studentMemberSince: stamp(14, 8, 0),
      studentMaskedEmail: 'h***@demo.schoolconnect.in',
      studentAttemptStatus: 'Preparing for JEE Main',
      studentAttemptYear: '2027',
      studentNote: 'PCB se PCM me shift hona chahta hoon — 11-A me seat hai?',
      institutionId: principal.id,
      institutionCode,
      institutionName: finalSchoolName,
      requestedAt: stamp(1, 10, 20),
      status: 'pending',
    },
    {
      id: id('jr_2'),
      studentId: id('jr_2_student'),
      studentName: 'Fatima Sheikh',
      studentSchoolConnectId: `SC-STU-${nextNumericCode()}`,
      studentClass: 'Class 9',
      studentTargetExam: 'CBSE',
      studentCity: 'Howrah',
      studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=fatima-sheikh',
      studentMemberSince: stamp(13, 8, 0),
      studentMaskedEmail: 'f***@demo.schoolconnect.in',
      studentAttemptStatus: 'CBSE student',
      studentAttemptYear: '2030',
      studentNote: 'Bahan yahin padhti hai (9-B) — usi school me admission chahiye.',
      institutionId: principal.id,
      institutionCode,
      institutionName: finalSchoolName,
      requestedAt: stamp(2, 12, 5),
      status: 'pending',
    },
    {
      id: id('jr_3'),
      studentId: id('jr_3_student'),
      studentName: 'Devansh Kulkarni',
      studentSchoolConnectId: `SC-STU-${nextNumericCode()}`,
      studentClass: 'Class 6',
      studentTargetExam: 'CBSE',
      studentCity: 'Kolkata',
      studentAvatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=devansh-kulkarni',
      studentMemberSince: stamp(12, 8, 0),
      studentMaskedEmail: 'd***@demo.schoolconnect.in',
      studentNote: 'Transport route Salt Lake side chalta hai?',
      institutionId: principal.id,
      institutionCode,
      institutionName: finalSchoolName,
      requestedAt: stamp(3, 9, 40),
      status: 'pending',
    },
    {
      id: id('jr_4'),
      studentId: id('jr_4_student'),
      studentName: 'Ananya Chatterjee',
      studentSchoolConnectId: `SC-STU-${nextNumericCode()}`,
      studentClass: 'Class 10',
      studentCity: 'Bengaluru',
      studentNote: 'Online batch available hai?',
      institutionId: principal.id,
      institutionCode,
      institutionName: finalSchoolName,
      requestedAt: stamp(4, 15, 10),
      decidedAt: stamp(5, 9, 15),
      status: 'rejected',
    },
  ];

  const institution = {
    // The row id IS the principal's profile id — the same convention the real
    // app uses (`institution_profile.id = admin.uid`). The campus console
    // loads its school with `fetchCollection('institution', { id: currentUser.id })`,
    // so any other id would open an EMPTY console inside the demo.
    id: principal.id,
    name: finalSchoolName,
    type: 'school',
    school_connect_id: institutionCode,
    logo: '',
    city: 'Kolkata',
    state: 'West Bengal',
    full_address: 'Demo campus · Salt Lake, Kolkata 700091',
    contact_phone: '+91 33 0000 0000',
    contact_email: '',
    established_year: 1998,
    total_students: students.length,
    total_teachers: DEMO_STAFF.filter((person) => person.role === 'teacher').length,
    about:
      'CBSE co-educational school with classes 6 to 12, Science (PCM / PCB) and Commerce streams in the senior wing. ' +
      'This is a demo school — every student, teacher and message here is generated, and one button removes all of it.',
    facilities: ['Smart classrooms', 'Physics / Chemistry / Biology labs', 'Computer lab', 'Library', 'Playground'],
    results: ['Class 12 board 2025: 98% pass', 'JEE Main 2025: 14 selections', 'NEET 2025: 9 selections'],
    listing_status: 'off',
    demo_owner: ownerId,
    batches,
    enrolled_students: enrolledStudents,
    enrolled_teachers: enrolledTeachers,
    join_requests: joinRequests,
    pending_invites: [],
    created_at: createdAt,
  };

  /**
   * The campus record in the APP's shape.
   *
   * The demo used to hand the raw snake_case row to `setInstitution`, and the
   * sidebar reads `institution.teachers.length` — so the Student and Parent
   * lenses crashed on their own shell while the consoles (which load the row
   * through their own service) were fine.
   */
  /**
   * THE FEE LEDGER — charges and payments, seeded so the campus money screens
   * are not zero.
   *
   * The institution console's "Student Fee Ledger", its "₹… pending" tile and
   * the parent's "Fees" card all read `institution.studentFeeLedger`. The demo
   * school never carried one, so the whole money story of the school — who
   * paid, who owes, what the office receipted — rendered as "₹0 pending" and
   * "The school has not recorded any fees" while the design shows a working
   * ledger. Every enrolled student gets the current term's charge; most have
   * paid it (cash / UPI / bank), a handful carry a real due the office can
   * "Remind" or "Mark Paid" in the preview.
   */
  const termPeriod = 'Term 2 · Oct–Dec 2026';
  const feeLedger: NonNullable<Institution['studentFeeLedger']> = [];
  // A bounded slice of the roster (the office bills in batches, and the first
  // sections include the demo family's own children): the ledger rides inside
  // `appInstitution`, and the demo-edit journal serialises the whole
  // institution on every office edit. Billing all 195 students measured the
  // journal over its 200 KB guard; sixty students keep every money screen
  // populated while an edit still journals an edit, not a second school.
  enrolledStudents.slice(0, 60).forEach((student, index) => {
    const section = students.find((row) => row.profile.schoolConnectId === student.studentId)?.section;
    const monthly = section?.stream === 'commerce' ? 4200 : 4800;
    const chargeInr = monthly * 3;
    feeLedger.push({
      id: id(`fee_ch_${index + 1}`),
      studentId: student.studentId,
      studentName: student.studentName,
      classLevel: section?.standardClass || '',
      batchName: student.batchName,
      kind: 'charge',
      amountInr: chargeInr,
      date: days[Math.max(0, days.length - 22)] || iso(new Date()),
      period: termPeriod,
      recordedAt: new Date().toISOString(),
      recordedBy: principal.name,
    });
    // Deterministic spread: roughly two-thirds fully paid, some part-paid,
    // the rest due — so "Paid", "Due" and part-states all exist on screen.
    const dice = (index * 7 + 3) % 10;
    if (dice < 6) {
      feeLedger.push({
        id: id(`fee_pay_${index + 1}`),
        studentId: student.studentId,
        studentName: student.studentName,
        classLevel: section?.standardClass || '',
        batchName: student.batchName,
        kind: 'payment',
        amountInr: chargeInr,
        date: days[Math.max(0, days.length - 14 + (index % 6))] || iso(new Date()),
        period: termPeriod,
        monthsCovered: 3,
        method: (['cash', 'upi', 'bank', 'card'] as const)[index % 4],
        reference: `rcpt_${1000 + index}`,
        recordedAt: new Date().toISOString(),
        recordedBy: 'Accounts Desk',
      });
    } else if (dice < 8) {
      feeLedger.push({
        id: id(`fee_pay_${index + 1}`),
        studentId: student.studentId,
        studentName: student.studentName,
        classLevel: section?.standardClass || '',
        batchName: student.batchName,
        kind: 'payment',
        amountInr: Math.round(chargeInr / 2),
        date: days[Math.max(0, days.length - 9)] || iso(new Date()),
        period: termPeriod,
        monthsCovered: 1,
        method: index % 2 === 0 ? 'upi' : 'cash',
        reference: `rcpt_${1000 + index}`,
        recordedAt: new Date().toISOString(),
        recordedBy: 'Accounts Desk',
      });
    }
    // dice >= 8 → the charge stands unpaid: a real due for the office to act on.
  });

  const appInstitution: Institution = {
    id: principal.id,
    name: finalSchoolName,
    type: 'School',
    schoolConnectId: institutionCode,
    logo: '',
    city: 'Kolkata',
    contactEmail: '',
    contactPhone: '+91 33 0000 0000',
    totalStudents: students.length,
    totalTeachers: DEMO_STAFF.filter((person) => person.role === 'teacher').length,
    establishedYear: 1998,
    batches: batches.map((batch) => ({
      id: batch.id,
      institutionId: principal.id,
      name: batch.name,
      targetExam: batch.targetExam,
      standardClass: batch.standardClass,
      teacherId: batch.teacherId,
      teacherName: batch.teacherName,
      studentCount: batch.studentCount,
      totalSeats: batch.totalSeats,
      schedule: batch.schedule,
      fees: batch.fees,
      room: batch.room,
    })) as unknown as Institution['batches'],
    teachers: enrolledTeachers.map((person) => String(person.teacherId)),
    enrolledStudents: enrolledStudents as unknown as Institution['enrolledStudents'],
    enrolledTeachers: enrolledTeachers as unknown as Institution['enrolledTeachers'],
    state: 'West Bengal',
    district: 'Kolkata',
    fullAddress: 'Demo campus · Salt Lake, Kolkata 700091',
    about:
      'CBSE co-educational school with classes 6 to 12, Science (PCM / PCB) and Commerce streams in the senior wing. ' +
      'This is a demo school — every student, teacher and message here is generated, and one button removes all of it.',
    facilities: ['Smart classrooms', 'Physics / Chemistry / Biology labs', 'Computer lab', 'Library', 'Playground'],
    results: ['Class 12 board 2025: 98% pass', 'JEE Main 2025: 14 selections', 'NEET 2025: 9 selections'],
    listingStatus: 'off',
    joinRequests: joinRequests as unknown as Institution['joinRequests'],
    pendingInvites: [],
    studentFeeLedger: feeLedger,
  };

  const counts: Record<string, number> = {
    students: students.length,
    sections: DEMO_SECTIONS.length,
    staff: DEMO_STAFF.length,
    parents: parents.length,
    attendance: attendance.length,
    assignments: assignments.length,
    marks: marks.length,
    submissions: submissions.length,
    timetable: timetable.length,
    tests: tests.length,
    attempts: attempts.length,
    chatChannels: channels.length,
    chatMessages: messages.length,
    auditLogs: auditLogs.length,
    syllabusChapters: study.syllabus.length,
    bookmarks: study.bookmarks.length,
    flashcards: study.flashcards.length,
    studySessions: study.studySessions.length,
    forumThreads: study.forumThreads.length,
    storeItems: study.marketplaceItems.length,
  };

  return {
    datasetId,
    prefix,
    institutionCode,
    institutionName: finalSchoolName,
    schoolName: finalSchoolName,
    today,
    profiles,
    institution,
    attendance,
    assignments,
    marks,
    submissions,
    timetable,
    tests,
    attempts,
    channels,
    messages,
    auditLogs,
    study,
    appChannels,
    appChatMessages,
    appInstitution,
    personas: {
      admin: principal,
      teacher: teacherPersona,
      student: studentPersona,
      parent: demoParent,
    },
    counts,
  };
}
