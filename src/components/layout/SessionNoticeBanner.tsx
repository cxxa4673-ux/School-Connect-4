/**
 * Honest notice for a DEVICE-ONLY session.
 *
 * A Google/phone sign-in whose server bridge could not mint a Supabase token
 * leaves the user signed in on this device with nothing server-verifiable
 * behind it. The old behaviour was to log them out a couple of minutes later
 * (the "website apne aap logout ho jaata hai" loop); now the session stays and
 * `upgradeLocalSessionToSupabase()` keeps repairing it in the background.
 *
 * This banner is the visible half of that deal: the user is told WHY some
 * server-backed features may fail, and gets a button that retries the repair
 * immediately instead of waiting for the next watchdog tick. It never appears
 * in local mode (no backend configured), where a device session is normal.
 */
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export function SessionNoticeBanner(): React.ReactElement | null {
  const { isSessionDegraded, retrySessionUpgrade } = useApp();
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!isSessionDegraded || dismissed) return null;

  const handleRetry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await retrySessionUpgrade();
    } finally {
      // The banner disappears on its own once the upgrade lands (context flips
      // isSessionDegraded); this just releases the button.
      setTimeout(() => setBusy(false), 1200);
    }
  };

  return (
    <div
      role="status"
      className="mx-4 sm:mx-6 lg:mx-8 mt-3 rounded-lg border border-sky-500/40 bg-sky-950/40 px-4 py-2.5 text-sm text-sky-200 flex items-center gap-3"
    >
      <span aria-hidden>🔌</span>
      <p className="flex-1 min-w-0">
        <strong>Device session:</strong> you are signed in on this device, but the
        server session could not be established — so progress, chat and tests may
        not sync. Nothing is logged out; the app keeps retrying on its own.
      </p>
      <button
        type="button"
        onClick={handleRetry}
        disabled={busy}
        className="shrink-0 rounded-md border border-sky-500/50 px-2.5 py-1 text-xs font-semibold hover:bg-sky-500/10 disabled:opacity-50"
      >
        {busy ? 'Connecting…' : 'Connect now'}
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        className="shrink-0 rounded-md px-1.5 py-1 text-xs hover:bg-sky-500/10"
      >
        ✕
      </button>
    </div>
  );
}

export default SessionNoticeBanner;
