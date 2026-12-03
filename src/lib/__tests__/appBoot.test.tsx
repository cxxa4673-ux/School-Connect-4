/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { ThemeProvider } from '../../context/ThemeContext';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup, act } from '@testing-library/react';

/**
 * Whole-app boot test.
 *
 * The point of this file is the thing no unit test can prove: that `<App />`
 * actually mounts in a browser-like environment with the real providers, that a
 * signed-in session unlocks the shell, and that every newly added view is
 * reachable at its `?view=` URL and renders something other than the error
 * boundary. The app shipped once with a broken App.tsx that type-checked fine —
 * that is exactly the class of bug this catches.
 *
 * It boots a REAL account (demo mode was removed: there is no `?demo=1`
 * auto-login and the seeded demo profile is discarded on mount).
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

// Force local (no-backend) mode regardless of the developer's .env: with a Supabase URL
// present the app spends the whole test waiting on network calls that cannot
// succeed in a sandbox, and the point (does the UI mount?) gets lost.
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const go = (view: string) => {
  window.history.replaceState({}, '', `/?view=${view}`);
};

/** A genuine (non-seeded) account, the only kind that can hold a session now. */
const TEST_USER = {
  id: 'user_boot_test_1',
  name: 'Riya Nair',
  email: 'riya.boot@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  go('dashboard');
});

afterEach(() => {
  cleanup();
});

const boot = async () => {
  const { createLocalDevSession } = await import('../../services/authService');
  const { INITIAL_PROFILES } = await import('../../data/mockData');
  const { markOnboardingComplete } = await import('../../context/AppContext');
  createLocalDevSession({ ...INITIAL_PROFILES.student, ...TEST_USER });
  markOnboardingComplete(TEST_USER.id);

  const App = (await import('../../App')).default;
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    );
  });
  return utils;
};

/** The shell must be more than a skeleton: enough rendered text to be a page. */
const expectRealContent = () => {
  expect((document.body.textContent || '').trim().length).toBeGreaterThan(200);
};

describe('App boot (real session, real providers)', () => {
  it('mounts and shows the signed-in shell instead of the login screen', async () => {
    await boot();
    await waitFor(
      () => {
        expect(document.body.textContent).toContain(TEST_USER.name.split(' ')[0]);
      },
      { timeout: 12000 }
    );
    expect(document.body.textContent).not.toMatch(/Something went wrong/i);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Open AI Mentor' })).toBeTruthy());
    expect(document.querySelectorAll('#core-navigation-sidebar')).toHaveLength(1);
    expectRealContent();
  }, 25000);

  const views: { view: string; expect: RegExp }[] = [
    { view: 'pyq', expect: /PYQ|Questions/i },
    { view: 'book-store', expect: /Book Store|Books/i },
    { view: 'institutes', expect: /Institute|School/i },
    { view: 'history', expect: /History|Tests/i },
    { view: 'revise', expect: /Formula Sheets|Weak Topics/i },
    { view: 'bookmarks', expect: /Bookmark Questions/i },
    { view: 'mind-maps', expect: /Mind Map & Flashcards/i },
    { view: 'analytics', expect: /Analytics & Readiness/i },
    { view: 'friends', expect: /Connect with classmates and study partners/i },
    { view: 'study-groups', expect: /Join or create study groups with peers/i },
    { view: 'forum', expect: /Ask doubts and discuss with the community/i },
    { view: 'doubt-chat', expect: /Doubt|Chat/i },
    { view: 'study', expect: /Study Hub|Study/i },
  ];

  views.forEach(({ view, expect: pattern }) => {
    it(`renders ?view=${view}`, async () => {
      go(view);
      await boot();
      await waitFor(() => expect(document.body.textContent).toMatch(pattern), { timeout: 12000 });
      expect(document.body.textContent).not.toMatch(/Something went wrong/i);
      if (view === 'doubt-chat') expect(screen.queryByRole('button', { name: 'Open AI Mentor' })).toBeNull();
      else await waitFor(() => expect(screen.getByRole('button', { name: 'Open AI Mentor' })).toBeTruthy());
    }, 25000);
  });

  it('shows the login screen when there is no session', async () => {
    localStorage.clear();
    const App = (await import('../../App')).default;
    await act(async () => {
      render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    );
    });
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign in|Log in|Welcome/i), { timeout: 12000 });
    expect(document.body.textContent).not.toMatch(/Bookmark Queue/i);

    // The footer under the sign-in card carries ALL FOUR legal pages, each in a
    // new tab (the sidebar lists the same four, so the two must not drift).
    const legalLinks = ['tos', 'privacy', 'contact', 'refund'].map((view) =>
      document.querySelector(`a[href="?view=${view}"]`)
    );
    legalLinks.forEach((link, i) => {
      expect(link, `sign-in footer is missing the ?view=${['tos', 'privacy', 'contact', 'refund'][i]} link`).toBeTruthy();
      expect(link?.getAttribute('target')).toBe('_blank');
    });
  }, 25000);
  // Four public legal pages, reachable without an account (the sign-in screen
  // links to all of them). `contact` and `refund` were added 2026-10-02.
  it.each([
    ['privacy', 'Privacy Policy'],
    ['tos', 'Terms and Conditions'],
    ['contact', 'Contact Us and Support'],
    ['refund', 'Refund and Cancellation Policy'],
  ])('opens public %s without authentication', async (view, title) => {
    go(view);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await waitFor(() => expect(screen.getByRole('heading', {name:title})).toBeTruthy(), {timeout:12000});
    expect(screen.getByRole('button', {name:'Back to sign in'})).toBeTruthy();
    expect(document.querySelector('time')?.getAttribute('datetime')).toBe('2026-10-02');
  }, 25000);

});
