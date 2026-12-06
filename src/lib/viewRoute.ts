import type { AppView } from '../context/AppContext';
import type { UserProfile, UserRole } from '../types';
import { viewsForDesignation } from './designations';
import { PUBLIC_PATH_TO_VIEW, normalizePathname } from '../constants/routes';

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
  'daily-goals', 'student-utilities', 'tos', 'privacy', 'contact', 'refund',
  'parent-mirror', 'parent-reports', 'parent-link',
  'parent-tests', 'teacher-portal', 'teacher-batches', 'teacher-create-question',
  'teacher-create-test', 'teacher-doubts', 'teacher-marketplace',
  'institution-portal', 'institution-batches', 'institution-students',
  'institution-faculty', 'institution-tests', 'institution-settings', 'institution-payments',
  // The register and the week. Both are reachable as `?view=` deep links, so
  // they MUST be listed here — `isAppView()` is what turns a query string into
  // a view, and a screen missing from this array is silently ignored by the
  // popstate handler and by the boot read of the address bar (it renders the
  // console's default tab instead, with no error anywhere).
  'institution-attendance', 'institution-timetable', 'ai-tools',
  'mind-maps', 'mind-map-flashcards', 'analytics', 'friends', 'study-groups', 'forum',
  'book-store', 'seller-panel',
  // Institute Discovery (main): the public directory + one institute's public
  // profile (open for every signed-in role AND for logged-out visitors), the
  // two institution-admin screens that feed the directory, and the platform
  // owner's console (render-gated on the platformAdmin capability).
  'institutes', 'institute-profile', 'institution-public-profile',
  'institution-join-requests', 'admin-console',
] as const satisfies readonly AppView[];

/* -------------------------------------------------------------------------- */
/* Role guard for `?view=` (F2 / FIX(C2) / QA-STU-01 — ONE rule)               */
/*                                                                            */
/* `isAppView()` only proves a value NAMES a view; it says nothing about whether */
/* the signed-in role may open it, so an address-bar edit reached another role's */
/* portal (a student got the faculty question composer, any role got the        */
/* institution admin panel, and `onPopState` walked Back into them too).        */
/*                                                                              */
/* There were, until this branch, THREE answers to that question in the tree: a  */
/* prefix denylist in this file (PR #66), a per-role allowlist in `AppContext`   */
/* (PR #67), and three hand-copied `Set`s in `App.tsx`. They disagreed by design  */
/* — main's own comment conceded popstate gated on the prefix rule while the      */
/* correction effect used the allowlist — so a parent typing `?view=student-      */
/* marketplace` was let in by one and bounced by the other: a flicker, a bogus    */
/* history entry, and a Back button that replays the argument.                   */
/*                                                                              */
/* The allowlist wins because it is the only one that can be KEPT correct: the    */
/* shared screens are listed (that is what fixes the prefix rule's hole),         */
/* `sidebarNavMatchesViewRoles.test.ts` pins the map against the Sidebar's own    */
/* menus so navigation and permission cannot drift, and a view nobody owns is     */
/* unreachable rather than open-by-default (`VIEWS_WITH_AN_OWNER` asserts it).   */
/* `canAccessView` / `homeViewForRole` stay exported as aliases so every existing */
/* importer keeps compiling — with one rule there is nothing left to disagree.    */
/* -------------------------------------------------------------------------- */

export const ROLE_HOME: Record<UserRole, AppView> = {
  student: 'dashboard',
  parent: 'parent-mirror',
  teacher: 'teacher-portal',
  institution_admin: 'institution-portal',
};

