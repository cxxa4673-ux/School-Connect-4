/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, waitFor, cleanup, act } from '@testing-library/react';

/**
 * Demo mode is OFF — this file is the guard that keeps it off.
 *
 * The site used to ship a demo it could not leave: a dev/local build reported
 * `isDemoSessionActive() === true`, the login page offered "Preview the demo
 * dashboards", and `?demo=1` (or the per-tab `sc_dev_demo` flag it set) signed
 * the visitor in as the seeded student Aarav Sharma. That is what produced the
 * "demo mode" note under the Google button and a dashboard nobody had logged
 * into.
 *
 * Every case below is one of the doors that used to let the demo back in.
 * These run in LOCAL storage mode on purpose (no Supabase env): that was the
 * single strongest trigger of demo mode, so if the demo is gone here, it is
 * gone everywhere.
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

describe('isDemoSessionActive()', () => {
  it('is false in local (no backend) mode — the old strongest trigger', async () => {
    const { isDemoSessionActive, getStorageMode } = await import('../config');
    expect(getStorageMode()).toBe('local');
    expect(isDemoSessionActive()).toBe(false);
  });

  it('is false even with the legacy sc_dev_demo flag set', async () => {
    sessionStorage.setItem('sc_dev_demo', '1');
    const { isDemoSessionActive } = await import('../config');
    expect(isDemoSessionActive()).toBe(false);
  });

  it('is false even on a ?demo=1 URL', async () => {
    window.history.replaceState({}, '', '/?demo=1');
    const { isDemoSessionActive } = await import('../config');
    expect(isDemoSessionActive()).toBe(false);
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

  it('shows the login page for ?demo=1 instead of the seeded demo dashboard', async () => {
    window.history.replaceState({}, '', '/?demo=1');
    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign in|Log in|Welcome/i), {
      timeout: 12000,
    });
    const { INITIAL_PROFILES } = await import('../../data/mockData');
    expect(document.body.textContent).not.toContain(INITIAL_PROFILES.student.name.split(' ')[0]);
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
  }, 25000);

  it('discards a stale demo session left in the browser by an older build', async () => {
    const { createLocalDevSession } = await import('../../services/authService');
    const { INITIAL_PROFILES } = await import('../../data/mockData');
    createLocalDevSession(INITIAL_PROFILES.student);
    sessionStorage.setItem('sc_dev_demo', '1');

    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign in|Log in|Welcome/i), {
      timeout: 12000,
    });
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
    expect(sessionStorage.getItem('sc_dev_demo')).toBeNull();
  }, 25000);

  it('login page no longer advertises a demo entry point', async () => {
    await bootApp();
    await waitFor(() => expect(document.body.textContent).toMatch(/Sign in|Log in|Welcome/i), {
      timeout: 12000,
    });
    expect(document.body.textContent).not.toMatch(/demo dashboards/i);
    expect(document.body.textContent).not.toMatch(/Demo mode/i);
  }, 25000);
});
