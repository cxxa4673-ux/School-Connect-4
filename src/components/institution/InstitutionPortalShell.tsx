import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Globe,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Search,
  Settings,
  Sun,
  Moon,
  UserPlus,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import type { AppView } from '../../context/AppContext';
import type { CampusCap } from '../../lib/designations';
import { hasCampusCap, isOwnerTeacher } from '../../lib/designations';
import { useApp } from '../../context/AppContext';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { InstitutionMobileHeader } from '../mobile/InstitutionMobileHeader';
import { mobileViewTitle } from '../mobile/mobileModules';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { Chip } from '../ui/Chip';

export const INSTITUTION_THEME_EVENT = 'sc:institution-theme-change';

/**
 * The tabs the campus console can open on.
 *
 * `attendance` and `timetable` are the two screens the Registrar pack gives an
 * office that School-Connect did not have before: the register the faculty
 * already keeps, read back to the office, and the weekly grid.
 */
export type InstitutionTab =
  | 'overview'
  | 'students'
  | 'faculty'
  | 'batches'
  | 'tests'
  | 'attendance'
  | 'timetable'
  | 'public-profile'
  | 'join-requests'
  | 'settings'
  | 'payments'
  | 'audit';

export interface InstitutionRailItem {
  id: InstitutionTab;
  label: string;
  count?: number;
  cap: CampusCap | null;
}

/**
 * A destination OUTSIDE the campus console — the library, the store, the AI
 * tools, the institute directory.
 *
 * These live in the shared app rather than in this console: they are not campus
 * records, and the plan keeps the rail to the office's own screens. They are
 * still listed here because the console replaces the standard sidebar, and a
 * school admin who could reach the Library from every other screen in the app
 * must not lose it by opening the console.
 */
export interface InstitutionToolLink {
  id: string;
  label: string;
  icon: React.ElementType;
  view: AppView;
}

export interface InstitutionNotification {
  id: string;
  title: string;
  meta: string;
  tone: 'primary' | 'info' | 'warning' | 'danger';
  tab: InstitutionTab;
}

interface InstitutionPortalShellProps {
  activeTab: InstitutionTab;
  onTabChange: (tab: InstitutionTab) => void;
  /** Set while a School tool is open inside the console; highlights its link. */
  activeToolView?: AppView;
  institutionName: string;
  institutionCode: string;
  /** Shown under the crest; the designation the account holds on campus. */
  roleLabel: string;
  /** The signed-in person, for the user chip and the greeting. */
  person: { name: string; email: string; avatar?: string; initials: string };
  sessionLabel: string;
  items: InstitutionRailItem[];
  notifications: InstitutionNotification[];
  onSearch: (query: string) => void;
  /** The open tab's content. */
  children: React.ReactNode;
  /** Rendered above the tabs when the account also teaches (owner-teacher). */
  showTeachingSwitch?: boolean;
  /** Shared screens (library, store, AI tools) — the rail's last group. */
  tools?: InstitutionToolLink[];
}

const ICONS: Record<InstitutionTab, React.ElementType> = {
  overview: LayoutDashboard,
  students: Users,
  faculty: GraduationCap,
  batches: Building2,
  tests: Award,
  attendance: ClipboardCheck,
  timetable: CalendarDays,
  'public-profile': Globe,
  'join-requests': UserPlus,
  settings: Settings,
  payments: WalletCards,
  audit: History,
};

const RAIL_GROUPS: Array<{ heading: string; tabs: InstitutionTab[] }> = [
  { heading: 'Overview', tabs: ['overview'] },
  { heading: 'Campus', tabs: ['students', 'faculty', 'batches'] },
  { heading: 'Academics', tabs: ['tests', 'attendance', 'timetable'] },
  { heading: 'School office', tabs: ['public-profile', 'join-requests', 'payments', 'settings', 'audit'] },
];

const THEME_KEY = 'sc-institution-theme';

/** What the phone topbar calls each tab: the page's name, not the menu's. */
const mobileTabTitle = (tab: string, items: { id: string; label: string }[]): string =>
  mobileViewTitle(tab === 'overview' ? 'institution-portal' : `institution-${tab}`) ||
  items.find((item) => item.id === tab)?.label ||
  'Campus Console';
const COLLAPSE_KEY = 'sc-institution-sidebar';

