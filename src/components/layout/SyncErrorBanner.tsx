/**
 * M16 — honest sync-failure banner. Data reads return [] on failure by design
 * (offline-first), so without this a backend outage looked exactly like "no
 * data". When any collection failed to sync, say so + offer a retry.
 *
 * IMPORTANT: The retry button does a SOFT retry (re-fetches data without
 * reloading the page) instead of window.location.reload(). A full page reload
 * re-runs the auth hydration, which can trigger the session revalidation poll
 * and potentially sign the user out if there's a transient network issue —
 * the exact bug that caused "retry → login page" loops.
 */
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { forViewer, userFacingMessage } from '../../lib/userFacingError';
import { Button } from '../ui/Button';
import { rearmTimer } from '../../lib/dismissTimer';

/**
 * `dataSyncErrors` is keyed by the SUPABASE TABLE NAME and its `message` is the
 * driver's own text — an RLS denial, `column questions_safe.deleted_at does not
 * exist`, a PostgREST hint. Both were printed verbatim into this banner, which
 * the docblock below notes can stay pinned over the whole app, so every user
 * read the database schema and the deployment's migration state.
 *
 * The table name becomes an area label (with the real name kept for the dev
 * panel) and the message goes through the same sanitizer every other rendered
 * error uses. The banner's JOB — "this data may be stale, your work is safe,
 * here is a retry" — is unchanged, and so is the soft-retry behaviour.
 */
const AREA_LABELS: Record<string, string> = {
  tests: 'tests',
  questions: 'the question bank',
  test_attempts: 'your test attempts',
  profiles: 'profiles',
  flashcards: 'flashcards',
  mind_maps: 'mind maps',
  study_sessions: 'study sessions',
  daily_goals: 'daily goals',
  bookmarks: 'bookmarks',
  chat_channels: 'chats',
  chat_messages: 'chat messages',
  marketplace_items: 'marketplace listings',
  student_syllabus: 'syllabus progress',
  student_syllabus_records: 'syllabus progress',
  syllabus_chapters: 'syllabus chapters',
  friend_requests: 'friends',
  study_friends: 'friends',
  study_groups: 'study groups',
  forum_threads: 'the discussion forum',
  audit_logs: 'the activity log',
  preparation_records: 'preparation records',
  exam_options: 'exam options',
  class_options: 'class options',
  institution_profile: 'institution profile',
  institution_profile_safe: 'institution profile',
  tests_readable: 'tests',
  store_orders: 'store orders',
  store_content: 'store content',
  store_reviews: 'store reviews',
  store_payouts: 'store payouts',
  ncert_resources: 'NCERT resources',
};

const areaLabel = (table: string): string =>
  forViewer(table, AREA_LABELS[table] || 'some of your data');

const SYNC_FALLBACK = 'it could not be reached just now.';

export function SyncErrorBanner(): React.ReactElement | null {
  const { dataSyncErrors, refreshSyncErrors } = useApp();
  const [retrying, setRetrying] = useState(false);
  const retryTimer = React.useRef<number | null>(null);
  const entries = Object.entries(dataSyncErrors || {});
  if (entries.length === 0) return null;

  const [table, first] = entries[0];
  const more = entries.length - 1;

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      // Soft retry: just refresh the sync errors which triggers a re-fetch of
      // all collections from the backend. No page reload, no auth re-hydration.
      refreshSyncErrors();
    } finally {
      // Give the UI a moment to reflect the new state
      // One re-armed timer: two retries in a row used to re-enable the button
      // while the second retry was still running.
      rearmTimer(retryTimer, () => setRetrying(false), 1500);
    }
  };

  return (
    /* this banner was `px-4 py-2.5 text-sm` with three lines of copy,
       so it pushed the whole view down — most visibly on the chat screen, which
       is exactly one viewport tall. Same information, one dense line: smaller
       type, tighter padding, truncation instead of wrapping, and the retry is a
       shared ghost button (audit #3) rather than a bespoke amber pill. */
    <div
      role="status"
      aria-live="polite"
      className="mx-4 sm:mx-6 lg:mx-8 mt-2 flex items-center gap-2.5 rounded-lg border border-[var(--pal-line-2)] bg-[var(--pal-warn-soft)] px-3 py-1.5 text-xs text-[var(--pal-warn)]"
    >
      <span aria-hidden="true">⚠️</span>
      <p className="min-w-0 flex-1 truncate">
        <strong>Sync issue{more > 0 ? 's' : ''}:</strong> {areaLabel(table)}
        {more > 0 ? ` (+${more} more)` : ''} —{' '}
        {userFacingMessage(first.message, SYNC_FALLBACK)} Shown data may be
        cached. Your work is safe on this device.
      </p>
      <Button variant="ghost" onClick={handleRetry} loading={retrying}>
        <span className="text-[var(--pal-warn)]">Retry</span>
      </Button>
    </div>
  );
}
