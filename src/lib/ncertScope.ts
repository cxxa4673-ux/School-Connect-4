import { SubjectName, UserProfile } from '../types';
import { subjectsForExam } from './subjectScope';

/**
 * NCERT syllabus scope per exam — which class levels' books a learner sees.
 * JEE/NEET span Class 11 + 12; board exams map to their own class; anything
 * else (SSC/UPSC/NDA) falls back to the 11–12 library we ship today.
 * A learner without a target exam sees exactly their own class's books.
 */
const EXAM_CLASSES: Record<string, number[]> = {
  'JEE Main': [11, 12],
  'JEE Advanced': [11, 12],
  'NEET': [11, 12],
  'NEET UG': [11, 12],
  'CUET UG': [12],
  'CBSE Class 12': [12],
  'CBSE Class 11': [11],
  'CBSE Class 10': [10],
  'SSC CGL': [11, 12],
  'UPSC CSE': [11, 12],
  'NDA': [11, 12],
  'NDA / CDS': [11, 12],
};

/** NCERT subjects the exam syllabus actually uses (boards use all four). */
const EXAM_SUBJECTS: Record<string, SubjectName[]> = {
  'JEE Main': ['Physics', 'Chemistry', 'Mathematics'],
  'JEE Advanced': ['Physics', 'Chemistry', 'Mathematics'],
  'NEET': ['Physics', 'Chemistry', 'Biology'],
  'NEET UG': ['Physics', 'Chemistry', 'Biology'],
  'NDA': ['Physics', 'Chemistry', 'Mathematics'],
  'NDA / CDS': ['Physics', 'Chemistry', 'Mathematics'],
};

const ALL_NCERT_SUBJECTS: SubjectName[] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
];

/**
 * Class 1–10 me NCERT ke paas Physics/Chemistry/Biology alag books nahi hain —
 * ek hi "Science" book hai, aur Mathematics. Isliye junior classes ka subject
 * set alag hai: 'Science' + 'Mathematics'.
 */
const JUNIOR_SUBJECTS: SubjectName[] = ['Science', 'Mathematics'];

export const parseClassNumber = (raw?: string | number | null): number | null => {
  if (raw == null || raw === '') return null;
  const m = String(raw).match(/\b(1[0-2]|[1-9])\b/);
  if (m) return Number(m[1]);
  const n = parseInt(String(raw).replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n >= 1 && n <= 12 ? n : null;
};

export const ncertClassesFor = (
  u?: Pick<UserProfile, 'targetExam' | 'standardClass'> | null,
): number[] => {
  if (!u) return [11, 12];
  const own = parseClassNumber(u.standardClass);
  if (u.targetExam && EXAM_CLASSES[u.targetExam]) {
    const examClasses = [...EXAM_CLASSES[u.targetExam]];
    // Foundation students (Class 1–10) who also picked a senior exam (e.g. JEE/NEET)
    // keep their own class first so their own class NCERT/Library never disappears.
    if (own && !examClasses.includes(own)) {
      return [own, ...examClasses];
    }
    return examClasses;
  }
  const examOwn = parseClassNumber(u.targetExam);
  if (own) return [own];
  if (examOwn) return [examOwn];
  return [11, 12];
};

/**
 * Ek class ke liye kaunse subjects ki NCERT books dikhni chahiye.
 * Class 10 tak `Science` + `Mathematics`; 11–12 me exam ka subject set
 * (JEE = PCM, NEET = PCB, warna chaaron).
 */
export const ncertSubjectsForClass = (
  classLevel: number,
  u?: Pick<UserProfile, 'targetExam'>,
): SubjectName[] => {
  if (classLevel <= 10) return [...JUNIOR_SUBJECTS];
  const exam = String(u?.targetExam || '').trim();
  if (!exam) return [...ALL_NCERT_SUBJECTS];
  // Curated map first (it also covers exams the stream regexes cannot read,
  // like NDA / CDS → PCM). Anything else goes through the SAME subject rules
  // the rest of the app uses (`subjectsForExam`), so an exam added from
  // "Exams & Classes" (WBJEE, BITSAT, IIT JAM…) does not silently pull all
  // four NCERT subjects into a JEE-style library.
  return EXAM_SUBJECTS[exam] ? [...EXAM_SUBJECTS[exam]] : [...subjectsForExam(exam)];
};

export const ncertSubjectsFor = (
  u: Pick<UserProfile, 'targetExam' | 'standardClass'>,
): string[] =>
  ncertSubjectsForClass(ncertClassesFor(u)[0] ?? 11, u);

/** In-app reader source: the official PDF streamed through our own proxy so
 *  the book opens inside School-Connect, not on the NCERT website. */
export const ncertProxySrc = (url: string, page: number) =>
  '/api/ncert/book?src=' + encodeURIComponent(url) + '#page=' + page;

/** Backup source: the same official PDF served by the Internet Archive's
 *  Wayback Machine. ncert.nic.in is frequently down (or slow enough that the
 *  request times out), so the reader falls back to this copy — exact same
 *  official file, still rendered inside the app, never a site redirect. */
export const ncertArchiveSrc = (url: string) =>
  'https://web.archive.org/web/2024id_/' + url;
