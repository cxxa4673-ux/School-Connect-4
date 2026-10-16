/**
 * Which subjects a learner should be offered — the first step of the
 * Exam → Subject → Chapter → Topic path in the PYQ Explorer.
 *
 *   • Independent candidates get the subjects their exam is made of
 *     (JEE → Physics, Chemistry, Mathematics; NEET → Physics, Chemistry,
 *     Biology; boards / custom exams → every subject).
 *   • School / institute accounts get the subjects their institution teaches,
 *     read from the faculty roster ("Add Faculty" → subject). A roster that
 *     has not named subjects yet falls back to every subject rather than
 *     hiding chapters from a whole school.
 */
import type { Institution, SubjectName, UserProfile } from '../types';
import { isSchoolLinked } from './trackRules';

export const ALL_SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
/** Class 1–10 NCERT subject set (single Science book + Mathematics). */
export const JUNIOR_SUBJECTS: SubjectName[] = ['Science', 'Mathematics'];

/** 1–10 for a junior class label ("Class 8"), null for 11/12/Dropper/unknown. */
export function juniorClassNumber(standardClass: string | null | undefined): number | null {
  const raw = String(standardClass || '');
  if (!raw || /dropper|graduate/i.test(raw)) return null;
  const m = raw.match(/\b(1[0-2]|[1-9])\b/);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 10 ? n : null;
}

const ENGINEERING = /jee|iit|bitsat|viteee|comedk|mht[- ]?cet|wbjee|kcet|eamcet|engineering|architecture|nata/;
const MEDICAL = /neet|aiims|jipmer|medical|mbbs|bds|nursing/;

/** Subjects an exam is made of. Unknown / custom / board exams → every subject. */
export function subjectsForExam(exam: string | null | undefined): SubjectName[] {
  const e = String(exam || '').trim().toLowerCase();
  if (!e || e === 'all') return ALL_SUBJECTS;
  if (ENGINEERING.test(e)) return ['Physics', 'Chemistry', 'Mathematics'];
  if (MEDICAL.test(e)) return ['Physics', 'Chemistry', 'Biology'];
  return ALL_SUBJECTS;
}

/**
 * Read subjects out of free text the way people actually type them on a
 * roster: "Physics", "Physics & Maths", "PCM", "Bio / Chem", "Zoology".
 */
export function parseSubjects(raw: unknown): SubjectName[] {
  if (Array.isArray(raw)) return orderSubjects(raw.flatMap((r) => parseSubjects(r)));
  const text = String(raw || '').toLowerCase();
  if (!text.trim()) return [];
  const found = new Set<SubjectName>();
  if (/phys|\bphy\b/.test(text)) found.add('Physics');
  if (/chem/.test(text)) found.add('Chemistry');
  if (/math|\bmaths?\b/.test(text)) found.add('Mathematics');
  if (/bio|botany|zoolog/.test(text)) found.add('Biology');
  // Bare abbreviations: PCM / PCB / PCMB
  const abbr = text.replace(/[^a-z]/g, '');
  if (/^p?c?m?b?$/.test(abbr) && abbr.length >= 2 && abbr.length <= 4 && !found.size) {
    if (abbr.includes('p')) found.add('Physics');
    if (abbr.includes('c')) found.add('Chemistry');
    if (abbr.includes('m')) found.add('Mathematics');
    if (abbr.includes('b')) found.add('Biology');
  }
  return orderSubjects([...found]);
}

/** Canonical order, duplicates removed. */
export function orderSubjects(list: readonly (SubjectName | string)[]): SubjectName[] {
  const set = new Set(list as string[]);
  return ALL_SUBJECTS.filter((s) => set.has(s));
}

export type SubjectScopeSource = 'exam' | 'institution';

export interface SubjectScope {
  subjects: SubjectName[];
  source: SubjectScopeSource;
  /** Short caption for the UI, e.g. "JEE Main subjects" / "Taught at DPS". */
  label: string;
}

/**
 * School/institution account — kept for the existing call sites, but it now
 * defers to the ONE school rule (`trackRules.isSchoolLinked`) instead of being
 * a third hand-written variant of it. `accountType` stays here only because an
 * institution_admin is an institution account even before their profile row
 * carries an `institutionId`.
 */
export function isInstitutionAccount(
  user: Pick<UserProfile, 'accountType' | 'institutionId'> | null | undefined,
): boolean {
  return Boolean(
    user && (isSchoolLinked(user) || user.accountType === 'institution'),
  );
}

/**
 * The subject list for this learner.
 *
 * @param exam  the exam currently chosen in the explorer (may be 'All').
 */
export function subjectScope(
  user:
    | Pick<UserProfile, 'accountType' | 'institutionId' | 'role' | 'subject' | 'subjects'>
    | (Pick<UserProfile, 'accountType' | 'institutionId' | 'role' | 'subject' | 'subjects'> & Pick<UserProfile, 'standardClass'>)
    | null
    | undefined,
  institution: Pick<Institution, 'name' | 'enrolledTeachers'> | null | undefined,
  exam: string | null | undefined
): SubjectScope {
  // Class 1–10 students: NCERT has one Science book (no Physics/Chemistry/
  // Biology split) plus Mathematics — regardless of exam label. Without this
  // a Class 6 "Boards" learner was offered PCMB chips everywhere.
  //
  // The `!isInstitutionAccount` guard is gone on purpose: a Class 6 student who
  // happens to be enrolled at a school is STILL a Class 6 student, and a school
  // whose faculty roster names no subjects (or names only "Science") used to
  // fall through to ALL_SUBJECTS — Physics/Chemistry/Biology chips for a
  // learner who has one Science book.
  const juniorClass = juniorClassNumber(
    user && user.role === 'student' ? (user as Pick<UserProfile, 'standardClass'>).standardClass : undefined,
  );
  if (juniorClass !== null) {
    return { subjects: [...JUNIOR_SUBJECTS], source: 'exam', label: `Class ${juniorClass} subjects` };
  }
  if (isInstitutionAccount(user)) {
    const fromRoster = (institution?.enrolledTeachers || []).flatMap((t) => parseSubjects(t.subject));
    const own = user?.role === 'teacher' ? parseSubjects([user.subjects, user.subject]) : [];
    const taught = orderSubjects([...fromRoster, ...own]);
    const name = institution?.name?.trim();
    if (taught.length) {
      return { subjects: taught, source: 'institution', label: name ? `Taught at ${name}` : 'Subjects taught at your institute' };
    }
    return {
      subjects: ALL_SUBJECTS,
      source: 'institution',
      label: name ? `${name} · all school subjects` : 'All school subjects',
    };
  }
  const examName = String(exam || '').trim();
  return {
    subjects: subjectsForExam(examName),
    source: 'exam',
    label: examName && examName !== 'All' ? `${examName} subjects` : 'All subjects',
  };
}
