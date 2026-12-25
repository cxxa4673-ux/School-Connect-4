/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import type { UserProfile } from '../../types';

// Bottom bar me pehle ek PROFILE tab tha — wo bekaar tha (profile top-bar ke
// avatar aur sidebar dono se khulta hai) aur ek qeemti jagah kha raha tha.
// Ab wahan **Library** hai ("Library is the base"): NCERT books + school
// material, aur wahin se Book Store / Meri Study bhi khulte hain. Parents ke
// paas Library nahi hoti, isliye unke liye ye tab dikhta hi nahi.
const state = vi.hoisted(() => ({
  currentView: 'dashboard',
  setCurrentView: vi.fn(),
  currentUser: null as unknown as UserProfile,
  setIsAIAssistantOpen: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  setIsRoleSheetOpen: vi.fn(),
  setIsSidebarOpen: vi.fn(),
  channels: [] as { unreadCount?: number; participantIds?: string[] }[],
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentView: state.currentView,
    setCurrentView: state.setCurrentView,
    currentUser: state.currentUser,
    setIsAIAssistantOpen: state.setIsAIAssistantOpen,
    setIsProfileModalOpen: state.setIsProfileModalOpen,
    setIsRoleSheetOpen: state.setIsRoleSheetOpen,
    setIsSidebarOpen: state.setIsSidebarOpen,
    channels: state.channels,
  }),
}));

import {
  MobileBottomNavigation,
  MOBILE_HOME_RESET_EVENT,
  MOBILE_NAV_SELECT_EVENT,
  type MobileNavSelectDetail,
} from '../../components/layout/MobileBottomNavigation';

const makeUser = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'u_real_1',
  name: 'Riya Verma',
  email: 'riya.verma@gmail.com',
  role: 'student',
  accountType: 'independent',
  schoolConnectId: 'SC-STU-4821',
  avatar: 'https://example.com/a.png',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

