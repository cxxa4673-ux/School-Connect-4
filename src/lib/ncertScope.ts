import { SubjectName, UserProfile } from '../types';

/**
 * NCERT syllabus scope per exam — which class levels' books a learner sees.
 * JEE/NEET span Class 11 + 12; board exams map to their own class; anything
 * else (SSC/UPSC/NDA) falls back to the 11–12 library we ship today.
 * A learner without a target exam sees exactly their own class's books.
 */
const EXAM_CLASSES: Record<string, number[]> = {
  'JEE Main': [11, 12],
  'JEE Advanced': [11, 12],
  'NEET UG': [11, 12],
  'CBSE Class 12': [12],
  'CBSE Class 11': [11],
  'CBSE Class 10': [10],
  'SSC CGL': [11, 12],
  'UPSC CSE': [11, 12],
  'NDA / CDS': [11, 12],
};

/** NCERT subjects the exam syllabus actually uses (boards use all four). */
const EXAM_SUBJECTS: Record<string, SubjectName[]> = {
  'JEE Main': ['Physics', 'Chemistry', 'Mathematics'],
  'JEE Advanced': ['Physics', 'Chemistry', 'Mathematics'],
  'NEET UG': ['Physics', 'Chemistry', 'Biology'],
};

const ALL_NCERT_SUBJECTS: SubjectName[] = [
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
];

/**
 * Class 6–10 me NCERT ke paas Physics/Chemistry/Biology alag books nahi hain —
 * ek hi "Science" book hai, aur Mathematics. Isliye junior classes ka subject
 * set alag hai: 'Science' + 'Mathematics'.
 */
const JUNIOR_SUBJECTS: SubjectName[] = ['Science', 'Mathematics'];

export const ncertClassesFor = (
  u: Pick<UserProfile, 'targetExam' | 'standardClass'>,
): number[] => {
  if (u.targetExam && EXAM_CLASSES[u.targetExam])
    return EXAM_CLASSES[u.targetExam];
  const own = parseInt(String(u.standardClass || '').replace(/\D/g, ''), 10);
  if (Number.isFinite(own) && own >= 1 && own <= 12) return [own];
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
  return u?.targetExam && EXAM_SUBJECTS[u.targetExam]
    ? [...EXAM_SUBJECTS[u.targetExam]]
    : [...ALL_NCERT_SUBJECTS];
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
