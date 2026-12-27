import { TemplateButton } from './components/ui/TemplateButton';
import './styles/sharedRolePolish.css';
import './styles/mobileResponsive.css';
import './styles/mobileFlagship.css';
import './styles/familyDesk.css';
/**
 * School-Connect application shell.
 *
 * Single-state router (no react-router): AppContext exposes `currentView` /
 * `setCurrentView`, kept in sync with the address bar (see lib/viewRoute.ts).
 * Views are lazy-loaded and cross-fade through an <AnimatePresence> wrapper so
 * switching dashboards/sections feels smooth rather than snapping.
 */
import React, { Suspense } from 'react';
// Deploy-safe lazy loading: retries a failed chunk fetch, then reloads once onto
// the fresh deployment instead of dead-ending on "Failed to fetch dynamically
// imported module" (the stale-hash error users hit after a redeploy).
import { safeLazy } from './lib/safeLazy';
// Chunk prefetch registry: nav hover/focus warms the chunk BEFORE the click.
import { registerViewPrefetch, warmViews } from './lib/viewPrefetch';
// Layout-aware skeleton shown while a screen's chunk downloads.
import { ViewSkeleton } from './components/ui/Skeleton';
import { AppProvider, useApp, type AppView } from './context/AppContext';
// Study layer (flashcards / mind maps / sessions / goals) lives in its own
// provider so a dashboard mount never waits on it.
import { StudyProvider } from './context/StudyContext';
// Voice/video calls: own provider so a call keeps ringing on any screen and
// the WebRTC lifecycle is torn down in exactly one place.
import { CallProvider } from './context/CallContext';
import { CallOverlay } from './components/chat/CallOverlay';
import { AnimatePresence } from 'motion/react';
import { PageTransition } from './components/ui/animations';

import { Navbar } from './components/layout/Navbar';
import { SyncErrorBanner } from './components/layout/SyncErrorBanner';
import { SessionNoticeBanner } from './components/layout/SessionNoticeBanner';
import { BlockedViewNotice } from './components/layout/BlockedViewNotice';
import { ResumeTestBanner } from './components/layout/ResumeTestBanner';
import { Sidebar } from './components/layout/Sidebar';
import { StudentNavigationFrame } from './components/layout/StudentNavigationFrame';
import { StudentSecondaryPage } from './components/layout/StudentSecondaryPage';
import { MobileBottomNavigation } from './components/layout/MobileBottomNavigation';
import { MobileTopbar, MobileTopbarBadge } from './components/mobile/MobileTopbar';
import { mobileViewTitle } from './components/mobile/mobileModules';
import { useIsMobileViewport } from './components/mobile/useIsMobileViewport';
import { notificationService } from './services/notificationService';
import { currentStreakDays, todaysGoals } from './lib/dailyGoals';
import { OfflineIndicator } from './components/layout/OfflineIndicator';
import { RoleSwitcherBottomSheet } from './components/layout/RoleSwitcherBottomSheet';
import { PlatformNotificationListener } from './components/PlatformNotificationListener';
import { NotFoundView } from './components/layout/NotFoundView';
import { isUnknownPublicPathname } from './constants/routes';
import { AnalyticsConsentBanner } from './components/features/AnalyticsConsentBanner';
import { LEGAL_DOC_FOR_VIEW, type LegalDocId } from './data/legalMeta';
import { NO_ASSISTANT_VIEWS } from './lib/assistantVisibility';
import { canUserAccessView } from './lib/viewRoute';
import { ViewErrorBoundary } from './components/layout/ViewErrorBoundary';
import { preferencesManager } from './lib/preferences';
import type { UserProfile } from './types';
import { ParentWorkspace } from './components/dashboard/ParentWorkspace';
import './components/dashboard/ParentOverview.css';

