import { ExamType, UserProfile } from '../types';
import { isTeacherFounder } from './independentTeacher';

/**
 * Track-visibility rules (P1):
 *  - Only Class 9–12 and Dropper profiles may pick a target exam — younger
 *    students have no exam track, so the onboarding/profile field is hidden.
 *  - PYQ (exam prep) opens when a target exam is set; admins live on the
 *    independent side; teachers stay on the school side.
 *  - Classroom Tests belong to school-connected students and teachers.
 * Existing (grandfathered) target exams are never cleared by these rules —
 * they only gate new selections and navigation visibility.
 */
const EXAM_ELIGIBLE_CLASS = /(Class (9|10|11|12)|Dropper)/i;

export const canSelectExam = (standardClass?: string) =>
  !!standardClass && EXAM_ELIGIBLE_CLASS.test(standardClass);

/** The only exam track a Class 1–8 learner is on: their school boards. */
export const JUNIOR_EXAM: ExamType = 'Boards';

/**
 * The exam a student profile should actually be working in.
 *
 * Class 1–8 has no entrance track, so whatever `targetExam` the profile still
 * carries (a signup default of "JEE Main", or an exam chosen before the class
 * was changed) must NOT drive the app — every exam-scoped screen would keep
 * showing JEE content to a Class 6 student. Those classes resolve to Boards.
 * Class 9–12 / Dropper keep the exam they picked; with none picked they fall
 * back to Boards too, never to a competitive exam they never chose.
 */
export const effectiveExamFor = (
  u: Pick<UserProfile, 'targetExam' | 'standardClass'> | null | undefined,
): ExamType | undefined => {
  if (!u) return undefined;
  const cls = u.standardClass;
  if (cls && !canSelectExam(cls)) return JUNIOR_EXAM;
  if (u.targetExam) return u.targetExam;
  return cls ? JUNIOR_EXAM : undefined;
};

export const seesPYQ = (
  u: Pick<UserProfile, 'role' | 'targetExam' | 'standardClass'>,
) =>
  u.role === 'institution_admin'
    ? true
    : u.role === 'teacher'
      ? false
      : Boolean(u.targetExam || u.standardClass || u.role === 'student');

export const seesClassroomTests = (
  u: Pick<UserProfile, 'role' | 'institutionId' | 'institutionRole'>,
) =>
  u.role === 'teacher'
    ? true
    : u.role === 'institution_admin'
      // A founder (an admin who also teaches) publishes classroom tests for
      // their own batch, so the Classroom Tests list has to be reachable —
      // otherwise the paper they just scheduled is invisible to them.
      ? isTeacherFounder(u)
      : !!u.institutionId;

/** Profile-level gate for the two track views; every other view passes. */
export const trackViewAllowed = (
  view: string,
  u: Pick<UserProfile, 'role' | 'targetExam' | 'institutionId' | 'standardClass'>,
) =>
  view === 'pyq'
    ? seesPYQ(u)
    : view === 'test-series'
      ? seesClassroomTests(u)
      : true;