describe('MobileBottomNavigation — Library tab (profile tab ki jagah)', () => {
  beforeEach(() => {
    cleanup();
    state.currentView = 'dashboard';
    state.currentUser = makeUser();
    state.setCurrentView = vi.fn();
    state.setIsAIAssistantOpen = vi.fn();
    state.setIsProfileModalOpen = vi.fn();
    state.setIsRoleSheetOpen = vi.fn();
    state.setIsSidebarOpen = vi.fn();
    state.channels = [];
  });

  it.each<UserProfile['role']>(['student', 'teacher', 'institution_admin'])(
    'Library kholta hai role: %s ke liye',
    (role) => {
      state.currentUser = makeUser({ role });
      render(<MobileBottomNavigation />);
      const tab = document.getElementById('mobile-nav-library-tab');
      expect(tab).toBeTruthy();
      expect(tab!.textContent).toContain('Library');
      fireEvent.click(tab!);
      expect(state.setCurrentView).toHaveBeenCalledWith('ncert');
    }
  );

  it('institution ka home Campus Dashboard kholta hai, batches-only view nahi', () => {
    state.currentUser = makeUser({ role: 'institution_admin' });
    state.currentView = 'institution-batches';
    render(<MobileBottomNavigation />);
    const home = document.getElementById('mobile-nav-home-tab')!;
    fireEvent.click(home);
    expect(state.setCurrentView).toHaveBeenCalledWith('institution-portal');
    expect(home.textContent).toContain('Campus');
  });

  it('institution second tab designation allowlist follow karta hai (C3 -> institution-tests, administrator -> institution-students)', () => {
    state.currentUser = makeUser({ role: 'institution_admin', instituteDesignation: 'principal' });
    render(<MobileBottomNavigation />);
    const testsTab = document.getElementById('mobile-nav-study-tab')!;
    expect(testsTab.textContent).toContain('Tests');
    fireEvent.click(testsTab);
    expect(state.setCurrentView).toHaveBeenCalledWith('institution-tests');

    cleanup();
    state.setCurrentView = vi.fn();
    state.currentUser = makeUser({ role: 'institution_admin', instituteDesignation: 'administrator' });
    render(<MobileBottomNavigation />);
    const studentsTab = document.getElementById('mobile-nav-study-tab')!;
    expect(studentsTab.textContent).toContain('Students');
    fireEvent.click(studentsTab);
    expect(state.setCurrentView).toHaveBeenCalledWith('institution-students');
  });

  it('admin-console aur CBT exam screens par bottom nav hide ho jata hai', () => {
    for (const view of ['admin-console', 'cbt-live', 'cbt-engine']) {
      cleanup();
      state.currentView = view;
      render(<MobileBottomNavigation />);
      expect(document.getElementById('mobile-bottom-navigation-bar'), view).toBeNull();
    }
  });

  it('parents ke liye Library tab nahi (wo page unke liye nahi hai)', () => {
    state.currentUser = makeUser({ role: 'parent' });
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-library-tab')).toBeNull();
  });

  it('parent: Child tab sirf overview par active, reports/link par koi nahi, parent-tests par Scores tab active', () => {
    state.currentUser = makeUser({ role: 'parent' });
    for (const view of ['parent-mirror', 'parent-reports', 'parent-link']) {
      cleanup();
      state.currentView = view;
      render(<MobileBottomNavigation />);
      expect(document.getElementById('mobile-nav-home-tab')!.getAttribute('aria-current'), view).toBe(view === 'parent-mirror' ? 'page' : null);
      expect(document.getElementById('mobile-nav-scores-tab')!.getAttribute('aria-current'), view).toBeNull();
    }
    cleanup();
    state.currentView = 'parent-tests';
    render(<MobileBottomNavigation />);
    const scores = document.getElementById('mobile-nav-scores-tab')!;
    expect(scores.getAttribute('aria-current')).toBe('page');
    expect(document.getElementById('mobile-nav-home-tab')!.getAttribute('aria-current')).toBeNull();
    fireEvent.click(document.getElementById('mobile-nav-home-tab')!);
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-mirror');
    fireEvent.click(scores);
    expect(state.setCurrentView).toHaveBeenLastCalledWith('parent-tests');
  });

  it('naye role-wise tab sets: student / teacher / parent / institution', () => {
    const labels = () =>
      Array.from(document.querySelectorAll('#mobile-bottom-navigation-bar > button')).map((b) =>
        (b.textContent || '').replace(/\d+$/, '').trim(),
      );
    state.currentUser = makeUser({ role: 'student', targetExam: 'JEE Main' as any, enrolledExams: ['JEE Main'] as any, standardClass: 'Class 12' });
    render(<MobileBottomNavigation />);
    expect(labels()).toEqual(['Home', 'PYQs', 'AI Tools', 'Library', 'Chat']);

    cleanup();
    state.currentUser = makeUser({ role: 'teacher' });
    render(<MobileBottomNavigation />);
    expect(labels()).toEqual(['Faculty', 'Syllabus', 'CBT', 'Chat', 'Library']);
    fireEvent.click(document.getElementById('mobile-nav-cbt-tab')!);
    expect(state.setCurrentView).toHaveBeenLastCalledWith('teacher-create-test');

    cleanup();
    state.currentUser = makeUser({ role: 'parent' });
    render(<MobileBottomNavigation />);
    expect(labels()).toEqual(['Child', 'Syllabus', 'AI', 'Chat', 'Scores']);

    cleanup();
    state.currentUser = makeUser({ role: 'institution_admin', instituteDesignation: 'principal' });
    render(<MobileBottomNavigation />);
    expect(labels()).toEqual(['Campus', 'Tests', 'Requests', 'Chat', 'Library']);
    fireEvent.click(document.getElementById('mobile-nav-requests-tab')!);
    expect(state.setCurrentView).toHaveBeenLastCalledWith('institution-join-requests');
  });

  it('Chat tab asli unread total dikhata hai (channels ka sum), 0 par badge nahi', () => {
    render(<MobileBottomNavigation />);
    expect(document.querySelector('#mobile-nav-chat-tab [aria-label$="unread"]')).toBeNull();
    cleanup();
    const mine = [state.currentUser.id];
    state.channels = [
      { unreadCount: 2, participantIds: mine },
      { unreadCount: 3, participantIds: mine },
      { participantIds: mine },
      // Somebody else's conversation must never reach this badge.
      { unreadCount: 40, participantIds: ['someone-else'] },
    ];
    render(<MobileBottomNavigation />);
    expect(document.querySelector('#mobile-nav-chat-tab [aria-label="5 unread"]')).toBeTruthy();
  });

  it('teacher/institution ke bottom bar me AI orb nahi (header sparkle se khulta hai); student me orb hai', () => {
    for (const role of ['teacher', 'institution_admin'] as const) {
      cleanup();
      state.currentUser = makeUser({ role, instituteDesignation: role === 'institution_admin' ? 'principal' : undefined });
      render(<MobileBottomNavigation />);
      expect(document.getElementById('mobile-nav-ai-mentor-tab'), role).toBeNull();
    }
    cleanup();
    state.currentUser = makeUser({ role: 'student' });
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-ai-mentor-tab')).toBeTruthy();
  });

  it('profile tab hata diya gaya — koi dead/duplicate entry nahi', () => {
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-profile-tab')).toBeNull();
  });

  it('Library sirf apne page par highlight hota hai, book-store/seller-panel par nahi', () => {
    // Pehle highlight sirf `text-cyan-400` class se pata chalta tha — screen
    // reader ke liye state thi hi nahi. Ab tab ek shared Button hai jo active
    // hone par `primary` variant leta hai aur `aria-current="page"` announce
    // karta hai, isliye test dono cheezein check karta hai.
    for (const view of ['ncert', 'book-store', 'seller-panel']) {
      cleanup();
      state.currentView = view;
      render(<MobileBottomNavigation />);
      const tab = document.getElementById('mobile-nav-library-tab')!;
      expect(tab.className.includes('bg-blue-600'), view).toBe(view === 'ncert'); // primary variant
      expect(tab.getAttribute('aria-current'), view).toBe(view === 'ncert' ? 'page' : null);
    }
  });

  it('inactive tabs state announce nahi karte (colour-only nahi)', () => {
    state.currentView = 'dashboard';
    render(<MobileBottomNavigation />);
    for (const id of ['mobile-nav-study-tab', 'mobile-nav-chat-tab', 'mobile-nav-library-tab']) {
      const tab = document.getElementById(id)!;
      expect(tab.getAttribute('aria-current'), id).toBeNull();
      expect(tab.className, id).not.toContain('bg-blue-600');
    }
    // …aur jo active hai wahi ek tab `aria-current` rakhta hai.
    expect(document.getElementById('mobile-nav-home-tab')!.getAttribute('aria-current')).toBe('page');
  });

  it('AI Mentor orb ka apna accessible name hai (title par nirbhar nahi)', () => {
    render(<MobileBottomNavigation />);
    const orb = document.getElementById('mobile-nav-ai-mentor-tab')!;
    expect(orb.getAttribute('aria-label')).toBe('Open Connect AI Mentor');
    fireEvent.click(orb);
    expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(true);
  });

  it('profile phir bhi ek tap me milta hai — top bar ke avatar se', () => {
    // Library tab aane ka matlab ye nahi ki profile gaya: navbar ka avatar
    // wahi modal kholta hai (mobile par bhi dikhta hai).
    const fs = require('node:fs') as typeof import('node:fs');
    const navbar = fs.readFileSync('src/components/layout/Navbar.tsx', 'utf8');
    expect(navbar).toMatch(/setIsProfileModalOpen\(true\)/);
    expect(navbar).toContain('(top bar)');
  });
});

