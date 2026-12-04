import React from 'react';
import { Button } from '../ui/Button';
import { useApp } from '../../context/AppContext';
import { canSelectExam, isSchoolOnly } from '../../lib/trackRules';
import { ShieldQuestion, X } from 'lucide-react';

/**
 * "That link was for a different role" — QA-STU-01 (2026-09-14 student sweep).
 *
 * The router refuses a view the signed-in role does not own and sends the
 * visitor to their own portal. Refusing it *silently* is how a student ends up
 * thinking the app broke when a teacher shared a link, so AppContext keeps the
 * refused view for one render and this banner explains the snap-back: what was
 * locked, who it belongs to, and how to get out of the way.
 */
export const BlockedViewNotice: React.FC = () => {
  const { blockedView, dismissBlockedView, currentUser, setIsProfileModalOpen } = useApp();
  if (!blockedView) return null;

  /**
   * A refused track view is not "that link was for another role".
   *
   * `pyq` is refused when the student is on the SCHOOL track (an empty prep
   * list, or a Class 1–8 profile). That is their own account, so the role
   * wording below ("a screen for another part of School-Connect") would be
   * nonsense — and worse, it would hide the way to turn the screen on.
   */
  const trackNotice =
    blockedView === 'pyq' && isSchoolOnly(currentUser)
      ? canSelectExam(currentUser.standardClass)
        ? 'Previous Year Questions belongs to the exam-prep track, and you are on the school / class track. Profile → Exam prep me exam add karo — PYQs usi ke liye khulte hain.'
        : 'Previous Year Questions belongs to the exam-prep track. Class 1–8 has no entrance-exam track, so your scope stays the school / class syllabus.'
      : null;

  const owner = blockedView.startsWith('teacher-')
    ? 'a teacher'
    : blockedView.startsWith('institution-')
    ? 'an institution admin'
    : blockedView.startsWith('parent-')
    ? 'a parent'
    : blockedView.startsWith('student-')
    ? 'a student'
    : 'another part of School-Connect';

  return (
    <div
      role="status"
      aria-live="polite"
      data-blocked-view={blockedView}
      /* Palette tokens, not Tailwind amber: these notices render above the
       * portal shells, where the desk's own theme switch (data-bs-theme) can
       * disagree with the app theme on <html>. The --pal-* tokens follow the
       * surface the notice actually sits on. */
      className="mx-auto mt-2 flex max-w-7xl items-center gap-2.5 rounded-lg border border-[var(--pal-line-2)] bg-[var(--pal-warn-soft)] px-3 py-1.5 text-xs text-[var(--pal-warn)] sm:mx-0"
    >
      <ShieldQuestion className="h-4 w-4 shrink-0 text-[var(--pal-warn)]" aria-hidden="true" />
      <p className="flex-1 leading-snug">
        <strong className="font-semibold">
          {blockedView.replace(/[-_]/g, ' ')}
        </strong>{' '}
        {trackNotice ?? (
          <>
            is a screen for {owner} — it stayed locked for your{' '}
            {currentUser?.role ? currentUser.role.replace('_', ' ') : 'student'} account, so
            here&apos;s your own dashboard instead.
          </>
        )}
      </p>
      {trackNotice && canSelectExam(currentUser.standardClass) && (
        <Button variant="secondary" onClick={() => setIsProfileModalOpen(true)}>
          Open Profile
        </Button>
      )}
      <Button
        variant="ghost"
        onClick={dismissBlockedView}
        aria-label="Dismiss the blocked-screen notice"
        title="Dismiss"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
};

export default BlockedViewNotice;
