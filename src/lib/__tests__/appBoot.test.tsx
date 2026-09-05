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
 * actually mounts in a browser-like environment with the real providers, that the
 * demo session unlocks the shell, and that every newly added view is reachable at
 * its `?view=` URL and renders something other than the error boundary. The app
 * shipped once with a broken App.tsx that type-checked fine — that is exactly the
 * class of bug this catches.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

// Force local/demo mode regardless of the developer's .env: with a Supabase URL
// present the app spends the whole test waiting on network calls that cannot
// succeed in a sandbox, and the point (does the UI mount?) gets lost.
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const go = (view: string) => {
  window.history.replaceState({}, '', `/?view=${view}`);
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  // The demo profile is only allowed to sign itself in when demo mode was asked
  // for; without this flag the app correctly discards it as a stale session.
  sessionStorage.setItem('sc_dev_demo', '1');
  go('dashboard');
});

afterEach(() => {
  cleanup();
});

const boot = async () => {
  const { createLocalDevSession } = await import('../../services/authService');
  const { INITIAL_PROFILES } = await import('../../data/mockData');
  createLocalDevSession(INITIAL_PROFILES.student);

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

describe('App boot (demo session, real providers)', () => {
  it('mounts and shows the signed-in shell instead of the login screen', async () => {
    await boot();
    await waitFor(
      async () => {
        const { INITIAL_PROFILES } = await import('../../data/mockData');
        expect(document.body.textContent).toContain(INITIAL_PROFILES.student.name.split(' ')[0]);
      },
      { timeout: 12000 }
    );
    expect(document.body.textContent).not.toMatch(/Something went wrong/i);
    expectRealContent();
  });

  const views: { view: string; expect: RegExp }[] = [
    { view: 'revise', expect: /Interactive Flashcards/i },
    { view: 'bookmarks', expect: /Bookmark Queue/i },
    { view: 'mind-maps', expect: /Mind Maps/i },
    { view: 'analytics', expect: /Study Analytics|Heatmap Calendar/i },
    { view: 'friends', expect: /Friends/i },
    { view: 'study-groups', expect: /Groups you can actually run/i },
    { view: 'forum', expect: /Ask once, answered forever/i },
    { view: 'doubt-chat', expect: /Doubt|Chat/i },
    { view: 'study', expect: /Study Hub|Study/i },
  ];

  views.forEach(({ view, expect: pattern }) => {
    it(`renders ?view=${view}`, async () => {
      go(view);
      await boot();
      await waitFor(() => expect(document.body.textContent).toMatch(pattern), { timeout: 12000 });
      expect(document.body.textContent).not.toMatch(/Something went wrong/i);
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
  }, 25000);
});