const STUDENT_ONLY: AppView[] = [
  'dashboard', 'study', 'revise', 'pyq', 'ncert',
  'book-store',
  'bookmarks', 'daily-goals', 'student-utilities', 'ai-tools', 'mind-maps', 'mind-map-flashcards', 'analytics',
  'friends', 'study-groups',
];
const TEST_VIEWS: AppView[] = ['test-series', 'history', 'test-result', 'cbt-engine', 'cbt-live'];
const SOCIAL_VIEWS: AppView[] = ['doubt-chat', 'chat', 'forum'];
const LEGAL_VIEWS: AppView[] = ['tos', 'privacy', 'contact', 'refund'];
/**
 * Shared tools that every role's sidebar actually offers.
 *
 * These are deliberately separate from STUDENT_ONLY (study/revise/pyq/ncert and
 * the rest of the learner workflow), which stays student-only. What lives here is
 * the tooling the Sidebar renders for teachers, parents and admins too:
 *
 *   teacherMenuItems      → ai-tools, study-groups
 *   parentMenuItems       → ai-tools, study-groups
 *   institutionMenuItems  → ai-tools
 *
 * Without this the allowlist and the navigation disagreed, and because
 * setCurrentView silently redirects a denied view to ROLE_HOME, clicking those
 * sidebar entries did NOTHING AT ALL — the teacher saw "AI Tools" and "Study
 * Groups", clicked, and stayed on the Faculty Portal with no message. A dead
 * button is worse than a hidden one, and `sidebarNavMatchesViewRoles` now pins
 * the invariant so the two lists cannot drift apart again.
 */
const SHARED_TOOLS: AppView[] = ['ai-tools', 'study-groups'];

/**
 * Institute Discovery screens every role (and a logged-out visitor) may open:
 * the public directory and one institute's public profile. Gated for real at
 * the data layer — the public endpoints simply return nothing about
 * unapproved/unlisted institutes.
 */
const PUBLIC_DIRECTORY: AppView[] = ['institutes', 'institute-profile'];
/**
 * The platform owner's console. VIEW_ROLES is keyed by UserRole and this app
 * deliberately has NO fifth role string — the platform admin is a capability
 * (server-verified email match) carried by an ordinary account, so the view is
 * router-allowed for every role and gated at render + by the API itself. The
 * sidebar only offers it when the capability flag is true, so no role ever sees
 * a dead button.
 */
const CAPABILITY_VIEWS: AppView[] = ['admin-console'];

export const VIEW_ROLES: Record<UserRole, AppView[]> = {
  // Test views stay open so teachers/admins keep today's flows (previewing the
  // series, opening a scorecard); the portals and composers are locked down.
  student: [...STUDENT_ONLY, ...TEST_VIEWS, ...SOCIAL_VIEWS, ...LEGAL_VIEWS, 'syllabus', ...PUBLIC_DIRECTORY, ...CAPABILITY_VIEWS],
  // Parent test views are the NH4-framed screens (note + Mirror link), never
  // the live engine; syllabus is the NH1 child tracker.
  parent: [
    'parent-mirror', 'parent-reports', 'parent-link', 'parent-tests',
    'test-series', 'history', 'test-result', 'syllabus',
    ...SOCIAL_VIEWS, ...LEGAL_VIEWS, ...SHARED_TOOLS,
    ...PUBLIC_DIRECTORY, ...CAPABILITY_VIEWS,
  ],
  teacher: [
    'teacher-portal', 'teacher-batches', 'teacher-create-question',
    'teacher-create-test', 'teacher-doubts', 'teacher-marketplace',
    // NOTE: `pyq` is deliberately absent. A teacher's learners are their own
    // school batches — an independent candidate grinding JEE Main / NEET
    // previous-year papers is the STUDENT-role story, not a faculty one. The
    // teacher still authors previous-year questions from Create Question, and
    // reads a paper's history while authoring; they just do not get the
    // learner-facing bank with its "attempt this paper" flow.
    // Apni book bechne/earning dekhne ke liye store pages (sidebar me bhi hain).
    'book-store', 'seller-panel',
    // Library: teacher apne school ka material upload/manage karta hai (aur
    // yahin se Book Store me bhi publish hota hai).
    'ncert',
    ...TEST_VIEWS, ...SOCIAL_VIEWS, ...LEGAL_VIEWS, ...SHARED_TOOLS, 'syllabus',
    ...PUBLIC_DIRECTORY, ...CAPABILITY_VIEWS,
  ],
  institution_admin: [
    'institution-portal', 'institution-batches', 'institution-students',
    'institution-faculty', 'institution-tests', 'institution-settings', 'institution-payments',
    'institution-attendance', 'institution-timetable',
    // Admins live on the independent-candidate side: PYQ yes, Classroom
    // Tests (the school's scheduled series) no. Scorecards + engine stay so
    // their own practice attempts still open. (test-series deliberately nahi.)
    'pyq', 'history', 'test-result', 'cbt-engine', 'cbt-live',
    'book-store', 'seller-panel', 'ncert',
    // Institute Discovery: apni public listing + student join requests.
    'institution-public-profile', 'institution-join-requests',
    ...SOCIAL_VIEWS, ...LEGAL_VIEWS, 'ai-tools',
    ...PUBLIC_DIRECTORY, ...CAPABILITY_VIEWS,
  ],
};

