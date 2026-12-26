import React from 'react';
import {
  BookOpenCheck,
  Building2,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  FilePlus2,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Library,
  LogOut,
  MessageCircle,
  Moon,
  NotebookPen,
  Pencil,
  Search,
  Sun,
  Timer,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppView } from '../../context/AppContext';
import { useOptionalTheme, type Theme } from '../../context/ThemeContext';
import type { Batch, EnrolledStudent, Question, ResourceItem, Test } from '../../types';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { TeacherMobileHeader } from '../mobile/TeacherMobileHeader';
import { mobileInitials } from '../mobile/MobileTopbar';
import { mobileViewTitle, setOpenDeskTab } from '../mobile/mobileModules';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';

export type TeacherTab =
  | 'overview'
  | 'batches'
  | 'create-test'
  | 'gradebook'
  | 'attendance'
  | 'assignments'
  | 'plans'
  | 'performance';

export interface TeacherDoubt {
  id: string;
  title?: string;
  studentName?: string;
  subject?: string;
  lastMessage?: string;
  lastMessageTime?: string;
}

const TAB_LABELS: Record<TeacherTab, string> = {
  overview: 'Dashboard',
  batches: 'My Batches',
  'create-test': 'CBT Studio',
  gradebook: 'Gradebook',
  attendance: 'Attendance',
  assignments: 'Assignments',
  plans: 'Lesson plans',
  performance: 'Class performance',
};

/** What the phone topbar calls each tab: the page's name, not the menu's. */
const MOBILE_TAB_TITLES: Record<TeacherTab, string> = {
  ...TAB_LABELS,
  overview: 'Teacher Desk',
  plans: 'Lesson Plans',
  performance: 'Class Performance',
};

/** Shorter words for the phone tab strip. */
const MOBILE_STRIP_LABELS: Partial<Record<TeacherTab, string>> = { overview: 'Desk', batches: 'Batches', plans: 'Plans', performance: 'Performance' };

/** Icons for the phone tab strip (the desktop rail draws its own). */
const MOBILE_TAB_ICONS: Record<TeacherTab, React.ElementType> = {
  overview: LayoutDashboard,
  batches: Layers,
  'create-test': FilePlus2,
  gradebook: ClipboardList,
  attendance: CalendarCheck,
  assignments: BookOpenCheck,
  plans: NotebookPen,
  performance: TrendingUp,
};

const TEACHER_TAB_ORDER: TeacherTab[] = [
  'overview',
  'batches',
  'create-test',
  'gradebook',
  'attendance',
  'assignments',
  'plans',
  'performance',
];

interface TeacherPortalShellProps {
  activeTab: TeacherTab;
  /**
   * The shared screen the desk is holding in its page slot (community, library,
   * store, syllabus). While one is open the rail highlights THAT link and no
   * teaching tab — otherwise the desk would claim to be on the dashboard while
   * showing the forum.
   */
  activeView?: AppView | null;
  onTabChange: (tab: TeacherTab) => void;
  onOpenChat: (channelId?: string) => void;
  onOpenView: (view: AppView) => void;
  batches: Batch[];
  students: EnrolledStudent[];
  questions: Question[];
  tests: Test[];
  /** Open doubt threads — the rail's Chat badge and the notifications. */
  doubts: TeacherDoubt[];
  /** The teacher's own listings — rail count and the term card. */
  listings: ResourceItem[];
  isFounder: boolean;
  institutionName: string;
  isLinkedToInstitution: boolean;
  batchFilter: string;
  onBatchFilterChange: (batchId: string) => void;
  children: React.ReactNode;
}

const initials = (name?: string) =>
  (name || 'Faculty')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

const subjectTone = (subject?: string) => {
  const value = (subject || '').toLowerCase();
  if (value.startsWith('chem')) return 'chem';
  if (value.startsWith('phys')) return 'phys';
  return 'sci';
};

const Icon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    className="ic"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

