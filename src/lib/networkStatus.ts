/**
 * Small, dependency-free browser connectivity helpers.
 *
 * `navigator.onLine` is not proof that the internet (or Supabase) is reachable,
 * but `false` is a reliable signal that starting REST/WebSocket work is wasteful.
 * Keeping this check in one module also makes server-side rendering and Node
 * tests safe: outside a browser we assume online and let the real request decide.
 */

export function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export type BrowserNetworkListener = (online: boolean) => void;

/** Listen for browser offline/online transitions. No-op outside the browser. */
export function subscribeToBrowserNetwork(listener: BrowserNetworkListener): () => void {
  if (typeof window === 'undefined') return () => {};

  const onOnline = () => listener(true);
  const onOffline = () => listener(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
  };
}

/**
 * Supabase/PostgREST can report transport failures as an Error, a PostgREST
 * error object, or a plain string. This classifier deliberately excludes SQL,
 * RLS and schema errors: those need to stay visible to the operator.
 */
export function isNetworkFailure(error: unknown): boolean {
  if (!error) return false;
  const source = error as {
    name?: unknown;
    message?: unknown;
    details?: unknown;
    hint?: unknown;
    code?: unknown;
  };
  const text = [
    typeof error === 'string' ? error : '',
    source.name,
    source.message,
    source.details,
    source.hint,
    source.code,
  ]
    .filter((part): part is string => typeof part === 'string')
    .join(' ');

  return /failed to fetch|fetch failed|network\s*(?:error|request failed)|networkerror|load failed|internet disconnected|err_internet_disconnected|connection (?:failed|reset|refused|closed)|econn(?:reset|refused)|enotfound|dns|timed?\s*out|timeout|aborterror|the operation was aborted/i.test(
    text
  );
}