/** True when `role` may open `view`. Unknown roles see nothing but legal. */
export function isViewAllowedForRole(view: AppView, role: UserRole): boolean {
  return (VIEW_ROLES[role] || LEGAL_VIEWS).includes(view);
}

/**
 * The USER-aware twin of `isViewAllowedForRole`.
 *
 * The role map alone cannot express "this admin also teaches" — or "this
 * admin only runs admissions". The role string is the same for a principal and
 * for the tuition owner, and adding a fifth role would have meant
 * re-implementing RLS, the service routes and every nav map for one extra
 * capability. So the map stays role-based and ONE more field — the institute
 * DESIGNATION — decides what the owner of an institute may actually open.
 *
 * Three branches, three reasons:
 *
 *   institution_admin → the designation matrix (`viewsForDesignation`). A
 *     principal gets the campus, the tuition owner gets the campus AND the
 *     teaching desk, a coordinator gets batches/students/tests, and nobody
 *     gets a screen their designation does not grant.
 *   teacher           → a faculty member: the whole teaching desk and the
 *     school-side extras (library, store, syllabus tracker, community). NOT
 *     the PYQ bank: that screen belongs to an independent candidate, and the
 *     desk is for a school's own students.
 *   student / parent  → unchanged.
 */
export function isViewAllowedForUser(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined,
  view: AppView
): boolean {
  if (!user?.role) return false;
  if (user.role === 'institution_admin') {
    return viewsForDesignation(user).includes(view);
  }
  if (user.role === 'teacher') {
    // The teaching desk. No extra view is bolted on here: the role map above
    // is the single place that decides what a faculty member may open.
    return isViewAllowedForRole(view, 'teacher');
  }
  return isViewAllowedForRole(view, user.role);
}

/** The router-side spelling of the user-aware rule. */
export function canUserAccessView(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined,
  view: AppView | null | undefined
): boolean {
  if (!user || !view) return false;
  return isViewAllowedForUser(user, view);
}

/**
 * The router-side spelling of the same rule. Kept as the exported name PR #66
 * introduced so its importers keep compiling — and now genuinely *is* the same
 * rule: the prefix denylist it used to be is strictly weaker (it let a parent
 * type `?view=student-marketplace`, which the allowlist then bounced).
 */
export function canAccessView(role: UserRole | undefined, view: AppView | null | undefined): boolean {
  if (!role || !view) return false;
  return isViewAllowedForRole(view, role);
}

/** Same predicate under the name the sweep's tests and `lib/aiActions` use. */
export function canRoleView(role: UserRole | undefined | null, view: AppView | null | undefined): boolean {
  return canAccessView(role ?? undefined, view);
}

/** Where a role lands — and where a refused deep link is sent instead. */
export function homeViewForRole(role: UserRole | undefined): AppView {
  return ROLE_HOME[role || 'student'];
}

/** Alias of `homeViewForRole`, kept for callers that adopted the other name. */
export const roleHomeView = homeViewForRole;

/** Every view some role owns: an unlisted view is unreachable, not public. */
export const VIEWS_WITH_AN_OWNER: readonly AppView[] = Array.from(
  new Set(Object.values(VIEW_ROLES).flat())
);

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
  if (isAppView(candidate)) return candidate;
  const mapped = PUBLIC_PATH_TO_VIEW[normalizePathname(window.location.pathname)];
  return mapped ?? null;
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

