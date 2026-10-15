/**
 * "Independent Teacher" — the person who teaches AND runs the place.
 *
 * THE PROBLEM THIS SOLVES
 * -----------------------
 * A student account is either independent (nobody manages them) or dependent
 * (linked to an institute). A teacher account had no such split, but the
 * market has one obvious third shape: the tuition/coaching owner who teaches
 * their own batch, prepares their own papers and also enrols students, takes
 * the fees and publishes the institute listing. Forcing that person to pick
 * "Principal" (then they cannot author a question) or "Teacher" (then they
 * cannot manage a single student) meant real institutes had to hire a second
 * account just to use the product.
 *
 * THE SHAPE WE CHOSE
 * ------------------
 * The account stays `role: 'institution_admin'` — that string is what the data
 * layer trusts for "this uid owns an institute row" (RLS, the service-role
 * enrollment routes, the roster writes), and re-implementing it as a fifth
 * role would have meant touching every one of those. On top of it, ONE flag
 * says what the person does inside the institute:
 *
 *   institutionRole: 'admin'   → campus console only (the old behaviour)
 *   institutionRole: 'teacher' → campus console AND the teaching desk
 *
 * So "Independent Teacher" is not a new role, a new CAPABILITY on an account
 * that already owns an institute. Legacy rows have no flag at all and keep
 * behaving exactly as before.
 *
 * The other half of the story is the teacher who has NOT created an institute
 * yet (`role: 'teacher'`, no institution). Those are `isIndependentTeacher`
 * accounts: they can teach, and the Faculty Desk offers them the one step
 * that turns them into a founder (see the "Start your own institute" card).
 */
import type { InstituteRole, UserProfile } from '../types';

/** The two institute-side roles a new institute account can pick. */
export const INSTITUTE_ROLE_OPTIONS: {
  value: InstituteRole;
  label: string;
  hint: string;
}[] = [
  {
    value: 'admin',
    label: 'Principal / Admin',
    hint: 'I run the campus — batches, students, staff, public listing. I do not teach.',
  },
  {
    value: 'teacher',
    label: 'Teacher / Founder',
    hint: 'I teach here AND run it — campus console and the teaching desk, both.',
  },
];

/** The role an institute account gets when nothing else was picked. */
export const DEFAULT_INSTITUTE_ROLE: InstituteRole = 'admin';

/** What a founder is called in the UI. One place, so the two portals agree. */
export const FOUNDER_LABEL = 'Teacher / Founder';

/**
 * True for the account that owns an institute AND teaches there.
 *
 * This is the only flag the view allowlist and the sidebars read — a plain
 * admin (no flag) keeps the campus console only.
 */
export function isTeacherFounder(
  user: Pick<UserProfile, 'role' | 'institutionRole'> | null | undefined
): boolean {
  return !!user && user.role === 'institution_admin' && user.institutionRole === 'teacher';
}

/**
 * True for a teacher who has no institute yet — teaches, manages a personal
 * batch, and may become a founder in one step.
 */
export function isIndependentTeacher(
  user: Pick<UserProfile, 'role' | 'accountType' | 'institutionId'> | null | undefined
): boolean {
  if (!user || user.role !== 'teacher') return false;
  if (user.accountType === 'institution') return false;
  return !user.institutionId || user.institutionId === 'indep';
}

/**
 * The institute-side role of an account, normalised: a profile with no flag is
 * a plain admin (legacy rows), and a teacher is never an institute admin.
 */
export function instituteRoleOf(
  user: Pick<UserProfile, 'role' | 'institutionRole'> | null | undefined
): InstituteRole {
  if (isTeacherFounder(user)) return 'teacher';
  return DEFAULT_INSTITUTE_ROLE;
}

/** The one-line description of what this account is inside the institute. */
export function instituteRoleCaption(
  user: Pick<UserProfile, 'role' | 'institutionRole'> | null | undefined
): string {
  if (isTeacherFounder(user)) return 'Teacher / Founder — you teach here and run the institute.';
  if (user?.role === 'institution_admin') return 'Principal / Admin — you run the campus.';
  return '';
}
