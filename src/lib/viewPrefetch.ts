/**
 * Route-chunk prefetch registry.
 *
 * The problem this solves: every screen is a lazy chunk (code splitting keeps
 * the first load small), but a chunk only downloads when the user actually
 * navigates there — so the FIRST open of any tab always waits on the network.
 * That wait is what "tab khulne me der lagti hai" feels like.
 *
 * The fix (standard practice at the big SPA shops): start the download BEFORE
 * the click.
 *   • Nav items call `prefetchView(view)` on hover / focus / touchstart — by
 *     the time the finger lifts, the chunk is usually already cached.
 *   • After sign-in, `warmViews([...])` trickles the role's most-used chunks
 *     in during idle time, so even touch-only visitors get the warm cache.
 *
 * This module is deliberately dependency-free (no React, no imports from
 * App.tsx) so nav components and App.tsx can both use it without a cycle:
 * App.tsx REGISTERS its lazy components' prefetch functions at module init.
 */

type PrefetchFn = () => void;

/** view id → the prefetch functions registered for it (usually one). */
const registry = new Map<string, PrefetchFn[]>();
/** view ids whose chunks have already been kicked off (never re-download). */
const started = new Set<string>();

/**
 * Register prefetch functions. Called once from App.tsx after the lazy
 * components are defined. Two forms:
 *
 *   registerViewPrefetch('friends', StudentFriends.prefetch)
 *   registerViewPrefetch({ friends: StudentFriends.prefetch, chat: DoubtChatSystem.prefetch })
 *
 * Registering the same id twice ADDS to its list (a view may map to
 * role-dependent variants); prefetching stays idempotent either way.
 */
export function registerViewPrefetch(
  viewOrTable: string | Record<string, PrefetchFn | PrefetchFn[]>,
  prefetch?: PrefetchFn | PrefetchFn[]
): void {
  const entries: [string, PrefetchFn | PrefetchFn[]][] =
    typeof viewOrTable === 'string'
      ? [[viewOrTable, prefetch as PrefetchFn | PrefetchFn[]]]
      : Object.entries(viewOrTable);
  for (const [view, value] of entries) {
    const list = Array.isArray(value) ? value : [value];
    const existing = registry.get(view);
    registry.set(view, existing ? [...existing, ...list] : list);
  }
}

function runViewPrefetches(view: string): void {
  if (started.has(view)) return;
  const fns = registry.get(view);
  if (!fns || fns.length === 0) return;
  started.add(view);
  for (const fn of fns) {
    try {
      fn();
    } catch {
      // Prefetch must never throw into user-facing event handlers.
    }
  }
}

/**
 * Start downloading the chunk(s) for `view` now. Idempotent — calling it on
 * every mousemove of a nav item costs one Set lookup after the first time.
 * Wire to `onMouseEnter`, `onFocus` and `onTouchStart` of the nav item.
 */
export function prefetchView(view: string): void {
  runViewPrefetches(view);
}

/** True once a view's chunk download has been kicked off (used by tests). */
export function isViewPrefetchStarted(view: string): boolean {
  return started.has(view);
}

/**
 * Idle warm-up for the views a role is likely to open next. Each chunk is
 * staggered (≈350 ms apart) inside idle callbacks so a warm-up never competes
 * with the screen the user is actually looking at.
 */
export function warmViews(views: readonly string[]): void {
  const pending = views.filter((v) => !started.has(v));
  if (pending.length === 0) return;

  const runNext = (index: number) => {
    if (index >= pending.length) return;
    runViewPrefetches(pending[index]);
    // Give the browser a breath between chunks, then schedule the next.
    window.setTimeout(() => scheduleIdle(() => runNext(index + 1)), 350);
  };

  scheduleIdle(() => runNext(0));
}

function scheduleIdle(fn: () => void): void {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(fn, { timeout: 2000 });
  } else {
    w.setTimeout(fn, 1200);
  }
}