const icons: Record<string, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  classes: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  bank: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </>
  ),
  addQuestion: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6" />
      <path d="M12 12v6M9 15h6" />
    </>
  ),
  performance: (
    <>
      <path d="M3 3v18h18" />
      <rect x="7" y="11" width="3" height="6" rx="1" />
      <rect x="12" y="7" width="3" height="10" rx="1" />
      <rect x="17" y="4" width="3" height="13" rx="1" />
    </>
  ),
  createTest: (
    <>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </>
  ),
  gradebook: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 8h10M7 12h10M7 16h6" />
    </>
  ),
  attendance: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="m9 15 2 2 4-4" />
    </>
  ),
  assignments: (
    <>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M8 11h8M8 15h5" />
    </>
  ),
  doubts: (
    <>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4" />
      <path d="M12 17h.01" />
    </>
  ),
  tests: (
    <>
      <path d="M9 11h6M9 15h6" />
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 3v2M16 3v2" />
    </>
  ),
  syllabus: (
    <>
      <path d="M9 4 3 6v15l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v15M15 6v15" />
    </>
  ),
  seller: (
    <>
      <path d="M6 3h12l2 6H4l2-6Z" />
      <path d="M6 9v11a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9" />
      <path d="M9 13h6" />
    </>
  ),
  store: (
    <>
      <path d="M3 9h18l-1.5-5H4.5L3 9Z" />
      <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
      <path d="M9 20v-6h6v6" />
    </>
  ),
  groups: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M16 5a3 3 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2" />
    </>
  ),
  forum: (
    <>
      <path d="M21 12a8 8 0 0 1-8 8H8l-5 2 1.6-4.6A8 8 0 1 1 21 12Z" />
      <path d="M8 11h8M8 15h5" />
    </>
  ),
  ai: (
    <>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="m5.6 5.6 2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  institutes: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  marketplace: (
    <>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </>
  ),
  pyq: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 15V9M12 17V5M17 14v-3" />
    </>
  ),
  library: (
    <>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </>
  ),
  messages: (
    <>
      <path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.7a8.5 8.5 0 1 1 16.1-3.8Z" />
    </>
  ),
  campus: (
    <>
      <path d="M3 21h18" />
      <path d="M5 21V7l7-4 7 4v14" />
      <path d="M9 21v-6h6v6" />
    </>
  ),
};

const SideLink: React.FC<{
  active?: boolean;
  label: string;
  icon: keyof typeof icons;
  count?: number | null;
  onClick: () => void;
  tip: string;
}> = ({ active, label, icon, count, onClick, tip }) => (
  <li>
    <button
      type="button"
      className="side-link"
      aria-current={active ? 'page' : undefined}
      data-tip={tip}
      onClick={onClick}
    >
      <Icon>{icons[icon]}</Icon>
      <span className="side-label">{label}</span>
      {count != null && <span className="side-count">{count}</span>}
    </button>
  </li>
);

/** The rail is a drawer below `lg` and a sticky column at `lg` and up — the
 *  exact breakpoint `teacherPortal.css` uses. Reading it in JS matters: a
 *  drawer left open while the window grows used to leave its scrim covering
 *  the whole desk, and the close button sat *under* that scrim. */
const DESKTOP_QUERY = '(min-width: 992px)';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia(DESKTOP_QUERY).matches;
  });
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(DESKTOP_QUERY);
    const sync = () => setIsDesktop(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);
  return isDesktop;
}