describe('MobileBottomNavigation — AI tab availability', () => {
  beforeEach(() => {
    cleanup();
    state.currentView = 'dashboard';
    state.currentUser = makeUser();
    state.setCurrentView = vi.fn();
    state.setIsAIAssistantOpen = vi.fn();
    state.setIsProfileModalOpen = vi.fn();
    state.setIsRoleSheetOpen = vi.fn();
    state.setIsSidebarOpen = vi.fn();
    state.channels = [];
  });

  it.each(['doubt-chat', 'chat', 'teacher-doubts', 'cbt-engine', 'cbt-live'])('does not offer an unavailable AI action on %s', (view) => {
    state.currentView = view;
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-ai-mentor-tab')).toBeNull();
    expect(state.setCurrentView).not.toHaveBeenCalled();
  });
  it('keeps the AI action working on supported views and closes competing overlays', () => {
    render(<MobileBottomNavigation />);
    fireEvent.click(document.getElementById('mobile-nav-ai-mentor-tab')!);
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(false);
    expect(state.setIsRoleSheetOpen).toHaveBeenCalledWith(false);
    expect(state.setIsSidebarOpen).toHaveBeenCalledWith(false);
    expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(true);
  });

  it('closes overlays on navigation tabs and dispatches MOBILE_HOME_RESET_EVENT on Home tap', () => {
    const events: Array<{ role?: string; view?: string }> = [];
    const listener = (e: Event) => events.push((e as CustomEvent).detail);
    window.addEventListener(MOBILE_HOME_RESET_EVENT, listener);
    try {
      state.currentUser = makeUser({ role: 'teacher' });
      state.currentView = 'teacher-portal';
      render(<MobileBottomNavigation />);

      fireEvent.click(document.getElementById('mobile-nav-home-tab')!);
      expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(false);
      expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(false);
      expect(state.setIsRoleSheetOpen).toHaveBeenCalledWith(false);
      expect(state.setIsSidebarOpen).toHaveBeenCalledWith(false);
      expect(state.setCurrentView).toHaveBeenCalledWith('teacher-portal');
      expect(events).toEqual([{ role: 'teacher', view: 'teacher-portal' }]);

      fireEvent.click(document.getElementById('mobile-nav-chat-tab')!);
      expect(state.setCurrentView).toHaveBeenCalledWith('doubt-chat');
      // Non-home tabs do not fire the home reset event
      expect(events).toHaveLength(1);
    } finally {
      window.removeEventListener(MOBILE_HOME_RESET_EVENT, listener);
    }
  });

  it.each<{ role: UserProfile['role']; exam?: string; expectedStudy: string; expectedHome: string }>([
    { role: 'student', exam: 'JEE Main', expectedStudy: 'pyq', expectedHome: 'dashboard' },
    { role: 'student', exam: undefined, expectedStudy: 'syllabus', expectedHome: 'dashboard' },
    { role: 'parent', expectedStudy: 'syllabus', expectedHome: 'parent-mirror' },
    { role: 'teacher', expectedStudy: 'syllabus', expectedHome: 'teacher-portal' },
    { role: 'institution_admin', expectedStudy: 'institution-tests', expectedHome: 'institution-portal' },
  ])('navigates every bottom tab cleanly for role=$role (exam=$exam)', ({ role, exam, expectedStudy, expectedHome }) => {
    state.currentUser = makeUser({
      role,
      targetExam: exam as any,
      enrolledExams: role === 'student' ? (exam ? [exam as any] : []) : undefined,
      standardClass: exam ? 'Class 12' : 'Class 8',
      instituteDesignation: role === 'institution_admin' ? 'principal' : undefined,
    });
    render(<MobileBottomNavigation />);

    fireEvent.click(document.getElementById('mobile-nav-home-tab')!);
    expect(state.setCurrentView).toHaveBeenLastCalledWith(expectedHome);

    fireEvent.click(document.getElementById('mobile-nav-study-tab')!);
    expect(state.setCurrentView).toHaveBeenLastCalledWith(expectedStudy);

    fireEvent.click(document.getElementById('mobile-nav-chat-tab')!);
    expect(state.setCurrentView).toHaveBeenLastCalledWith('doubt-chat');
  });

  it('dispatches MOBILE_NAV_SELECT_EVENT for every tab and AI Mentor tap so shells close local drawers and reset sub-views', () => {
    const selections: MobileNavSelectDetail[] = [];
    const listener = (e: Event) => selections.push((e as CustomEvent<MobileNavSelectDetail>).detail);
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, listener);
    try {
      state.currentUser = makeUser({ role: 'institution_admin', instituteDesignation: 'principal' });
      state.currentView = 'institution-tests';
      render(<MobileBottomNavigation />);

      // Repeat-tap on Tests while already on institution-tests (e.g. after switching to Attendance inside Registrar)
      fireEvent.click(document.getElementById('mobile-nav-study-tab')!);
      expect(selections).toEqual([
        { role: 'institution_admin', view: 'institution-tests', kind: 'tab', isHome: false },
      ]);

      // Tap Campus Home
      // Tap Campus Home
      fireEvent.click(document.getElementById('mobile-nav-home-tab')!);
      expect(selections[1]).toEqual({
        role: 'institution_admin',
        view: 'institution-portal',
        kind: 'tab',
        isHome: true,
      });
    } finally {
      window.removeEventListener(MOBILE_NAV_SELECT_EVENT, listener);
    }
  });

  it('AI tap (parent AI tab) MOBILE_NAV_SELECT_EVENT kind=ai bhejta hai aur assistant kholta hai', () => {
    const selections: MobileNavSelectDetail[] = [];
    const listener = (e: Event) => selections.push((e as CustomEvent<MobileNavSelectDetail>).detail);
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, listener);
    try {
      state.currentUser = makeUser({ role: 'parent' });
      state.currentView = 'parent-mirror';
      render(<MobileBottomNavigation />);
      fireEvent.click(document.getElementById('mobile-nav-ai-mentor-tab')!);
      expect(selections).toEqual([{ role: 'parent', view: null, kind: 'ai', isHome: false }]);
      expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(true);
    } finally {
      window.removeEventListener(MOBILE_NAV_SELECT_EVENT, listener);
    }
  });

  it('isolates portal stacking contexts and elevates off-canvas drawers above z-40 in mobileResponsive.css', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const css = fs.readFileSync('src/styles/mobileResponsive.css', 'utf8');
    expect(css).toContain("[data-mobile-shell='teacher'] > [data-template='gradebook']");
    expect(css).toContain("[data-mobile-shell='institution'] > [data-bs-theme]");
    expect(css).toContain('isolation: isolate');
    expect(css).toContain('.role-sidebar');
    expect(css).toContain('z-index: 46 !important');
  });

  it('syncs institution_admin data-nav-theme with sc-institution-theme and sc:institution-theme-change', () => {
    window.localStorage.setItem('sc-institution-theme', 'light');
    state.currentUser = makeUser({ role: 'institution_admin', instituteDesignation: 'principal' });
    render(<MobileBottomNavigation />);
    const nav = document.getElementById('mobile-bottom-navigation-bar')!;
    expect(nav.getAttribute('data-nav-theme')).toBe('light');

    act(() => {
      window.dispatchEvent(new CustomEvent('sc:institution-theme-change', { detail: { theme: 'dark' } }));
    });
    expect(nav.getAttribute('data-nav-theme')).toBe('dark');
    window.localStorage.removeItem('sc-institution-theme');
  });

});
