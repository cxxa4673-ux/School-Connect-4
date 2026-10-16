import { Institution, SubjectName, UserRole } from '../../types';
import { DESIGNATION_TITLES } from '../../lib/designations';

export type AuthIdentifierKind = 'email' | 'phone' | null;

export const AUTH_ROLES: { value: UserRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'teacher', label: 'Teacher' },
];

export const AUTH_TEACHER_SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
export const AUTH_INSTITUTION_TYPES: Institution['type'][] = ['School', 'Coaching Institute', 'Tuition Center'];
/**
 * The designation an institute account may carry.
 *
 * 'Teacher' is here for the founder shape — the tuition owner who teaches
 * their own batch. They pick "Teacher / Founder" as their institute ROLE and
 * the designation follows, so the form never asks a teacher to call themselves
 * a Principal.
 *
 * Derived from the one map, so the title a profile shows and the designation
 * that grants its powers can never drift apart.
 */
export const AUTH_DESIGNATIONS: string[] = Object.values(DESIGNATION_TITLES);

/** Detect whether the user is typing an email address, a mobile number, or neither yet. */
export function detectIdentifierKind(raw: string): AuthIdentifierKind {
  const t = raw.trim();
  if (!t) return null;
  if (t.includes('@')) return 'email';
  const digits = t.replace(/[^\d+]/g, '');
  if (/^\+?\d{10,15}$/.test(digits)) return 'phone';
  return null;
}

/** True when an error string describes an OAuth redirect_uri mismatch. */
export function isOAuthRedirectMismatchError(error: string): boolean {
  return (
    /redirect_uri_mismatch/i.test(error) ||
    (/redirect_uri/i.test(error) && /mismatch|blocked|invalid request/i.test(error))
  );
}

/** True when an error string describes invalid email/password login credentials. */
export function isCredentialMismatchError(error: string): boolean {
  return /invalid login credentials|invalid credentials|incorrect email or password|incorrect password/i.test(
    error
  );
}

/** Normalize an unknown thrown error into a plain message string. */
export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.trim()) return err;
  return fallback;
}
