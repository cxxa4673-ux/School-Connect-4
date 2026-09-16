import React from 'react';
import { useApp } from '../../context/AppContext';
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
  const { blockedView, dismissBlockedView, currentUser } = useApp();
  if (!blockedView) return null;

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
      className="mx-auto mt-2 flex max-w-7xl items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 sm:mx-0"
    >
      <ShieldQuestion className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <p className="flex-1 leading-snug">
        <strong className="font-semibold text-amber-50">
          {blockedView.replace(/[-_]/g, ' ')}
        </strong>{' '}
        is a screen for {owner} — it stayed locked for your{' '}
        {currentUser?.role ? currentUser.role.replace('_', ' ') : 'student'} account, so here&apos;s
        your own dashboard instead.
      </p>
      <button
        type="button"
        onClick={dismissBlockedView}
        aria-label="Dismiss"
        className="rounded-md p-1 text-amber-200/70 transition hover:bg-amber-500/15 hover:text-amber-50"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export default BlockedViewNotice;
