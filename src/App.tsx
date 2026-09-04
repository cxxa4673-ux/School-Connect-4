import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { NotFoundView } from './components/layout/NotFoundView';
import { LegalPage } from './components/layout/LegalPages';
import { ConnectAIAssistant } from './components/ai/ConnectAIAssistant';
import { AITools } from './components/ai/AITools';
import { MobileBottomNavigation } from './components/layout/MobileBottomNavigation';
import { AuthModal } from './components/modals/AuthModal';
import { ProfileModal } from './components/modals/ProfileModal';
import { RoleSwitcherBottomSheet } from './components/layout/RoleSwitcherBottomSheet';
import { LoginPage } from './components/auth/LoginPage';
import { OnboardingPage } from './components/auth/OnboardingPage';

// Code-split heavy content views so the initial bundle stays small.
// These are all named exports, so we map them to a default via .then().
const StudentDashboard = lazy(() => import('./components/dashboard/StudentDashboard').then((m) => ({ default: m.StudentDashboard })));
const ParentDashboard = lazy(() => import('./components/dashboard/ParentDashboard').then((m) => ({ default: m.ParentDashboard })));
const TeacherDashboard = lazy(() => import('./components/dashboard/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })));
const InstitutionDashboard = lazy(() => import('./components/dashboard/InstitutionDashboard').then((m) => ({ default: m.InstitutionDashboard })));
const PYQExplorer = lazy(() => import('./components/pyq/PYQExplorer').then((m) => ({ default: m.PYQExplorer })));
const CBTTestEngine = lazy(() => import('./components/test-engine/CBTTestEngine').then((m) => ({ default: m.CBTTestEngine })));
const TestSeriesList = lazy(() => import('./components/test-engine/TestSeriesList').then((m) => ({ default: m.TestSeriesList })));
const TestResultView = lazy(() => import('./components/test-engine/TestResultView').then((m) => ({ default: m.TestResultView })));
const StudyHub = lazy(() => import('./components/study/StudyHub').then((m) => ({ default: m.StudyHub })));
const RevisionHub = lazy(() => import('./components/study/RevisionHub').then((m) => ({ default: m.RevisionHub })));
const NCERTHub = lazy(() => import('./components/study/NCERTHub').then((m) => ({ default: m.NCERTHub })));
const SyllabusTracker = lazy(() => import('./components/syllabus/SyllabusTracker').then((m) => ({ default: m.SyllabusTracker })));
const DoubtChatSystem = lazy(() => import('./components/chat/DoubtChatSystem').then((m) => ({ default: m.DoubtChatSystem })));
const TestHistoryView = lazy(() => import('./components/history/TestHistoryView').then((m) => ({ default: m.TestHistoryView })));
const BookmarksView = lazy(() => import('./components/bookmarks/BookmarksView').then((m) => ({ default: m.BookmarksView })));
const StudentMarketplaceView = lazy(() => import('./components/marketplace/StudentMarketplaceView').then((m) => ({ default: m.StudentMarketplaceView })));
const DailyGoalsTracker = lazy(() => import('./components/goals/DailyGoalsTracker').then((m) => ({ default: m.DailyGoalsTracker })));

const AppContent: React.FC = () => {
  const { currentView, currentUser, activeTest, isAuthenticated, needsOnboarding, isAuthLoading, isSidebarOpen } = useApp();

  // Keep the browser tab title in sync with the active view (SEO / UX).
  // Placed at top level unconditionally to adhere to React Rules of Hooks.
  React.useEffect(() => {
    const names: Record<string, string> = {
      dashboard: 'Dashboard',
      study: 'Study Hub',
      revise: 'Revision Hub',
      pyq: 'PYQ Bank',
      'test-series': 'Test Series & CBT',
      'cbt-live': 'Live CBT Exam',
      'test-result': 'Test Result',
      ncert: 'NCERT Hub',
      syllabus: 'Syllabus Tracker',
      'doubt-chat': 'Doubt Chat',
      chat: 'Chat',
      history: 'Test History',
      bookmarks: 'Bookmarks',
      'daily-goals': 'Daily Goals',
      tos: 'Terms of Service',
      privacy: 'Privacy Policy',
      'parent-mirror': 'Parent Mirror',
      'parent-reports': 'Parent Reports',
      'parent-link': 'Link Child',
      'parent-tests': 'Child Tests',
      'teacher-portal': 'Teacher Portal',
      'teacher-batches': 'My Batches',
      'teacher-create-question': 'Add Question',
      'teacher-create-test': 'Compose Test',
      'teacher-marketplace': 'Marketplace',
      'student-marketplace': 'Study Materials',
      'teacher-doubts': 'Student Doubts',
      'institution-portal': 'Institution Portal',
      'institution-batches': 'Batches',
      'institution-students': 'Students',
      'institution-faculty': 'Faculty',
      'institution-tests': 'Institution Tests',
      'institution-settings': 'Exams & Classes',
    };
    document.title = names[currentView]
      ? `${names[currentView]} · School-Connect`
      : 'School-Connect · CBT & AI Academic Ecosystem';
  }, [currentView]);

  // Session validation loading state — enforce loading wall until authentication
  // handshake and credentials are fully verified.
  if (isAuthLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center p-4 text-slate-100 font-sans">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center mb-4 shadow-xl shadow-blue-500/20">
          <div className="h-6 w-6 rounded-full border-2 border-white border-t-transparent animate-spin" />
        </div>
        <p className="text-sm font-semibold text-slate-200 tracking-wide">Validating secure session…</p>
        <p className="text-xs text-slate-500 mt-1">School-Connect CBT Cloud Security</p>
      </div>
    );
  }

  // Show the full-screen login page until the user signs in (Supabase real auth
  // or a demo role preset / local session).
  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Right after a fresh Google sign-in, ask for role + important data before
  // routing to a dashboard.
  if (needsOnboarding) {
    return <OnboardingPage />;
  }

  // If in live CBT test simulation mode, show the full-screen CBT engine
  if (currentView === 'cbt-live' || activeTest !== null) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center">
            <div className="h-8 w-8 rounded-full border-2 border-slate-700 border-t-blue-500 animate-spin" />
          </div>
        }
      >
        <CBTTestEngine />
      </Suspense>
    );
  }

  // Chat views: hide the floating AI bot so it never overlaps the chat UI.
  const isChatView = ['doubt-chat', 'chat', 'teacher-doubts'].includes(currentView);

  const renderMainView = () => {
    switch (currentView) {
      case 'dashboard':
        if (currentUser.role === 'parent') return <ParentDashboard />;
        if (currentUser.role === 'teacher') return <TeacherDashboard />;
        if (currentUser.role === 'institution_admin') return <InstitutionDashboard />;
        return <StudentDashboard />;

      case 'parent-mirror':
        return <ParentDashboard initialTab="overview" />;

      case 'parent-reports':
        return <ParentDashboard initialTab="reports" />;

      case 'parent-link':
        return <ParentDashboard initialTab="link" />;

      case 'parent-tests':
        return <ParentDashboard initialTab="tests" />;

      case 'teacher-portal':
        return <TeacherDashboard initialTab="overview" />;

      case 'teacher-batches':
        return <TeacherDashboard initialTab="batches" />;

      case 'teacher-create-question':
        return <TeacherDashboard initialTab="create-question" />;

      case 'teacher-create-test':
        return <TeacherDashboard initialTab="create-test" />;

      case 'teacher-marketplace':
        return <TeacherDashboard initialTab="marketplace" />;

      case 'teacher-doubts':
        return <TeacherDashboard initialTab="doubts" />;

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

      case 'pyq':
        return <PYQExplorer />;

      case 'test-series':
        return <TestSeriesList />;

      case 'test-result':
        return <TestResultView />;

      case 'study':
        return <StudyHub />;

      case 'revise':
        return <RevisionHub />;

      case 'ncert':
        return <NCERTHub />;

      case 'syllabus':
        return <SyllabusTracker />;

      case 'doubt-chat':
      case 'chat':
        return <DoubtChatSystem />;

      case 'history':
        return <TestHistoryView />;

      case 'bookmarks':
        return <BookmarksView />;

      case 'student-marketplace':
        return <StudentMarketplaceView />;

      case 'daily-goals':
        return <DailyGoalsTracker />;

      case 'ai-tools':
        return <AITools />;
      case 'tos':
        return <LegalPage kind="terms" />;

      case 'privacy':
        return <LegalPage kind="privacy" />;

      default:
        return <NotFoundView />;
    }
  };

  return (
    // E1: the shell is a fixed-height column and the page itself never scrolls.
    // The navbar, the sidebar and the main panel each own their own scroll
    // container, so scrolling the content no longer drags the navbar away.
    <div className="h-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      {/* Top Navigation Bar (own row, never scrolls away) */}
      <Navbar />

      {/* Main Container with Sidebar + View Content */}
      <div className="flex-1 flex w-full min-h-0 relative">
        <Sidebar />

        <main
          className={`flex-1 min-w-0 min-h-0 transition-all duration-300 ${
            isChatView
              // E3: the chat fills its panel — only a hair of breathing room, and
              // the old 64px offset (navbar is 56px) is gone.
              ? 'p-0 sm:p-1.5 lg:p-2 pb-14 lg:pb-2 w-full overflow-hidden h-full'
              // E1: independent scrolling. E2: when the sidebar is collapsed the
              // width cap is lifted so the panel expands into the freed space.
              : `p-3.5 sm:p-6 lg:p-8 pb-20 lg:pb-8 w-full overflow-y-auto custom-scrollbar ${
                  isSidebarOpen ? 'max-w-[1400px] mx-auto' : 'max-w-none'
                }`
          }`}
        >
          <Suspense
            fallback={
              <div className="flex items-center justify-center min-h-[50vh]">
                <div className="flex flex-col items-center gap-3">
                  <div className="h-8 w-8 rounded-full border-2 border-slate-700 border-t-blue-500 animate-spin" />
                  <span className="text-xs text-slate-500">Loading…</span>
                </div>
              </div>
            }
          >
            {renderMainView()}
          </Suspense>
        </main>
      </div>

      {/* Mobile-First Floating/Bottom Navigation */}
      <MobileBottomNavigation />

      {/* Connect AI Slideover Assistant (hidden in chat views so the bot never overlays) */}
      {!isChatView && <ConnectAIAssistant />}

      {/* Modals & Bottom Sheets */}
      <AuthModal />
      <ProfileModal />
      <RoleSwitcherBottomSheet />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
