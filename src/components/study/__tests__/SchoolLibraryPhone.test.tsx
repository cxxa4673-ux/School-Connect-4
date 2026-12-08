/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResourceItem } from '../../../types';

/**
 * The School Library shelf on a phone.
 *
 * No supplied design exists for this shelf, so it is built from the student
 * phone theme on top of the shared `StudyShelfMobile`. These tests pin that it
 * (a) replaces the desktop hero below 768px, (b) renders the real rows the
 * desktop shelf would render, and (c) keeps the desktop page when a mouse is
 * attached.
 */

const state = vi.hoisted(() => ({
  currentUser: { id: 'student-a', name: 'A', role: 'student', standardClass: 'Class 12', institutionId: '' },
  platformAdmin: false,
  marketplaceItems: [] as ResourceItem[],
  setCurrentView: vi.fn(),
  currentExam: 'JEE Main',
  triggerAIQuickPrompt: vi.fn(),
  syllabus: [],
}));

const nav = vi.hoisted(() => ({
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ ...state, ...nav }),
}));
vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'local', serverDataPlaneAvailable: () => false }));
vi.mock('../../layout/studentMobile/StudentNavigationPortal', () => ({
  StudentNavigationPortal: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div data-testid="phone-portal" data-title={title}>
      {children}
    </div>
  ),
}));

let phone = true;
beforeEach(() => {
  phone = true;
  localStorage.clear();
  sessionStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: /max-width/.test(query) ? phone : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  state.marketplaceItems = [
    {
      id: 'optics',
      title: 'Ray Optics Practice Set',
      tag: 'General',
      price: 'Free',
      downloads: 0,
      rating: 0,
      authorName: 'Teacher',
      createdAt: '2026-09-01T00:00:00.000Z',
      contentType: 'Practice Set',
      subject: 'Physics',
      classLevel: 'Class 12',
      chapter: 'Ray Optics and Optical Instruments',
      audience: 'global',
    } as ResourceItem,
  ];
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

import { Library } from '../Library';

describe('School Library on a phone', () => {
  it('renders the phone shelf instead of the desktop hero', () => {
    const { container } = render(<Library initialSection="school" />);
    expect(container.querySelector('.nested-hero')).toBeNull();
    expect(screen.getByTestId('phone-portal').getAttribute('data-title')).toBe('School Library');
    expect(container.querySelector('[data-smp-mobile]')).toBeTruthy();
  });

  it('lists the real material rows the desktop shelf holds', () => {
    render(<Library initialSection="school" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Ray Optics Practice Set' })).toBeTruthy();
    expect(screen.getByText(/item(s)? for Class 12 · Physics/)).toBeTruthy();
  });

  it('offers class chips and shelf chips', () => {
    render(<Library initialSection="school" />);
    expect(screen.getByRole('button', { name: 'Class 12' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All' })).toBeTruthy();
  });

  it('opens a row through the desktop item sheet, not a second dialog', () => {
    render(<Library initialSection="school" />);
    fireEvent.click(screen.getByRole('button', { name: /Open: Ray Optics Practice Set/ }));
    // The desktop `ItemSheet` is the only reader — it brings its own Close
    // control, which the shelf card never renders.
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });
});

describe('School Library on a desktop', () => {
  it('keeps the existing dark page with its section switch', () => {
    phone = false;
    const { container } = render(<Library initialSection="school" />);
    expect(container.querySelector('.nested-hero')).toBeTruthy();
    expect(screen.queryByTestId('phone-portal')).toBeNull();
  });
});
