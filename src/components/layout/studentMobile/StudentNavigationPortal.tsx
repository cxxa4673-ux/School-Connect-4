import { Button } from '../../ui/Button';
import React, { useEffect, useState } from 'react';
import {
  BarChart2, Bell, BookOpen, Bookmark, CalendarDays, ChevronDown, Clock, Compass, Flame,
  Home, Layers, LayoutGrid, Library, Menu, MessageCircle, MessageSquare, Search,
  Sparkles, Target, Trophy, Users, X,
} from 'lucide-react';
import { useApp, type AppView } from '../../../context/AppContext';
import { useOptionalTheme } from '../../../context/ThemeContext';
import { NO_ASSISTANT_VIEWS } from '../../../lib/assistantVisibility';
import { seesClassroomTests, seesPYQ } from '../../../lib/trackRules';
import { avatarSrc } from '../../../lib/avatar';
import type { ExamType } from '../../../types';
import { useIsMobilePortal } from './useIsMobilePortal';
import '../studentMobilePortal.css';

/**
 * StudentNavigationPortal — the phone shell for the student design system.
 *
 * WHAT IT IS
 * ----------
 * The supplied student designs (`student/mobile/*.tsx`) draw their own phone
 * chrome: an in-page top bar ("Dashboard" + exam chip + search/bell/avatar), a
 * 5-tab bottom bar, and a slide-over navigation drawer listing every section.
 * In the real app that chrome already exists — Navbar, Sidebar and
 * MobileBottomNavigation — but it is the product's generic (dark) shell, not
 * the design's Clean-Light-on-white student shell.
 *
 * This component is the design's chrome, mounted **only on a phone**:
 *
 *   - It renders the page's content inside the design's top bar + tab bar.
 *   - It opens the app's ONE navigation state (`toggleSidebar` / `isSidebarOpen`
 *     from AppContext), so the sidebar the student sees is still the real
 *     Sidebar with the real routes and permissions — only its trigger is the
 *     design's hamburger.
 *   - It renders `<StudentMobileNav>` only while the viewport is < 768px. On a
 *     desktop it is `display: contents` and renders the children untouched, so
 *     the layout tree above/below is byte-for-byte what it was.
 *
 * NOT a second router: every tab and every drawer row calls `setCurrentView`
 * with the same `AppView` union (and the same role guard) the stock chrome uses.
 */

interface StudentNavigationPortalProps {
  /** Page title in the design's top bar ("Dashboard", "Daily Goals", …). */
  title: string;
  /** The current view, for `aria-current` on the drawer/tabs. */
  active: AppView;
  children: React.ReactNode;
  /** Show the exam chip next to the title (the dashboard design's "JEE Main 2027"). */
  showExam?: boolean;
  /** Right-side actions that replace the default search/bell/avatar cluster. */
  actions?: React.ReactNode;
  /** Hide the bottom tab bar (e.g. a screen with its own sticky action bar). */
  hideNav?: boolean;
}

const initials = (name?: string) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'S';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

/* ---------------------------------------------------------------- drawer -- */

interface NavRow {
  label: string;
  view: AppView;
  icon: typeof Home;
}

const CORE_ROWS: NavRow[] = [
  { label: 'Dashboard', view: 'dashboard', icon: Home },
  { label: 'Explore Institutes', view: 'institutes', icon: Compass },
  { label: 'Chat & Doubts', view: 'doubt-chat', icon: MessageSquare },
  { label: 'Syllabus Tracker', view: 'syllabus', icon: CalendarDays },
  { label: 'Mind Map & Flashcards', view: 'mind-maps', icon: Layers },
  { label: 'Revise Hub', view: 'revise', icon: Clock },
  { label: 'Study Materials', view: 'study', icon: BookOpen },
  { label: 'Previous Year Questions', view: 'pyq', icon: Target },
  { label: 'Classroom Tests', view: 'test-series', icon: Trophy },
  { label: 'NCERT & Library', view: 'ncert', icon: Library },
  { label: 'Book Store', view: 'book-store', icon: LayoutGrid },
  { label: 'My Tests History', view: 'history', icon: BarChart2 },
  { label: 'Bookmark Questions', view: 'bookmarks', icon: Bookmark },
];

const COMMUNITY_ROWS: NavRow[] = [
  { label: 'Friends', view: 'friends', icon: Users },
  { label: 'Study Groups', view: 'study-groups', icon: Users },
  { label: 'Discussion Forum', view: 'forum', icon: MessageCircle },
];

const TOOL_ROWS: NavRow[] = [
  { label: 'Daily Goals', view: 'daily-goals', icon: Flame },
  { label: 'Analytics & Readiness', view: 'analytics', icon: BarChart2 },
  { label: 'AI Study Tools', view: 'ai-tools', icon: Sparkles },
];

