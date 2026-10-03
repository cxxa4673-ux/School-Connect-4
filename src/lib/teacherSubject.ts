import type { UserProfile } from '../types';
import type { SubjectName } from '../types';

/**
 * FIX(m10 / M1): one place that decides "which subject does this teacher teach?"
 *
 * The app stored a teacher's subject in TWO drifting fields:
 *   • `subject`   — a single SubjectName, written by onboarding
 *   • `subjects`  — a SubjectName[], written by the Profile modal's multi-select
 *
 * Every consumer picked its own order, so the sidebar badge, the syllabus portal
 * and the question form could each report a different subject for the same
 * teacher. SyllabusTracker went further and read `department` instead — a field
 * onboarding never writes — then fell back to the literal string 'Physics', so a
 * Chemistry teacher's syllabus matrix opened on the Physics roster.
 *
 * Resolution order (all of these are legitimate ways a subject gets set):
 *   1. an explicit override the caller passes (e.g. the syllabus subject picker)
 *   2. `department`, when it names a real subject — the syllabus picker persists
 *      there via updateUserProfile({ department }), so honouring it keeps the
 *      portal opening on the subject the teacher last chose
 *   3. `subject`   (onboarding)
 *   4. `subjects[0]` (profile modal multi-select)
 *   5. `fallback` — and callers must NOT invent a subject when the teacher never
 *      gave one; prefer an explicit "not set" state.
 */
const VALID_SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'];

function asSubject(value: unknown): SubjectName | undefined {
  return typeof value === 'string' && (VALID_SUBJECTS as string[]).includes(value)
    ? (value as SubjectName)
    : undefined;
}

export function primarySubject(
  user: Pick<UserProfile, 'subject' | 'subjects' | 'department'> | null | undefined,
  opts?: { override?: string | null; fallback?: SubjectName }
): SubjectName | undefined {
  const override = asSubject(opts?.override);
  if (override) return override;
  if (!user) return opts?.fallback;
  return (
    asSubject(user.department) ||
    asSubject(user.subject) ||
    asSubject(user.subjects?.[0]) ||
    opts?.fallback
  );
}

/** True when the teacher never told us a subject — so the UI can say so
 *  honestly instead of silently inventing "Physics". */
export function hasKnownSubject(
  user: Pick<UserProfile, 'subject' | 'subjects' | 'department'> | null | undefined
): boolean {
  return primarySubject(user) !== undefined;
}

export const SUBJECT_CHOICES = VALID_SUBJECTS;
