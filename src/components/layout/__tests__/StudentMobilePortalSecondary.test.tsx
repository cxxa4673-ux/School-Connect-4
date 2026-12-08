/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Secondary student screens (ncert, test-series, chat, legal pages) have no
 * supplied phone design of their own. On a phone they must still wear the
 * design system's frame — the Clean-Light canvas and the five-tab bar — while
 * the desktop tree keeps rendering exactly what it did.
 */
const state = vi.hoisted(() => ({
  currentUser: {
    id: 'student', name: 'Aarav Sharma', role: 'student', accountType: 'independent',
    standardClass: 'Class 12', targetExam: 'JEE Main', schoolConnectId: 'SC-STU-4821',
  },
  currentExam: 'JEE Main',
  availableExams: ['JEE Main'],
  setCurrentExam: vi.fn(),
  enrollExam: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  isAIAssistantOpen: false,
  setIsAIAssistantOpen: vi.fn(),
  isSidebarOpen: false,
  toggleSidebar: vi.fn(),
  setIsSidebarOpen: vi.fn(),
  setCurrentView: vi.fn(),
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../context/ThemeContext', () => ({ useOptionalTheme: () => undefined }));
vi.mock('../Sidebar', () => ({ Sidebar: () => null }));
vi.mock('../StudentNavigationFrame', () => ({ StudentNavigationFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import { StudentSecondaryPage } from '../StudentSecondaryPage';

const stubMatchMedia = (isPhone: boolean) => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: isPhone && query.includes('max-width: 767px'),
      media: query, onchange: null,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    }),
  });
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  delete (window as unknown as { matchMedia?: unknown }).matchMedia;
});

describe('student secondary screens — phone shell', () => {
  it('mounts the design frame and its five-tab bar on a phone', () => {
    stubMatchMedia(true);
    render(<StudentSecondaryPage view="ncert"><p>Library body</p></StudentSecondaryPage>);

    expect(screen.getByTestId('student-mobile-secondary')).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Student mobile navigation' });
    expect(nav.textContent).toMatch(/Home/);
    expect(nav.textContent).toMatch(/Practice/);
    expect(nav.textContent).toMatch(/Library/);
    // The page's own content is untouched inside the frame.
    expect(screen.getByText('Library body')).toBeTruthy();
  });

  it('adds no phone frame at desktop width', () => {
    stubMatchMedia(false);
    render(<StudentSecondaryPage view="ncert"><p>Library body</p></StudentSecondaryPage>);

    expect(screen.queryByTestId('student-mobile-secondary')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Student mobile navigation' })).toBeNull();
    expect(screen.getByText('Library body')).toBeTruthy();
  });
});