function StudentMobileNav({
  open,
  close,
  active,
}: {
  open: boolean;
  close: () => void;
  active: AppView;
}) {
  const { currentUser, setCurrentView } = useApp();
  const theme = useOptionalTheme();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;

  /* Role/track-aware rows: a school-only learner has no PYQ screen and a
     non-classroom student has no test feed, so those rows are not offered. */
  const allowed = (row: NavRow) =>
    row.view === 'pyq' ? seesPYQ(currentUser) : row.view === 'test-series' ? seesClassroomTests(currentUser) : true;
  const core = CORE_ROWS.filter(allowed);
  const initialsText = initials(currentUser.name);
  const photo = avatarSrc(currentUser.avatar);

  const rows = (list: NavRow[]) =>
    list.map(({ label, view, icon: Icon }) => (
      <Button
        key={view}
        type="button"
        className="smp-navitem smp-navitem--row"
        aria-current={view === active ? 'page' : undefined}
        onClick={() => {
          close();
          setCurrentView(view);
        }}
      >
        <span>
          <Icon size={17} aria-hidden="true" />
          <em>{label}</em>
        </span>
      </Button>
    ));

  return (
    <div className="smp-drawer" role="dialog" aria-modal="true" aria-label="Student navigation">
      <Button data-glyph-cell=""
        type="button"
        className="smp-drawer__scrim"
        aria-label="Close navigation"
        onClick={close}
      />
      <aside className="smp-drawer__panel">
        <div className="smp-topbar">
          <div className="smp-topbar__title">
            <span className="smp-avatar" aria-hidden="true">
              {photo ? <img src={photo} alt="" /> : initialsText}
            </span>
            <div className="min-w-0">
              <h1 className="!text-sm">{currentUser.name || 'Student'}</h1>
              <p className="smp-note !text-xs">
                {currentUser.schoolConnectId || 'School-Connect'}
                {currentUser.standardClass ? ` · ${currentUser.standardClass}` : ''}
              </p>
            </div>
          </div>
          <Button type="button" className="smp-iconbtn" aria-label="Close drawer" onClick={close}>
            <X size={18} aria-hidden="true" />
          </Button>
        </div>

        <div className="smp-drawer__body">
          <nav aria-label="Student navigation">
            <div className="smp-drawer__group">
              <p className="smp-drawer__heading">Core learning ({core.length})</p>
              {rows(core)}
            </div>
            <div className="smp-drawer__group">
              <p className="smp-drawer__heading">Community ({COMMUNITY_ROWS.length})</p>
              {rows(COMMUNITY_ROWS.filter(allowed))}
            </div>
            <div className="smp-drawer__group">
              <p className="smp-drawer__heading">Tools &amp; analytics ({TOOL_ROWS.length})</p>
              {rows(TOOL_ROWS.filter(allowed))}
            </div>
          </nav>
        </div>

        {theme && (
          <div className="smp-drawer__foot">
            <Button
              type="button"
              className="smp-btn smp-btn--outline smp-btn--block"
              onClick={theme.toggleTheme}
              aria-label={`Switch to ${theme.theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme.theme === 'dark' ? 'Light mode' : 'Night study mode'}
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------- tab bar -- */

export function StudentMobileTabs({ active, compact }: { active: AppView; compact: boolean }) {
  const { currentUser, setCurrentView, setIsAIAssistantOpen } = useApp();
  const studyViews: AppView[] = ['pyq', 'test-series', 'study', 'revise', 'mind-maps', 'syllabus', 'history', 'bookmarks'];
  const libraryViews: AppView[] = ['ncert', 'book-store', 'seller-panel'];
  const isStudy = studyViews.includes(active);
  const isLibrary = libraryViews.includes(active);
  const aiHidden = NO_ASSISTANT_VIEWS.has(active) || compact;

  return (
    <nav className="smp-nav" aria-label="Student mobile navigation">
      <Button
        type="button"
        className="smp-navitem"
        aria-current={active === 'dashboard' ? 'page' : undefined}
        onClick={() => setCurrentView('dashboard')}
      >
        <Home size={19} aria-hidden="true" />
        <span>Home</span>
      </Button>
      <Button
        type="button"
        className="smp-navitem"
        aria-current={isStudy ? 'page' : undefined}
        onClick={() => setCurrentView(seesPYQ(currentUser) ? 'pyq' : 'syllabus')}
      >
        <Target size={19} aria-hidden="true" />
        <span>Practice</span>
      </Button>
      {!aiHidden && (
        <Button
          type="button"
          className="smp-navitem smp-navitem--ai"
          aria-label="Open Connect AI Mentor"
          onClick={() => setIsAIAssistantOpen(true)}
        >
          <i>
            <Sparkles size={19} aria-hidden="true" />
          </i>
          <span>AI Mentor</span>
        </Button>
      )}
      <Button
        type="button"
        className="smp-navitem"
        aria-current={active === 'doubt-chat' || active === 'chat' ? 'page' : undefined}
        onClick={() => setCurrentView('doubt-chat')}
      >
        <MessageCircle size={19} aria-hidden="true" />
        <span>Messages</span>
      </Button>
      <Button
        type="button"
        className="smp-navitem"
        aria-current={isLibrary ? 'page' : undefined}
        onClick={() => setCurrentView('ncert')}
      >
        <BookOpen size={19} aria-hidden="true" />
        <span>Library</span>
      </Button>
    </nav>
  );
}

/* --------------------------------------------------------------- shell -- */

export function StudentNavigationPortal({
  title,
  active,
  children,
  showExam = false,
  actions,
  hideNav = false,
}: StudentNavigationPortalProps) {
  const {
    currentUser,
    currentExam,
    availableExams,
    setCurrentExam,
    enrollExam,
    isSidebarOpen,
    toggleSidebar,
    setIsSidebarOpen,
    setIsProfileModalOpen,
    setCurrentView,
  } = useApp();
  const isMobile = useIsMobilePortal();
  const [open, setOpen] = useState(false);
  const [examOpen, setExamOpen] = useState(false);

  /* A single drawer state: the design's hamburger drives the app's own sidebar
     state, and closing anywhere clears it. If the viewport grows, the stock
     sidebar takes over and this overlay must not linger. */
  useEffect(() => {
    if (!isMobile && open) setOpen(false);
  }, [isMobile, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const closeDrawer = () => {
    setOpen(false);
    setIsSidebarOpen(false);
  };

  /* Desktop: no design chrome at all — children render exactly as before. */
  if (!isMobile) return <>{children}</>;

  const photo = avatarSrc(currentUser.avatar);
  const examChoices = [...new Set([currentExam, ...(availableExams || [])])].filter(Boolean) as ExamType[];
  const compact = hideNav;

  return (
    <div className="smp-frame smp smp-dark" data-testid="student-mobile-portal">
      <header className="smp-topbar">
        <Button
          type="button"
          className="smp-iconbtn"
          aria-label="Open navigation"
          onClick={() => {
            setOpen(true);
            if (!isSidebarOpen) toggleSidebar();
          }}
        >
          <Menu size={20} aria-hidden="true" />
        </Button>
        <div className="smp-topbar__title">
          <h1>{title}</h1>
          {showExam && currentExam && (
            <span className="relative">
              <Button
                type="button"
                className="smp-pill smp-pill--brand"
                aria-expanded={examOpen}
                aria-label={`Target exam: ${currentExam}`}
                onClick={() => setExamOpen((value) => !value)}
              >
                <span>{currentExam}</span>
                <ChevronDown size={12} aria-hidden="true" />
              </Button>
              {examOpen && (
                <div
                  className="absolute left-0 top-full z-10 mt-1 min-w-[168px] overflow-hidden rounded-xl border border-smp bg-smp-card py-1 shadow-lg"
                  role="menu"
                  aria-label="Choose target exam"
                >
                  {examChoices.map((exam) => (
                    <Button data-glyph-cell=""
                      key={exam}
                      type="button"
                      role="menuitemradio"
                      aria-checked={exam === currentExam}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-smp-ink"
                      onClick={() => {
                        if (exam === currentExam) enrollExam(exam);
                        else setCurrentExam(exam);
                        setExamOpen(false);
                      }}
                    >
                      {exam}
                      {exam === currentExam && <span className="text-smp-brand">✓</span>}
                    </Button>
                  ))}
                </div>
              )}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {actions ?? (
            <>
              <Button
                type="button"
                className="smp-iconbtn"
                aria-label="Search PYQ questions"
                onClick={() => setCurrentView(seesPYQ(currentUser) ? 'pyq' : 'study')}
              >
                <Search size={17} aria-hidden="true" />
              </Button>
              <Button
                type="button"
                className="smp-iconbtn"
                aria-label="Open profile"
                onClick={() => setIsProfileModalOpen(true)}
              >
                <Bell size={17} aria-hidden="true" />
              </Button>
              <Button data-glyph-cell=""
                type="button"
                className="smp-avatar"
                aria-label="Open profile"
                onClick={() => setIsProfileModalOpen(true)}
              >
                {photo ? <img src={photo} alt="" /> : initials(currentUser.name)}
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="smp-frame__scroll" data-smp-scroll>
        {children}
      </div>

      {!compact && (
        <div className="smp-frame__nav">
          <StudentMobileTabs active={active} compact={compact} />
        </div>
      )}

      <StudentMobileNav
        open={open}
        close={closeDrawer}
        active={active}
      />
    </div>
  );
}
