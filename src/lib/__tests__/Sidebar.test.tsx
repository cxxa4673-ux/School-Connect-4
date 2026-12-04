/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import type { UserProfile } from '../../types';

const state = vi.hoisted(() => ({
  isSidebarOpen: true,
  platformAdmin: false,
  platformAdminPreview: false,
  currentView: 'dashboard' as string,
  currentUser: null as unknown as UserProfile,
  setCurrentView: vi.fn(),
  setIsSidebarOpen: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  bookmarks: [] as any[],
  dailyGoals: [] as any[],
  testAttempts: [] as any[],
  syllabus: [] as any[],
  marketplaceItems: [] as any[],
  channels: [] as any[],
  // Sidebar reads institution.totalStudents / totalTeachers, so this cannot be null.
  institution: {
    id: 'none',
    name: '',
    type: 'School' as const,
    schoolConnectId: '',
    logo: '',
    banner: '',
    city: '',
    contactEmail: '',
    contactPhone: '',
    totalStudents: 0,
    totalTeachers: 0,
    establishedYear: 2026,
    batches: [],
    teachers: [],
  } as any,
  childDisplayName: 'Riya Verma',
  childMirror: {} as Record<string, any>,
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ ...state }),
}));

// Sidebar reads study-layer badges (due cards, maps, requests, groups, threads).
vi.mock('../../context/StudyContext', () => ({
  useStudy: () => ({
    dueCount: 0,
    mindMaps: [],
    incomingRequests: [],
    studyGroups: [],
    forumThreads: [],
  }),
}));

import { Sidebar } from '../../components/layout/Sidebar';

const user: UserProfile = {
  id: 'u1',
  name: 'Riya Verma',
  email: 'riya@gmail.com',
  role: 'student',
  accountType: 'independent',
  schoolConnectId: 'SC-STU-4821',
  avatar: 'https://example.com/a.png',
  createdAt: '2026-01-01T00:00:00.000Z',
};

/** The <aside> that owns the sidebar's layout width. */
function asideClass(): string {
  const { container } = render(<Sidebar />);
  const el = container.querySelector('aside#core-navigation-sidebar');
  if (!el) throw new Error('sidebar <aside> not rendered');
  return el.className;
}

describe('Sidebar layout width', () => {
  beforeEach(() => {
    cleanup();
    state.currentUser = user;
    state.isSidebarOpen = true;
    state.platformAdmin = false;
    state.platformAdminPreview = false;
  });

  // The bug: the mobile branch sets `min-w-[220px]` with no lg: override, and in
  // CSS min-width beats width. The collapsed rail's `lg:w-0` was therefore
  // floored at 220px — invisible but still occupying 220px of the flex row,
  // which is the dead space left behind when the sidebar closes.
  it('collapsed: lg:w-0 is not floored by an un-overridden min-width', () => {
    state.isSidebarOpen = false;
    const cls = asideClass();
    expect(cls).toContain('lg:w-0');
    expect(cls).toContain('lg:min-w-0');
    expect(cls).toContain('lg:max-w-none');
  });

  it('open: width is pinned, not left to the mobile min/max range', () => {
    const cls = asideClass();
    expect(cls).toContain('lg:w-64');
    expect(cls).toContain('lg:min-w-0');
    expect(cls).toContain('lg:max-w-none');
  });

  it('animates the width change instead of jumping', () => {
    for (const open of [true, false]) {
      state.isSidebarOpen = open;
      cleanup();
      const cls = asideClass();
      // The width is named explicitly: `transition-all` also animated colour
      // and background on every hover inside the rail, which the motion pass
      // removed. What matters here is that the width is still animated.
      expect(cls).toMatch(/transition-\[[^\]]*\bwidth\b[^\]]*\]/);
      expect(cls).toContain('duration-300');
    }
  });

  it('collapsed rail is inert: no opacity, no pointer events', () => {
    state.isSidebarOpen = false;
    const cls = asideClass();
    expect(cls).toContain('lg:opacity-0');
    expect(cls).toContain('lg:pointer-events-none');
  });

  it('the profile card opens the profile modal, same as the navbar avatar', () => {
    const { container } = render(<Sidebar />);
    const card = container.querySelector('[title="Edit Profile"]') as HTMLElement;
    expect(card, 'sidebar profile card missing').not.toBeNull();

    fireEvent.click(card);
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
  });

  it('pins the server-authorized Platform Admin shortcut outside the scrolling nav', () => {
    state.platformAdmin = true;
    const { container, getByRole } = render(<Sidebar />);
    const aside = container.querySelector('aside#core-navigation-sidebar') as HTMLElement;
    const pinnedNav = aside.querySelector('nav[aria-label="Platform administration"]');
    const scrollArea = aside.querySelector('.overflow-y-auto');
    const adminButton = getByRole('button', { name: 'Open Platform Admin Console' });

    expect(pinnedNav).not.toBeNull();
    expect(pinnedNav?.contains(adminButton)).toBe(true);
    expect(scrollArea?.contains(adminButton)).toBe(false);
    expect(aside.querySelectorAll('[aria-label="Open Platform Admin Console"]')).toHaveLength(1);

    fireEvent.click(adminButton);
    expect(state.setCurrentView).toHaveBeenCalledWith('admin-console');
  });

  it('shows a clearly marked pinned shortcut in local preview without changing server authorization', () => {
    state.platformAdmin = false;
    state.platformAdminPreview = true;
    const { container, getByRole, getByText } = render(<Sidebar />);
    const aside = container.querySelector('aside#core-navigation-sidebar') as HTMLElement;
    const pinnedNav = aside.querySelector('nav[aria-label="Platform administration"]');
    const adminButton = getByRole('button', { name: 'Open Platform Admin Console' });

    expect(pinnedNav?.contains(adminButton)).toBe(true);
    expect(getByText('Preview')).toBeTruthy();
    fireEvent.click(adminButton);
    expect(state.setCurrentView).toHaveBeenCalledWith('admin-console');
    expect(state.platformAdmin).toBe(false);
  });

  it('does not show the Platform Admin shortcut unless the server authorizes the account or local preview is enabled', () => {
    state.platformAdmin = false;
    state.platformAdminPreview = false;
    const { queryByRole } = render(<Sidebar />);
    expect(queryByRole('button', { name: 'Open Platform Admin Console' })).toBeNull();
  });
});

