import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Deploy-safe `React.lazy` — the fix for "Failed to fetch dynamically imported
 * module: …/assets/<Screen>-<hash>.js".
 *
 * WHAT HAPPENS WITHOUT THIS
 * -------------------------
 * Vite names every chunk with a content hash. A user who had the app open (or
 * a cached HTML shell) during a redeploy still asks for the OLD hash — which
 * the new deployment no longer serves — and the dynamic import dies with
 * "Failed to fetch dynamically imported module". The screen then shows the
 * error card and the user has to figure out on their own that a refresh fixes
 * it. Every SPA that ships chunks hits this; the big players treat it as a
 * first-class failure mode.
 *
 * WHAT safeLazy DOES (three layers, in order)
 * -------------------------------------------
 * 1. RETRY — once, after a short pause. Covers transient network drops and
 *    mid-deploy races (the chunk exists again a second later).
 * 2. RECOVER — if the retry fails the same way, the hash is gone for good:
 *    this page is running stale code. Reload ONCE so the browser fetches the
 *    new HTML, which references the new chunk hashes. The skeleton stays up
 *    while the reload happens, so the user never sees an error screen.
 * 3. SURFAC — the reload is rate-limited (sessionStorage cooldown) so a
 *    genuinely broken asset can never cause a reload loop; after the cooldown
 *    the error propagates to the nearest error boundary, which offers a
 *    manual retry instead.
 *
 * `prefetch()` on the returned component warms the chunk before the user
 * clicks (nav hover / idle time) so the first open is instant — see
 * `lib/viewPrefetch.ts`.
 */

/** Every phrasing of "the chunk file could not be loaded" across browsers. */
const CHUNK_ERROR_PATTERN =
  /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|chunkloaderror|loading css chunk.*failed|unable to preload css|dynamically imported module/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  if ((error as { name?: string }).name === 'ChunkLoadError') return true;
  const message = String((error as { message?: unknown })?.message ?? error);
  return CHUNK_ERROR_PATTERN.test(message);
}

const RELOAD_STAMP_KEY = 'sc_chunk_reload_at';
/** One auto-recovery reload per tab per this window — the anti-loop guard. */
const RELOAD_COOLDOWN_MS = 20_000;

/**
 * Reloads the page once to pick up the new deployment's HTML (and therefore
 * the new chunk hashes). Returns true when a reload was triggered; false when
 * it was suppressed (cooldown) or impossible (no window) — callers then fall
 * back to showing their error UI.
 */
export function reloadForFreshDeploy(reason: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(RELOAD_STAMP_KEY) || '0');
    if (Number.isFinite(last) && now - last < RELOAD_COOLDOWN_MS) {
      // Already reloaded for a stale chunk recently and it STILL failed:
      // reloading again would loop. Hand the error to the boundary instead.
      console.warn('[safeLazy] chunk load failed; auto-reload suppressed by cooldown:', reason);
      return false;
    }
    window.sessionStorage.setItem(RELOAD_STAMP_KEY, String(now));
  } catch {
    // Storage blocked (private mode etc.) — still allow the single reload;
    // the cooldown is a nicety, not the safety mechanism itself.
  }
  try {
    console.warn('[safeLazy] stale deploy detected — reloading once for fresh assets:', reason);
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export interface PrefetchableLazy<T extends ComponentType<any>>
  extends LazyExoticComponent<T> {
  /**
   * Fire-and-forget warm-up: starts downloading/evaluating this view's chunk
   * so a later render resolves from the module cache instantly. Safe to call
   * any number of times and at any point (before/after the component renders).
   */
  prefetch(): void;
}

/**
 * Drop-in replacement for `React.lazy` with chunk-failure recovery.
 *
 * The loader keeps the exact `lazy()` contract (a promise of a module with a
 * default export, or of the component itself), so existing call sites only
 * change `lazy(` → `safeLazy(`.
 */
export function safeLazy<T extends ComponentType<any>>(
  loader: () => Promise<T | { default: T }>
): PrefetchableLazy<T> {
  const normalize = (mod: T | { default: T }): { default: T } =>
    mod && typeof mod === 'object' && 'default' in (mod as { default: unknown })
      ? (mod as { default: T })
      : { default: mod as T };

  const loadOnce = () => loader().then(normalize);

  const loadWithRecovery = async (): Promise<{ default: T }> => {
    try {
      return await loadOnce();
    } catch (first) {
      if (!isChunkLoadError(first)) throw first;
      // Layer 1: transient failure — wait briefly and try the same URL again.
      await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        return await loadOnce();
      } catch (second) {
        if (!isChunkLoadError(second)) throw second;
        // Layer 2: the chunk hash is gone (stale deploy). Reload once onto the
        // fresh HTML; while that happens the Suspense fallback (skeleton)
        // stays visible, so the promise intentionally never settles.
        if (reloadForFreshDeploy(String((second as Error)?.message ?? second))) {
          return new Promise<{ default: T }>(() => {});
        }
        // Layer 3: reload suppressed/failed — let the error boundary speak.
        throw second;
      }
    }
  };

  let load: (() => Promise<{ default: T }>) | null = null;
  const component = lazy(() => {
    if (!load) load = loadWithRecovery;
    return load();
  }) as PrefetchableLazy<T>;

  component.prefetch = () => {
    void loadWithRecovery().catch(() => {
      // Prefetch is a pure optimisation: its failures (including the suppressed
      // reload path) must never surface — the real render retries on its own.
    });
  };

  return component;
}