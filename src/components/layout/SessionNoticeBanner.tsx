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
import { Button } from '../ui/Button';
import { rearmTimer } from '../../lib/dismissTimer';

export function SessionNoticeBanner(): React.ReactElement | null {
  const { isSessionDegraded, retrySessionUpgrade } = useApp();
  const [busy, setBusy] = useState(false);
  const busyTimer = React.useRef<number | null>(null);
  const [dismissed, setDismissed] = useState(false);

  if (!isSessionDegraded || dismissed) return null;

  const handleRetry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await retrySessionUpgrade();
    } catch {
      // The banner already states what a stuck device session means; this only
      // stops the rejection becoming an uncaught promise on the click.
    } finally {
      // The banner disappears on its own once the upgrade lands (context flips
      // isSessionDegraded); this just releases the button.
      // Re-armed so a second press cannot be released twice by the first
      // press's timer (which re-enabled the button mid-retry).
      rearmTimer(busyTimer, () => setBusy(false), 1200);
    }
  };

  return (
    /* Same density treatment as the sync banner: one line, tighter padding,
       shared buttons (audit #9 + #3). */
    <div
      role="status"
      className="mx-4 sm:mx-6 lg:mx-8 mt-2 flex items-center gap-2.5 rounded-lg border border-[var(--pal-line-2)] bg-[var(--pal-info-soft)] px-3 py-1.5 text-xs text-[var(--pal-info)]"
    >
      <span aria-hidden="true">🔌</span>
      <p className="min-w-0 flex-1 truncate">
        <strong>Device session:</strong> you are signed in on this device, but the
        server session could not be established — so progress, chat and tests may
        not sync. Nothing is logged out; the app keeps retrying on its own.
      </p>
      <Button variant="ghost" onClick={handleRetry} loading={busy}>
        {/* the label was a one-off `sky-100` that existed nowhere else
            in the product; it inherits the banner's own sky-200 instead, so the
            notice still reads as "sky" without adding a palette entry. */}
        <span className="text-[var(--pal-info)]">{busy ? 'Connecting…' : 'Connect now'}</span>
      </Button>
      <Button
        variant="ghost"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss the device-session notice"
        title="Dismiss"
      >
        <span aria-hidden="true">✕</span>
      </Button>
    </div>
  );
}

export default SessionNoticeBanner;