/**
 * COLLAPSIBLE NAV GROUPS (usability audit 2026-09-28, issue 14: "too many
 * sidebar items in a tight stack — suggested: collapsible categories").
 *
 * The contract these tests pin down:
 *  - every section heading is a real disclosure button with `aria-expanded`
 *    and an `aria-controls` that points at the list it folds;
 *  - groups start EXPANDED — navigation must never hide itself on first load;
 *  - folding a group hides its list (so its links leave the tab order too, which
 *    is what `hidden` does and `overflow-hidden` would not);
 *  - the fold is remembered per device, and a corrupt/absent value degrades to
 *    "everything open" instead of an empty rail.
 */
describe('Sidebar nav groups collapse (audit #14)', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    state.currentUser = user;
    state.isSidebarOpen = true;
  });

  function heading(): HTMLElement {
    const { container } = render(<Sidebar />);
    const el = container.querySelector('h2#sidebar-tools-heading button');
    if (!el) throw new Error('Tools group heading is not a disclosure button');
    return el as HTMLElement;
  }

  it('every group heading is a disclosure wired to its own list', () => {
    const { container } = render(<Sidebar />);
    const headings = Array.from(container.querySelectorAll('h2[id$="-heading"]'));
    expect(headings.length, 'student rail should have three section headings').toBe(3);
    for (const h of headings) {
      const button = h.querySelector('button');
      expect(button, `${h.id} has no heading button`).not.toBeNull();
      expect(button!.getAttribute('aria-expanded')).toBe('true');
      const controls = button!.getAttribute('aria-controls');
      expect(controls, `${h.id} does not describe what it folds`).toBe(`${h.id}-list`);
      expect(
        container.querySelector(`#${controls}`),
        `${h.id} points aria-controls at a list that does not exist`
      ).not.toBeNull();
    }
  });

  it('collapsing a group hides its list and flips aria-expanded', () => {
    const button = heading();
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    const nav = document.querySelector('#sidebar-tools-heading-list') as HTMLElement;
    expect(nav.hidden, 'a folded group must not keep its links in the tab order').toBe(true);
    // The rest of the rail stays usable.
    const core = document.querySelector('#sidebar-core-heading-list') as HTMLElement;
    expect(core.hidden).toBe(false);
  });

  it('remembers the fold per device, and a bad value degrades to everything open', () => {
    fireEvent.click(heading());
    cleanup();

    const reopened = render(<Sidebar />);
    const restored = reopened.container.querySelector(
      '#sidebar-tools-heading button'
    ) as HTMLElement;
    expect(restored.getAttribute('aria-expanded'), 'fold should survive a remount').toBe('false');
    cleanup();

    window.localStorage.setItem('sc-sidebar-collapsed-groups', '{not json');
    const recovered = render(<Sidebar />);
    const safe = recovered.container.querySelector('#sidebar-tools-heading button') as HTMLElement;
    expect(safe.getAttribute('aria-expanded'), 'bad storage must not empty the rail').toBe('true');
  });
});

