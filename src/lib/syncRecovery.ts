/**
 * One "try syncing again" signal for every data provider.
 *
 * The sync banner's Retry used to bump a counter that only AppContext's own
 * hydration effects listened to. Errors raised by the study layer (flashcards,
 * friends, forum), the institution audit panel or any other independent reader
 * therefore survived every retry — the banner could only disappear after a full
 * reload, which is exactly the "Retry does nothing, banner keeps coming back"
 * report.
 *
 * This module is the shared channel. `refreshSyncErrors()`, the automatic
 * backoff retry and the browser's `online` event all call
 * `requestSyncRecovery()`; each provider subscribes and re-runs its own read.
 * Providers stay independent (no new context dependency), and the event is a
 * no-op outside the browser, so the Node test suite is unaffected.
 */
export const SYNC_RECOVERY_EVENT = 'school-connect:sync-recovery';

/** Ask every subscribed data provider to re-read its collections. */
export function requestSyncRecovery(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SYNC_RECOVERY_EVENT));
}

/** Run `listener` on every recovery request. Returns an unsubscribe function. */
export function subscribeToSyncRecovery(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(SYNC_RECOVERY_EVENT, listener);
  return () => window.removeEventListener(SYNC_RECOVERY_EVENT, listener);
}
