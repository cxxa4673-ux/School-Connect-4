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
  friend_requests: 'friends',
  ncert_resources: 'NCERT resources',
};

const areaLabel = (table: string): string =>
  forViewer(table, AREA_LABELS[table] || 'some of your data');

const SYNC_FALLBACK = 'it could not be reached just now.';

export function SyncErrorBanner(): React.ReactElement | null {
  const { dataSyncErrors, refreshSyncErrors } = useApp();
  const [retrying, setRetrying] = useState(false);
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
      setTimeout(() => setRetrying(false), 1500);
    }
  };

  return (
    <div className="mx-4 sm:mx-6 lg:mx-8 mt-3 rounded-lg border border-amber-500/40 bg-amber-950/40 px-4 py-2.5 text-sm text-amber-200 flex items-center gap-3">
      <span aria-hidden>⚠️</span>
      <p className="flex-1 min-w-0 truncate">
        <strong>Sync issue{more > 0 ? 's' : ''}:</strong> {areaLabel(table)}
        {more > 0 ? ` (+${more} more)` : ''} —{' '}
        {userFacingMessage(first.message, SYNC_FALLBACK)} Shown data may be
        cached. Your work is safe on this device.
      </p>
      <button
        type="button"
        onClick={handleRetry}
        disabled={retrying}
        className="shrink-0 rounded-md border border-amber-500/50 px-2.5 py-1 text-xs font-semibold hover:bg-amber-500/10 disabled:opacity-50"
      >
        {retrying ? 'Retrying...' : 'Retry'}
      </button>
    </div>
  );
}
