/**
 * Student portal shell — the Gradebook frame, student side.
 *
 * Same design language as the teacher desk (cream page, forest rail, serif
 * display type), but every entry is a destination a student actually has. The
 * screens behind those entries are the existing ones: this shell only replaces
 * the shared Navbar/Sidebar on the student dashboard, exactly the way the
 * teacher portal replaced them on the teaching desk.
 *
 * Nothing here invents a feature. The search box filters the rail, the theme
 * button is the app's real ThemeContext toggle, and the account menu opens the
 * real ProfileModal / sign-out.
 */
import React from 'react';
import {
  BarChart3,
  BookOpen,
  Bookmark,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Compass,
  FileQuestion,
  Flame,
  GraduationCap,
  HelpCircle,
  History,
  LayoutDashboard,
  Library,
  LogOut,
  MapPin,
  MessagesSquare,
  Moon,
  Network,
  Pencil,
  RotateCcw,
  Search,
  Sparkles,
  Store,
  Sun,
  Timer,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppView } from '../../context/AppContext';
import { useOptionalTheme, type Theme } from '../../context/ThemeContext';
import { canSelectExam, examSwitchOptions, isSchoolOnly, seesClassroomTests, seesPYQ } from '../../lib/trackRules';
import { nextExamDate } from '../../lib/examSchedule';
import { currentStreakDays } from '../../lib/dailyGoals';
// The frame owns this stylesheet: every screen it hosts needs the template's
// vocabulary, whether or not the dashboard chunk happens to be loaded.
import '../../styles/studentPortal.css';
import '../../styles/studentPortalExtras.css';

interface Destination {
  view: AppView;
  label: string;
  icon: React.ReactNode;
}

const initials = (name: string) =>
  (name || 'Student')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

export interface StudentPortalShellProps {
  children: React.ReactNode;
  /**
   * The block above the screen content. `undefined` renders the dashboard's
   * greeting (the headline a student lands on first); `null` renders nothing so
   * a screen that already owns its own title is not given a second heading.
   */
  head?: React.ReactNode | null;
  /**
   * Which body the frame is holding. `paper` means the screen is written in the
   * template's own vocabulary. `legacy` keeps the interim slate-to-paper remap
   * alive for the screens that have not been converted yet — nothing else.
   */
  skin?: 'paper' | 'legacy';
}