/**
 * INDEPENDENT SCROLLBARS (the "sidebar scrolls away with the dashboard" bug).
 *
 * The page itself must never scroll: the shell is a fixed viewport-height flex
 * column, the sidebar owns its own internal scrollbar, and <main> scrolls
 * separately. When the sidebar's content is longer than the viewport it stays
 * pinned in place (its own scroll), and when the dashboard is longer than the
 * viewport no dead gap is left behind the sidebar. These class contracts are
 * what make that true — removing any one of them reintroduces the joined
 * scroll the users reported.
 */
describe('Sidebar owns its scroll — the page never scrolls with it', () => {
  beforeEach(() => {
    cleanup();
    state.currentUser = user;
    state.isSidebarOpen = true;
  });

  function scrollContainer(): HTMLElement {
    const { container } = render(<Sidebar />);
    // The single scrollable div inside the aside (header/profile/nav list).
    const el = container.querySelector(
      'aside#core-navigation-sidebar > div.overflow-y-auto'
    ) as HTMLElement | null;
    if (!el) throw new Error('sidebar internal scroll container not rendered');
    return el;
  }

  it('nav content lives in its own overflow-y-auto container', () => {
    const cls = scrollContainer().className;
    expect(cls).toContain('overflow-y-auto');
    // flex-1 + min-h-0 are what let it shrink inside the fixed-height aside
    // instead of forcing the aside (and the page) taller.
    expect(cls).toContain('flex-1');
    expect(cls).toContain('min-h-0');
    // Scroll chaining off: reaching the end of the menu must not start
    // scrolling the dashboard behind it.
    expect(cls).toContain('overscroll-contain');
  });

  it('the aside is a full-height column: fixed drawer on mobile, flex child on desktop', () => {
    const { container } = render(<Sidebar />);
    const cls = (container.querySelector('aside#core-navigation-sidebar') as HTMLElement).className;
    // Mobile drawer spans the full viewport height → internal scroll only.
    expect(cls).toContain('fixed');
    expect(cls).toContain('inset-y-0');
    // Desktop: a static flex child of the fixed-height shell row.
    expect(cls).toContain('lg:static');
    expect(cls).toContain('lg:h-full');
    expect(cls).toContain('flex');
    expect(cls).toContain('flex-col');
  });

  it('the footer banner stays pinned outside the scroll container', () => {
    const { container } = render(<Sidebar />);
    const aside = container.querySelector('aside#core-navigation-sidebar') as HTMLElement;
    const footer = aside.querySelector(':scope > div:not(.overflow-y-auto)') as HTMLElement | null;
    expect(footer, 'pinned footer missing').not.toBeNull();
    expect(footer!.className).toContain('border-t');
  });
});


describe('role-themed navigation', () => {
  beforeEach(() => { cleanup(); vi.clearAllMocks(); window.localStorage.removeItem('sc-sidebar-collapsed-groups'); state.isSidebarOpen = true; state.platformAdmin = false; state.platformAdminPreview = false; });
  it('marks the student rail and keeps profile and selected navigation functional', () => {
    state.currentUser = user; state.currentView = 'dashboard';
    const {container, getByRole} = render(<Sidebar />);
    expect(container.querySelector('aside[data-sidebar-role="student"].role-sidebar--student')).toBeTruthy();
    expect(getByRole('button', { name: /Dashboard/ }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(getByRole('button', {name: /Edit profile for/}));
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
  });
  it('marks the parent rail and preserves the parent-only menu and child link', () => {
    state.currentUser = {...user, role:'parent', linkedChildIds:['SC-STU-123']}; state.currentView = 'parent-mirror';
    const {container, getByRole, queryByRole} = render(<Sidebar />);
    expect(container.querySelector('aside[data-sidebar-role="parent"].role-sidebar--parent')).toBeTruthy();
    expect(getByRole('button', {name: /Child Live Overview/}).getAttribute('aria-current')).toBe('page');
    fireEvent.click(getByRole('button', {name: /Linked Child Accounts/}));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-link');
    expect(queryByRole('button', {name: /Daily Goals & Targets/})).toBeNull();
  });
  it('highlights the chat entry for its alternate route', () => {
    state.currentUser = {...user, role:'parent'}; state.currentView = 'chat';
    const {getByRole} = render(<Sidebar />);
    expect(getByRole('button', {name: /^Chat/}).getAttribute('aria-current')).toBe('page');
  });
  it('keeps the profile navigation variant role themed without giving its normal menu a selected page', () => {
    state.currentUser = user; state.currentView = 'dashboard';
    const {container} = render(<Sidebar sidebarId="profile-navigation-sidebar" />);
    expect(container.querySelector('#profile-navigation-sidebar.role-sidebar--student')).toBeTruthy();
    expect(container.querySelector('.role-sidebar-profile')?.getAttribute('aria-current')).toBe('page');
    expect(container.querySelector('.role-sidebar-link[aria-current="page"]')).toBeNull();
  });
});
