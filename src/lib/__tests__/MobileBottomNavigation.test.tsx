/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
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
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentView: state.currentView,
    setCurrentView: state.setCurrentView,
    currentUser: state.currentUser,
    setIsAIAssistantOpen: state.setIsAIAssistantOpen,
    setIsProfileModalOpen: state.setIsProfileModalOpen,
    setIsRoleSheetOpen: state.setIsRoleSheetOpen,
  }),
}));

import { MobileBottomNavigation } from '../../components/layout/MobileBottomNavigation';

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
  });

  it.each<UserProfile['role']>(['student', 'teacher'])(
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

  it('institution admin ka chautha tab Setup kholta hai — woh unka Library-ke-jaisa hub hai', () => {
    // Admin ke paas `ncert`/Library view hai hi nahi (role allow-list use
    // reject karta hai), isliye pehle wala Library slot unke liye ek bhi
    // click par role-home bounce hota tha. Ab wahan Setup (Exams & Classes)
    // hai, aur Library tab admin ke liye render hi nahi hota.
    state.currentUser = makeUser({ role: 'institution_admin' });
    render(<MobileBottomNavigation />);
    const setup = document.getElementById('mobile-nav-setup-tab');
    expect(setup).toBeTruthy();
    expect(setup!.textContent).toContain('Setup');
    expect(document.getElementById('mobile-nav-library-tab')).toBeNull();
    fireEvent.click(setup!);
    expect(state.setCurrentView).toHaveBeenCalledWith('institution-settings');
  });

  it('institution ka home Campus Dashboard kholta hai, batches-only view nahi', () => {
    state.currentUser = makeUser({ role: 'institution_admin' });
    state.currentView = 'institution-batches';
    render(<MobileBottomNavigation />);
    const home = document.getElementById('mobile-nav-home-tab')!;
    fireEvent.click(home);
    expect(state.setCurrentView).toHaveBeenCalledWith('institution-portal');
    expect(home.textContent).toContain('Campus');
  });

  it('parents ke liye Library tab nahi (wo page unke liye nahi hai)', () => {
    state.currentUser = makeUser({ role: 'parent' });
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-library-tab')).toBeNull();
  });

  it('parent home mobile tab active rehta hai across the dashboard sections', () => {
    state.currentUser = makeUser({ role: 'parent' });
    state.currentView = 'parent-tests';
    render(<MobileBottomNavigation />);
    const home = document.getElementById('mobile-nav-home-tab')!;
    expect(home.getAttribute('aria-current')).toBe('page');
    fireEvent.click(home);
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-mirror');
  });

  it('profile tab hata diya gaya — koi dead/duplicate entry nahi', () => {
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-profile-tab')).toBeNull();
  });

  it('Library active view par highlight hota hai (book-store/seller-panel bhi)', () => {
    // Pehle highlight sirf `text-cyan-400` class se pata chalta tha — screen
    // reader ke liye state thi hi nahi. Ab tab ek shared Button hai jo active
    // hone par `primary` variant leta hai aur `aria-current="page"` announce
    // karta hai, isliye test dono cheezein check karta hai.
    for (const view of ['ncert', 'book-store', 'seller-panel']) {
      cleanup();
      state.currentView = view;
      render(<MobileBottomNavigation />);
      const tab = document.getElementById('mobile-nav-library-tab')!;
      expect(tab.className, view).toContain('bg-blue-600'); // primary variant
      expect(tab.getAttribute('aria-current'), view).toBe('page');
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
  });

  it.each(['doubt-chat', 'chat', 'teacher-doubts', 'cbt-engine', 'cbt-live'])('does not offer an unavailable AI action on %s', (view) => {
    state.currentView = view;
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-ai-mentor-tab')).toBeNull();
    expect(state.setCurrentView).not.toHaveBeenCalled();
  });
  it('keeps the AI action working on supported views', () => {
    render(<MobileBottomNavigation />);
    fireEvent.click(document.getElementById('mobile-nav-ai-mentor-tab')!);
    expect(state.setIsAIAssistantOpen).toHaveBeenCalledWith(true);
  });

});

describe('MobileBottomNavigation — har role ka apna label', () => {
  beforeEach(() => {
    cleanup();
    state.currentView = 'dashboard';
    state.currentUser = makeUser();
    state.setCurrentView = vi.fn();
    state.setIsAIAssistantOpen = vi.fn();
  });

  it.each([
    ['student', 'Home', 'Study', 'Chat'],
    ['parent', 'Child', 'Syllabus', 'Chat'],
    ['teacher', 'Faculty', 'Syllabus', 'Doubts'],
    ['institution_admin', 'Campus', 'Tests', 'Chat'],
  ] as const)('%s ka bar %s / %s / %s bolta hai', (role, home, study, chat) => {
    state.currentUser = makeUser({ role });
    render(<MobileBottomNavigation />);
    expect(document.getElementById('mobile-nav-home-tab')!.textContent).toContain(home);
    expect(document.getElementById('mobile-nav-study-tab')!.textContent).toContain(study);
    expect(document.getElementById('mobile-nav-chat-tab')!.textContent).toContain(chat);
  });
});
