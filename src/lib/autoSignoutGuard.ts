/**
 * Circuit breaker for AUTOMATIC sign-outs.
 *
 * The auto-logout loop this app kept re-growing was never one bad check — it was
 * a bad check that got to run again, and again, on every tick and every reload.
 * Each individual fix (device-backed sessions are not "rejected", network errors
 * are never fatal, replayed OAuth callbacks are cleaned) removes one trigger, but
 * nothing stopped a *future* trigger from producing the same visible symptom:
 * signed in → tick → signed out → boot restores → signed in → tick → …
 *
 * So the decision to sign somebody out without them asking is now budgeted:
 * two automatic sign-outs per browser per 30 minutes. A genuine "this account was
 * deleted" verdict still signs the user out immediately — that is the FIRST one.
 * What cannot happen any more is the repetition, and repetition is the entire bug.
 *
 * When the budget is spent the shell stays signed in on its device session, the
 * degraded-session banner explains that sync is limited, and the silent repair
 * path keeps trying. Failing open (storage blocked, corrupt log) preserves the
 * old behaviour rather than trapping anyone in a signed-out state.
 */

const KEY = 'sc_auto_signout_log';

/** Sliding window we look back over for previous automatic sign-outs. */
export const AUTO_SIGNOUT_WINDOW_MS = 30 * 60_000;

/** Automatic sign-outs allowed inside that window before the breaker trips. */
export const MAX_AUTOMATIC_SIGNOUTS = 2;

export interface AutoSignoutDecision {
  /** False once the budget for this window is spent. */
  allowed: boolean;
  /** Sign-outs inside the window, including this one when `allowed`. */
  recent: number;
  /** How long until the oldest record leaves the window (0 when allowed). */
  retryInMs: number;
}

/** Timestamps inside the window, oldest first. Unreadable storage counts as none. */
function readLog(now: number): number[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
      .filter((t) => t <= now && now - t < AUTO_SIGNOUT_WINDOW_MS)
      .sort((a, b) => a - b);
  } catch {
    // Private mode, disabled storage, or a corrupt value: no history to honour.
    return [];
  }
}

function writeLog(entries: number[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    /* non-blocking — the breaker is a safety net, never a hard dependency */
  }
}

/**
 * Asks permission to sign the user out automatically, recording the attempt when
 * it is granted. Call this at the top of every non-user-initiated sign-out.
 */
export function requestAutomaticSignOut(now: number = Date.now()): AutoSignoutDecision {
  const entries = readLog(now);
  if (entries.length >= MAX_AUTOMATIC_SIGNOUTS) {
    return {
      allowed: false,
      recent: entries.length,
      retryInMs: Math.max(0, entries[0] + AUTO_SIGNOUT_WINDOW_MS - now),
    };
  }
  writeLog([...entries, now]);
  return { allowed: true, recent: entries.length + 1, retryInMs: 0 };
}

/** Automatic sign-outs recorded in the current window (for tests and diagnostics). */
export function automaticSignOutCount(now: number = Date.now()): number {
  return readLog(now).length;
}

/** True when the breaker has already tripped — i.e. a loop was caught. */
export function autoSignOutTripped(now: number = Date.now()): boolean {
  return readLog(now).length >= MAX_AUTOMATIC_SIGNOUTS;
}

/**
 * Resets the budget. Called when a real Supabase session hydrates: a healthy
 * session is proof the loop is over, so the next genuine rejection must be
 * allowed to sign the user out again.
 */
export function clearAutomaticSignOutLog(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* non-blocking */
  }
}