const StudentPortalShell: React.FC<StudentPortalShellProps> = ({
  children,
  head,
  skin = 'paper',
}) => {
  const {
    currentUser,
    currentView,
    setCurrentView,
    logoutAccount,
    setIsProfileModalOpen,
    currentExam,
    setCurrentExam,
    enrollExam,
    availableExams,
    dailyGoals,
  } = useApp();
  const themeCtx = useOptionalTheme();
  const [localTheme, setLocalTheme] = React.useState<Theme>('light');
  const theme = themeCtx?.theme ?? localTheme;
  const toggleTheme =
    themeCtx?.toggleTheme ??
    (() => setLocalTheme((current) => (current === 'dark' ? 'light' : 'dark')));

  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [menu, setMenu] = React.useState<'account' | 'exam' | null>(null);
  const [query, setQuery] = React.useState('');
  const examMenuRef = React.useRef<HTMLDivElement>(null);

  // Clicking anywhere else closes the exam switcher, the same way the shared
  // navbar did — a dropdown that only closes by picking something traps you.
  React.useEffect(() => {
    if (menu !== 'exam') return;
    const onDown = (event: MouseEvent) => {
      if (examMenuRef.current && !examMenuRef.current.contains(event.target as Node)) setMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  // The exams this student is preparing for, and the rest of the catalogue.
  // Picking from the first group only changes what is being VIEWED; picking
  // from the second is the explicit enrolment (it adds, never replaces).
  const examSwitch = examSwitchOptions(currentUser, availableExams || []);
  const examDate = nextExamDate(currentExam);
  const examLabel = examDate ? `${currentExam} ${examDate.getFullYear()}` : currentExam;
  const canSwitchExam = !isSchoolOnly(currentUser) && canSelectExam(currentUser.standardClass);
  // The streak the shared navbar used to carry: same helper, same screen.
  const streakDays = currentStreakDays(dailyGoals);

  // The rail obeys the same track rules the old sidebar did: a school-only
  // student is never offered exam-prep destinations (the guard would bounce
  // them back), and a student with no school link gets no classroom-tests entry.
  const trackFiltered = (items: Destination[]) =>
    items.filter((item) => {
      if (item.view === 'pyq') return seesPYQ(currentUser);
      if (item.view === 'test-series') return seesClassroomTests(currentUser);
      return true;
    });

  const groups: Array<{ heading: string; items: Destination[] }> = [
    {
      heading: 'Study',
      items: [
        { view: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="ic" aria-hidden="true" /> },
        { view: 'syllabus', label: 'Syllabus Tracker', icon: <MapPin className="ic" aria-hidden="true" /> },
        { view: 'mind-maps', label: 'Mind Map & Flashcards', icon: <Network className="ic" aria-hidden="true" /> },
        { view: 'revise', label: 'Revise', icon: <RotateCcw className="ic" aria-hidden="true" /> },
        { view: 'study', label: 'Study', icon: <BookOpen className="ic" aria-hidden="true" /> },
        { view: 'pyq', label: 'Previous Year Questions (PYQs)', icon: <FileQuestion className="ic" aria-hidden="true" /> },
        { view: 'test-series', label: 'Classroom Tests', icon: <Timer className="ic" aria-hidden="true" /> },
        { view: 'history', label: 'My Tests History', icon: <History className="ic" aria-hidden="true" /> },
        { view: 'bookmarks', label: 'Bookmark Questions', icon: <Bookmark className="ic" aria-hidden="true" /> },
      ],
    },
    {
      heading: 'Library',
      items: [
        { view: 'ncert', label: 'Library', icon: <Library className="ic" aria-hidden="true" /> },
        { view: 'book-store', label: 'Book Store', icon: <Store className="ic" aria-hidden="true" /> },
        { view: 'institutes', label: 'Explore Institutes', icon: <Compass className="ic" aria-hidden="true" /> },
      ],
    },
    {
      heading: 'Performance',
      items: [
        { view: 'daily-goals', label: 'Daily Goals & Targets', icon: <CheckSquare className="ic" aria-hidden="true" /> },
        { view: 'analytics', label: 'Analytics & Readiness', icon: <BarChart3 className="ic" aria-hidden="true" /> },
        { view: 'ai-tools', label: 'AI Tools', icon: <Sparkles className="ic" aria-hidden="true" /> },
      ],
    },
    {
      heading: 'Community',
      items: [
        { view: 'friends', label: 'Friends', icon: <UserPlus className="ic" aria-hidden="true" /> },
        { view: 'study-groups', label: 'Study Groups', icon: <Users className="ic" aria-hidden="true" /> },
        { view: 'forum', label: 'Discussion Forum', icon: <MessagesSquare className="ic" aria-hidden="true" /> },
        { view: 'doubt-chat', label: 'Chat', icon: <HelpCircle className="ic" aria-hidden="true" /> },
      ],
    },
  ];

  const normalisedQuery = query.trim().toLowerCase();
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: trackFiltered(group.items),
    }))
    .map((group) => ({
      ...group,
      items: normalisedQuery
        ? group.items.filter((item) => item.label.toLowerCase().includes(normalisedQuery))
        : group.items,
    }))
    .filter((group) => group.items.length > 0);

  const go = (view: AppView) => {
    setCurrentView(view);
    setDrawerOpen(false);
    setMenu(null);
  };

  const firstName = (currentUser.name || 'Student').split(' ')[0];

  return (
    <div className="stu-portal" data-bs-theme={theme} data-skin={skin} data-template="student">
      {drawerOpen && (
        <button
          type="button"
          className="stu-scrim"
          aria-label="Close menu"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <div className="app">
        <aside
          className={`sidebar${drawerOpen ? ' is-open' : ''}`}
          aria-label="Student portal sidebar"
        >
          <div className="sidebar-head">
            <button
              type="button"
              className="brand"
              onClick={() => go('dashboard')}
              aria-label="School-Connect, student dashboard"
            >
              <span className="brand-mark" aria-hidden="true">
                <GraduationCap className="ic" />
              </span>
              <span className="brand-text">
                <span className="brand-name">School-Connect</span>
                <span className="brand-sub">Student</span>
              </span>
            </button>
            <button
              type="button"
              className="icon-btn sidebar-close"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Student">
            {visibleGroups.length === 0 ? (
              <p className="side-empty">No destination matches “{query}”.</p>
            ) : (
              visibleGroups.map((group) => (
                <React.Fragment key={group.heading}>
                  <p className="side-heading">{group.heading}</p>
                  <ul className="side-list">
                    {group.items.map((item) => (
                      <li key={item.view}>
                        <button
                          type="button"
                          className={`side-link${currentView === item.view ? ' is-active' : ''}`}
                          aria-current={currentView === item.view ? 'page' : undefined}
                          onClick={() => go(item.view)}
                        >
                          {item.icon}
                          <span className="side-label">{item.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </React.Fragment>
              ))
            )}
          </nav>

          <div className="sidebar-foot">
            <div className="side-profile">
              <span className="avatar avatar-me" aria-hidden="true">
                {initials(currentUser.name)}
              </span>
              <span className="side-profile-text">
                <span className="side-profile-name">{currentUser.name}</span>
                <span className="side-profile-role">
                  {currentUser.subject ? `${currentUser.subject} · ` : ''}
                  Student
                </span>
              </span>
              <button
                type="button"
                className="side-profile-edit"
                title="Edit profile"
                aria-label="Edit profile"
                onClick={() => setIsProfileModalOpen(true)}
              >
                <Pencil className="ic" aria-hidden="true" />
              </button>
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
              <button type="button" className="side-legal-link" onClick={() => go('tos')}>
                Terms
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" className="side-legal-link" onClick={() => go('privacy')}>
                Privacy
              </button>
            </p>
          </div>
        </aside>

        <div className="app-main">
          <header className="topbar">
            <button
              type="button"
              className="icon-btn sidebar-toggle"
              aria-label="Open menu"
              onClick={() => setDrawerOpen(true)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <div className="topbar-search">
              <Search className="ic" aria-hidden="true" />
              <label className="visually-hidden" htmlFor="stu-nav-search">
                Search destinations
              </label>
              <input
                id="stu-nav-search"
                type="search"
                className="form-control"
                placeholder="Search your portal — syllabus, tests, library…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="topbar-end">
              {isSchoolOnly(currentUser) ? (
                <span
                  className="term-context d-none d-md-flex"
                  title={`${currentUser.standardClass || 'School'} · school / board track`}
                >
                  <CalendarDays className="ic" aria-hidden="true" />
                  School
                </span>
              ) : canSwitchExam ? (
                <div className="stu-dropdown exam-switch" ref={examMenuRef}>
                  <button
                    type="button"
                    className="exam-switch-btn"
                    title="Change Target Exam"
                    aria-haspopup="menu"
                    aria-expanded={menu === 'exam'}
                    onClick={() => setMenu((value) => (value === 'exam' ? null : 'exam'))}
                  >
                    {examLabel}
                    <ChevronDown className="ic" aria-hidden="true" />
                  </button>
                  {menu === 'exam' && (
                    <div className="dropdown-menu stu-open exam-menu">
                      <p className="exam-menu-head">Your exams</p>
                      {examSwitch.enrolled.map((exam) => (
                        <button
                          key={exam}
                          type="button"
                          className="dropdown-item"
                          aria-current={currentExam === exam ? 'true' : undefined}
                          onClick={() => {
                            setCurrentExam(exam);
                            setMenu(null);
                          }}
                        >
                          <span className="flex-1">{exam}</span>
                          {currentExam === exam && <Check className="ic" aria-hidden="true" />}
                        </button>
                      ))}
                      {examSwitch.more.length > 0 && (
                        <>
                          <p className="exam-menu-head">Add another exam</p>
                          {examSwitch.more.map((exam) => (
                            <button
                              key={exam}
                              type="button"
                              className="dropdown-item"
                              onClick={() => {
                                enrollExam(exam);
                                setMenu(null);
                              }}
                            >
                              <span className="flex-1">{exam}</span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <span className="term-context term-select d-none d-md-flex">
                  <CalendarDays className="ic" aria-hidden="true" />
                  {currentUser.targetExam || 'Your exam'}
                </span>
              )}

              <button
                type="button"
                className="streak-chip d-none d-lg-inline-flex"
                onClick={() => go('daily-goals')}
                title={streakDays > 0 ? `${streakDays}-day study streak` : 'Start your study streak'}
              >
                <Flame className="ic" aria-hidden="true" />
                {streakDays > 0 ? `${streakDays}-day streak` : 'Start streak'}
              </button>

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

              <div className="stu-dropdown">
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
                  <ul className="dropdown-menu dropdown-menu-end account-menu stu-open">
                    <li className="account-head">
                      <span className="account-name">{currentUser.name}</span>
                      <span className="account-mail">{currentUser.email}</span>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setMenu(null);
                          setIsProfileModalOpen(true);
                        }}
                      >
                        <Pencil className="ic" aria-hidden="true" /> My profile
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setMenu(null);
                          void logoutAccount();
                        }}
                      >
                        <LogOut className="ic" aria-hidden="true" /> Sign out
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            </div>
          </header>

          <main id="main" className="page">
            {head === undefined ? (
              <div className="page-head">
                <div>
                  <p className="card-eyebrow">Student desk</p>
                  <h1 className="page-title">
                    Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {firstName}.
                  </h1>
                  <p className="page-sub">
                    Everything you are preparing for, in one place.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => go('daily-goals')}
                >
                  Today&apos;s goals <ChevronRight className="ic" aria-hidden="true" />
                </button>
              </div>
            ) : (
              head
            )}

            {children}
          </main>
        </div>
      </div>
    </div>
  );
};

export default StudentPortalShell;
