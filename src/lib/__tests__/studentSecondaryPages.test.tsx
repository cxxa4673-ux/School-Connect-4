/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { ThemeProvider } from '../../context/ThemeContext';

vi.mock('../../services/analytics', () => ({
  trackEvent: vi.fn(),
  initAnalytics: vi.fn(),
}));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.documentElement.classList.remove('light', 'dark');
});
afterEach(() => cleanup());

const user = {
  id: 'secondary_student',
  name: 'Student',
  email: 'secondary@example.com',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  role: 'student' as const,
  accountType: 'independent' as const,
  standardClass: 'Class 12',
  targetExam: 'JEE Main' as const,
  enrolledExams: ['JEE Main' as const],
  institutionId: 'school-test',
  schoolConnectId: 'SC12345',
};

async function boot(view: string, theme: 'dark' | 'light') {
  window.history.replaceState({}, '', `/?view=${view}`);
  localStorage.setItem('sc_theme_v2', theme);
  const { createLocalDevSession } = await import('../../services/authService');
  const { markOnboardingComplete } = await import('../../context/AppContext');
  createLocalDevSession(user);
  markOnboardingComplete(user.id);
  const App = (await import('../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  });
  await waitFor(
    () =>
      expect(
        document.querySelector(view === 'institute-profile' ? '.sip-workspace' : `.student-secondary--${view}`),
      ).toBeTruthy(),
    { timeout: 15000 },
  );
  expect(document.querySelectorAll('#core-navigation-sidebar')).toHaveLength(1);
  expect(document.documentElement.classList.contains(theme)).toBe(true);
  expect(screen.queryByTestId('view-error')).toBeNull();
}

describe('student pages without supplied templates', () => {
  for (const theme of ['dark', 'light'] as const) {
    it.each([
      ['ai-tools', /AI Tools/i],
      ['test-series', /Classroom Tests/i],
      ['doubt-chat', /Chat — messages/i],
      ['mind-maps', /Mind Map & Flashcards/i],
      ['institute-profile', /institute/i],
      ['test-result', /result|test/i],
      ['privacy', /privacy/i],
      ['tos', /terms/i],
      ['contact', /support|contact/i],
      ['refund', /refund/i],
    ])(
      `%s opens in the shared ${theme} workspace`,
      async (view, heading) => {
        await boot(view, theme);
        await waitFor(
          () =>
            expect(
              document.querySelector(view === 'mind-maps' ? '.mm-studio' : view === 'institute-profile' ? '.sip-workspace' : '.student-secondary-content')?.textContent,
            ).toMatch(heading),
          { timeout: 15000 },
        );
        expect(screen.queryByTestId('view-error')).toBeNull();
        expect(
          screen.getByRole('button', { name: 'Open navigation' }),
        ).toBeTruthy();
      },
      30000,
    );
  }
  it('keeps theme, profile and AI controls usable on the student AI page', async () => {
    await boot('ai-tools', 'dark');
    fireEvent.click(
      screen.getByRole('button', { name: 'Switch to light theme' }),
    );
    await waitFor(() =>
      expect(document.documentElement.classList.contains('light')).toBe(true),
    );
    expect(localStorage.getItem('sc_theme_v2')).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: 'Connect AI tutor' }));
    expect(
      screen
        .getByRole('button', { name: 'Connect AI tutor' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Connect AI tutor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open profile' }));
    await waitFor(() =>
      expect(document.querySelector('.sps-workspace')).toBeTruthy(),
    );
  }, 30000);
});
