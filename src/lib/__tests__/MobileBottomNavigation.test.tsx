/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import type { UserProfile } from '../../types';

// Regression: the mobile profile tab used to open the ROLE SWITCHER directly
// (in demo sessions) and did nothing otherwise. It must open the real profile
// modal for everyone, and never open the role sheet itself — role switching
// for admins/dev sessions lives inside the profile.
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

describe('MobileBottomNavigation profile tab', () => {
  beforeEach(() => {
    cleanup();
    state.currentView = 'dashboard';
    state.currentUser = makeUser();
    state.setCurrentView = vi.fn();
    state.setIsAIAssistantOpen = vi.fn();
    state.setIsProfileModalOpen = vi.fn();
    state.setIsRoleSheetOpen = vi.fn();
  });

  it.each<UserProfile['role']>(['student', 'parent', 'teacher', 'institution_admin'])(
    'opens the real profile modal for role: %s',
    (role) => {
      state.currentUser = makeUser({ role });
      render(<MobileBottomNavigation />);
      fireEvent.click(document.getElementById('mobile-nav-profile-tab')!);
      expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
    }
  );

  it('never opens the role sheet directly from the profile tab', () => {
    render(<MobileBottomNavigation />);
    fireEvent.click(document.getElementById('mobile-nav-profile-tab')!);
    expect(state.setIsRoleSheetOpen).not.toHaveBeenCalled();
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