/** Read a stored preference without letting a locked-down browser throw. */
const readStored = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStored = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private mode — the choice simply does not survive the tab */
  }
};

const Crest: React.FC = () => (
  <svg className="crest" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path className="crest-shield" d="M16 2 4 6.5v8.2c0 7.3 5 13.3 12 15.3 7-2 12-8 12-15.3V6.5z" />
    <path className="crest-line" d="M10 14 16 9.5l6 4.5" />
    <path className="crest-line" d="M9.5 19c2.2-1.6 4.3-1.6 6.5 0s4.3 1.6 6.5 0" />
    <path className="crest-line" d="M9.5 23c2.2-1.6 4.3-1.6 6.5 0s4.3 1.6 6.5 0" />
  </svg>
);

/**
 * The campus console's frame.
 *
 * Same contract as the faculty desk's shell: the rail is the designation's
 * menu (a coordinator never sees Faculty, a warden never sees the audit log),
 * the frame owns nothing but layout, and the tab bodies are handed in.
 *
 * The difference from the faculty shell is the palettes: this one carries the
 * school's own Registrar pack — deep teal, amber, a crest — and it is the only
 * screen in the app with a real dark mode, because the pack ships one and
 * pretending otherwise would mean deleting half a stylesheet.
 */
const InstitutionPortalShell: React.FC<InstitutionPortalShellProps> = ({
  activeTab,
  onTabChange,
  activeToolView,
  institutionName,
  institutionCode,
  roleLabel,
  person,
  sessionLabel,
  items,
  notifications,
  onSearch,
  children,
  showTeachingSwitch = false,
  tools = [],
}) => {
  const { currentUser, setCurrentView, setIsProfileModalOpen, setIsAIAssistantOpen, logoutAccount } = useApp();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const stored = readStored(THEME_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  });
  const [collapsed, setCollapsed] = useState<boolean>(() => readStored(COLLAPSE_KEY) === 'collapsed');
  const [drawerOpen, setDrawerOpen] = useState(false);
  /** < 768px: the kit mobile header replaces the desktop topbar + pill strip. */
  const isMobileViewport = useIsMobileViewport();
  const [openMenu, setOpenMenu] = useState<'notifications' | 'user' | null>(null);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const topbarRef = useRef<HTMLDivElement>(null);

  const ownerTeacher = isOwnerTeacher(currentUser);

  // Preserve the app's global html dark/light class while the campus portal owns
  // its own independent Registrar theme, then restore it on unmount without
  // overwriting `sc_theme_v2`.
  const initialHtmlDarkRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (initialHtmlDarkRef.current === null) {
      initialHtmlDarkRef.current = root.classList.contains('dark');
    }
    return () => {
      if (initialHtmlDarkRef.current === null) return;
      root.classList.toggle('dark', initialHtmlDarkRef.current);
      root.classList.toggle('light', !initialHtmlDarkRef.current);
    };
  }, []);

  useEffect(() => {
    writeStored(THEME_KEY, theme);
    if (typeof window !== 'undefined') {
      document.documentElement.classList.toggle('dark', theme === 'dark');
      document.documentElement.classList.toggle('light', theme === 'light');
      window.dispatchEvent(new CustomEvent(INSTITUTION_THEME_EVENT, { detail: { theme } }));
    }
  }, [theme]);

  useEffect(() => {
    const onThemeSync = (event: Event) => {
      const next = (event as CustomEvent<{ theme?: string }>).detail?.theme;
      if (next === 'dark' || next === 'light') {
        setTheme((prev) => (prev === next ? prev : next));
      }
    };
    const onMobileNav = () => {
      setDrawerOpen(false);
      setOpenMenu(null);
    };
    window.addEventListener(INSTITUTION_THEME_EVENT, onThemeSync);
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    return () => {
      window.removeEventListener(INSTITUTION_THEME_EVENT, onThemeSync);
      window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    };
  }, []);

  useEffect(() => {
    writeStored(COLLAPSE_KEY, collapsed ? 'collapsed' : 'expanded');
  }, [collapsed]);

  // `/` focuses the search, the way the template advertises. Ignored while the
  // caret is already in a field, or the shortcut would eat a typed slash.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        setDrawerOpen(false);
        return;
      }
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = String(target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A click anywhere else closes the topbar menus — the behaviour Bootstrap's
  // JS would have given us, in eight lines instead of 80 kB.
  useEffect(() => {
    if (!openMenu) return;
    const onDown = (event: MouseEvent) => {
      if (topbarRef.current?.contains(event.target as Node)) return;
      setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [openMenu]);

  const visible = useMemo(() => {
    const allowed = new Set(
      items.filter((item) => !item.cap || hasCampusCap(currentUser, item.cap)).map((item) => item.id),
    );
    return RAIL_GROUPS.map((group) => ({
      heading: group.heading,
      tabs: group.tabs.filter((tab) => allowed.has(tab)),
    })).filter((group) => group.tabs.length > 0);
  }, [items, currentUser]);

  const byTab = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const go = useCallback(
    (tab: InstitutionTab) => {
      onTabChange(tab);
      setDrawerOpen(false);
      setOpenMenu(null);
    },
    [onTabChange],
  );

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    onSearch(query);
    setDrawerOpen(false);
  };

  const unread = notifications.length;

  // Same measurement as the faculty desk: the demo strip sits above the
  // console, and 100vh ignores it (see `.inst-portal .app` in the sheet).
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
    <div ref={rootRef} className="inst-portal" data-bs-theme={theme} data-testid="institution-portal">
      <div className={collapsed ? 'sidebar-collapsed' : undefined}>
        <div className="app">
          <a className="skip-link" href="#institution-main">
            Skip to main content
          </a>

          <div
            id="institution-sidebar"
            className={`sidebar offcanvas-lg offcanvas-start${drawerOpen ? ' show' : ''}`}
            tabIndex={-1}
            aria-label="Campus menu"
            aria-hidden={drawerOpen ? undefined : undefined}
          >
            <div className="sidebar-inner">
              <div className="sidebar-head">
                <a
                  className="brand"
                  href="#overview"
                  aria-label={`${institutionName}: campus dashboard`}
                  onClick={(event) => {
                    event.preventDefault();
                    go('overview');
                  }}
                >
                  <span className="brand-mark">
                    <Crest />
                  </span>
                  <span className="brand-text">
                    <span className="brand-name">{institutionName || 'Campus'}</span>
                    <span className="brand-sub">{institutionCode || roleLabel}</span>
                  </span>
                </a>
                <button
                  type="button"
                  className="sidebar-close d-lg-none"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                >
                  <X aria-hidden="true" />
                </button>
              </div>

              <nav className="sidebar-nav" aria-label="Campus">
                {visible.map((group) => (
                  <React.Fragment key={group.heading}>
                    <p className="nav-heading">{group.heading}</p>
                    <ul className="nav-list">
                      {group.tabs.map((tab) => {
                        const item = byTab.get(tab);
                        const Icon = ICONS[tab];
                        // While a School tool owns the page slot, no campus tab
                        // is the current page — exactly one link may say so.
                        const active = !activeToolView && activeTab === tab;
                        return (
                          <li key={tab}>
                            <a
                              className={`nav-item-link${active ? ' is-active' : ''}`}
                              href={`#${tab}`}
                              aria-current={active ? 'page' : undefined}
                              onClick={(event) => {
                                event.preventDefault();
                                go(tab);
                              }}
                            >
                              <Icon aria-hidden="true" />
                              <span className="nav-label">{item?.label || tab}</span>
                              {typeof item?.count === 'number' && item.count > 0 ? (
                                <span className="nav-badge">{item.count}</span>
                              ) : null}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </React.Fragment>
                ))}

                {tools.length ? (
                  <>
                    <p className="nav-heading">School tools</p>
                    <ul className="nav-list">
                      {tools.map((tool) => {
                        const Icon = tool.icon;
                        const toolActive =
                          activeToolView === tool.view ||
                          (tool.view === 'doubt-chat' && activeToolView === 'chat');
                        return (
                          <li key={tool.id}>
                            {/* A real navigation, not a tab: the screen is shared
                                with every other role. For a campus admin it
                                opens INSIDE this console (see
                                `INSTITUTION_EMBEDDED_VIEWS`), so the rail stays
                                and the click never repaints the app shell. */}
                            <a
                              className={`nav-item-link${toolActive ? ' is-active' : ''}`}
                              href={`?view=${tool.view}`}
                              aria-current={toolActive ? 'page' : undefined}
                              onClick={(event) => {
                                event.preventDefault();
                                setDrawerOpen(false);
                                setOpenMenu(null);
                                setCurrentView(tool.view);
                              }}
                            >
                              <Icon aria-hidden="true" />
                              <span className="nav-label">{tool.label}</span>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : null}
              </nav>

              <div className="sidebar-foot">
                <div className="term-card">
                  <p className="term-label">{roleLabel}</p>
                  <p className="term-week">{person.name}</p>
                  <p className="term-dates">{sessionLabel}</p>
                </div>
              </div>
            </div>
          </div>

          {drawerOpen ? (
            <div className="offcanvas-backdrop fade show d-lg-none" onClick={() => setDrawerOpen(false)} />
          ) : null}

          <div className="app-main">
            {isMobileViewport && (
              <InstitutionMobileHeader
                title={activeToolView ? mobileViewTitle(activeToolView) || 'Campus Console' : mobileTabTitle(activeTab, items)}
                campusName={institutionName || 'Campus'}
                scInsCode={institutionCode || ''}
                initials={person.initials}
                theme={theme}
                onToggleTheme={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
                onOpenDrawer={() => setDrawerOpen(true)}
                onOpenProfile={() => setIsProfileModalOpen(true)}
                tabs={items.map((item) => ({ id: item.id, label: mobileTabTitle(item.id, items) }))}
                activeTab={activeToolView ? '' : activeTab}
                onSelectTab={(id) => go(id as InstitutionTab)}
              />
            )}
            <div className="hidden md:block shrink-0">
            <header className="topbar sc-mob-inst-topbar">
              <button
                type="button"
                className="icon-btn d-lg-none"
                onClick={() => setDrawerOpen(true)}
                aria-controls="institution-sidebar"
                aria-expanded={drawerOpen}
                aria-label="Open menu"
              >
                <Menu aria-hidden="true" />
              </button>
              <div className="sc-mob-only sc-mob-inst-brand">
                <span className="sc-mob-inst-code">{institutionCode || 'SC-INS'}</span>
                <span className="sc-mob-inst-name">{institutionName || 'Campus'}</span>
              </div>
              <button
                type="button"
                className="icon-btn d-none d-lg-inline-flex"
                id="sidebarCollapse"
                aria-controls="institution-sidebar"
                aria-expanded={!collapsed}
                aria-label="Toggle sidebar"
                title="Collapse or expand the sidebar"
                onClick={() => setCollapsed((value) => !value)}
              >
                {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
              </button>

              <form className="topbar-search" role="search" onSubmit={submitSearch}>
                <label className="visually-hidden" htmlFor="institution-search">
                  Search students
                </label>
                <Search aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  id="institution-search"
                  name="q"
                  className="form-control"
                  placeholder="Search students"
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <kbd className="search-kbd" aria-hidden="true">
                  /
                </kbd>
              </form>

              <div className="topbar-actions" ref={topbarRef}>
                <span className="topbar-date">
                  <CalendarDays aria-hidden="true" />
                  <span>{sessionLabel}</span>
                </span>

                <button
                  type="button"
                  className="icon-btn"
                  data-theme-toggle
                  aria-pressed={theme === 'dark'}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  title="Toggle dark mode"
                  onClick={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
                >
                  {theme === 'dark' ? <Sun className="ic-sun" aria-hidden="true" /> : <Moon className="ic-moon" aria-hidden="true" />}
                </button>

                <div className={`dropdown${openMenu === 'notifications' ? ' show' : ''}`}>
                  <button
                    type="button"
                    className="icon-btn"
                    id="institution-notif-toggle"
                    aria-expanded={openMenu === 'notifications'}
                    aria-label={`Notifications, ${unread} waiting`}
                    onClick={() => setOpenMenu((value) => (value === 'notifications' ? null : 'notifications'))}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                      <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
                    </svg>
                    {unread > 0 ? (
                      <span className="notif-count" aria-hidden="true">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    ) : null}
                  </button>
                  <div className={`dropdown-menu dropdown-menu-end notif-menu${openMenu === 'notifications' ? ' show' : ''}`}>
                    <div className="notif-head">
                      <p className="notif-heading">Notifications</p>
                      <button type="button" className="link-btn" onClick={() => setOpenMenu(null)}>
                        Close
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="notif-empty">Nothing waiting. The campus is up to date.</p>
                    ) : (
                      <ul className="notif-list">
                        {notifications.map((note) => (
                          <li key={note.id}>
                            <button
                              type="button"
                              className="notif is-unread"
                              onClick={() => go(note.tab)}
                            >
                              <span className={`notif-icon tone-${note.tone}`}>
                                <Building2 aria-hidden="true" />
                              </span>
                              <span className="notif-text">
                                <span className="notif-title">{note.title}</span>
                                <span className="notif-meta">{note.meta}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className={`dropdown${openMenu === 'user' ? ' show' : ''}`}>
                  <button
                    type="button"
                    className="user-btn"
                    aria-expanded={openMenu === 'user'}
                    aria-label={`Account menu, ${person.name}`}
                    onClick={() => setOpenMenu((value) => (value === 'user' ? null : 'user'))}
                  >
                    <span className="avatar av-2" aria-hidden="true">
                      {person.avatar ? <img src={person.avatar} alt="" /> : person.initials}
                    </span>
                    <span className="user-text">
                      <span className="user-name">{person.name}</span>
                      <span className="user-role">{roleLabel}</span>
                    </span>
                  </button>
                  <ul className={`dropdown-menu dropdown-menu-end user-menu${openMenu === 'user' ? ' show' : ''}`}>
                    <li className="user-menu-head">
                      <span className="avatar av-2 avatar-lg" aria-hidden="true">
                        {person.initials}
                      </span>
                      <span>
                        <span className="user-name">{person.name}</span>
                        <span className="user-role">{person.email}</span>
                      </span>
                    </li>
                    <li>
                      {/* The console replaces the shared navbar, and with it the
                          avatar button that used to be the way into the profile
                          editor — where the campus logo, contacts and founding
                          year live. Losing it would have made the school's own
                          record unreachable from the screen that shows it. */}
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          setOpenMenu(null);
                          setIsProfileModalOpen(true);
                        }}
                      >
                        <Pencil aria-hidden="true" />
                        Edit profile
                      </button>
                    </li>
                    <li>
                      <button type="button" className="dropdown-item" onClick={() => go('students')}>
                        <Users aria-hidden="true" />
                        Campus roster
                      </button>
                    </li>
                    <li>
                      <button type="button" className="dropdown-item" onClick={() => go('settings')}>
                        <Settings aria-hidden="true" />
                        Campus settings
                      </button>
                    </li>
                    {ownerTeacher && showTeachingSwitch ? (
                      <li>
                        <button
                          type="button"
                          className="dropdown-item"
                          onClick={() => setCurrentView('teacher-portal' as AppView)}
                        >
                          <GraduationCap aria-hidden="true" />
                          Switch to teaching desk
                        </button>
                      </li>
                    ) : null}
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      {/* The console replaces the shared navbar — and the navbar
                          is where signing out lived. Without this item a school
                          admin had no way to end the session at all.
                          ("Leave the campus console" used to sit here and sent
                          the account to `dashboard`, a screen its role cannot
                          open, so the guard bounced it straight back: a button
                          that visibly did nothing.) */}
                      <button type="button" className="dropdown-item" onClick={() => void logoutAccount()}>
                        <LogOut aria-hidden="true" />
                        Sign out
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </header>

            </div>

            {!(activeToolView === 'doubt-chat' || activeToolView === 'chat') && (
              <nav
                className="sc-mob-only sc-mob-pill-strip no-scrollbar"
                aria-label="Campus office tabs"
              >
                {visible.flatMap((group) =>
                  group.tabs.map((tab) => {
                    const item = byTab.get(tab);
                    const active = !activeToolView && activeTab === tab;
                    const TabIcon = ICONS[tab];
                    return (
                      <Chip
                        key={tab}
                        selected={active}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => go(tab)}
                        className="sc-mob-pill"
                      >
                        {TabIcon ? <TabIcon aria-hidden="true" /> : null}
                        <span>{item?.label || tab}</span>
                        {typeof item?.count === 'number' && item.count > 0 ? (
                          <span className="sc-mob-pill-badge">{item.count}</span>
                        ) : null}
                      </Chip>
                    );
                  }),
                )}
              </nav>
            )}

            <main id="institution-main" className="app-content" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InstitutionPortalShell;
