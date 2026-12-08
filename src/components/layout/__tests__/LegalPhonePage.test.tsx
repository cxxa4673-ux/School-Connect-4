/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The four legal pages on a phone.
 *
 * No supplied design exists for Terms / Privacy / Contact / Refund, so the
 * phone layout is written to the student phone theme. These tests pin the two
 * things that matter: it IS the phone theme (and only below 768px), and it
 * keeps the real document content — both languages, the support address, and
 * the switcher between the four documents.
 */

const state = vi.hoisted(() => ({
  setCurrentView: vi.fn(),
  isAuthenticated: true,
  currentUser: { id: 'stu-1', name: 'Aarav', role: 'student' },
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../features/ContactSupportForm', () => ({
  ContactSupportForm: () => <div data-testid="contact-form" />,
}));
vi.mock('../../../shared/components/AnalyticsPreferences', () => ({
  AnalyticsPreferences: () => <div data-testid="analytics-prefs" />,
}));

let phone = false;
beforeEach(() => {
  phone = true;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: /max-width/.test(query) ? phone : false, media: query, addEventListener: () => {}, removeEventListener: () => {} }),
  });
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

import { LegalPage } from '../LegalPages';

describe('LegalPage on a phone', () => {
  it('renders in the student phone theme, not the dark desktop column', () => {
    const { container } = render(<LegalPage kind="terms" />);
    expect(container.querySelector('[data-smp-mobile]')).toBeTruthy();
    expect(container.querySelector('.smp')).toBeTruthy();
    expect(container.querySelector('.max-w-3xl')).toBeNull();
  });

  it('keeps the real document text and its sections', () => {
    render(<LegalPage kind="privacy" />);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0);
    expect(screen.getByRole('navigation', { name: /On this page/i })).toBeTruthy();
    expect(screen.getByTestId('analytics-prefs')).toBeTruthy();
  });

  it('offers all four documents and routes to them', () => {
    render(<LegalPage kind="terms" />);
    fireEvent.click(screen.getByRole('button', { name: /Privacy/i }));
    expect(state.setCurrentView).toHaveBeenCalledWith('privacy');
    fireEvent.click(screen.getByRole('button', { name: /Refunds/i }));
    expect(state.setCurrentView).toHaveBeenCalledWith('refund');
  });

  it('switches language and keeps the support address on Contact', () => {
    render(<LegalPage kind="contact" />);
    const hindi = screen.getByRole('button', { name: /हिंदी|Hindi/i });
    fireEvent.click(hindi);
    expect(screen.getByText(/सहायता email/)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'support@school-connect.app' }).length).toBeGreaterThan(0);
    expect(screen.getByTestId('contact-form')).toBeTruthy();
  });

  it('goes back to the dashboard', () => {
    render(<LegalPage kind="terms" />);
    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    expect(state.setCurrentView).toHaveBeenCalledWith('dashboard');
  });
});

describe('LegalPage on a desktop', () => {
  it('keeps the existing desktop layout', () => {
    phone = false;
    const { container } = render(<LegalPage kind="terms" />);
    expect(container.querySelector('.max-w-3xl')).toBeTruthy();
    expect(container.querySelector('[data-smp-mobile]')).toBeNull();
  });
});
