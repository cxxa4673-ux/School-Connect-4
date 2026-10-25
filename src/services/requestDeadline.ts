import { forViewer, userFacingMessage } from '../lib/userFacingError';
/**
 * One place that decides how long the browser waits for an AI answer, and how
 * a failure is described.
 *
 * Before this, every AI call (chat, doubt solver, study content, free.ai
 * proxies) fired a bare `fetch` with no deadline: if the server stalled the
 * spinner never stopped, and if the network was down the student saw the
 * browser's own "fetch failed" — which explains nothing.
 */

/** Generous but finite: long enough for a slow model, short enough to notice. */
export const DEFAULT_AI_TIMEOUT_MS = 60_000;

/**
 * Returns an abort signal for `fetch`, or undefined when the browser has no way
 * to make one.
 *
 * `AbortSignal.timeout` is the right primitive but it only exists from Safari 16
 * (2022) — and on every older browser this module's whole reason for existing
 * was missing: the signal came back `undefined`, `fetch` had no deadline, and a
 * stalled server left the spinner turning forever. The fallback builds the same
 * deadline out of `AbortController` + `setTimeout`, so "60 s and then a real
 * message" holds everywhere the app runs. The timer is deliberately not cleared:
 * it fires at most once, long after the request has settled, and aborting a
 * finished request is a no-op.
 */
export function deadlineSignal(ms: number = DEFAULT_AI_TIMEOUT_MS): AbortSignal | undefined {
  const ctor = (globalThis as { AbortSignal?: { timeout?: (ms: number) => AbortSignal } }).AbortSignal;
  if (typeof ctor?.timeout === 'function') return ctor.timeout(ms);

  const controller =
    typeof AbortController === 'function' ? new AbortController() : null;
  if (!controller) return undefined;
  const timer = setTimeout(() => {
    try {
      controller.abort();
    } catch {
      /* already aborted / engine refused — the caller still fails its fetch */
    }
  }, Math.max(0, ms));
  // Node keeps the process alive for a pending timer, and `unref` exists there
  // only; in the browser this is simply absent.
  (timer as unknown as { unref?: () => void }).unref?.();
  return controller.signal;
}

/** True when a fetch failed because our own deadline (or the caller) fired. */
export function isAbort(err: unknown): boolean {
  return (err as Error)?.name === 'AbortError' || /timed out|aborted/i.test(String((err as Error)?.message || ''));
}

/**
 * Turn a rejected `fetch` into a message worth showing.
 *
 * `fetch` rejects with TypeError("fetch failed") for any network problem, and
 * with an AbortError when our deadline fires — neither names the real cause.
 */
export function describeNetworkError(err: unknown, ms: number = DEFAULT_AI_TIMEOUT_MS): Error {
  if (isAbort(err)) {
    return new Error(`Server ne ${Math.round(ms / 1000)} second me jawab nahi diya — thodi der baad try karein.`);
  }
  // This message is written FOR the visitor ("Internet check karke retry karein"),
  // so the raw cause does not belong in it: a fetch failure can carry a proxy or
  // TLS detail, and an upstream proxy can echo server wording. Dev panel keeps it.
  const reason = String((err as Error)?.message || err);
  // Empty when the raw cause is nothing but deployment detail — a bare
  // "Server se connect nahi ho paya. Internet check karke retry karein." is a
  // better sentence than one with empty brackets bolted on.
  const clean = userFacingMessage(reason, '');
  const because = forViewer(reason ? ` (${reason})` : '', clean ? ` (${clean})` : '');
  return new Error(`Server se connect nahi ho paya${because}. Internet check karke retry karein.`);
}
