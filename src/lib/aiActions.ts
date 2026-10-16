/**
 * AI "suggested actions" → something that actually exists.
 * QA-STU-16 (2026-09-14 student sweep).
 *
 * `/api/ai/chat` returns `suggestedActions` on every reply (18 distinct action
 * names across ~100 emission sites in `server.ts`, plus two on the greeting in
 * `AppContext`) — and NO component ever read the field, so the server computed
 * quick-actions that nobody could see. `ConnectAIAssistant` now renders them,
 * and this module is the single place that decides what each action means.
 *
 * Two rules keep it honest:
 *  1. An action resolves only to a view that (a) exists in `ALL_APP_VIEWS` and
 *     (b) the *signed-in role* is allowed to open (`canRoleView`) — a teacher's
 *     "Create a test" chip must not exist on a student's screen, and the router
 *     would bounce it anyway.
 *  2. An action with no destination in this build is listed in
 *     `AI_ACTIONS_WITH_NO_DESTINATION` with a reason. `aiSuggestedActions.test.ts`
 *     fails if the server starts emitting a name that is neither mapped nor
 *     deliberately refused — so "a button that does nothing" cannot come back.
 */
import type { AppView } from '../context/AppContext';
import type { UserProfile, UserRole } from '../types';
import { canRoleView } from './viewRoute';
import { trackViewAllowed } from './trackRules';

export type ResolvedAiAction =
  | { kind: 'view'; view: AppView }
  /** Runs an in-app AI helper instead of navigating (no route owns it). */
  | { kind: 'run'; run: 'formula-sheet' }
  /** Nothing this role can open: render no chip rather than a dead button. */
  | null;

/** Actions handled by an AppContext launcher rather than by the router. */
const RUNNERS: Record<string, 'formula-sheet'> = {
  VIEW_FORMULA_SHEET: 'formula-sheet',
};

/** Action → the view that genuinely hosts that promise. */
const VIEWS: Record<string, AppView | ((role: UserRole) => AppView)> = {
  OPEN_PYQS: 'pyq',
  OPEN_FLASHCARDS: 'mind-maps',
  OPEN_TESTS: 'test-series',
  START_AI_DRILL: 'test-series',
  START_CHAT: 'ai-tools',
  GENERATE_TEST: 'ai-tools',
  GENERATE_PLAN: 'ai-tools',
  OPEN_SYLLABUS: 'syllabus',
  OPEN_GOALS: 'daily-goals',
  VIEW_REVISION: 'revise',
  OPEN_TEACHER_CHAT: 'doubt-chat',
  // Only faculty own the curated doubt QUEUE; everyone else (including an admin,
  // whose portal has no queue) gets the chat surface they can actually open.
  OPEN_DOUBTS: (role) => (role === 'teacher' ? 'teacher-doubts' : 'doubt-chat'),
  OPEN_PARENT_REPORTS: 'parent-reports',
  OPEN_CREATE_TEST: 'teacher-create-test',
  OPEN_BATCH_ANALYTICS: 'teacher-batches',
  OPEN_ADMIN_TESTS: 'institution-tests',
  OPEN_ADMIN_STUDENTS: 'institution-students',
  OPEN_ADMIN_FACULTY: 'institution-faculty',
};

/**
 * Named, on purpose. Rendering these would advertise a place that does not
 * exist; the reply text still explains the offer, there is just no fake button.
 */
export const AI_ACTIONS_WITH_NO_DESTINATION: Record<string, string> = {
  OPEN_PARENT_TIPS: 'no tips/article surface exists — the parent portal shows reports, not reading material',
};

export const AI_ACTION_NAMES: readonly string[] = [
  ...Object.keys(VIEWS),
  ...Object.keys(RUNNERS),
  ...Object.keys(AI_ACTIONS_WITH_NO_DESTINATION),
];

/** True when the action resolves to something for this role. */
export function isLiveAiAction(action: string | undefined, role: UserRole | undefined): boolean {
  return resolveAiAction(action, role) !== null;
}

/**
 * `profile` is optional and additive: existing callers keep the role-only
 * behaviour (`aiSuggestedActions.test.ts` pins that), and a caller that HAS the
 * signed-in profile gets the track check too. Without it a school-only student
 * could still be handed an "Open PYQs" chip — the one view the router refuses
 * for them (trackRules.trackViewAllowed), so the chip bounced them to their
 * dashboard with a "stayed locked" notice instead of doing what it said.
 */
export function resolveAiAction(
  action: string | undefined | null,
  role: UserRole | undefined | null,
  profile?: Pick<
    UserProfile,
    'role' | 'targetExam' | 'standardClass' | 'enrolledExams' | 'institutionId'
  > | null
): ResolvedAiAction {
  if (!action) return null;

  const run = RUNNERS[action];
  if (run) return { kind: 'run', run };

  const entry = VIEWS[action];
  if (!entry) return null; // unknown or deliberately refused

  const view = typeof entry === 'function' ? entry(role || 'student') : entry;
  // A chip must not exist for a view the router will refuse — by ROLE, or (when
  // the profile is supplied) by the student's own track.
  if (profile && !trackViewAllowed(view, profile)) return null;
  return canRoleView(role, view) ? { kind: 'view', view } : null;
}
