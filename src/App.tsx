/**
 * School-Connect application shell.
 *
 * Single-state router (no react-router): AppContext exposes `currentView` /
 * `setCurrentView`, kept in sync with the address bar (see lib/viewRoute.ts).
 * Views are lazy-loaded and cross-fade through an <AnimatePresence> wrapper so
 * switching dashboards/sections feels smooth rather than snapping.
 */
import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp, type AppView } from './context/AppContext';
// Study layer (flashcards / mind maps / sessions / goals) lives in its own
// provider so a dashboard mount never waits on it.
import { StudyProvider } from './context/StudyContext';
// Voice/video calls: own provider so a call keeps ringing on any screen and
// the WebRTC lifecycle is torn down in exactly one place.
import { CallProvider } from './context/CallContext';
import { CallOverlay } from './components/chat/CallOverlay';
// ✨ Animation: AnimatePresence drives smooth fade transitions between views (spec #8)
import { AnimatePresence } from 'motion/react';
import { PageTransition } from './components/ui/animations';

import { Navbar } from './components/layout/Navbar';
import { SyncErrorBanner } from './components/layout/SyncErrorBanner';
import { SessionNoticeBanner } from './components/layout/SessionNoticeBanner';
import { Sidebar } from './components/layout/Sidebar';
import { MobileBottomNavigation } from './components/layout/MobileBottomNavigation';
import { OfflineIndicator } from './components/layout/OfflineIndicator';
import { AuthModal } from './components/modals/AuthModal';
import { ProfileModal } from './components/modals/ProfileModal';
import { RoleSwitcherBottomSheet } from './components/layout/RoleSwitcherBottomSheet';
import { LoginPage } from './components/auth/LoginPage';
import { OnboardingPage } from './components/auth/OnboardingPage';
import { LegalPage } from './components/layout/LegalPages';
import { NotFoundView } from './components/layout/NotFoundView';
import { NO_ASSISTANT_VIEWS } from './lib/assistantVisibility';
import { preferencesManager } from './lib/preferences';

