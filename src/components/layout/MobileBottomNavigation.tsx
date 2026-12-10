import React from 'react';
import { useApp, AppView } from '../../context/AppContext';
import { LayoutDashboard, BookOpen, Sparkles, Users, GraduationCap, Building2, MessageCircle, Library } from 'lucide-react';
import { Button } from '../ui/Button';
import { NO_ASSISTANT_VIEWS } from '../../lib/assistantVisibility';
import { canUserAccessView, isViewAllowedForRole } from '../../lib/viewRoute';
import { seesPYQ } from '../../lib/trackRules';
import { prefetchView } from '../../lib/viewPrefetch';

export const MOBILE_HOME_RESET_EVENT = 'sc:mobile-home-reset';
export const MOBILE_NAV_SELECT_EVENT = 'sc:mobile-nav-select';
const INSTITUTION_THEME_KEY = 'sc-institution-theme';
const INSTITUTION_THEME_EVENT = 'sc:institution-theme-change';

const readInstitutionTheme = (): 'light' | 'dark' => {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(INSTITUTION_THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

export interface MobileNavSelectDetail {
  role: string;
  view: AppView | null;
  kind: 'tab' | 'ai';
  isHome: boolean;
}

export const MobileBottomNavigation: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    currentUser,
    setIsAIAssistantOpen,
    setIsProfileModalOpen,
    setIsRoleSheetOpen,
    setIsSidebarOpen,
  } = useApp();

  const [institutionNavTheme, setInstitutionNavTheme] = React.useState<'light' | 'dark'>(() =>
    readInstitutionTheme(),
  );

  React.useEffect(() => {
    if (currentUser?.role !== 'institution_admin') return;
    setInstitutionNavTheme(readInstitutionTheme());
    const onThemeChange = (event: Event) => {
      const next = (event as CustomEvent<{ theme?: string }>).detail?.theme;
      if (next === 'dark' || next === 'light') {
        setInstitutionNavTheme(next);
      } else {
        setInstitutionNavTheme(readInstitutionTheme());
      }
    };
    window.addEventListener(INSTITUTION_THEME_EVENT, onThemeChange);
    return () => window.removeEventListener(INSTITUTION_THEME_EVENT, onThemeChange);
  }, [currentUser?.role]);

  // Hide the bottom bar during timed exam sessions and inside the Platform
  // Admin Console overlay so exams keep 100% focus and admin keeps its own
  // drawer navigation.
  if (
    !currentUser ||
    currentView === 'cbt-live' ||
    currentView === 'cbt-engine' ||
    currentView === 'admin-console'
  ) {
    return null;
  }

  // Calculate role-appropriate home destination
  const getHomeView = (): AppView => {
    switch (currentUser.role) {
      case 'parent':
        return 'parent-mirror';
      case 'teacher':
        return 'teacher-portal';
      case 'institution_admin':
        return 'institution-portal';
      case 'student':
      default:
        return 'dashboard';
    }
  };

  // Resolve the 2nd tab's destination using user/designation permissions so
  // sub-designations (e.g. administrator without C3/institution-tests) still
  // land on an allowed screen instead of hitting a permission refusal.
  const getStudyOrDeskTarget = (): AppView => {
    if (currentUser.role === 'student') {
      return seesPYQ(currentUser) ? 'pyq' : 'syllabus';
    }
    if (currentUser.role === 'institution_admin') {
      if (canUserAccessView(currentUser, 'institution-tests')) return 'institution-tests';
      if (canUserAccessView(currentUser, 'institution-students')) return 'institution-students';
      return 'pyq';
    }
    return 'syllabus';
  };

  // Determine active states
  const homeView = getHomeView();
  const studyTarget = getStudyOrDeskTarget();

  // The parent's overview, reports, scorecards and child-link manager are all
  // sections of one portal, so the mobile Home destination remains highlighted
  // while moving between its routed panels.
  const isParentPortalView = ['parent-mirror', 'parent-reports', 'parent-link', 'parent-tests'].includes(currentView);
  const isHomeActive =
    currentView === homeView ||
    (currentUser.role === 'parent' && isParentPortalView) ||
    (currentUser.role === 'student' && currentView === 'dashboard');

  // 'ncert' yahan nahi hai — Library ka apna tab hai (warna dono highlight hote).
  const isStudyActive =
    currentUser.role === 'institution_admin'
      ? ['institution-tests', 'institution-students', 'institution-batches', 'pyq', 'test-series'].includes(currentView)
      : ['pyq', 'test-series', 'study', 'revise', 'mind-maps', 'mind-map-flashcards', 'syllabus', 'history', 'bookmarks'].includes(currentView);

  const isChatActive = ['doubt-chat', 'chat', 'teacher-doubts'].includes(currentView);
  // Library page = NCERT Hub + School Library. Book Store / seller panel bhi
  // wahin se khulte hain, isliye un par bhi Library highlighted rehti hai.
  const isLibraryActive = ['ncert', 'book-store', 'seller-panel'].includes(currentView);

  const homeLabel =
    currentUser.role === 'parent'
      ? 'Child'
      : currentUser.role === 'teacher'
        ? 'Faculty'
        : currentUser.role === 'institution_admin'
          ? 'Campus'
          : 'Home';

  const secondLabel =
    currentUser.role === 'student'
      ? 'Study'
      : currentUser.role === 'institution_admin'
        ? studyTarget === 'institution-students'
          ? 'Students'
          : 'Tests'
        : 'Syllabus';

  const dispatchMobileNavSelect = (targetView: AppView | null, kind: 'tab' | 'ai', isHome = false) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent<MobileNavSelectDetail>(MOBILE_NAV_SELECT_EVENT, {
        detail: { role: currentUser.role, view: targetView, kind, isHome },
      }),
    );
    if (isHome) {
      window.dispatchEvent(
        new CustomEvent(MOBILE_HOME_RESET_EVENT, { detail: { role: currentUser.role, view: targetView } }),
      );
    }
  };

  const closeMobileSidebarIfCompact = () => {
    if (typeof window === 'undefined' || window.innerWidth <= 1024) {
      setIsSidebarOpen(false);
    }
  };

  const navigateFromBottomBar = (targetView: AppView, isHomeTap = false) => {
    setIsAIAssistantOpen(false);
    setIsProfileModalOpen(false);
    setIsRoleSheetOpen(false);
    closeMobileSidebarIfCompact();
    dispatchMobileNavSelect(targetView, 'tab', isHomeTap);
    setCurrentView(targetView);
  };

  return (
    <nav
      id="mobile-bottom-navigation-bar"
      data-nav-role={currentUser.role}
      data-nav-theme={currentUser.role === 'institution_admin' ? institutionNavTheme : undefined}
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/80 px-1 py-1 flex items-end justify-stretch gap-0.5 shadow-2xl safe-area-pb select-none transition-all duration-300"
    >
      {/* 1. HOME TAB */}
      <Button
        id="mobile-nav-home-tab"
        variant={isHomeActive ? 'primary' : 'ghost'}
        onClick={() => navigateFromBottomBar(homeView, true)}
        onTouchStart={() => prefetchView(homeView)}
        aria-current={isHomeActive ? 'page' : undefined}
        aria-label={`Mobile ${homeLabel}`}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          {currentUser.role === 'parent' ? (
            <Users className="w-5 h-5" />
          ) : currentUser.role === 'teacher' ? (
            <GraduationCap className="w-5 h-5" />
          ) : currentUser.role === 'institution_admin' ? (
            <Building2 className="w-5 h-5" />
          ) : (
            <LayoutDashboard className="w-5 h-5" />
          )}
        </div>
        <span className="text-xs tracking-tight mt-1">
          {homeLabel}
        </span>
      </Button>

      {/* 2. STUDY / SYLLABUS / TESTS TAB */}
      <Button
        id="mobile-nav-study-tab"
        variant={isStudyActive ? 'primary' : 'ghost'}
        onClick={() => navigateFromBottomBar(studyTarget)}
        onTouchStart={() => prefetchView(studyTarget)}
        aria-current={isStudyActive ? 'page' : undefined}
        aria-label={`Mobile ${secondLabel}`}
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          <BookOpen className="w-5 h-5" />
        </div>
        <span className="text-xs tracking-tight mt-1">
          {secondLabel}
        </span>
      </Button>

      {/* 3. CENTRAL AI MENTOR ORB — only on views where the shell mounts it */}
      {!NO_ASSISTANT_VIEWS.has(currentView) && (
        <Button
          variant="ghost"
          id="mobile-nav-ai-mentor-tab"
          type="button"
          data-glyph-cell=""
          data-ai-role={currentUser.role}
          onClick={() => {
            setIsProfileModalOpen(false);
            setIsRoleSheetOpen(false);
            closeMobileSidebarIfCompact();
            dispatchMobileNavSelect(null, 'ai', false);
            setIsAIAssistantOpen(true);
          }}
          onTouchStart={() => prefetchView('ai-mentor')}
          className="ai-theme group relative -mt-4 flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center active:scale-95"
          title="Open Connect AI Mentor"
          aria-label="Open Connect AI Mentor"
        >
          <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[var(--ai-brand-fill)] via-[var(--ai-brand)] to-[var(--ai-brand-strong)] flex items-center justify-center text-[var(--ai-on-brand)] shadow-md shadow-[var(--ai-brand)]/25 ring-2 ring-slate-950 group-hover:scale-105 transition-all duration-200 border border-white/40">
            <Sparkles className="w-6 h-6" />
          </div>
          <span className="mt-0.5 text-xs font-bold tracking-tight text-[var(--ai-brand)]">
            AI
          </span>
        </Button>
      )}

      {/* 4. CHAT TAB */}
      <Button
        id="mobile-nav-chat-tab"
        variant={isChatActive ? 'primary' : 'ghost'}
        onClick={() => navigateFromBottomBar('doubt-chat')}
        onTouchStart={() => prefetchView('doubt-chat')}
        aria-current={isChatActive ? 'page' : undefined}
        aria-label="Mobile Chat"
        size="sm"
        className="min-w-0 flex-1 flex-col gap-0.5"
      >
        <div className="relative flex items-center justify-center">
          <MessageCircle className="w-5 h-5" />
        </div>
        <span className="text-xs tracking-tight mt-1">Chat</span>
      </Button>

      {/* 5. LIBRARY TAB — hidden for parents who do not have a Library route */}
      {isViewAllowedForRole('ncert', currentUser.role) && (
        <Button
          id="mobile-nav-library-tab"
          variant={isLibraryActive ? 'primary' : 'ghost'}
          onClick={() => navigateFromBottomBar('ncert')}
          onTouchStart={() => prefetchView('ncert')}
          aria-current={isLibraryActive ? 'page' : undefined}
          aria-label="Mobile Library"
          size="sm"
          className="min-w-0 flex-1 flex-col gap-0.5"
        >
          <div className="relative flex items-center justify-center">
            <Library className="w-5 h-5" />
          </div>
          <span className="text-xs tracking-tight mt-1">Library</span>
        </Button>
      )}
    </nav>
  );
};
