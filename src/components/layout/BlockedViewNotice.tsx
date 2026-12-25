import React from 'react';
import { Button } from '../ui/Button';
import { useApp } from '../../context/AppContext';
import { canSelectExam, isSchoolOnly } from '../../lib/trackRules';
import { canUserAccessView } from '../../lib/viewRoute';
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
        ? 'section (Previous Year Questions) belongs to the exam-prep track, and you are on the school / class track. Profile → Exam prep me exam add karo — PYQs usi ke liye khulte hain.'
        : 'section (Previous Year Questions) belongs to the exam-prep track. Class 1–8 has no entrance-exam track, so your scope stays the school / class syllabus.'
      : null;

  // A view refused under the previous role is not locked for this one. A track
  // refusal still counts: the role may open the screen, this account may not.
  if (!trackNotice && currentUser && canUserAccessView(currentUser, blockedView)) return null;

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
      className="mx-auto mt-2 flex max-w-7xl flex-wrap items-start gap-2.5 rounded-lg border border-[#fcd34d] bg-[#fffbeb] px-3 py-2 text-xs text-[#78350f] dark:border-amber-500/30 dark:bg-[#1c1607] dark:text-amber-200 max-sm:mx-0 max-sm:mt-0 max-sm:rounded-none max-sm:border-x-0 max-sm:border-t-0 sm:mx-0 sm:flex-nowrap sm:items-center"
    >
      <ShieldQuestion className="mt-0.5 h-4 w-4 sm:mt-0 shrink-0 text-[#b45309] dark:text-amber-300" aria-hidden="true" />
      <p className="min-w-[60%] flex-1 leading-snug max-sm:order-1">
        <strong className="font-semibold text-inherit">
          {trackNotice ? 'PYQ' : blockedView.replace(/[-_]/g, ' ')}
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
        <Button variant="secondary" className="max-sm:order-3 max-sm:!min-h-9 max-sm:w-full" onClick={() => setIsProfileModalOpen(true)}>
          Open Profile
        </Button>
      )}
      <Button
        variant="ghost"
        className="max-sm:order-2 max-sm:!min-h-8 max-sm:!p-1.5"
        onClick={dismissBlockedView}
        aria-label="Dismiss the blocked-screen notice"
        title="Dismiss"
      >
        <X className="h-3.5 w-3.5 text-[#78350f] dark:text-amber-200" aria-hidden="true" />
      </Button>
    </div>
  );
};

export default BlockedViewNotice;
