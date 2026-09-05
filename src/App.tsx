import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp, AppView } from './context/AppContext';
import { StudyProvider } from './context/StudyContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { MobileBottomNavigation } from './components/layout/MobileBottomNavigation';
import { ErrorBoundary } from './components/layout/ErrorBoundary';

/**
 * Application router.
 *
 * There is no react-router here: the whole app is a single page whose screen is
 * chosen by `currentView` in AppContext (and mirrored to `?view=` in the address
 * bar so Back/forward and refresh work — see `src/lib/viewRoute.ts`).
 *
 * Everything below the shell is lazy-loaded, so the dashboard's first paint does
 * not wait for the CBT engine, recharts, the marketplace or the AI panel.
 */

const LoginPage = React.lazy(() => import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const OnboardingPage = React.lazy(() => import('./components/auth/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));

const StudentDashboard = React.lazy(() => import('./components/dashboard/StudentDashboard').then((m) => ({ default: m.StudentDashboard })));
const ParentDashboard = React.lazy(() => import('./components/dashboard/ParentDashboard').then((m) => ({ default: m.ParentDashboard })));
const TeacherDashboard = React.lazy(() => import('./components/dashboard/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })));
const InstitutionDashboard = React.lazy(() => import('./components/dashboard/InstitutionDashboard').then((m) => ({ default: m.InstitutionDashboard })));

const StudyHub = React.lazy(() => import('./components/study/StudyHub').then((m) => ({ default: m.StudyHub })));
const RevisionHub = React.lazy(() => import('./components/study/RevisionHub').then((m) => ({ default: m.RevisionHub })));
const NCERTHub = React.lazy(() => import('./components/study/NCERTHub').then((m) => ({ default: m.NCERTHub })));
const MindMapView = React.lazy(() => import('./components/mindmap/MindMapView').then((m) => ({ default: m.MindMapView })));

const StudyAnalyticsView = React.lazy(() => import('./components/analytics/StudyAnalyticsView').then((m) => ({ default: m.StudyAnalyticsView })));
const FriendsView = React.lazy(() => import('./components/social/FriendsView').then((m) => ({ default: m.FriendsView })));
const StudyGroupsView = React.lazy(() => import('./components/social/StudyGroupsView').then((m) => ({ default: m.StudyGroupsView })));
const ForumView = React.lazy(() => import('./components/forum/ForumView').then((m) => ({ default: m.ForumView })));

const PYQExplorer = React.lazy(() => import('./components/pyq/PYQExplorer').then((m) => ({ default: m.PYQExplorer })));
const TestSeriesList = React.lazy(() => import('./components/test-engine/TestSeriesList').then((m) => ({ default: m.TestSeriesList })));
const CBTTestEngine = React.lazy(() => import('./components/test-engine/CBTTestEngine').then((m) => ({ default: m.CBTTestEngine })));
const TestResultView = React.lazy(() => import('./components/test-engine/TestResultView').then((m) => ({ default: m.TestResultView })));
const SyllabusTracker = React.lazy(() => import('./components/syllabus/SyllabusTracker').then((m) => ({ default: m.SyllabusTracker })));
const DoubtChatSystem = React.lazy(() => import('./components/chat/DoubtChatSystem').then((m) => ({ default: m.DoubtChatSystem })));
const TestHistoryView = React.lazy(() => import('./components/history/TestHistoryView').then((m) => ({ default: m.TestHistoryView })));
const BookmarksView = React.lazy(() => import('./components/bookmarks/BookmarksView').then((m) => ({ default: m.BookmarksView })));
const DailyGoalsTracker = React.lazy(() => import('./components/goals/DailyGoalsTracker').then((m) => ({ default: m.DailyGoalsTracker })));
const StudentMarketplaceView = React.lazy(() => import('./components/marketplace/StudentMarketplaceView').then((m) => ({ default: m.StudentMarketplaceView })));
const AITools = React.lazy(() => import('./components/ai/AITools').then((m) => ({ default: m.AITools })));
const ConnectAIAssistant = React.lazy(() => import('./components/ai/ConnectAIAssistant').then((m) => ({ default: m.ConnectAIAssistant })));
const LegalPage = React.lazy(() => import('./components/layout/LegalPages').then((m) => ({ default: m.LegalPage })));
const NotFoundView = React.lazy(() => import('./components/layout/NotFoundView').then((m) => ({ default: m.NotFoundView })));

const AuthModal = React.lazy(() => import('./components/modals/AuthModal').then((m) => ({ default: m.AuthModal })));
const ProfileModal = React.lazy(() => import('./components/modals/ProfileModal').then((m) => ({ default: m.ProfileModal })));
const RoleSwitcherBottomSheet = React.lazy(() =>
  import('./components/layout/RoleSwitcherBottomSheet').then((m) => ({ default: m.RoleSwitcherBottomSheet }))
);

/** Skeleton that matches the shell's proportions, so nothing jumps while chunking. */
const ViewFallback: React.FC = () => (
  <div className="space-y-4 max-w-7xl mx-auto" role="status" aria-live="polite">
    <div className="h-24 rounded-xl bg-slate-800/60 animate-pulse" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="h-32 rounded-xl bg-slate-800/50 animate-pulse" />
      <div className="h-32 rounded-xl bg-slate-800/40 animate-pulse" />
      <div className="h-32 rounded-xl bg-slate-800/30 animate-pulse" />
    </div>
    <span className="sr-only">Loading screen…</span>
  </div>
);

/**
 * One switch, every view. Kept as a map of view → element so a new screen is a
 * single line here plus its entry in the Sidebar.
 */
function renderView(view: AppView, role: string): React.ReactNode {
  switch (view) {
    // ---- Student core ----
    case 'dashboard':
      if (role === 'parent') return <ParentDashboard initialTab="overview" />;
      if (role === 'teacher') return <TeacherDashboard initialTab="overview" />;
      if (role === 'institution_admin') return <InstitutionDashboard initialTab="batches" />;
      return <StudentDashboard />;
    case 'study':
      return <StudyHub />;
    case 'revise':
      return <RevisionHub />;
    case 'mind-maps':
      return <MindMapView />;
    case 'ncert':
      return <NCERTHub />;
    case 'pyq':
      return <PYQExplorer />;
    case 'test-series':
      return <TestSeriesList />;
    case 'cbt-engine':
    case 'cbt-live':
      return <CBTTestEngine />;
    case 'test-result':
      return <TestResultView />;
    case 'syllabus':
      return <SyllabusTracker />;
    case 'history':
      return <TestHistoryView />;
    case 'bookmarks':
      return <BookmarksView />;
    case 'daily-goals':
      return <DailyGoalsTracker />;
    case 'analytics':
      return <StudyAnalyticsView />;
    case 'student-marketplace':
      return <StudentMarketplaceView />;
    case 'ai-tools':
      return <AITools />;

    // ---- Communication ----
    case 'doubt-chat':
    case 'chat':
      return <DoubtChatSystem />;
    case 'friends':
      return <FriendsView />;
    case 'study-groups':
      return <StudyGroupsView />;
    case 'forum':
      return <ForumView />;

    // ---- Parent ----
    case 'parent-mirror':
      return <ParentDashboard initialTab="overview" />;
    case 'parent-reports':
      return <ParentDashboard initialTab="reports" />;
    case 'parent-link':
      return <ParentDashboard initialTab="link" />;
    case 'parent-tests':
      return <ParentDashboard initialTab="tests" />;

    // ---- Teacher ----
    case 'teacher-portal':
      return <TeacherDashboard initialTab="overview" />;
    case 'teacher-batches':
      return <TeacherDashboard initialTab="batches" />;
    case 'teacher-create-question':
      return <TeacherDashboard initialTab="create-question" />;
    case 'teacher-create-test':
      return <TeacherDashboard initialTab="create-test" />;
    case 'teacher-doubts':
      return <TeacherDashboard initialTab="doubts" />;
    case 'teacher-marketplace':
      return <TeacherDashboard initialTab="marketplace" />;

    // ---- Institution admin ----
    case 'institution-portal':
      return <InstitutionDashboard initialTab="batches" />;
    case 'institution-batches':
      return <InstitutionDashboard initialTab="batches" />;
    case 'institution-students':
      return <InstitutionDashboard initialTab="students" />;
    case 'institution-faculty':
      return <InstitutionDashboard initialTab="faculty" />;
    case 'institution-tests':
      return <InstitutionDashboard initialTab="tests" />;
    case 'institution-settings':
      return <InstitutionDashboard initialTab="settings" />;

    // ---- Static ----
    case 'tos':
      return <LegalPage kind="terms" />;
    case 'privacy':
      return <LegalPage kind="privacy" />;

    default:
      return <NotFoundView />;
  }
}

/** Views where the floating AI bot must not overlap the conversation. */
const CHAT_VIEWS: string[] = ['doubt-chat', 'chat', 'teacher-doubts'];

function AppShell() {
  const { currentView, currentUser, isAuthenticated, isAuthLoading, needsOnboarding, activeTest } = useApp();

  // First paint after a refresh must not flash the login screen while the
  // stored session is being restored.
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-sm shadow-lg shadow-blue-600/40 animate-pulse">
          SC
        </div>
        <div className="flex items-center gap-2 text-slate-400 text-xs font-medium">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-600 border-t-blue-400 animate-spin" />
          Restoring your School-Connect session…
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <ErrorBoundary>
          <LoginPage />
          <AuthModal />
        </ErrorBoundary>
      </Suspense>
    );
  }

  if (needsOnboarding) {
    return (
      <Suspense fallback={<ViewFallback />}>
        <ErrorBoundary>
          <OnboardingPage />
        </ErrorBoundary>
      </Suspense>
    );
  }

  // A live CBT attempt owns the viewport: no sidebar, no nav chrome, no bot.
  const inLiveExam = (currentView === 'cbt-engine' || currentView === 'cbt-live') && !!activeTest;

  return (
    <div className="h-screen overflow-hidden flex flex-col bg-slate-950 text-slate-200 font-sans antialiased select-none">
      {!inLiveExam && <Navbar />}

      <div className="flex flex-1 overflow-hidden min-h-0">
        {!inLiveExam && <Sidebar />}

        <main
          id="main-content-area"
          className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden custom-scrollbar bg-slate-950"
          aria-live="polite"
        >
          <div className={`w-full ${inLiveExam ? '' : 'p-3 sm:p-5 lg:p-6'} ${inLiveExam ? '' : 'pb-24 md:pb-8'}`}>
            <ErrorBoundary>
              <Suspense fallback={<ViewFallback />}>{renderView(currentView, currentUser.role)}</Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {!inLiveExam && <MobileBottomNavigation />}

      {/* Global overlays */}
      <Suspense fallback={null}>
        {!inLiveExam && !CHAT_VIEWS.includes(currentView) && <ConnectAIAssistant />}
        <ProfileModal />
        <RoleSwitcherBottomSheet />
        <AuthModal />
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <StudyProvider>
        <AppShell />
      </StudyProvider>
    </AppProvider>
  );
}