const TeacherPortalShell: React.FC<TeacherPortalShellProps> = ({
  activeTab,
  activeView = null,
  onTabChange,
  onOpenChat,
  onOpenView,
  batches,
  students,
  questions,
  tests,
  doubts,
  listings,
  isFounder,
  institutionName,
  isLinkedToInstitution,
  batchFilter,
  onBatchFilterChange,
  children,
}) => {
  const { currentUser, logoutAccount, setIsProfileModalOpen, setIsAIAssistantOpen } = useApp();
  React.useEffect(() => {
    setOpenDeskTab(activeTab);
    return () => setOpenDeskTab('overview');
  }, [activeTab]);
  /*
    The shell is rendered on its own in a few places (and in every isolated
    test), so it must not require the app's ThemeProvider just to draw. When a
    provider is present the real theme is used; otherwise the toggle still
    flips the portal for this mount instead of throwing.
  */
  const themeCtx = useOptionalTheme();
  const [localTheme, setLocalTheme] = React.useState<Theme>('light');
  const theme = themeCtx?.theme ?? localTheme;
  const toggleTheme =
    themeCtx?.toggleTheme ??
    (() => setLocalTheme((current) => (current === 'dark' ? 'light' : 'dark')));

  /* The desk's top bar is page chrome, not a permanent fixture: it carries the
     global search, the batch context, notifications and the account menu, and
     the user asked for it on the dashboard only. Every other tab (and every
     embedded screen) now gets a bare content area. On phones the bar is also
     the only way to open the off-canvas rail, so a hamburger-only strip stays
     there — hidden from `lg` up. */
  const showTopbar = activeTab === 'overview' && !activeView;
  const isChatView = activeView === 'doubt-chat' || activeView === 'chat';

  const [collapsed, setCollapsed] = React.useState(() => {
    try {
      return localStorage.getItem('sc_teacher_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const isDesktop = useIsDesktop();
  /** < 768px: the kit mobile header replaces the desktop topbar + pill strip. */
  const isMobileViewport = useIsMobileViewport();
  /** The control that opened the drawer gets focus back when it closes. */
  const drawerOpenerRef = React.useRef<HTMLElement | null>(null);
  /** True once the drawer has actually been opened, so a breakpoint change
   *  does not yank focus back to a button the user never pressed. */
  const drawerWasOpenRef = React.useRef(false);
  /** Set when a nav click closes the drawer — focus belongs on the new page,
   *  not back on the menu button. */
  const skipDrawerFocusRef = React.useRef(false);
  const [menu, setMenu] = React.useState<'notifications' | 'account' | null>(null);
  const [query, setQuery] = React.useState('');
  const [selectedResult, setSelectedResult] = React.useState(0);
  const [seenKey, setSeenKey] = React.useState<string>(() => {
    try {
      return localStorage.getItem(`sc_teacher_notif_seen_${currentUser.id}`) || '';
    } catch {
      return '';
    }
  });

  const searchRef = React.useRef<HTMLInputElement | null>(null);
  const topbarRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    try {
      localStorage.setItem('sc_teacher_sidebar_collapsed', collapsed ? '1' : '0');
    } catch {
      /* storage blocked — the rail still collapses for this session */
    }
  }, [collapsed]);

  /* Growing past the breakpoint must retire the drawer, not just hide it.
     Below `lg` the rail is `position: fixed` with a full-screen scrim; at `lg`
     it is a sticky column. Left open across that boundary, the scrim stayed on
     top of the page (z-index 1990, the rail is 1030) and the whole desk became
     unclickable — the "sidebar will not close" report. */
  React.useEffect(() => {
    if (isDesktop && drawerOpen) setDrawerOpen(false);
  }, [isDesktop, drawerOpen]);

  /* While the drawer is open it owns the screen: the page behind it must not
     scroll under the thumb, and closing restores the page exactly as it was
     (including the scrollbar gutter, which otherwise shifts the layout). */
  React.useEffect(() => {
    if (!drawerOpen || isDesktop) return;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPadding = body.style.paddingRight;
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (gutter > 0) body.style.paddingRight = `${gutter}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPadding;
    };
  }, [drawerOpen, isDesktop]);

  /* Focus follows the drawer: into the rail when it opens, back to the control
     that opened it when it closes, so keyboard users are never dropped at the
     top of the document. */
  React.useEffect(() => {
    if (drawerOpen) {
      drawerWasOpenRef.current = true;
      document.querySelector<HTMLElement>('#sidebar .side-link')?.focus?.();
      return;
    }
    if (!drawerWasOpenRef.current) return;
    drawerWasOpenRef.current = false;
    if (skipDrawerFocusRef.current) {
      skipDrawerFocusRef.current = false;
      return;
    }
    drawerOpenerRef.current?.focus?.();
  }, [drawerOpen]);

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape') {
        setMenu(null);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  React.useEffect(() => {
    const onMobileNav = () => {
      skipDrawerFocusRef.current = true;
      setMenu(null);
      setDrawerOpen(false);
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    return () => window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
  }, []);

  React.useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!topbarRef.current) return;
      if (!topbarRef.current.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, []);

  const go = (tab: TeacherTab) => {
    /* An embedded screen (chat, store, library, …) owns the page slot. Without
       clearing it here the rail looked dead: the tab state changed underneath,
       but the embedded view stayed on screen, so clicking Dashboard while in
       the Book Store appeared to do nothing.

       The reset must target a view this role owns. It used to ask for
       `dashboard` — a STUDENT screen — so every rail click after visiting
       Chat, Library or the Book Store was refused by the router and answered
       with "dashboard is a screen for another part of School-Connect… it
       stayed locked for your teacher account". The sidebar looked broken and
       the teacher was told their own menu item was someone else's screen.
       `teacher-portal` is this desk's home, so clearing to it is always legal. */
    if (activeView) onOpenView('teacher-portal');
    onTabChange(tab);
    // The new screen takes focus; the menu button must not reclaim it. Only
    // when a drawer was actually open — otherwise the flag would swallow the
    // focus return on the *next* close.
    if (drawerOpen) skipDrawerFocusRef.current = true;
    setDrawerOpen(false);
    setMenu(null);
  };

  const firstName = (currentUser.name || 'Teacher').split(' ')[0];
  const roleLine =
    currentUser.designation ||
    (currentUser.role === 'teacher' ? 'Faculty' : 'Teaching desk');

  /** Real notifications: open doubts and tests scheduled for the next 7 days. */
  const upcoming = tests
    .filter((t) => {
      if (!t.scheduledAt) return false;
      const when = Date.parse(t.scheduledAt);
      return Number.isFinite(when) && when >= Date.now() && when <= Date.now() + 7 * 86400000;
    })
    .sort((a, b) => String(a.scheduledAt).localeCompare(String(b.scheduledAt)))
    .slice(0, 2);
  const notifications = [
    ...doubts.slice(0, 2).map((doubt) => ({
      id: `doubt-${doubt.id}`,
      kind: 'doubt' as const,
      title: `${doubt.studentName || 'A student'} is waiting on a doubt`,
      body: doubt.lastMessage || doubt.title || 'Open the thread to read the question.',
      when: doubt.lastMessageTime || 'Open doubt',
      onClick: () => onOpenChat(doubt.id),
    })),
    ...upcoming.map((test) => ({
      id: `test-${test.id}`,
      kind: 'test' as const,
      title: test.title,
      body: `Scheduled ${new Date(test.scheduledAt as string).toLocaleString([], {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })}`,
      when: `${test.questionCount || test.questions?.length || 0} questions`,
      onClick: () => go('create-test'),
    })),
  ];
  /* "Read" is the set of notification ids the teacher has seen. A new doubt or
     a newly scheduled test changes the key and the dot comes back — no fake
     timestamps, no permanently-dismissed queue. */
  const notificationKey = notifications.map((note) => note.id).join('|');
  const hasUnread = notifications.length > 0 && seenKey !== notificationKey;

  const markNotificationsRead = () => {
    setSeenKey(notificationKey);
    try {
      localStorage.setItem(`sc_teacher_notif_seen_${currentUser.id}`, notificationKey);
    } catch {
      /* session-only read state */
    }
  };

  /* Search across the teacher's own data only. */
  type Result = {
    id: string;
    label: string;
    kind: string;
    tab: TeacherTab;
    onPick?: () => void;
  };
  const q = query.trim().toLowerCase();
  const results: Result[] = q
    ? [
        ...students
          .filter(
            (s) =>
              (s.studentName || '').toLowerCase().includes(q) ||
              (s.studentId || '').toLowerCase().includes(q),
          )
          .slice(0, 4)
          .map((s) => ({
            id: `student-${s.studentId}-${s.batchId}`,
            label: s.studentName,
            kind: s.batchName || 'Student',
            tab: 'batches' as const,
          })),
        ...batches
          .filter((b) => (b.name || '').toLowerCase().includes(q))
          .slice(0, 3)
          .map((b) => ({
            id: `batch-${b.id}`,
            label: b.name,
            kind: 'Batch',
            tab: 'batches' as const,
          })),
        ...questions
          .filter(
            (item) =>
              (item.questionText || '').toLowerCase().includes(q) ||
              (item.chapter || '').toLowerCase().includes(q),
          )
          .slice(0, 3)
          .map((item) => ({
            id: `question-${item.id}`,
            label: (item.questionText || 'Question').replace(/<[^>]*>/g, ' ').slice(0, 70),
            kind: 'Question',
            // The standalone Question Bank tab is gone (the bank is an admin
            // surface now), so a question result lands in the composer, whose
            // picker is searchable — the only place this desk still shows a
            // teacher their own questions.
            tab: 'create-test' as const,
          })),
        ...tests
          .filter((t) => (t.title || '').toLowerCase().includes(q))
          .slice(0, 3)
          .map((t) => ({
            id: `test-${t.id}`,
            label: t.title,
            kind: 'Test',
            tab: 'create-test' as const,
          })),
      ].slice(0, 9)
    : [];

  const pickResult = (result: Result) => {
    setQuery('');
    setMenu(null);
    go(result.tab);
  };

  const onSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!results.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedResult((i) => Math.min(i + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedResult((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pickResult(results[Math.min(selectedResult, results.length - 1)]);
    }
  };

  /**
   * How far down the window the desk starts.
   *
   * The demo strip (and the global notice banners) sit above this portal, so a
   * literal `100vh` made the document one strip taller than the window — the
   * sidebar ended early and left a band of page background under it. Measure
   * the real offset into `--portal-offset`; the sheet uses it for the shell
   * height and the sticky rail. `offsetTop` is document-relative, so scrolling
   * cannot change it.
   */
  const rootRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const sync = () => {
      const top = Math.max(0, Math.round(node.getBoundingClientRect().top + window.scrollY));
      node.style.setProperty('--portal-offset', `${top}px`);
    };
    sync();
    const frame = window.requestAnimationFrame(sync);
    window.addEventListener('resize', sync);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', sync);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={`gb-portal${collapsed ? ' sidebar-collapsed' : ''}${
        showTopbar ? '' : ' no-topbar'
      }${isChatView ? ' is-chat-view' : ''}`}
      data-bs-theme={theme === 'dark' ? 'dark' : 'light'}
      data-template="gradebook"
    >
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      {drawerOpen && !isDesktop && (
        <button
          type="button"
          className="gb-scrim"
          aria-label="Close menu"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <div className="app">
        <aside
          className={`sidebar${drawerOpen ? ' is-open' : ''}`}
          id="sidebar"
          aria-label="Faculty portal sidebar"
        >
          <div className="sidebar-head">
            <button
              type="button"
              className="brand"
              aria-label={`School-Connect, ${institutionName || 'Faculty desk'} — dashboard`}
              onClick={() => go('overview')}
            >
              <span className="brand-mark" aria-hidden="true">
                <Icon>
                  <path d="M2 5.5C4.8 4.3 8.6 4.4 12 6.3c3.4-1.9 7.2-2 10-.8V19c-2.8-1.2-6.6-1.1-10 .8-3.4-1.9-7.2-2-10-.8Z" />
                  <path d="M12 6.3v13.5" />
                </Icon>
              </span>
              <span className="brand-text">
                <span className="brand-name">School-Connect</span>
                <span className="brand-sub">
                  {isLinkedToInstitution && institutionName ? institutionName : 'Faculty Desk'}
                </span>
              </span>
            </button>
            {/* One control, both modes: below `lg` it closes the drawer, at
                `lg` it folds the rail to its icon column. The template only
                shipped the mobile half, so a desk with the rail open had no
                way back on every tab that hides the full topbar. */}
            <button
              type="button"
              className="icon-btn sidebar-close"
              aria-label={
                isDesktop ? (collapsed ? 'Expand sidebar' : 'Collapse sidebar') : 'Close menu'
              }
              aria-expanded={isDesktop ? !collapsed : undefined}
              aria-controls="sidebar"
              onClick={() => {
                if (isDesktop) setCollapsed((value) => !value);
                else setDrawerOpen(false);
              }}
            >
              {/* A folded rail must still carry the way back. The dashboard's
                  topbar has a toggle, but every other tab deliberately has no
                  topbar at all — so hiding this button when collapsed left the
                  rail stuck at 84px with no control to reopen it. */}
              <Icon>
                {isDesktop && collapsed ? (
                  <path d="m9 6 6 6-6 6" />
                ) : (
                  <path d="M18 6 6 18M6 6l12 12" />
                )}
              </Icon>
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Teaching">
            <p className="side-heading">Teaching</p>
            <ul className="side-list">
              <SideLink
                active={activeView ? false : activeTab === 'overview'}
                label="Dashboard"
                icon="dashboard"
                onClick={() => go('overview')}
                tip="Dashboard"
              />
              <SideLink
                active={activeView ? false : activeTab === 'batches'}
                label="My Batches"
                icon="classes"
                count={batches.length || null}
                onClick={() => go('batches')}
                tip="My batches"
              />
              {/* No "Question Bank" / "Add Question" here.
                  The bank behind that tab is the platform's seeded JEE/NEET
                  catalogue (3000+ papers) and belongs to the admin console.
                  A school teacher's composer reads their OWN published
                  questions, so a browse-the-world tab would be a screen with
                  no use on this desk. */}
              {/* ONE entry. "Create Test" and "My Tests" both opened this same
                  screen (`go('create-test')`), so the rail offered the same
                  destination twice. They are now the CBT Studio: compose, upload
                  material and read results in one place. */}
              <SideLink
                active={activeView ? false : activeTab === 'create-test'}
                label="CBT Studio"
                icon="createTest"
                onClick={() => go('create-test')}
                tip="Compose a CBT, upload material, read results"
              />
              <SideLink
                active={activeView ? false : activeTab === 'gradebook'}
                label="Gradebook"
                icon="gradebook"
                onClick={() => go('gradebook')}
                tip="Marks grid"
              />
              <SideLink
                active={activeView ? false : activeTab === 'attendance'}
                label="Attendance"
                icon="attendance"
                onClick={() => go('attendance')}
                tip="Attendance register"
              />
              <SideLink
                active={activeView ? false : activeTab === 'assignments'}
                label="Assignments"
                icon="assignments"
                onClick={() => go('assignments')}
                tip="Coursework and rubric"
              />
              <SideLink
                active={activeView ? false : activeTab === 'plans'}
                label="Lesson plans"
                icon="attendance"
                onClick={() => go('plans')}
                tip="The week board"
              />
              <SideLink
                active={activeView ? false : activeTab === 'performance'}
                label="Class performance"
                icon="performance"
                onClick={() => go('performance')}
                tip="Class performance report"
              />
            </ul>

            {/* Every destination a teacher account already carried lives in
                these three groups. The redesign replaced the shared sidebar, so
                these entries are the way back to the real screens — each opens
                the actual view unchanged, with its own logic and data. */}
            <p className="side-heading">Classroom</p>
            <ul className="side-list">
              <SideLink
                label="Chat"
                icon="messages"
                count={doubts.length || null}
                active={activeView === 'doubt-chat' || activeView === 'chat'}
                onClick={() => onOpenChat()}
                tip="Chat with students and parents"
              />
              {/* The desk is a teaching surface, not a learner one. The PYQ
                  bank and the student mock catalogue (`test-series`) used to
                  sit here and dropped a teacher into "start this JEE mock"
                  screens; a teacher composes papers in CBT Studio and reads
                  previous-year questions while authoring one.
                  The "My Tests" entry that used to live here opened the same
                  composer as "Create Test", so it was removed — one paper
                  room, not two buttons for it. */}
              <SideLink
                label="Syllabus tracker"
                icon="syllabus"
                onClick={() => onOpenView('syllabus')}
                active={activeView === 'syllabus'}
                tip="Your students' chapter coverage"
              />
            </ul>

            <p className="side-heading">Publishing</p>
            <ul className="side-list">
              <SideLink
                label="Library"
                icon="library"
                onClick={() => onOpenView('ncert')}
                active={activeView === 'ncert'}
                tip="Library and study material"
              />
              <SideLink
                label="Meri Books / Bikri"
                icon="seller"
                count={listings.length || null}
                onClick={() => onOpenView('seller-panel')}
                active={activeView === 'seller-panel'}
                tip="Your books and sales"
              />
              <SideLink
                label="Book Store"
                icon="store"
                onClick={() => onOpenView('book-store')}
                active={activeView === 'book-store'}
                tip="Book Store"
              />
            </ul>

            <p className="side-heading">Community</p>
            <ul className="side-list">
              <SideLink
                label="Study Groups"
                icon="groups"
                onClick={() => onOpenView('study-groups')}
                active={activeView === 'study-groups'}
                tip="Study groups"
              />
              <SideLink
                label="Discussion Forum"
                icon="forum"
                onClick={() => onOpenView('forum')}
                active={activeView === 'forum'}
                tip="Discussion forum"
              />
              <SideLink
                label="AI Tools"
                icon="ai"
                onClick={() => onOpenView('ai-tools')}
                active={activeView === 'ai-tools'}
                tip="AI tools"
              />
              <SideLink
                label="Explore Institutes"
                icon="institutes"
                onClick={() => onOpenView('institutes')}
                active={activeView === 'institutes'}
                tip="Institute directory"
              />
              {isFounder && (
                <SideLink
                  label="Campus console"
                  icon="campus"
                  onClick={() => onOpenView('institution-portal')}
                  tip="Campus console"
                />
              )}
            </ul>
          </nav>

          <div className="sidebar-foot">
            <div className="term-card">
              <p className="term-card-label">
                <span>Teaching desk</span>
                <span className="term-card-week">
                  {tests.length === 0
                    ? 'No tests yet'
                    : `${tests.filter((t) => (t.questions?.length || t.questionCount || 0) > 0).length}/${tests.length} ready`}
                </span>
              </p>
              <div
                className="term-track"
                role="img"
                aria-label={`${tests.length} tests published, ${tests.filter((t) => (t.questions?.length || t.questionCount || 0) > 0).length} with questions`}
              >
                <span
                  style={{
                    width: `${tests.length ? (tests.filter((t) => (t.questions?.length || t.questionCount || 0) > 0).length / tests.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <p className="term-card-note">
                {questions.length} question{questions.length === 1 ? '' : 's'} ·{' '}
                {tests.length} test{tests.length === 1 ? '' : 's'} · {listings.length} listing
                {listings.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="side-profile">
              <span className="avatar avatar-me" aria-hidden="true">
                {initials(currentUser.name)}
              </span>
              <span className="side-profile-text">
                <span className="side-profile-name">{currentUser.name}</span>
                <span className="side-profile-role">
                  {currentUser.subject ? `${currentUser.subject} · ` : ''}
                  {roleLine}
                </span>
              </span>
              {/* The desk's Edit Profile control: opens the real ProfileModal,
                  the same one the account menu and the shared navbar open. */}
              <button
                type="button"
                className="side-profile-edit"
                title="Edit profile"
                aria-label="Edit profile"
                onClick={() => setIsProfileModalOpen(true)}
              >
                <Pencil className="ic" aria-hidden="true" />
              </button>
              {/* The account menu carries a full Sign Out row; the rail keeps
                  the same action one click away, like the template's sidebar. */}
              <button
                type="button"
                className="side-profile-edit"
                title="Sign out"
                aria-label="Sign out"
                onClick={() => void logoutAccount()}
              >
                <LogOut className="ic" aria-hidden="true" />
              </button>
            </div>
            <p className="side-legal">
              <button type="button" className="side-legal-link" onClick={() => onOpenView('tos')}>
                Terms
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" className="side-legal-link" onClick={() => onOpenView('privacy')}>
                Privacy
              </button>
            </p>
          </div>
        </aside>

        <div className="app-main">
          {isMobileViewport && (
            <TeacherMobileHeader
              title={activeView ? mobileViewTitle(activeView) || 'Teacher Desk' : MOBILE_TAB_TITLES[activeTab] || 'Teacher Desk'}
              subtitle={[currentUser.name, currentUser.schoolConnectId].filter(Boolean).join(' · ')}
              initials={mobileInitials(currentUser.name)}
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenDrawer={() => setDrawerOpen(true)}
              onOpenProfile={() => setIsProfileModalOpen(true)}
              tabs={TEACHER_TAB_ORDER.map((tab) => ({ id: tab, label: MOBILE_TAB_TITLES[tab] }))}
              activeTab={activeView ? '' : activeTab}
              onSelectTab={(id) => go(id as TeacherTab)}
            />
          )}
          <div className="hidden md:block shrink-0">
          {!showTopbar && (
            <header className="topbar topbar-mini sc-mob-tch-topbar">
              {/* Phones open the drawer; a desk toggles the rail. This button
                  used to open the drawer at every width, which on a desktop is
                  a scrim with nothing behind it to close. */}
              <button
                type="button"
                className="icon-btn"
                aria-label={
                  isDesktop ? (collapsed ? 'Expand sidebar' : 'Collapse sidebar') : 'Open menu'
                }
                aria-controls="sidebar"
                aria-expanded={isDesktop ? !collapsed : drawerOpen}
                onClick={(event) => {
                  if (isDesktop) {
                    setCollapsed((value) => !value);
                    return;
                  }
                  drawerOpenerRef.current = event.currentTarget;
                  setDrawerOpen(true);
                }}
              >
                <Icon>
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </Icon>
              </button>
              <div className="sc-mob-topbar-titles">
                <span className="topbar-mini-title">
                  {activeView ? 'Classroom' : TAB_LABELS[activeTab] || 'Faculty desk'}
                </span>
                <span className="sc-mob-only sc-mob-topbar-sub">
                  {isLinkedToInstitution && institutionName ? institutionName : 'Faculty Desk'}
                </span>
              </div>
              <div className="sc-mob-only sc-mob-topbar-actions">
                <Button
                  variant="ghost"
                  className="sc-mob-icon-btn"
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  onClick={toggleTheme}
                >
                  {theme === 'dark' ? (
                    <Sun className="ic" aria-hidden="true" />
                  ) : (
                    <Moon className="ic" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="sc-mob-avatar-pill"
                  aria-label="Open profile"
                  onClick={() => setIsProfileModalOpen(true)}
                >
                  <span>{initials(currentUser.name)}</span>
                </Button>
              </div>
            </header>
          )}
          {showTopbar && (
          <header className="topbar sc-mob-tch-topbar" ref={topbarRef}>
            <button
              type="button"
              className="icon-btn d-lg-none"
              aria-label="Open menu"
              aria-controls="sidebar"
              aria-expanded={drawerOpen}
              onClick={(event) => {
                drawerOpenerRef.current = event.currentTarget;
                setDrawerOpen(true);
              }}
            >
              <Icon>
                <path d="M4 6h16M4 12h16M4 18h16" />
              </Icon>
            </button>
            <div className="sc-mob-only sc-mob-topbar-titles">
              <span className="sc-mob-topbar-title">
                {isLinkedToInstitution && institutionName ? institutionName : 'Faculty Desk'}
              </span>
              <span className="sc-mob-topbar-sub">
                {currentUser.subject ? `${currentUser.subject} · ` : ''}
                {TAB_LABELS[activeTab] || 'Dashboard'}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn d-none d-lg-inline-flex"
              aria-controls="sidebar"
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setCollapsed((value) => !value)}
            >
              <Icon>
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18" />
                <path d={collapsed ? 'm13 15 3-3-3-3' : 'm16 15-3-3 3-3'} />
              </Icon>
            </button>

            <form
              className="topbar-search d-none d-md-flex"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                if (results[0]) pickResult(results[0]);
              }}
            >
              <label className="visually-hidden" htmlFor="global-search">
                Search students, batches, questions and tests
              </label>
              <Search className="ic search-ic" aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                id="global-search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedResult(0);
                }}
                onKeyDown={onSearchKey}
                placeholder="Search students, batches…"
                autoComplete="off"
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls="search-results"
                aria-autocomplete="list"
              />
              <kbd className="search-kbd" aria-hidden="true">
                /
              </kbd>
              {q && (
                <ul className="search-results" id="search-results" role="listbox" aria-label="Search suggestions">
                  {results.length === 0 ? (
                    <li className="sr-empty">No student, batch, question or test matches “{query}”.</li>
                  ) : (
                    results.map((result, index) => (
                      <li
                        key={result.id}
                        role="option"
                        aria-selected={index === selectedResult}
                        onMouseDown={(event) => {
                          event.preventDefault();
                          pickResult(result);
                        }}
                        onMouseEnter={() => setSelectedResult(index)}
                      >
                        <span className="sr-ic">
                          <Icon>
                            {result.kind === 'Student' || result.tab === 'batches' ? icons.classes : null}
                            {result.tab === 'create-test' ? icons.createTest : null}
                          </Icon>
                        </span>
                        <span>{result.label}</span>
                        <span className="sr-kind">{result.kind}</span>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </form>

            <div className="topbar-end">
              {/*
                The template's page-context control. With no batches assigned
                there is nothing to choose between, so it states the fact
                instead of rendering a one-option select that cannot filter
                anything.
              */}
              <div className="term-select d-none d-md-flex">
                <CalendarDays className="ic" aria-hidden="true" />
                {batches.length === 0 ? (
                  <span className="term-context">No batches yet</span>
                ) : (
                  <>
                    <label className="visually-hidden" htmlFor="batch-filter">
                      Filter by batch
                    </label>
                    <select
                      id="batch-filter"
                      className="form-select"
                      value={batchFilter}
                      onChange={(event) => {
                        onBatchFilterChange(event.target.value);
                        // The selector is the template's page-context control: make
                        // the change visible by opening the roster it filters.
                        if (event.target.value) onTabChange('batches');
                      }}
                    >
                      <option value="">All batches</option>
                      {batches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {batch.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              <button
                type="button"
                className="icon-btn theme-toggle"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                <span className="theme-ic-light">
                  <Moon className="ic" aria-hidden="true" />
                </span>
                <span className="theme-ic-dark">
                  <Sun className="ic" aria-hidden="true" />
                </span>
              </button>

              <div className="gb-dropdown">
                <button
                  type="button"
                  className={`icon-btn${hasUnread ? ' has-dot' : ''}`}
                  aria-expanded={menu === 'notifications'}
                  aria-haspopup="true"
                  aria-label={`Notifications${hasUnread ? ', unread' : ''}`}
                  onClick={() => setMenu((value) => (value === 'notifications' ? null : 'notifications'))}
                >
                  <Icon>
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                  </Icon>
                  {hasUnread && <span className="dot" aria-hidden="true" />}
                </button>
                {menu === 'notifications' && (
                  <div className="dropdown-menu dropdown-menu-end notify-menu gb-open">
                    <div className="notify-head">
                      <span className="notify-title">Notifications</span>
                      <button type="button" className="link-btn" onClick={markNotificationsRead}>
                        Mark all read
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="empty-note">Nothing needs you right now.</p>
                    ) : (
                      <ul className="notify-list">
                        {notifications.map((note) => (
                          <li key={note.id} className={hasUnread ? 'is-unread' : undefined}>
                            <button
                              type="button"
                              className="notify-item-btn"
                              onClick={() => {
                                note.onClick();
                                setMenu(null);
                              }}
                            >
                              <span className={`notify-ic${note.kind === 'doubt' ? ' tone-accent' : ''}`}>
                                {note.kind === 'doubt' ? (
                                  <HelpCircle className="ic" aria-hidden="true" />
                                ) : (
                                  <Timer className="ic" aria-hidden="true" />
                                )}
                              </span>
                              <span>
                                <strong>{note.title}</strong>
                                <span className="notify-body">{note.body}</span>
                                <span className="notify-time">{note.when}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="gb-dropdown d-none d-sm-block">
                <button
                  type="button"
                  className="avatar-btn"
                  aria-expanded={menu === 'account'}
                  aria-haspopup="true"
                  aria-label={`Account menu for ${currentUser.name}`}
                  onClick={() => setMenu((value) => (value === 'account' ? null : 'account'))}
                >
                  <span className="avatar avatar-me" aria-hidden="true">
                    {initials(currentUser.name)}
                  </span>
                </button>
                {menu === 'account' && (
                  <ul className="dropdown-menu dropdown-menu-end account-menu gb-open">
                    <li className="account-head">
                      <span className="account-name">{currentUser.name}</span>
                      <span className="account-mail">{currentUser.email}</span>
                    </li>
                    {currentUser.schoolConnectId && (
                      <li className="account-id">
                        <GraduationCap className="ic" aria-hidden="true" />
                        {currentUser.schoolConnectId}
                      </li>
                    )}
                    <li>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setMenu(null);
                          setIsProfileModalOpen(true);
                        }}
                      >
                        <UserRound className="ic" aria-hidden="true" /> My profile
                      </button>
                    </li>

                    <li>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setMenu(null);
                          onOpenView('ncert');
                        }}
                      >
                        <Library className="ic" aria-hidden="true" /> Library
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setMenu(null);
                          onOpenChat();
                        }}
                      >
                        <MessageCircle className="ic" aria-hidden="true" /> Messages
                      </button>
                    </li>
                    {isFounder && (
                      <li>
                        <button
                          type="button"
                          className="dropdown-item"
                          onClick={() => {
                            setMenu(null);
                            onOpenView('institution-portal');
                          }}
                        >
                          <Building2 className="ic" aria-hidden="true" /> Campus console
                        </button>
                      </li>
                    )}
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button type="button" className="dropdown-item" onClick={() => void logoutAccount()}>
                        <LogOut className="ic" aria-hidden="true" /> Sign out
                      </button>
                    </li>
                  </ul>
                )}
              </div>
              <Button
                variant="ghost"
                className="sc-mob-only sc-mob-avatar-pill"
                aria-label="Open profile"
                onClick={() => setIsProfileModalOpen(true)}
              >
                <span>{initials(currentUser.name)}</span>
              </Button>
            </div>
          </header>
          )}

          </div>

          {!isChatView && (
            <nav
              className="sc-mob-only sc-mob-pill-strip no-scrollbar"
              aria-label="Teaching tabs"
            >
              {TEACHER_TAB_ORDER.map((tab) => {
                const active = !activeView && activeTab === tab;
                const TabIcon = MOBILE_TAB_ICONS[tab];
                return (
                  <Chip
                    key={tab}
                    selected={active}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => go(tab)}
                    className="sc-mob-pill"
                    aria-label={TAB_LABELS[tab]}
                  >
                    <TabIcon aria-hidden="true" />
                    {MOBILE_STRIP_LABELS[tab] || TAB_LABELS[tab]}
                  </Chip>
                );
              })}
            </nav>
          )}

          <main id="main" className="page" tabIndex={-1}>
            {children}
          </main>

          {!isMobileViewport && <footer className="app-footer">
            <span>© {new Date().getFullYear()} School-Connect</span>
          </footer>}
        </div>
      </div>
    </div>
  );
};

export default TeacherPortalShell;

/* Small helpers shared by the teacher pages. */
export const teacherInitials = initials;
export const teacherSubjectTone = subjectTone;