// Heavy / infrequently-visited views are lazy-loaded to keep the initial bundle lean.
const DemoLensBar = safeLazy(() =>
  import('./components/demo/DemoLensBar').then((m) => ({ default: m.DemoLensBar }))
);
const StudentDashboard = safeLazy(() =>
  import('./components/dashboard/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const PARENT_VIEW_TITLES: Partial<Record<AppView, string>> = {
  dashboard: 'Parent Mirror',
};
function ParentOverviewFrame({ children, chat = false }: { children: React.ReactNode; chat?: boolean }) {
  const { isSidebarOpen, toggleSidebar, currentView, currentUser, childDisplayName } = useApp();
  const isMobileViewport = useIsMobileViewport();
  const parentLine = [currentUser?.name, currentUser?.linkedChildIds?.length ? childDisplayName : currentUser?.schoolConnectId].filter(Boolean).join(' · ');
  return <div className={`parent-page-frame ${isSidebarOpen ? 'parent-nav-open' : ''}`}><Sidebar /><main className={`parent-page-scroll${chat ? " parent-page-chat" : ""}`}>
    {isMobileViewport && <div data-mobile-chrome="" className="md:hidden sticky top-0 z-30 [&>header]:!mx-0"><MobileTopbar tone="parent" title={PARENT_VIEW_TITLES[currentView] || mobileViewTitle(currentView) || 'Parent Mirror'} subtitle={parentLine} badge={<MobileTopbarBadge tone="parent">Parent</MobileTopbarBadge>} onMenu={toggleSidebar} backHome={!['dashboard', 'parent-mirror'].includes(currentView)} /></div>}
    {children}
  </main></div>;
}

const ParentDashboard = safeLazy(() =>
  import('./components/dashboard/ParentDashboard').then((m) => ({ default: m.ParentDashboard }))
);
const TeacherDashboard = safeLazy(() =>
  import('./components/dashboard/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
/**
 * Deep link → campus tab.
 *
 * Kept here rather than imported from the portal module so the lazy chunk is
 * still lazy: the route table must know the tab name before the console's code
 * has loaded.
 */
const institutionTabFor = (view: AppView): 'overview' | 'students' | 'faculty' | 'batches' | 'tests' | 'attendance' | 'timetable' | 'settings' | 'payments' | 'public-profile' | 'join-requests' => {
  switch (view) {
    case 'institution-batches':
      return 'batches';
    case 'institution-students':
      return 'students';
    case 'institution-faculty':
      return 'faculty';
    case 'institution-tests':
      return 'tests';
    case 'institution-attendance':
      return 'attendance';
    case 'institution-timetable':
      return 'timetable';
    case 'institution-settings':
      return 'settings';
    case 'institution-payments':
      return 'payments';
    case 'institution-public-profile':
      return 'public-profile';
    case 'institution-join-requests':
      return 'join-requests';
    default:
      return 'overview';
  }
};

const InstitutionPortal = safeLazy(() =>
  import('./components/institution/InstitutionPortal').then((m) => ({ default: m.InstitutionPortal }))
);
const StudentStudy = safeLazy(() => import('./components/study/StudentStudy').then((m) => ({ default: m.StudentStudy })));
const StudyHub = safeLazy(() => import('./components/study/StudyHub').then((m) => ({ default: m.StudyHub })));
const StudentRevise = safeLazy(() =>
  import('./components/study/StudentRevise').then((m) => ({ default: m.StudentRevise }))
);
const RevisionHub = safeLazy(() =>
  import('./components/study/RevisionHub').then((m) => ({ default: m.RevisionHub }))
);
const NCERTHub = safeLazy(() => import('./components/study/NCERTHub').then((m) => ({ default: m.NCERTHub })));
const Library = safeLazy(() => import('./components/study/Library').then((m) => ({ default: m.Library })));
const BookStore = safeLazy(() => import('./components/store/BookStore').then((m) => ({ default: m.BookStore })));
const StudentBookmarks = safeLazy(() => import('./components/bookmarks/StudentBookmarks').then((m) => ({ default: m.StudentBookmarks })));
const StudentDashboardOverview = safeLazy(() => import('./components/dashboard/StudentDashboardOverview').then((m) => ({ default: m.StudentDashboardOverview })));
const StudentLibrary = safeLazy(() => import('./components/study/StudentLibrary').then((m) => ({ default: m.StudentLibrary })));
const StudentDailyGoals = safeLazy(() => import('./components/goals/StudentDailyGoals').then((m) => ({ default: m.StudentDailyGoals })));
const StudentBookStore = safeLazy(() => import('./components/store/StudentBookStore').then((m) => ({ default: m.StudentBookStore })));
const BookStoreDesk = safeLazy(() =>
  import('./components/store/BookStoreDesk').then((m) => ({ default: m.BookStore }))
);
const SellerPanel = safeLazy(() => import('./components/store/SellerPanel').then((m) => ({ default: m.SellerPanel })));
const SellerPanelDesk = safeLazy(() =>
  import('./components/store/SellerPanelDesk').then((m) => ({ default: m.SellerPanel }))
);
const PYQExplorer = safeLazy(() => import('./components/pyq/PYQExplorer').then((m) => ({ default: m.PYQExplorer })));
const TestSeriesList = safeLazy(() =>
  import('./components/test-engine/TestSeriesList').then((m) => ({ default: m.TestSeriesList }))
);
const CBTTestEngine = safeLazy(() =>
  import('./components/test-engine/CBTTestEngine').then((m) => ({ default: m.CBTTestEngine }))
);
const TestResultView = safeLazy(() =>
  import('./components/test-engine/TestResultView').then((m) => ({ default: m.TestResultView }))
);
const StudentSyllabusTracker = safeLazy(() =>
  import('./components/syllabus/StudentSyllabusTracker').then((m) => ({ default: m.StudentSyllabusTracker }))
);
const SharedSyllabusOverview = safeLazy(() => import('./components/syllabus/SharedSyllabusOverview').then((m) => ({ default: m.SharedSyllabusOverview })));
const SyllabusTracker = safeLazy(() =>
  import('./components/syllabus/SyllabusTracker').then((m) => ({ default: m.SyllabusTracker }))
);
const DoubtChatSystem = safeLazy(() =>
  import('./components/chat/DoubtChatSystem').then((m) => ({ default: m.DoubtChatSystem }))
);
const StudentTestHistory = safeLazy(() =>
  import('./components/history/StudentTestHistory').then((m) => ({ default: m.StudentTestHistory }))
);
const TestHistoryView = safeLazy(() =>
  import('./components/history/TestHistoryView').then((m) => ({ default: m.TestHistoryView }))
);
const BookmarksView = safeLazy(() =>
  import('./components/bookmarks/BookmarksView').then((m) => ({ default: m.BookmarksView }))
);
const DailyGoalsTracker = safeLazy(() =>
  import('./components/goals/DailyGoalsTracker').then((m) => ({ default: m.DailyGoalsTracker }))
);
const AITools = safeLazy(() => import('./components/ai/AITools').then((m) => ({ default: m.AITools })));
const SharedSecondaryPage = safeLazy(() => import('./components/layout/SharedSecondaryPage').then((m) => ({ default: m.SharedSecondaryPage })));
const MindMapFlashcards = safeLazy(() =>
  import('./components/study/MindMapFlashcards').then((m) => ({ default: m.MindMapFlashcards }))
);
const MapsWithCards = safeLazy(() =>
  import('./components/study/MapsWithCards').then((m) => ({ default: m.MapsWithCards }))
);
const StudyAnalyticsView = safeLazy(() =>
  import('./components/analytics/StudyAnalyticsView').then((m) => ({ default: m.StudyAnalyticsView }))
);
const FriendsView = safeLazy(() =>
  import('./components/social/FriendsView').then((m) => ({ default: m.FriendsView }))
);
const StudentAnalytics = safeLazy(() => import('./components/analytics/StudentAnalytics').then((m) => ({ default: m.StudentAnalytics })));
const StudentFriends = safeLazy(() =>
  import('./components/social/StudentFriends').then((m) => ({ default: m.StudentFriends }))
);
const StudentStudyGroups = safeLazy(() =>
  import('./components/social/StudentStudyGroups').then((m) => ({ default: m.StudentStudyGroups }))
);
const ParentStudyGroups = safeLazy(() =>
  import('./components/social/ParentStudyGroups').then((m) => ({ default: m.ParentStudyGroups }))
);
const StudyGroupsView = safeLazy(() =>
  import('./components/social/StudyGroupsView').then((m) => ({ default: m.StudyGroupsView }))
);
const ForumView = safeLazy(() => import('./components/forum/ForumView').then((m) => ({ default: m.ForumView })));
const StudentForum = safeLazy(() => import('./components/forum/StudentForum').then((m) => ({ default: m.StudentForum })));
const ConnectAIAssistant = safeLazy(() =>
  import('./components/ai/ConnectAIAssistant').then((m) => ({ default: m.ConnectAIAssistant }))
);
const ConnectAIAssistantDesk = safeLazy(() =>
  import('./components/ai/ConnectAIAssistantDesk').then((m) => ({ default: m.ConnectAIAssistant }))
);

// The desk opens the profile sheet from its own topbar. It keeps the paper
// styling; every other role keeps the pre-redesign modal at the plain path.
const ProfileModalDesk = safeLazy(() =>
  import('./components/modals/ProfileModalDesk').then((m) => ({ default: m.ProfileModal }))
);
// Institute Discovery: the public directory + profile work for LOGGED-OUT
// visitors too (rendered before the login gate), and the admin console is the
// platform owner's review queue.
const StudentInstitutesView = safeLazy(() =>
  import('./components/discovery/StudentInstitutesView').then((m) => ({ default: m.StudentInstitutesView }))
);
const PublicInstitutesView = safeLazy(() =>
  import('./components/discovery/PublicInstitutesView').then((m) => ({ default: m.PublicInstitutesView }))
);
const StudentInstituteProfile = safeLazy(() =>
  import('./components/discovery/StudentInstituteProfile').then((m) => ({ default: m.StudentInstituteProfile }))
);
const PublicInstituteProfileView = safeLazy(() =>
  import('./components/discovery/PublicInstituteProfileView').then((m) => ({ default: m.PublicInstituteProfileView }))
);

// ---------------------------------------------------------------------------
// Role-specific desk tools retained inside shared layouts where needed.
// ---------------------------------------------------------------------------
const SyllabusTrackerDesk = safeLazy(() =>
  import('./components/syllabus/SyllabusTrackerDesk').then((m) => ({ default: m.SyllabusTracker }))
);
const LibraryDesk = safeLazy(() =>
  import('./components/study/LibraryDesk').then((m) => ({ default: m.Library }))
);
const FriendsViewDesk = safeLazy(() =>
  import('./components/social/FriendsViewDesk').then((m) => ({ default: m.FriendsView }))
);
const StudyGroupsViewDesk = safeLazy(() =>
  import('./components/social/StudyGroupsViewDesk').then((m) => ({ default: m.StudyGroupsView }))
);
const ForumViewDesk = safeLazy(() =>
  import('./components/forum/ForumViewDesk').then((m) => ({ default: m.ForumView }))
);
const PublicInstitutesViewDesk = safeLazy(() =>
  import('./components/discovery/PublicInstitutesViewDesk').then((m) => ({ default: m.PublicInstitutesView }))
);
const PublicInstituteProfileViewDesk = safeLazy(() =>
  import('./components/discovery/PublicInstituteProfileViewDesk').then((m) => ({ default: m.PublicInstituteProfileView }))
);

const AdminConsoleView = safeLazy(() =>
  import('./components/admin/AdminConsoleView').then((m) => ({ default: m.AdminConsoleView }))
);

// ---------------------------------------------------------------------------
// Entry-slimming: modals, auth screens and legal pages used to be static
// imports of the shell — every first-time visitor downloaded the auth forms,
// profile editor and the full bilingual legal corpus (~400 KB of source)
// before the first paint. They are only NEEDED when their screen opens, so
// they become lazy chunks: the shell paints sooner, and the chunks cache
// independently across deploys.
// ---------------------------------------------------------------------------
const AuthModal = safeLazy(() =>
  import('./components/modals/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const ProfileModal = safeLazy(() =>
  import('./components/modals/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);
const LoginPage = safeLazy(() =>
  import('./components/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const OnboardingPage = safeLazy(() =>
  import('./components/auth/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const LegalPage = safeLazy(() =>
  import('./components/layout/LegalPages').then((m) => ({ default: m.LegalPage }))
);
const PublicSeoLanding = safeLazy(() =>
  import('./components/seo/PublicSeoLanding').then((m) => ({ default: m.PublicSeoLanding }))
);

/**
 * Suspense slots for the always-mounted pieces.
 *
 * The modals render in (almost) every shell branch — thirty copies of a
 * `<Suspense>` boundary around each would be noise, so the boundaries live
 * here once. `fallback={null}` is correct for modals: they mount CLOSED, so
 * there is nothing to show while their chunk arrives.
 */
const AuthModalSlot: React.FC = () => (
  <Suspense fallback={null}>
    <AuthModal />
  </Suspense>
);
const ProfileModalSlot: React.FC<{ studentSettings?: boolean }> = ({ studentSettings }) => (
  <Suspense fallback={null}>
    <ProfileModal studentSettings={studentSettings} />
  </Suspense>
);
/** Phones share one profile page; the desk version keeps the portal skins on larger screens. */
const PortalProfileSlot: React.FC = () => {
  const isPhone = useIsMobileViewport();
  return isPhone ? <ProfileModalSlot /> : <ProfileModalDesk />;
};
const LegalPageSlot: React.FC<{ kind: LegalDocId }> = ({ kind }) => (
  <Suspense fallback={<ViewFallback />}>
    <LegalPage kind={kind} />
  </Suspense>
);

/**
 * Full-viewport skeleton for the signed-out screens (login / onboarding / SEO
 * landing) while their chunks load — the page keeps its dark canvas so the
 * swap to the real screen does not reflow or flash.
 */
const SignedOutSkeleton: React.FC = () => (
  <div className="min-h-dvh bg-slate-950">
    <ViewSkeleton />
  </div>
);

// ---------------------------------------------------------------------------
// Route-chunk prefetch table.
//
// Maps a `?view=` id to the prefetch function of the component that ACTUALLY
// mounts for it (student variants first — students are the primary audience,
// and the student shell branches own these views). The Sidebar / mobile bottom
// nav call `prefetchView(id)` on hover, focus and touchstart, so the chunk is
// downloading by the time the click lands and the screen opens instantly.
// ---------------------------------------------------------------------------
registerViewPrefetch({
  dashboard: StudentDashboardOverview.prefetch,
  study: StudentStudy.prefetch,
  revise: StudentRevise.prefetch,
  'mind-map-flashcards': MindMapFlashcards.prefetch,
  'mind-maps': MindMapFlashcards.prefetch,
  ncert: StudentLibrary.prefetch,
  pyq: PYQExplorer.prefetch,
  'test-series': TestSeriesList.prefetch,
  'book-store': StudentBookStore.prefetch,
  'seller-panel': SellerPanel.prefetch,
  syllabus: StudentSyllabusTracker.prefetch,
  'doubt-chat': DoubtChatSystem.prefetch,
  chat: DoubtChatSystem.prefetch,
  history: StudentTestHistory.prefetch,
  bookmarks: StudentBookmarks.prefetch,
  'daily-goals': StudentDailyGoals.prefetch,
  analytics: StudentAnalytics.prefetch,
  friends: StudentFriends.prefetch,
  'study-groups': StudentStudyGroups.prefetch,
  forum: StudentForum.prefetch,
  'ai-tools': AITools.prefetch,
  // The mobile bottom bar's raised centre button opens the assistant panel
  // (student/parent mount ConnectAIAssistant; teacher/institution mount
  // ConnectAIAssistantDesk); prefetch both chunks on touchstart.
  'ai-mentor': [ConnectAIAssistant.prefetch, ConnectAIAssistantDesk.prefetch],
  institutes: StudentInstitutesView.prefetch,
  'institute-profile': StudentInstituteProfile.prefetch,
  'cbt-engine': CBTTestEngine.prefetch,
  'cbt-live': CBTTestEngine.prefetch,
  'test-result': TestResultView.prefetch,
  tos: LegalPage.prefetch,
  privacy: LegalPage.prefetch,
  contact: LegalPage.prefetch,
  refund: LegalPage.prefetch,
  'parent-mirror': ParentDashboard.prefetch,
  'parent-reports': ParentDashboard.prefetch,
  'parent-link': ParentDashboard.prefetch,
  'parent-tests': ParentDashboard.prefetch,
  'teacher-portal': TeacherDashboard.prefetch,
  'teacher-batches': TeacherDashboard.prefetch,
  'teacher-create-question': TeacherDashboard.prefetch,
  'teacher-create-test': TeacherDashboard.prefetch,
  'teacher-doubts': TeacherDashboard.prefetch,
  'teacher-marketplace': TeacherDashboard.prefetch,
  'institution-portal': InstitutionPortal.prefetch,
  'institution-batches': InstitutionPortal.prefetch,
  'institution-students': InstitutionPortal.prefetch,
  'institution-faculty': InstitutionPortal.prefetch,
  'institution-tests': InstitutionPortal.prefetch,
  'institution-attendance': InstitutionPortal.prefetch,
  'institution-timetable': InstitutionPortal.prefetch,
  'institution-settings': InstitutionPortal.prefetch,
  'institution-payments': InstitutionPortal.prefetch,
  'institution-public-profile': InstitutionPortal.prefetch,
  'institution-join-requests': InstitutionPortal.prefetch,
  'admin-console': AdminConsoleView.prefetch,
});

/**
 * Idle warm-up after sign-in: the handful of chunks each role opens most,
 * trickled in during browser idle time so even touch-only visitors (no hover)
 * get a warm cache for their most-used screens. Deliberately small — this
 * must never compete with the dashboard the user is looking at.
 */
const WARM_VIEWS_BY_ROLE: Record<string, string[]> = {
  student: ['study', 'pyq', 'doubt-chat'],
  teacher: ['doubt-chat', 'forum'],
  parent: ['chat'],
  institution_admin: ['book-store'],
};

/**
 * Skeleton shown while a lazy view's chunk loads.
 *
 * data-testid: tests navigate between lazy views and must be able to tell
 * "still loading the chunk" from "the view rendered". Without a marker they
 * fall back to fixed sleeps, which are too short for a lazy chunk and produce
 * phantom findings ("no Send control", "no topic box") on screens that simply
 * had not mounted yet.
 *
 * A spinner said "something is happening"; a layout skeleton shows the user
 * the shape of the screen that is coming, so the real content lands without a
 * visual jump. `fill` variants stretch inside full-height (chat/messenger)
 * views instead of leaving the skeleton hanging at the top of a column.
 */
const ViewFallback: React.FC<{ fill?: boolean }> = ({ fill }) => {
  const { currentView } = useApp();
  return (
    <div
      className={fill ? 'flex flex-1 flex-col overflow-hidden' : 'w-full'}
      data-testid="view-fallback"
    >
      <ViewSkeleton view={currentView} fill={fill} />
    </div>
  );
};

/**
 * Views that belong to exactly one role.
 *
 * The Sidebar only HIDES another role's links — nothing ever stopped a
 * hand-typed `?view=…` from rendering a whole admin portal to a student or a
 * teacher, who could then run its mutations (enrol students, add faculty,
 * delete exams from the global catalog). These sets are the missing gate.
 */
/**
 * The gate is the SAME predicate the state guard uses — `canAccessView` in
 * `src/lib/viewRoute.ts`. Three hand-copied Sets of role-prefixed views used to
 * live here, which made the render gate and the state guard two different answers
 * to one question (the Sets fenced only the three portal families).
 */

/**
 * Messenger views are PINNED to the viewport: the page itself must not scroll.
 * The chat owns two internal scroll areas (channel list + message feed) with a
 * fixed header and composer, the way WhatsApp/Telegram do it.
 *
 * Why this set exists: `DoubtChatSystem` sizes itself with `h-full`, and a
 * percentage height inside the auto-height `PageTransition` wrapper resolves to
 * `auto` — so the whole thread used to grow to its content length, the page
 * scrollbar took over, and the composer sat at the very bottom of a long page
 * instead of under the last message.
 */
const FULL_HEIGHT_VIEWS = new Set<AppView>(['doubt-chat', 'chat']);

const STUDENT_SECONDARY_VIEWS = new Set<AppView>([
  'doubt-chat', 'chat', 'test-series', 'ai-tools',
  'institute-profile', 'test-result', 'tos', 'privacy', 'contact', 'refund',
]);

/**
 * The teacher portal is a full-bleed surface: the desk's design ships its
 * own sidebar, topbar and page frame, so the shared Navbar/Sidebar must not
 * render around it. These views all belong to the same portal (the `?view=`
 * alias only chooses the starting tab).
 */
/**
 * Screens a teacher opens from the desk's own sidebar — the community tabs, the
 * library, the store and the syllabus tracker. They used to leave the cream
 * frame and render under the old dark Navbar/Sidebar, which read as "the old
 * UI came back". They now render inside the desk frame: the rail stays put and
 * the screen keeps the template's paper scope.
 *
 * Deliberately absent: the exam engine (a live paper must own the whole
 * window), the messenger (it keeps its own composer pinned to the viewport)
 * and the legal pages (they own the page).
 */
const TEACHER_EMBEDDED_VIEWS = new Set<AppView>([
  // The messenger opens INSIDE the desk now. Sending a teacher who clicked
  // "Chat" out of the portal and into the shared dark shell read as "the chat
  // didn't open at all": the whole screen changed shape and lost the rail the
  // click came from. The desk's page slot gives it a definite height, so the
  // feed and the composer keep their own scroll areas exactly as before.
  'doubt-chat',
  'chat',
  'study-groups',
  'forum',
  'ai-tools',
  'friends',
  'institutes',
  'institute-profile',
  'ncert',
  'book-store',
  'seller-panel',
  'syllabus',
  // Staff preview of the paper catalogue (`testFeedFor` gives staff 'all').
  // A teacher schedules into it, so it stays theirs — inside the frame.
  'test-series',
]);

/**
 * Every screen that belongs to the campus console.
 *
 * They are one surface, not ten pages: the Registrar shell draws the rail, the
 * topbar and the palette itself, so the shared Navbar/Sidebar must not render
 * around it. Rendering the console inside the standard shell is what shipped
 * first, and it looked exactly as wrong as it was — two sidebars, two topbars,
 * a 100vh template nested in a scrolling column, and the campus menu squeezed
 * between them.
 */
const INSTITUTION_PORTAL_VIEWS = new Set<AppView>([
  'institution-portal',
  'institution-batches',
  'institution-students',
  'institution-faculty',
  'institution-tests',
  'institution-settings',
  'institution-payments',
  'institution-attendance',
  'institution-timetable',
  'institution-public-profile',
  'institution-join-requests',
]);

/**
 * Shared screens the campus rail opens WITHOUT leaving the console.
 *
 * They are not campus tabs — a student, teacher or parent opens the same
 * library, store and directory from the shared frame — but for an institution
 * admin they used to tear the Registrar console down and paint the app's dark
 * shell around a screen the click came from inside the campus. The faculty desk
 * embeds its equivalents (`TEACHER_EMBEDDED_VIEWS`) for exactly the same
 * reason; these are the ones the "School tools" group links to.
 *
 * `study-groups` and `seller-panel` belong here for the same reason, one
 * level deeper: Chat's Group button and the Library's Seller Panel footer
 * navigate to them FROM INSIDE the console. Left out, a teaching founder
 * (owner/director — `opensFacultyDesk` true) was captured by the faculty
 * desk branch below, whose embedded set contains both, and the Registrar
 * frame vanished mid-click: the screen "changed role" under the admin.
 *
 * `pyq` is the same trap one level up: it sits in the campus rail's own
 * School tools group, so without this claim the rail's Previous Year
 * Questions entry tore the console down into the shared shell for every
 * designation.
 */
const INSTITUTION_EMBEDDED_VIEWS = new Set<AppView>([
  'ncert',
  'book-store',
  'ai-tools',
  'institutes',
  'institute-profile',
  'forum',
  'doubt-chat',
  'chat',
  'study-groups',
  'seller-panel',
  'pyq',
]);

const TEACHER_PORTAL_VIEWS = new Set<AppView>([
  'teacher-portal',
  'teacher-batches',
  'teacher-create-question',
  'teacher-create-test',
  'teacher-doubts',
  'teacher-marketplace',
]);

const teacherInitialTab = (view: AppView) => {
  switch (view) {
    case 'teacher-batches':
      return 'batches' as const;
    case 'teacher-create-question':
      // The standalone Add Question screen is an admin surface now; the view
      // id stays (permissions, deep links, designations all reference it) and
      // opens the teacher's test composer instead of dead-ending.
      return 'create-test' as const;
    case 'teacher-create-test':
      return 'create-test' as const;
    // Doubts and the marketplace no longer have desk tabs: doubts are answered
    // in Chat, and selling happens inside the Book Store. The legacy view ids
    // stay routable (designations and old links reference them) and land on
    // the screen that now owns the work.
    case 'teacher-doubts':
      return 'overview' as const;
    case 'teacher-marketplace':
      return 'overview' as const;
    default:
      return 'overview' as const;
  }
};

/**
 * Who gets the Gradebook desk — and therefore the template *bodies*.
 *
 * It is the same predicate the shell uses to decide the frame, deliberately:
 * a screen and the frame around it must never disagree, or the cream page ends
 * up holding a dark body (unreadable) or a dark page a cream one. A founder
 * with a teaching capability opens the desk exactly like a teacher does, so the
 * body has to follow the frame rather than the role name.
 */
const opensFacultyDesk = (
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
) => canUserAccessView(user, 'teacher-portal');

/**
 * Maps the current AppView (and the active role) to the lazy component that
 * should fill the main content area. Called unconditionally (hooks rule).
 */
const useActiveViewElement = (): React.ReactNode => {
  const { currentView, currentUser, platformAdmin, platformAdminPreview } = useApp();
  // Remaining role-specific tools may still require the faculty/registrar desk body.
  // Shared student layouts embed these workflows rather than changing their permissions.
  const isDeskBody =
    opensFacultyDesk(currentUser) ||
    (currentUser?.role === 'institution_admin' && INSTITUTION_EMBEDDED_VIEWS.has(currentView));

  // Role gate FIRST: a URL that belongs to another role is not this user's
  // portal. `institutionViewCoverage.test.tsx` accepts the 404 card or the role
  // home, and the state guard in AppContext redirects + rewrites the URL within a
  // tick — this render half only has to make sure nothing foreign ever paints (a
  // 404 rather than a bespoke "denied" screen, so the app never confirms which
  // staff screens exist to someone guessing at the address bar).
  //
  // The USER-aware predicate (not the role-only one) is what allows a founder
  // — an admin who also teaches — to open the teaching desk as well; see
  // `isViewAllowedForUser` in `src/lib/viewRoute.ts`.
  if (!canUserAccessView(currentUser, currentView)) return <NotFoundView />;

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
      return currentUser?.role !== 'student' ? <StudentLibrary embedded /> : isDeskBody ? <LibraryDesk /> : <Library />;
    case 'pyq':
      return <PYQExplorer />;
    case 'test-series':
      return currentUser?.role !== 'student' ? <SharedSecondaryPage view="test-series"><TestSeriesList /></SharedSecondaryPage> : <TestSeriesList />;
    case 'book-store':
      return currentUser?.role !== 'student' ? <StudentBookStore embedded /> : isDeskBody ? <BookStoreDesk /> : <BookStore />;
    case 'seller-panel':
      return isDeskBody ? <SellerPanelDesk /> : <SellerPanel />;
    case 'cbt-engine':
    case 'cbt-live':
      return <CBTTestEngine />;
    case 'test-result':
      return <TestResultView />;
    case 'syllabus':
      return currentUser?.role === 'parent' || currentUser?.role === 'teacher' ? <SharedSyllabusOverview /> : isDeskBody ? <SyllabusTrackerDesk /> : <SyllabusTracker />;
    case 'doubt-chat':
    case 'chat':
      return currentUser?.role !== 'student' ? <SharedSecondaryPage view={currentView}><DoubtChatSystem /></SharedSecondaryPage> : <DoubtChatSystem />;
    case 'history':
      return currentUser?.role !== 'student' ? <StudentTestHistory embedded /> : <TestHistoryView />;
    case 'bookmarks':
      return <BookmarksView />;
    case 'daily-goals':
      return <DailyGoalsTracker />;
    case 'ai-tools':
      return currentUser?.role !== 'student' ? <SharedSecondaryPage view="ai-tools"><AITools /></SharedSecondaryPage> : <AITools />;
    // ----- Study layer & community (added with the 12-feature build-out) -----
    case 'mind-maps':
      return <MapsWithCards />;
    case 'mind-map-flashcards':
      return <MindMapFlashcards />;
    case 'analytics':
      return <StudyAnalyticsView />;
    case 'friends':
      return isDeskBody ? <FriendsViewDesk /> : <FriendsView />;
    case 'study-groups':
      return currentUser?.role !== 'student' ? <StudentStudyGroups embedded /> : isDeskBody ? <StudyGroupsViewDesk /> : <StudyGroupsView />;
    case 'forum':
      return currentUser?.role === 'student' ? (isDeskBody ? <ForumViewDesk /> : <ForumView />) : <StudentForum embedded />;
    // ----- Legal -----
    case 'tos':
      return currentUser?.role && currentUser.role !== 'student' ? <SharedSecondaryPage view="tos"><LegalPageSlot kind="terms" /></SharedSecondaryPage> : <LegalPageSlot kind="terms" />;
    case 'privacy':
      return currentUser?.role && currentUser.role !== 'student' ? <SharedSecondaryPage view="privacy"><LegalPageSlot kind="privacy" /></SharedSecondaryPage> : <LegalPageSlot kind="privacy" />;
    case 'contact':
      return currentUser?.role && currentUser.role !== 'student' ? <SharedSecondaryPage view="contact"><LegalPageSlot kind="contact" /></SharedSecondaryPage> : <LegalPageSlot kind="contact" />;
    case 'refund':
      return currentUser?.role && currentUser.role !== 'student' ? <SharedSecondaryPage view="refund"><LegalPageSlot kind="refund" /></SharedSecondaryPage> : <LegalPageSlot kind="refund" />;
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
          openAuthoring={currentView === 'teacher-create-question'}
          initialTab={
            currentView === 'teacher-batches'
              ? 'batches'
              : currentView === 'teacher-create-question'
              ? 'create-test'
              : currentView === 'teacher-create-test'
              ? 'create-test'
              : currentView === 'teacher-doubts'
              ? 'overview'
              : currentView === 'teacher-marketplace'
              ? 'overview'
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
    case 'institution-payments':
    case 'institution-attendance':
    case 'institution-timetable':
    // Institute Discovery admin screens (same console, different initial tab)
    case 'institution-public-profile':
    case 'institution-join-requests':
      return <InstitutionPortal initialTab={institutionTabFor(currentView)} />;
    // ----- Institute Discovery (public) + Platform Admin -----
    case 'institutes':
      return currentUser?.role && currentUser.role !== 'student' ? <StudentInstitutesView embedded /> : isDeskBody ? <PublicInstitutesViewDesk /> : <PublicInstitutesView />;
    case 'institute-profile':
      return currentUser?.role && currentUser.role !== 'student' ? <StudentInstituteProfile embedded /> : isDeskBody ? <PublicInstituteProfileViewDesk /> : <PublicInstituteProfileView />;
    case 'admin-console':
      // Router-level VIEW_ROLES allows every signed-in role through. Production
      // requires the server-verified capability; dev may opt into a UI-only
      // preview, while every sensitive API still re-checks on the server.
      return platformAdmin || platformAdminPreview ? <AdminConsoleView /> : <NotFoundView />;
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
  const {
    currentView,
    isAuthLoading,
    isAuthenticated,
    needsOnboarding,
    currentUser,
    dailyGoals,
    platformAdmin,
    platformAdminPreview,
    isAIAssistantOpen,
    setIsAIAssistantOpen,
  } = useApp();
  // Platform Admin is a dedicated control-room surface: it owns its navigation
  // and workspace chrome instead of nesting a second dashboard inside the
  // student/teacher app shell.
  const isPlatformAdminConsole = currentView === 'admin-console' && (platformAdmin || platformAdminPreview);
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

  // Initialize preferences when user logs in. ThemeProvider is the sole owner
  // of `.light` / `.dark` on <html>; legacy `auto` preferences must not mutate
  // the root class independently and create conflicting theme rules. Apply the
  // remaining DOM preference after its local cache has loaded.
  React.useEffect(() => {
    if (!currentUser?.id || !isAuthenticated) return;
    let active = true;
    void preferencesManager.init(currentUser.id).then(() => {
      if (active) preferencesManager.applyAll();
    });
    return () => { active = false; };
  }, [currentUser?.id, isAuthenticated]);

  // Idle chunk warm-up: after sign-in, trickle the role's most-used screens'
  // chunks in during browser idle time so their FIRST open is instant even
  // for touch-only visitors (who never hover a nav item). Runs once per role,
  // yields to everything the user is actually doing, and is a no-op for
  // chunks the hover-prefetch already started.
  React.useEffect(() => {
    if (!isAuthenticated || !currentUser?.role) return;
    const warm = WARM_VIEWS_BY_ROLE[currentUser.role];
    if (!warm || warm.length === 0) return;
    warmViews(warm);
  }, [isAuthenticated, currentUser?.role]);

  /* scheduled reminders (09:00 challenge, 20:00 goal
   * ping, 22:00 streak warning) used to tick inside StudentDashboard, so they
   * silently stopped the moment the student left the dashboard tab. The tick
   * now lives in the shell — the one component that never unmounts while
   * signed in — and each alert still fires at most once per day (the service
   * keeps its own per-scope fired-store, initialized by the effect above).
   * Gated to students: every template addresses a learner ("aaj ka goal…"),
   * and parents/teachers must not start receiving a student's nudges. */
  React.useEffect(() => {
    if (!isAuthenticated || !currentUser || currentUser.role !== 'student') return;
    const name = (currentUser.name || 'Student').split(' ')[0];
    const run = () =>
      notificationService.runScheduledChecks(
        name,
        currentStreakDays(dailyGoals),
        todaysGoals(dailyGoals).some((g) => g.isDone)
      );
    run();
    const id = setInterval(run, 60_000);
    return () => clearInterval(id);
  }, [isAuthenticated, currentUser?.id, currentUser?.name, dailyGoals]);

  /**
   * Closing the assistant when its host view hides it.
   *
   * Chat views and the admin console do not mount the assistant at all, but the
   * "open" flag (and the ref behind it) used to survive that unmount. Coming
   * back to a normal screen and tapping any "solve this with AI" button then
   * found the panel "already open", so `setIsAIAssistantOpen(true)` skipped
   * `startNewAiChat()` and the OLD conversation reappeared with the new question
   * appended — reported as "it always opens my old chat, never a new one".
   *
   * Declared above the full-screen gates so the hook order never depends on
   * which branch renders.
   */
  React.useEffect(() => {
    const visible =
      !(currentView === 'admin-console' && (platformAdmin || platformAdminPreview)) &&
      !NO_ASSISTANT_VIEWS.has(currentView);
    if (!visible && isAIAssistantOpen) setIsAIAssistantOpen(false);
  }, [currentView, platformAdmin, platformAdminPreview, isAIAssistantOpen, setIsAIAssistantOpen]);

  // Full-screen gates take over the whole window (no sidebar/navbar chrome).
  if (isAuthLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-950">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400" />
      </div>
    );
  }

  // Unknown non-root URL paths (e.g. /nonexistent-page) render a real 404 screen
  // instead of silently pretending to be the home/login page.
  // NOTE: Keep `?view=` excluded here so legacy deep links (`/?view=forum`) on
  // custom subpaths don't accidentally hit the 404 branch.
  if (
    typeof window !== 'undefined' &&
    !new URLSearchParams(window.location.search).has('view') &&
    isUnknownPublicPathname(window.location.pathname)
  ) {
    return (
      <main className="min-h-dvh bg-slate-950 text-slate-100 p-4 sm:p-8">
        <OfflineIndicator />
        <NotFoundView />
      </main>
    );
  }

  // Legal/informational pages are public: a visitor can read the Privacy
  // Policy, Terms, Contact and Refund pages before creating an account (the
  // sign-in screen links to all four). `LEGAL_DOC_FOR_VIEW` keeps the mapping
  // in step with the sidebar, so a new legal page cannot be reachable for
  // signed-in users but dead for guests.
  const guestLegalDoc = LEGAL_DOC_FOR_VIEW[currentView];
  if ((!isAuthenticated || needsOnboarding) && guestLegalDoc) {
    return (
      <main className="min-h-dvh bg-slate-950 text-slate-100 p-4 sm:p-8">
        <LegalPageSlot kind={guestLegalDoc} />
      </main>
    );
  }

  // Institute Discovery: a visitor straight from Google may browse the PUBLIC
  // directory (and one institute's profile) without an account — discovery is
  // the feature's whole point. Everything else still lands on the login gate.
  if ((!isAuthenticated || needsOnboarding) && (currentView === 'institutes' || currentView === 'institute-profile')) {
    return (
      <main className="min-h-dvh bg-slate-950 text-slate-100 px-4 py-6 sm:px-8">
        <Suspense fallback={<ViewFallback />}>
          {currentView === 'institutes' ? <PublicInstitutesView /> : <PublicInstituteProfileView />}
        </Suspense>
      </main>
    );
  }

  /**
   * Signed-out visitors land on the MARKETING page first — the user explicitly
   * asked that opening the site shows the landing, not a bare login card.
   * `public/landing.html` is the standalone marketing site (at /landing.html);
   * its institute directory lives at `/?view=institutes`. The SPA's own guide
   * (PublicSeoLanding) is the React equivalent for ?view= guides. Two cases:
   *
   *   • "/" with no ?view=  -> marketing landing + login (new default)
   *   • "?view=dashboard&guide=1" -> the per-view SEO guide (crawlers + shares)
   *   • "?view=dashboard" (with view param, no guide) -> focused login (kept
   *     for the existing test contract: that URL must stay a clean login)
   */
  if (!isAuthenticated) {
    let showPublicGuide = false;
    let showRootLanding = false;
    try {
      const params = new URLSearchParams(window.location.search);
      showPublicGuide = params.get('guide') === '1';
      const hasView = params.has('view');
      const isRoot = window.location.pathname === '/' || window.location.pathname === '';
      const hasAuthFlow =
        params.has('signup') ||
        params.has('mode') ||
        params.has('guide') ||
        params.has('auth') ||
        params.has('code') ||
        params.has('error');
      // Bare domain "/" with NO params: in a browser, index.html's inline head
      // script already redirected signed-out visitors to /landing.html before
      // React booted. If React is mounted at "/" without a session (e.g. after
      // in-app sign-out or in a test/prerender environment), render the SEO
      // landing + login card directly without a late client-side redirect.
      showRootLanding = !hasView && !hasAuthFlow && isRoot && currentView === 'dashboard';
    } catch {
      /* non-browser render: the safe default is the login screen */
    }

    if (showPublicGuide) {
      return (
        <Suspense fallback={<SignedOutSkeleton />}>
          <PublicSeoLanding viewId={currentView}>
            <Suspense fallback={<ViewFallback />}>
              <LoginPage brandHeadingLevel={2} compact />
            </Suspense>
          </PublicSeoLanding>
        </Suspense>
      );
    }

    if (showRootLanding) {
      return (
        <Suspense fallback={<SignedOutSkeleton />}>
          <PublicSeoLanding viewId="dashboard">
            <Suspense fallback={<ViewFallback />}>
              <LoginPage brandHeadingLevel={2} compact />
            </Suspense>
          </PublicSeoLanding>
        </Suspense>
      );
    }

    return (
      <Suspense fallback={<SignedOutSkeleton />}>
        <>
          <OfflineIndicator />
          <LoginPage />
        </>
      </Suspense>
    );
  }

  if (needsOnboarding) {
    return (
      <Suspense fallback={<SignedOutSkeleton />}>
        <OnboardingPage />
      </Suspense>
    );
  }

  const showAssistant = !isPlatformAdminConsole && !NO_ASSISTANT_VIEWS.has(currentView);

  // Chat views and the platform control room fill the viewport and own their
  // internal scroll areas.
  const isFullHeightView = FULL_HEIGHT_VIEWS.has(currentView);
  // The teacher portal owns the whole window: it renders the Gradebook shell
  // (sidebar + topbar + page) itself, so the shared chrome is skipped. Role
  // access is still the same `canUserAccessView` guard the switch above uses.
  //
  // The student side is the opposite call, restored deliberately: a student
  // screen is a screen, not a desk. Every student destination renders inside
  // the shared Navbar and Sidebar again, exactly as it did before the portal
  // experiment, so the two halves of the app do not wear two navigations. The
  // one exception is the Book Store below: the faculty desk embeds that same
  // page, so it keeps the scoped template frame on the student side too.

  // The desk is the TEACHER's window. The embedded-view list shares view ids
  // with student destinations (forum, library, the store…), so an embedded view
  // only captures the window for a teacher — otherwise a student opening
  // "Classroom Tests" would be handed the faculty frame (and, with the desk
  // refusing to paint for a non-faculty role, a blank screen). The desk's own
  // view ids stay role-gated by `canUserAccessView`, which is how an institute
  // admin with a teaching capability still opens the desk.
  // An institution admin who also teaches (a founder) keeps the campus rail's
  // shared tools in the Registrar console: their Chat, Library, Book Store,
  // AI tools, study groups and seller panel open where the rail (or a button
  // inside those screens) sent them, not in the faculty desk. The desk's own
  // screens (its portal tabs, classroom tests, syllabus) still open in the
  // desk for a founder.
  const campusOwnsView =
    currentUser?.role === 'institution_admin' && INSTITUTION_EMBEDDED_VIEWS.has(currentView);
  const inTeacherDesk =
    opensFacultyDesk(currentUser) &&
    !campusOwnsView &&
    (TEACHER_PORTAL_VIEWS.has(currentView) || TEACHER_EMBEDDED_VIEWS.has(currentView));
  if (inTeacherDesk && canUserAccessView(currentUser, currentView)) {
    return (
      <div
        className="min-h-dvh bg-[#f3ede1] text-[#1e2a23]"
        data-mobile-shell="teacher"
        data-mobile-chat={currentView === 'doubt-chat' || currentView === 'chat' ? 'true' : undefined}
      >
        {/* The portal replaces the shared chrome, but the honest global
            notices (sync failure, degraded session, blocked deep link) must
            still be able to speak. They render above the Gradebook shell. */}
        <SyncErrorBanner />
        <SessionNoticeBanner />
        <BlockedViewNotice />
        {/* The Gradebook shell owns the window, so the shared chrome — and with
            it the demo strip — is gone. Without this line a visitor inside the
            teacher lens had no way to switch role or leave the demo: the strip
            only exists in the standard shell, and a demo lens ALWAYS lands on a
            console. Same place as the notices, for the same reason. */}
        <Suspense fallback={null}>
          <DemoLensBar />
        </Suspense>
        <ViewErrorBoundary view={currentView}>
          <Suspense fallback={<ViewFallback />}>
            <TeacherDashboard
              initialTab={teacherInitialTab(currentView)}
              openAuthoring={currentView === 'teacher-create-question'}
              embeddedView={TEACHER_EMBEDDED_VIEWS.has(currentView) ? currentView : undefined}
              embeddedContent={TEACHER_EMBEDDED_VIEWS.has(currentView) ? activeView : undefined}
            />
          </Suspense>
        </ViewErrorBoundary>
        <MobileBottomNavigation />
        <OfflineIndicator />
        <AuthModalSlot />
        <PortalProfileSlot />
        <RoleSwitcherBottomSheet />
        {isAuthenticated && <PlatformNotificationListener />}
        {showAssistant && (
          <Suspense fallback={null}>
            <ConnectAIAssistantDesk />
          </Suspense>
        )}
      </div>
    );
  }

  // Parent overview keeps the shared parent navigation and its existing routes.
  if ((currentView === 'parent-mirror' || currentView === 'parent-tests' || currentView === 'parent-link' || currentView === 'parent-reports') && currentUser?.role === 'parent' && canUserAccessView(currentUser, currentView)) {
    return <div className="h-dvh overflow-hidden flex flex-col">
      <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
      <Suspense fallback={null}><DemoLensBar /></Suspense>
      <ParentOverviewFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><ParentDashboard initialTab={currentView === 'parent-tests' ? 'tests' : currentView === 'parent-link' ? 'link' : currentView === 'parent-reports' ? 'reports' : 'overview'} /></Suspense></ViewErrorBoundary></ParentOverviewFrame>
      <MobileBottomNavigation />
      <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
      {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
    </div>;
  }

  // Shared community, result and communication workflows remain their existing
  // components; only the parent shell and parent-scoped presentation change.
  if (currentUser?.role === 'parent' && ['syllabus', 'test-result', 'chat', 'doubt-chat', 'institutes', 'institute-profile', 'forum', 'study-groups', 'ai-tools', 'tos', 'privacy', 'contact', 'refund', 'test-series', 'history'].includes(currentView) && canUserAccessView(currentUser, currentView)) {
    return <div className="h-dvh overflow-hidden flex flex-col">
      <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
      <Suspense fallback={null}><DemoLensBar /></Suspense>
      <ParentOverviewFrame chat={currentView === 'chat' || currentView === 'doubt-chat'}><ParentWorkspace view={currentView}><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}>{activeView}</Suspense></ViewErrorBoundary></ParentWorkspace></ParentOverviewFrame>
      <MobileBottomNavigation />
      <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
      {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
    </div>;
  }

  // Student dashboard overview, with the previous dashboard retained as its tools view.
  if (currentView === 'dashboard' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-[#000b17]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentDashboardOverview /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Student daily targets share the existing goal and preparation stores.
  if (currentView === 'daily-goals' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#020f20] md:bg-[#020f20]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentDailyGoals /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Students get a bookmarks overview; the full queue remains available within it.
  if (currentView === 'bookmarks' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#010b18] md:bg-[#010b18]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentBookmarks /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Student analytics overview; detailed tools and deep links remain available inside it.
  if (currentView === 'analytics' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#020f20] md:bg-[#020f20]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentAnalytics /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Students get their own Friends layout; other roles retain the existing view.
  if (currentView === 'friends' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentFriends /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Forum uses the shared student layout; other roles retain their own shells.
  if (currentView === 'forum' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentForum /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // The student Study overview retains the full StudyHub and chapter deep links.
  if (currentView === 'study' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div className="h-dvh overflow-hidden bg-white max-md:bg-transparent">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentStudy /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Authorized roles share the student groups layout inside their own shells.
  if (currentView === 'study-groups' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentStudyGroups /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Student syllabus owns its frame; parents and teachers get a role-scoped shared overview.
  if (currentView === 'syllabus' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentSyllabusTracker /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // The student revision planner owns the screen; chapter handoffs remain
  // handled by the original RevisionHub embedded inside it.
  if (currentView === 'revise' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentRevise /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Student Library retains the existing NCERT reader and school-library handoffs.
  if (currentView === 'ncert' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#040916]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentLibrary /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // The student storefront owns its frame; staff use its layout within their desks.
  if (currentView === 'book-store' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#020f20]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}><StudentBookStore /></Suspense></ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // The student directory uses its own navigation; public and other-role
  // directory routes continue to use the existing public experience.
  if (currentView === 'institutes' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner />
        <SessionNoticeBanner />
        <BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}>
          <Suspense fallback={<ViewFallback fill />}><StudentInstitutesView /></Suspense>
        </ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Institute detail uses the same student shell as the directory.
  if (currentView === 'institute-profile' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}>
          <Suspense fallback={<ViewFallback fill />}><StudentInstituteProfile /></Suspense>
        </ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // The student PYQ reference uses the same shared sidebar as other student pages.
  if (currentView === 'pyq' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#050811]">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><main className="pyq-workspace"><TemplateButton type="button" className="pyq-menu" aria-label="Open navigation" onClick={() => {}}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></TemplateButton><ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill />}>{activeView}</Suspense></ViewErrorBoundary></main></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Student views without a supplied reference share the same navigation and
  // dark/day workspace. The exam engine remains full-screen and unchanged.
  if (currentUser?.role === 'student' && STUDENT_SECONDARY_VIEWS.has(currentView) && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#050b18] flex flex-col">
        <SyncErrorBanner /><SessionNoticeBanner /><BlockedViewNotice /><ResumeTestBanner />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <div className="flex-1 min-h-0">
          <StudentSecondaryPage key={currentView} view={currentView}>
            <ViewErrorBoundary view={currentView}><Suspense fallback={<ViewFallback fill={FULL_HEIGHT_VIEWS.has(currentView)} />}>{activeView}</Suspense></ViewErrorBoundary>
          </StudentSecondaryPage>
        </div>
        <MobileBottomNavigation />
        <OfflineIndicator /><AuthModalSlot /><ProfileModalSlot studentSettings /><RoleSwitcherBottomSheet /><PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // Student history owns its frame; other roles use the overview within their own shell.
  if (currentView === 'history' && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner />
        <SessionNoticeBanner />
        <BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}>
          <Suspense fallback={<ViewFallback fill />}><StudentTestHistory /></Suspense>
        </ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator />
        <AuthModalSlot />
        <ProfileModalSlot studentSettings />
        <RoleSwitcherBottomSheet />
        <PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // This student design owns its navigation and workspace, rather than nesting
  // a second sidebar inside the shared application chrome.
  if ((currentView === 'mind-map-flashcards' || currentView === 'mind-maps') && currentUser?.role === 'student' && canUserAccessView(currentUser, currentView)) {
    return (
      <div data-student-canvas="" className="h-dvh overflow-hidden bg-slate-50 dark:bg-[#030c1b]">
        <SyncErrorBanner />
        <SessionNoticeBanner />
        <BlockedViewNotice />
        <Suspense fallback={null}><DemoLensBar /></Suspense>
        <StudentNavigationFrame><ViewErrorBoundary view={currentView}>
          <Suspense fallback={<ViewFallback fill />}><MindMapFlashcards key={currentView} startInWorkspace={currentView === 'mind-maps'} /></Suspense>
        </ViewErrorBoundary></StudentNavigationFrame>
        <MobileBottomNavigation />
        <OfflineIndicator />
        <AuthModalSlot />
        <ProfileModalSlot studentSettings />
        <RoleSwitcherBottomSheet />
        <PlatformNotificationListener />
        {showAssistant && <Suspense fallback={null}><ConnectAIAssistant /></Suspense>}
      </div>
    );
  }

  // The campus console owns the whole window, for the same reason the faculty
  // desk does: the template ships its own sidebar, topbar and page frame, and
  // nesting it in the shared chrome produced two of everything.
  //
  // The role check is explicit rather than implied by `canUserAccessView`: a
  // founder holds teaching capabilities as well, and their `?view=` ids are
  // disjoint, but the console must never be handed to a plain teacher who
  // guessed an institution URL (that path still renders the 404 card).
  const inInstitutionDesk =
    !inTeacherDesk &&
    currentUser?.role === 'institution_admin' &&
    (INSTITUTION_PORTAL_VIEWS.has(currentView) || INSTITUTION_EMBEDDED_VIEWS.has(currentView)) &&
    canUserAccessView(currentUser, currentView);
  if (inInstitutionDesk) {
    return (
      <div
        className="min-h-dvh bg-[#f2f5f6] text-[#10262a] dark:bg-[#0c1316]"
        data-mobile-shell="institution"
        data-mobile-chat={currentView === 'doubt-chat' || currentView === 'chat' ? 'true' : undefined}
      >
        {/* Same global notices as the faculty desk: the console replaces the
            chrome, not the app's ability to say something went wrong. */}
        <SyncErrorBanner />
        <SessionNoticeBanner />
        <BlockedViewNotice />
        {/* Same reason as the faculty desk: the campus console replaces the
            share chrome, so the demo strip has to be mounted here or the
            Principal lens is a one-way door. */}
        <Suspense fallback={null}>
          <DemoLensBar />
        </Suspense>
        <ViewErrorBoundary view={currentView}>
          <Suspense fallback={<ViewFallback />}>
            <InstitutionPortal
              initialTab={institutionTabFor(currentView)}
              embeddedView={INSTITUTION_EMBEDDED_VIEWS.has(currentView) ? currentView : undefined}
              embeddedContent={INSTITUTION_EMBEDDED_VIEWS.has(currentView) ? activeView : undefined}
            />
          </Suspense>
        </ViewErrorBoundary>
        <MobileBottomNavigation />
        <OfflineIndicator />
        <AuthModalSlot />
        <PortalProfileSlot />
        <RoleSwitcherBottomSheet />
        {isAuthenticated && <PlatformNotificationListener />}
        {showAssistant && (
          <Suspense fallback={null}>
            <ConnectAIAssistantDesk />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    // Fixed viewport-height shell: the PAGE never scrolls. The sidebar stays
    // pinned in place with its own internal scrollbar, and the content column
    // scrolls independently — so a long dashboard can never drag the sidebar
    // away or leave a dead gap behind it.
    <div className="fixed inset-0 h-screen supports-[height:100dvh]:h-[100dvh] bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* The platform admin gets a standalone shell with its own navigation;
          regular views keep the shared student/teacher/institute chrome. */}
      {!isPlatformAdminConsole && (
        <Suspense fallback={null}>
          <DemoLensBar />
        </Suspense>
      )}
      {/* The global desk Navbar is desktop-only now: every portal renders its
          own sticky mobile header below 768px (StudentMobileDashboard,
          TeacherMobileHeader, InstitutionMobileHeader, AdminMobileHeader,
          ParentDashboard), and two stacked headers read as a broken page. */}
      {!isPlatformAdminConsole && (
        <div className="hidden md:block">
          <Navbar />
        </div>
      )}
      {!isPlatformAdminConsole && <SyncErrorBanner />}
      {!isPlatformAdminConsole && <SessionNoticeBanner />}
      {!isPlatformAdminConsole && <BlockedViewNotice />}
      {!isPlatformAdminConsole && <ResumeTestBanner />}
      {!isPlatformAdminConsole && <OfflineIndicator />}

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {!isPlatformAdminConsole && <Sidebar />}

        <main
          ref={mainRef}
          className={
            isPlatformAdminConsole
              ? 'flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden p-0'
              : isFullHeightView
              ? // The messenger is flush on EVERY screen size — no gutter, no
                // card: it owns the whole content column the way WhatsApp Web
                // does, edge to edge against the sidebar divider and the
                // viewport bottom. `pb-16` exists only on phones, where the
                // fixed mobile tab bar overlays the composer otherwise; md:
                // resets it because the tab bar itself is md:hidden.
                'flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden p-0 pb-16 md:p-0'
              : // Same gutter rule for the scrolling views: 24px on small
                // screens, 32px from `sm`, 40px from `lg` — enough that a page
                // title never crowds the sidebar divider. `max-w-7xl mx-auto`
                // inside the views keeps the extra space from stretching text.
                'flex-1 min-w-0 min-h-0 overflow-y-auto custom-scrollbar px-3 sm:px-6 lg:px-10 py-4 sm:py-6 pb-24 lg:pb-10'
          }
        >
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
            <PageTransition
              key={currentView}
              // A full-height view needs a definite height to resolve `h-full`
              // against, so the transition wrapper becomes the flex child that
              // fills the column.
              className={isFullHeightView || isPlatformAdminConsole ? 'flex min-h-0 flex-1 flex-col' : undefined}
            >
              {/* One screen's crash must not take the shell down: the sidebar
                  and the demo strip stay, so the visitor can leave the broken
                  screen. Keyed on the view, so navigating away clears it. */}
              <ViewErrorBoundary view={currentView}>
                <Suspense fallback={<ViewFallback fill={isFullHeightView || isPlatformAdminConsole} />}>{activeView}</Suspense>
              </ViewErrorBoundary>
            </PageTransition>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile app tabs belong to the standard portal shell, not admin. */}
      {!isPlatformAdminConsole && <MobileBottomNavigation />}

      {/* Global overlays belong to the standard portal shell. */}
      {!isPlatformAdminConsole && <>
        <AuthModalSlot />
        <ProfileModalSlot studentSettings />
        <RoleSwitcherBottomSheet />
      </>}
      {isAuthenticated && <PlatformNotificationListener />}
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
          <AnalyticsConsentBanner />
        </StudyProvider>
        {/* Rendered once, above every screen, so an incoming call rings no
            matter where the user is. */}
        <CallOverlay />
      </CallProvider>
    </AppProvider>
  );
}