// Heavy / infrequently-visited views are lazy-loaded to keep the initial bundle lean.
const StudentDashboard = lazy(() =>
  import('./components/dashboard/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const ParentDashboard = lazy(() =>
  import('./components/dashboard/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);
const TeacherDashboard = lazy(() =>
  import('./components/dashboard/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
const InstitutionDashboard = lazy(() =>
  import('./components/dashboard/InstitutionDashboard').then((m) => ({ default: m.InstitutionDashboard }))
);
const StudyHub = lazy(() => import('./components/study/StudyHub').then((m) => ({ default: m.StudyHub })));
const RevisionHub = lazy(() =>
  import('./components/study/RevisionHub').then((m) => ({ default: m.RevisionHub }))
);
const NCERTHub = lazy(() => import('./components/study/NCERTHub').then((m) => ({ default: m.NCERTHub })));
const PYQExplorer = lazy(() => import('./components/pyq/PYQExplorer').then((m) => ({ default: m.PYQExplorer })));
const TestSeriesList = lazy(() =>
  import('./components/test-engine/TestSeriesList').then((m) => ({ default: m.TestSeriesList }))
);
const CBTTestEngine = lazy(() =>
  import('./components/test-engine/CBTTestEngine').then((m) => ({ default: m.CBTTestEngine }))
);
const TestResultView = lazy(() =>
  import('./components/test-engine/TestResultView').then((m) => ({ default: m.TestResultView }))
);
const SyllabusTracker = lazy(() =>
  import('./components/syllabus/SyllabusTracker').then((m) => ({ default: m.SyllabusTracker }))
);
const DoubtChatSystem = lazy(() =>
  import('./components/chat/DoubtChatSystem').then((m) => ({ default: m.DoubtChatSystem }))
);
const TestHistoryView = lazy(() =>
  import('./components/history/TestHistoryView').then((m) => ({ default: m.TestHistoryView }))
);
const BookmarksView = lazy(() =>
  import('./components/bookmarks/BookmarksView').then((m) => ({ default: m.BookmarksView }))
);
const DailyGoalsTracker = lazy(() =>
  import('./components/goals/DailyGoalsTracker').then((m) => ({ default: m.DailyGoalsTracker }))
);
const StudentMarketplaceView = lazy(() =>
  import('./components/marketplace/StudentMarketplaceView').then((m) => ({ default: m.StudentMarketplaceView }))
);
const AITools = lazy(() => import('./components/ai/AITools').then((m) => ({ default: m.AITools })));
const MindMapView = lazy(() => import('./components/mindmap/MindMapView').then((m) => ({ default: m.MindMapView })));
const StudyAnalyticsView = lazy(() =>
  import('./components/analytics/StudyAnalyticsView').then((m) => ({ default: m.StudyAnalyticsView }))
);
const FriendsView = lazy(() =>
  import('./components/social/FriendsView').then((m) => ({ default: m.FriendsView }))
);
const StudyGroupsView = lazy(() =>
  import('./components/social/StudyGroupsView').then((m) => ({ default: m.StudyGroupsView }))
);
const ForumView = lazy(() => import('./components/forum/ForumView').then((m) => ({ default: m.ForumView })));
const ConnectAIAssistant = lazy(() =>
  import('./components/ai/ConnectAIAssistant').then((m) => ({ default: m.ConnectAIAssistant }))
);

/** Centered spinner shown while a lazy view loads. */
const ViewFallback: React.FC = () => (
  // data-testid: tests navigate between lazy views and must be able to tell
  // "still loading the chunk" from "the view rendered". Without a marker they
  // fall back to fixed sleeps, which are too short for a lazy chunk and produce
  // phantom findings ("no Send control", "no topic box") on screens that simply
  // had not mounted yet.
  <div className="flex items-center justify-center py-24" data-testid="view-fallback">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
  </div>
);

/**
 * Views that belong to exactly one role.
 *
 * The Sidebar only HIDES another role's links — nothing ever stopped a
 * hand-typed `?view=…` from rendering a whole admin portal to a student or a
 * teacher, who could then run its mutations (enrol students, add faculty,
 * delete exams from the global catalog). These sets are the missing gate.
 */
const INSTITUTION_VIEWS = new Set<AppView>([
  'institution-portal',
  'institution-batches',
  'institution-students',
  'institution-faculty',
  'institution-tests',
  'institution-settings',
]);
const TEACHER_VIEWS = new Set<AppView>([
  'teacher-portal',
  'teacher-batches',
  'teacher-create-question',
  'teacher-create-test',
  'teacher-doubts',
  'teacher-marketplace',
]);
const PARENT_VIEWS = new Set<AppView>([
  'parent-mirror',
  'parent-reports',
  'parent-link',
  'parent-tests',
]);

/**
 * Maps the current AppView (and the active role) to the lazy component that
 * should fill the main content area. Called unconditionally (hooks rule).
 */
const useActiveViewElement = (): React.ReactNode => {
  const { currentView, currentUser } = useApp();

  // FIX(C2): role guard. ?view= used to reach this switch unchecked, so any signed-in
  // user could open another role's portal by editing the address bar (a teacher got the
  // full institution-admin and parent UIs this way). main's PR #67 landed the same guard
  // independently and returns a 404 instead of a 'denied' screen, which is the stronger
  // posture - it does not confirm the other role's screen exists at all. Taking main's.
  // Role gate FIRST: a URL that belongs to another role is a 404, not a portal.
  const role = currentUser?.role;
  if (INSTITUTION_VIEWS.has(currentView) && role !== 'institution_admin') return <NotFoundView />;
  if (TEACHER_VIEWS.has(currentView) && role !== 'teacher') return <NotFoundView />;
  if (PARENT_VIEWS.has(currentView) && role !== 'parent') return <NotFoundView />;

  // Role-home aliases: parent / teacher / institution land in their own portal.
  switch (currentView) {
    // ----- Student -----
    case 'dashboard':
      return <StudentDashboard />;
    case 'study':
      return <StudyHub />;
    case 'revise':
      return <RevisionHub />;
    case 'ncert':
      return <NCERTHub />;
    case 'pyq':
      return <PYQExplorer />;
    case 'test-series':
      return <TestSeriesList />;
    case 'student-marketplace':
      return <StudentMarketplaceView />;
    case 'cbt-engine':
    case 'cbt-live':
      return <CBTTestEngine />;
    case 'test-result':
      return <TestResultView />;
    case 'syllabus':
      return <SyllabusTracker />;
    case 'doubt-chat':
    case 'chat':
      return <DoubtChatSystem />;
    case 'history':
      return <TestHistoryView />;
    case 'bookmarks':
      return <BookmarksView />;
    case 'daily-goals':
      return <DailyGoalsTracker />;
    case 'ai-tools':
      return <AITools />;
    // ----- Study layer & community (added with the 12-feature build-out) -----
    case 'mind-maps':
      return <MindMapView />;
    case 'analytics':
      return <StudyAnalyticsView />;
    case 'friends':
      return <FriendsView />;
    case 'study-groups':
      return <StudyGroupsView />;
    case 'forum':
      return <ForumView />;
    // ----- Legal -----
    case 'tos':
      return <LegalPage kind="terms" />;
    case 'privacy':
      return <LegalPage kind="privacy" />;
    // ----- Parent portal (tabbed dashboard) -----
    case 'parent-mirror':
    case 'parent-reports':
    case 'parent-link':
    case 'parent-tests':
      return (
        <ParentDashboard
          initialTab={
            currentView === 'parent-reports'
              ? 'reports'
              : currentView === 'parent-link'
              ? 'link'
              : currentView === 'parent-tests'
              ? 'tests'
              : 'overview'
          }
        />
      );
    // ----- Teacher portal (tabbed dashboard) -----
    case 'teacher-portal':
    case 'teacher-batches':
    case 'teacher-create-question':
    case 'teacher-create-test':
    case 'teacher-doubts':
    case 'teacher-marketplace':
      return (
        <TeacherDashboard
          initialTab={
            currentView === 'teacher-batches'
              ? 'batches'
              : currentView === 'teacher-create-question'
              ? 'create-question'
              : currentView === 'teacher-create-test'
              ? 'create-test'
              : currentView === 'teacher-doubts'
              ? 'doubts'
              : currentView === 'teacher-marketplace'
              ? 'marketplace'
              : 'overview'
          }
        />
      );
    // ----- Institution portal (tabbed dashboard) -----
    case 'institution-portal':
    case 'institution-batches':
    case 'institution-students':
    case 'institution-faculty':
    case 'institution-tests':
    case 'institution-settings':
      return (
        <InstitutionDashboard
          initialTab={
            currentView === 'institution-students'
              ? 'students'
              : currentView === 'institution-faculty'
              ? 'faculty'
              : currentView === 'institution-tests'
              ? 'tests'
              : currentView === 'institution-settings'
              ? 'settings'
              : currentView === 'institution-batches'
              ? 'batches'
              : 'overview'
          }
        />
      );
    default:
      return <NotFoundView />;
  }
};



/**
 * The authenticated app: navbar + sidebar shell around the active view.
 * Switching views cross-fades smoothly via AnimatePresence (spec #8).
 *
 * Structure note: the lazy <Suspense> boundary lives INSIDE the keyed
 * <PageTransition> (a motion element), so while a lazy chunk loads the spinner
 * is the child of the animating element — the area can never sit at opacity:0
 * with nothing in it (the failure mode of wrapping Suspense in AnimatePresence).
 */
const AppShell: React.FC = () => {
  const { currentView, isAuthLoading, isAuthenticated, needsOnboarding, currentUser } = useApp();
  // Resolved unconditionally so hook order never changes between renders.
  const activeView = useActiveViewElement();
  // The content column owns its own scroll (see below) — every navigation
  // starts at the top instead of inheriting the previous view's position.
  const mainRef = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    // Feature-detect, don't assume: `Element.scrollTo` is missing in older
    // WebViews (and in jsdom), and an unguarded call threw inside the effect —
    // which surfaced as *navigation itself* breaking when a sidebar link was
    // clicked. Scrolling to the top is a nicety; it must never cost a click.
    // The try/catch stays on top of the feature-detect because a throwing
    // `scrollTop` accessor would eat the click exactly the same way.
    const el = mainRef.current;
    if (!el) return;
    try {
      if (typeof el.scrollTo === 'function') el.scrollTo({ top: 0 });
      else el.scrollTop = 0;
    } catch {
      try {
        el.scrollTop = 0;
      } catch {
        /* nothing to scroll — carry on */
      }
    }
  }, [currentView]);

  // Initialize preferences when user logs in
  React.useEffect(() => {
    if (currentUser?.id && isAuthenticated) {
      preferencesManager.init(currentUser.id);
      preferencesManager.applyAll();
    }
  }, [currentUser?.id, isAuthenticated]);

  // Full-screen gates take over the whole window (no sidebar/navbar chrome).
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
      </div>
    );
  }

  if ((!isAuthenticated || needsOnboarding) && (currentView === 'tos' || currentView === 'privacy')) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8">
        <LegalPage kind={currentView === 'tos' ? 'terms' : 'privacy'} />
      </main>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  if (needsOnboarding) {
    return <OnboardingPage />;
  }

  const showAssistant = !NO_ASSISTANT_VIEWS.has(currentView);

  return (
    // Fixed viewport-height shell: the PAGE never scrolls. The sidebar stays
    // pinned in place with its own internal scrollbar, and the content column
    // scrolls independently — so a long dashboard can never drag the sidebar
    // away or leave a dead gap behind it.
    <div className="h-screen supports-[height:100dvh]:h-[100dvh] bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* ✨ Animation: navbar slides down from top on load (0.6s) */}
      <Navbar />
      {/* M16: honest backend-failure banner (never fake-empty screens) */}
      <SyncErrorBanner />
      {/* Device-only session notice (signed in, but no Supabase session yet) */}
      <SessionNoticeBanner />
      {/* Offline/Sync status indicator */}
      <OfflineIndicator />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />

        <main ref={mainRef} className="flex-1 min-w-0 min-h-0 overflow-y-auto custom-scrollbar px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {/* ✨ Animation: AnimatePresence cross-fades between dashboards/views; Suspense is inside the keyed transition so a loading chunk always shows a spinner, never a blank area.
              NOTE (M17, investigated — deliberately left as mode="wait"):
              rapid back-to-back sidebar clicks could leave a view on its
              Suspense spinner under jsdom, because mode="wait" will not mount
              the incoming view until the outgoing exit animation finishes and
              jsdom does not run framer-motion's animation clock like a browser.
              It was NOT reproducible by URL navigation (every view renders), so
              it is unconfirmed in a real browser.
              mode="popLayout" was tried as the fix and REJECTED: it keeps the
              leaving view mounted at position:fixed;left:-9999px, which leaves a
              second copy of every screen in the DOM and the accessibility tree
              during each transition (stale buttons remain clickable/focusable)
              and made the view-coverage sweep ~10x slower. Not a good trade for
              an unconfirmed animation-timing artifact. If it does reproduce in a
              browser, the safer fix is a shorter/interruptible exit on
              PageTransition rather than changing the presence mode. */}
          <AnimatePresence mode="wait">
            <PageTransition key={currentView}>
              <Suspense fallback={<ViewFallback />}>{activeView}</Suspense>
            </PageTransition>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <MobileBottomNavigation />

      {/* Global overlays */}
      <AuthModal />
      <ProfileModal />
      <RoleSwitcherBottomSheet />
      {showAssistant && (
        <Suspense fallback={null}>
          <ConnectAIAssistant />
        </Suspense>
      )}
    </div>
  );
};

/** Root component — wraps everything in the single global AppProvider. */
export default function App() {
  return (
    <AppProvider>
      {/* CallProvider sits INSIDE AppProvider: it reads currentUser/channels
          from useApp() to know who is signed in and which thread to ring. */}
      <CallProvider>
        <StudyProvider>
          <AppShell />
        </StudyProvider>
        {/* Rendered once, above every screen, so an incoming call rings no
            matter where the user is. */}
        <CallOverlay />
      </CallProvider>
    </AppProvider>
  );
}
