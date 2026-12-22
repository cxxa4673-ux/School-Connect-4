import React from 'react';
import { useApp, AppView } from '../../context/AppContext';
import {
  LayoutDashboard, BookOpen, Sparkles, Users, GraduationCap, Building2, MessageCircle, Library,
  FileQuestion, PlusCircle, Award, UserPlus,
} from 'lucide-react';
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

type NavTab = {
  id: string;
  label: string;
  ariaLabel: string;
  icon: React.ReactNode;
  /** Destination view, or 'ai' to open the Connect AI Mentor panel. */
  target: AppView | 'ai';
  active: boolean;
  isHome?: boolean;
  badge?: number;
};

export const MobileBottomNavigation: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    currentUser,
    setIsAIAssistantOpen,
    setIsProfileModalOpen,
    setIsRoleSheetOpen,
    setIsSidebarOpen,
    channels = [],
  } = useApp() as ReturnType<typeof useApp> & { channels?: { unreadCount?: number }[] };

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

  const role = currentUser.role;
  const iconCls = 'w-5 h-5';

  // Real unread total across the viewer's channels (same source as Sidebar).
  const chatUnread = channels.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  const homeView: AppView =
    role === 'parent' ? 'parent-mirror'
    : role === 'teacher' ? 'teacher-portal'
    : role === 'institution_admin' ? 'institution-portal'
    : 'dashboard';

  const isParentPortalView = ['parent-mirror', 'parent-reports', 'parent-link'].includes(currentView);
  const isHomeActive =
    currentView === homeView ||
    (role === 'parent' && isParentPortalView) ||
    (role === 'student' && currentView === 'dashboard');

  const isChatActive = ['doubt-chat', 'chat', 'teacher-doubts'].includes(currentView);
  // Library page = NCERT Hub + School Library. Book Store / seller panel open
  // from there, so Library stays highlighted on them too.
  const isLibraryActive = ['ncert', 'book-store', 'seller-panel'].includes(currentView);

  const homeIcon =
    role === 'parent' ? <Users className={iconCls} />
    : role === 'teacher' ? <GraduationCap className={iconCls} />
    : role === 'institution_admin' ? <Building2 className={iconCls} />
    : <LayoutDashboard className={iconCls} />;

  const homeLabel =
    role === 'parent' ? 'Child' : role === 'teacher' ? 'Faculty' : role === 'institution_admin' ? 'Campus' : 'Home';

  const home: NavTab = {
    id: 'mobile-nav-home-tab', label: homeLabel, ariaLabel: `Mobile ${homeLabel}`,
    icon: homeIcon, target: homeView, active: isHomeActive, isHome: true,
  };
  const chat: NavTab = {
    id: 'mobile-nav-chat-tab', label: 'Chat', ariaLabel: 'Mobile Chat',
    icon: <MessageCircle className={iconCls} />, target: 'doubt-chat', active: isChatActive, badge: chatUnread,
  };
  const library: NavTab | null = isViewAllowedForRole('ncert', role)
    ? {
        id: 'mobile-nav-library-tab', label: 'Library', ariaLabel: 'Mobile Library',
        icon: <Library className={iconCls} />, target: 'ncert', active: isLibraryActive,
      }
    : null;
  const syllabus: NavTab = {
    id: 'mobile-nav-study-tab', label: 'Syllabus', ariaLabel: 'Mobile Syllabus',
    icon: <BookOpen className={iconCls} />, target: 'syllabus',
    active: ['syllabus', 'study', 'revise', 'mind-maps', 'mind-map-flashcards', 'history', 'bookmarks'].includes(currentView),
  };
  const aiOrb: NavTab = {
    id: 'mobile-nav-ai-mentor-tab', label: 'AI Tools', ariaLabel: 'Open Connect AI Mentor',
    icon: <Sparkles className={iconCls} />, target: 'ai', active: false,
  };

  // Chat views own the whole screen and their own composer, so the orb there
  // would sit on top of the conversation it is meant to help with. The desktop
  // assistant panel keeps its own availability rules (assistantVisibility).
  const chatOwnedViews = new Set<string>(['doubt-chat', 'chat', 'teacher-doubts']);
  const aiTabAvailable = !NO_ASSISTANT_VIEWS.has(currentView) && !chatOwnedViews.has(currentView);

  let tabs: (NavTab | null)[];
  if (role === 'student') {
    // Student: Home · PYQs · AI Tools (raised orb) · Library · Chat.
    // A school-only learner has no PYQ bank, so that slot becomes Syllabus.
    const pyq: NavTab = seesPYQ(currentUser)
      ? {
          id: 'mobile-nav-study-tab', label: 'PYQs', ariaLabel: 'Mobile PYQs',
          icon: <FileQuestion className={iconCls} />, target: 'pyq',
          active: ['pyq', 'test-series', 'history', 'bookmarks'].includes(currentView),
        }
      : syllabus;
    tabs = [home, pyq, aiTabAvailable ? aiOrb : null, library, chat];
  } else if (role === 'teacher') {
    // Teacher: Faculty · Syllabus · CBT · Chat · Library.
    const cbt: NavTab | null = canUserAccessView(currentUser, 'teacher-create-test')
      ? {
          id: 'mobile-nav-cbt-tab', label: 'CBT', ariaLabel: 'Mobile CBT Studio',
          icon: <PlusCircle className={iconCls} />, target: 'teacher-create-test',
          active: ['teacher-create-test', 'teacher-create-question'].includes(currentView),
        }
      : null;
    tabs = [home, syllabus, cbt, chat, library];
  } else if (role === 'parent') {
    // Parent: Child · Syllabus · AI · Chat · Scores.
    const scores: NavTab = {
      id: 'mobile-nav-scores-tab', label: 'Scores', ariaLabel: 'Mobile Scores',
      icon: <Award className={iconCls} />, target: 'parent-tests', active: currentView === 'parent-tests',
    };
    tabs = [home, syllabus, aiTabAvailable ? { ...aiOrb, label: 'AI' } : null, chat, scores];
  } else {
    // Institution: Campus · Tests/Students · Requests · Chat · Library.
    const tests: NavTab | null = canUserAccessView(currentUser, 'institution-tests')
      ? {
          id: 'mobile-nav-study-tab', label: 'Tests', ariaLabel: 'Mobile Tests',
          icon: <Award className={iconCls} />, target: 'institution-tests',
          active: ['institution-tests', 'pyq', 'test-series'].includes(currentView),
        }
      : canUserAccessView(currentUser, 'institution-students')
        ? {
            id: 'mobile-nav-study-tab', label: 'Students', ariaLabel: 'Mobile Students',
            icon: <Users className={iconCls} />, target: 'institution-students',
            active: ['institution-students', 'institution-batches'].includes(currentView),
          }
        : null;
    const requests: NavTab | null = canUserAccessView(currentUser, 'institution-join-requests')
      ? {
          id: 'mobile-nav-requests-tab', label: 'Requests', ariaLabel: 'Mobile Join Requests',
          icon: <UserPlus className={iconCls} />, target: 'institution-join-requests',
          active: currentView === 'institution-join-requests',
        }
      : null;
    tabs = [home, tests, requests, chat, library];
  }

  const dispatchMobileNavSelect = (targetView: AppView | null, kind: 'tab' | 'ai', isHome = false) => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(
      new CustomEvent<MobileNavSelectDetail>(MOBILE_NAV_SELECT_EVENT, {
        detail: { role, view: targetView, kind, isHome },
      }),
    );
    if (isHome) {
      window.dispatchEvent(new CustomEvent(MOBILE_HOME_RESET_EVENT, { detail: { role, view: targetView } }));
    }
  };

  const closeMobileSidebarIfCompact = () => {
    if (typeof window === 'undefined' || window.innerWidth <= 1024) {
      setIsSidebarOpen(false);
    }
  };

  const onSelect = (tab: NavTab) => {
    setIsProfileModalOpen(false);
    setIsRoleSheetOpen(false);
    closeMobileSidebarIfCompact();
    if (tab.target === 'ai') {
      dispatchMobileNavSelect(null, 'ai', false);
      setIsAIAssistantOpen(true);
      return;
    }
    setIsAIAssistantOpen(false);
    dispatchMobileNavSelect(tab.target, 'tab', !!tab.isHome);
    setCurrentView(tab.target);
  };

  return (
    <nav
      id="mobile-bottom-navigation-bar"
      data-nav-role={role}
      data-nav-theme={role === 'institution_admin' ? institutionNavTheme : undefined}
      aria-label="Mobile Navigation"
      className="sc-mobile-reference-dock fixed bottom-0 inset-x-0 z-40 md:hidden backdrop-blur-xl border-t px-1.5 pt-1.5 pb-2 flex items-end justify-stretch gap-0.5 shadow-2xl safe-area-pb select-none transition-all duration-300"
    >
      {tabs.filter((t): t is NavTab => !!t).map((tab) => {
        if (tab.target === 'ai' && role === 'student') {
          // Raised centre orb (student only) — same look as the prototype.
          return (
            <Button
              key={tab.id}
              variant="ghost"
              id={tab.id}
              type="button"
              data-glyph-cell=""
              data-ai-role={role}
              onClick={() => onSelect(tab)}
              onTouchStart={() => prefetchView('ai-mentor')}
              className="ai-theme group relative -mt-4 flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center active:scale-95"
              title="Open Connect AI Mentor"
              aria-label={tab.ariaLabel}
            >
              <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-[var(--ai-brand-fill)] via-[var(--ai-brand)] to-[var(--ai-brand-strong)] flex items-center justify-center text-[var(--ai-on-brand)] shadow-md shadow-[var(--ai-brand)]/25 ring-2 ring-slate-950 group-hover:scale-105 transition-all duration-200 border-2 border-[var(--mnav-ring)]">
                {tab.icon}
              </div>
              <span className="mt-0.5 sc-text-10 font-semibold tracking-tight text-[var(--ai-brand)]">{tab.label}</span>
            </Button>
          );
        }
        return (
          <Button
            key={tab.id}
            id={tab.id}
            variant={tab.active ? 'primary' : 'ghost'}
            onClick={() => onSelect(tab)}
            onTouchStart={() => tab.target !== 'ai' && prefetchView(tab.target)}
            aria-current={tab.active ? 'page' : undefined}
            aria-label={tab.ariaLabel}
            size="sm"
            className="min-w-0 flex-1 flex-col gap-0.5"
          >
            <div className="relative flex items-center justify-center">
              {tab.icon}
              {!!tab.badge && tab.badge > 0 && (
                <span
                  aria-label={`${tab.badge} unread`}
                  className="absolute -top-1 -right-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--mnav-badge,#3b82f6)] px-1 sc-text-10 font-bold text-[var(--mnav-badge-ink,#020617)]"
                >
                  {tab.badge > 99 ? '99+' : tab.badge}
                </span>
              )}
            </div>
            <span className="text-xs tracking-tight mt-1">{tab.label}</span>
          </Button>
        );
      })}
    </nav>
  );
};
