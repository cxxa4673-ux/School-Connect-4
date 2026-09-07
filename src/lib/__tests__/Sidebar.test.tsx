/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import type { UserProfile } from '../../types';

const state = vi.hoisted(() => ({
  isSidebarOpen: true,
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
      expect(cls).toContain('transition-all');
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
