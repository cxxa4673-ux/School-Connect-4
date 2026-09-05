import type { AppView } from '../context/AppContext';

/**
 * Address-bar <-> view synchronisation.
 *
 * Navigation in this app is React state (`setCurrentView`), which never touched
 * the history stack. Every screen therefore shared a single history entry, so
 * the browser Back button either did nothing or navigated out of the app
 * entirely. These helpers give each view a real history entry and let a
 * popstate drive the state back.
 *
 * A query param (`?view=…`) is used rather than the hash because Supabase's
 * OAuth redirect returns its tokens in the hash; routing on the hash would
 * collide with that, and LoginPage deliberately rewrites it. A query param also
 * needs no server-side fallback on refresh.
 */

/**
 * Runtime list of every AppView, used to validate `?view=` before trusting it.
 * `satisfies` keeps this honest: add a view to the union in AppContext without
 * adding it here and the build fails.
 */
export const ALL_APP_VIEWS = [
  'dashboard', 'study', 'revise', 'pyq', 'test-series', 'cbt-engine', 'cbt-live',
  'test-result', 'ncert', 'syllabus', 'doubt-chat', 'chat', 'history', 'bookmarks',
  'daily-goals', 'tos', 'privacy', 'parent-mirror', 'parent-reports', 'parent-link',
  'parent-tests', 'teacher-portal', 'teacher-batches', 'teacher-create-question',
  'teacher-create-test', 'teacher-doubts', 'teacher-marketplace', 'student-marketplace',
  'institution-portal', 'institution-batches', 'institution-students',
  'institution-faculty', 'institution-tests', 'institution-settings', 'ai-tools',
  'mind-maps', 'analytics', 'friends', 'study-groups', 'forum',
] as const satisfies readonly AppView[];

/** Query param that mirrors the current view. */
export const VIEW_PARAM = 'view';

/** True when `value` names a real view rather than arbitrary user input. */
export function isAppView(value: string | null | undefined): value is AppView {
  return typeof value === 'string' && (ALL_APP_VIEWS as readonly string[]).includes(value);
}

/** The view named by the address bar, or null when absent/unrecognised. */
export function viewFromUrl(): AppView | null {
  if (typeof window === 'undefined') return null;
  const candidate = new URLSearchParams(window.location.search).get(VIEW_PARAM);
  return isAppView(candidate) ? candidate : null;
}

/**
 * Write `view` into the address bar.
 *
 * `replace: true` rewrites the current entry instead of adding one. That is what
 * you want for the very first sync (so merely loading the app does not leave an
 * entry the user has to press Back through) and for a browser-driven change
 * (the entry already exists). Everything else pushes, which is what makes Back
 * step through screens.
 *
 * Returns true when the URL was actually changed.
 */
export function syncViewToUrl(view: AppView, opts: { replace: boolean }): boolean {
  if (typeof window === 'undefined') return false;

  const url = new URL(window.location.href);
  if (url.searchParams.get(VIEW_PARAM) === view) return false; // already correct

  url.searchParams.set(VIEW_PARAM, view);
  const next = `${url.pathname}${url.search}${url.hash}`;

  if (opts.replace) {
    window.history.replaceState(window.history.state, '', next);
  } else {
    window.history.pushState({ view }, '', next);
  }
  return true;
}
