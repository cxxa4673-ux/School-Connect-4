import { UserProfile } from '../types';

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

export const seesPYQ = (
  u: Pick<UserProfile, 'role' | 'targetExam' | 'standardClass'>,
) =>
  u.role === 'institution_admin'
    ? true
    : u.role === 'teacher'
      ? false
      : Boolean(u.targetExam || u.standardClass || u.role === 'student');

export const seesClassroomTests = (
  u: Pick<UserProfile, 'role' | 'institutionId'>,
) =>
  u.role === 'teacher'
    ? true
    : u.role === 'institution_admin'
      ? false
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
