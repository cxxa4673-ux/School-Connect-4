/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, waitFor, cleanup, act } from '@testing-library/react';

/**
 * Nobody gets signed in without signing in.
 *
 * The site used to ship a demo it could not leave: a dev/local build reported
 * `isDemoSessionActive() === true`, the login page offered "Preview the demo
 * dashboards", and `?demo=1` (or the per-tab `sc_dev_demo` flag it set) signed
 * the visitor in as a seeded student. That produced the "demo mode" note under
 * the Google button and a dashboard nobody had logged into.
 *
 * The demo layer and the seed data are both deleted. What remains is this
 * guard: every door that used to let an unauthenticated visitor into the shell
 * must land on the login page instead. These run in LOCAL storage mode on
 * purpose (no Supabase env) — that was the single strongest trigger of demo
 * mode, so if it is gone here, it is gone everywhere.
 */

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
});

describe('the demo switch no longer exists', () => {
  it('config exports no demo-session check to flip back on', async () => {
    const config = await import('../config');
    expect(config.getStorageMode()).toBe('local');
    expect(config).not.toHaveProperty('isDemoSessionActive');
    expect(config).not.toHaveProperty('canSwitchRoles');
  });
});

describe('clearDemoArtifacts()', () => {
  it('drops the legacy flag and strips ?demo from the URL', async () => {
    sessionStorage.setItem('sc_dev_demo', '1');
    window.history.replaceState({}, '', '/?demo=1&view=revise');
    const { clearDemoArtifacts } = await import('../config');
    clearDemoArtifacts();
    expect(sessionStorage.getItem('sc_dev_demo')).toBeNull();
    expect(window.location.search).not.toContain('demo');
    // Unrelated query params survive — this must not break deep links.
    expect(window.location.search).toContain('view=revise');
  });
});

describe('the app never auto-logs anyone in', () => {
  const bootApp = async () => {
    const { ThemeProvider } = await import('../../context/ThemeContext');
    const App = (await import('../../App')).default;
    await act(async () => {
      render(
        <ThemeProvider>
          <App />
        </ThemeProvider>
      );
    });
  };

  const expectLoginPage = async () => {
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign in|Log in|Welcome/i), {
      timeout: 12000,
    });
  };

  it('shows the login page for ?demo=1 instead of a dashboard', async () => {
    window.history.replaceState({}, '', '/?demo=1');
    await bootApp();
    await expectLoginPage();
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
  }, 25000);

  it('shows the login page even with the legacy sc_dev_demo flag set', async () => {
    sessionStorage.setItem('sc_dev_demo', '1');
    await bootApp();
    await expectLoginPage();
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
    // The flag left behind by an older build is scrubbed on mount.
    expect(sessionStorage.getItem('sc_dev_demo')).toBeNull();
  }, 25000);

  it('a deep link to a protected view still lands on the login page', async () => {
    window.history.replaceState({}, '', '/?view=revise');
    await bootApp();
    await expectLoginPage();
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
  }, 25000);

  it('login page no longer advertises a demo entry point', async () => {
    await bootApp();
    await expectLoginPage();
    expect(document.body.textContent).not.toMatch(/demo dashboards/i);
    expect(document.body.textContent).not.toMatch(/Demo mode/i);
    expect(document.body.textContent).not.toMatch(/sample|showcase/i);
  }, 25000);
});
