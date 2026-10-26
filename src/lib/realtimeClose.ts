/**
 * Closing a Realtime channel without hanging up a socket that is still dialling.
 *
 * WHAT THE CONSOLE ERROR MEANT
 * ----------------------------
 * `WebSocket is closed before the connection is established` is not a network
 * fault — it is the browser saying the app called `close()` during the opening
 * handshake. Every `supabase.removeChannel()` on a channel that has not yet
 * reached `SUBSCRIBED` does exactly that, and it happens routinely: the chat
 * subscriptions sit behind `isAuthenticated`, which flips during the auth
 * bootstrap (`INITIAL_SESSION` → `SIGNED_IN`), and presence channels are torn
 * down whenever the open conversation changes. Each flip opened a socket and
 * immediately closed it again: three handshakes, three errors, no delivery.
 *
 * The fix is to make removal wait for the socket to settle. A channel that is
 * joining is left alone until it reports `SUBSCRIBED` (then removed — a joined
 * socket closes silently) or a final state, or until the wait budget runs out,
 * so a genuinely stuck socket cannot leak for ever.
 *
 * Pure and timer-free so the policy is testable without a browser.
 */

/** Re-check interval while a channel is still joining. */
export const REALTIME_CLOSE_RETRY_MS = 250;

/** Hard ceiling: a socket that never settles is removed anyway. */
export const REALTIME_CLOSE_MAX_WAIT_MS = 5_000;

/** Statuses after which `removeChannel()` cannot interrupt a handshake. */
const SETTLED = new Set(['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED', 'ERRORED']);

export type ChannelClosePlan =
  | { action: 'remove'; reason: 'settled' | 'timeout' }
  | { action: 'wait'; delayMs: number };

/**
 * What to do with a channel we want gone.
 *
 * `status` is the last status the subscription callback reported (`null` when it
 * has not reported anything yet, i.e. the socket is still opening).
 */
export function planChannelClose(status: string | null, waitedMs: number): ChannelClosePlan {
  if (status && SETTLED.has(status)) return { action: 'remove', reason: 'settled' };
  if (waitedMs >= REALTIME_CLOSE_MAX_WAIT_MS) return { action: 'remove', reason: 'timeout' };
  return { action: 'wait', delayMs: Math.min(REALTIME_CLOSE_RETRY_MS, REALTIME_CLOSE_MAX_WAIT_MS - waitedMs) };
}
