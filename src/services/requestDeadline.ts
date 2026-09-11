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

/** Returns an abort signal for `fetch`, or undefined on ancient browsers. */
export function deadlineSignal(ms: number = DEFAULT_AI_TIMEOUT_MS): AbortSignal | undefined {
  const ctor = (globalThis as { AbortSignal?: { timeout?: (ms: number) => AbortSignal } }).AbortSignal;
  return typeof ctor?.timeout === 'function' ? ctor.timeout(ms) : undefined;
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
  const reason = String((err as Error)?.message || err);
  return new Error(`Server se connect nahi ho paya${reason ? ` (${reason})` : ''}. Internet check karke retry karein.`);
}
