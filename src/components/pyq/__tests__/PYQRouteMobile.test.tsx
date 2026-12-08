/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../context/ThemeContext';

/**
 * The PYQ ROUTE on a phone — not the component, the route.
 *
 * Why this file exists: every other PYQ phone test renders `PYQExplorer`
 * directly, so nothing noticed that `<App />` wrapped it in the DESKTOP frame
 * (`.pyq-workspace`: dark, 24px-padded, with its own hamburger). The phone
 * design was in the DOM but the screen still looked like the desktop one.
 *
 * These tests boot the real app (the same way `appBoot.test.tsx` does) and
 * assert what a student actually gets at `?view=pyq`.
 */

vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const TEST_USER = {
  id: 'user_pyq_route_1',
  name: 'Riya Nair',
  email: 'riya.pyq@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
};

let phone = true;

function installMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: /max-width/.test(query) ? phone : !phone,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
}

const bootPyq = async () => {
  const { createLocalDevSession } = await import('../../../services/authService');
  const { INITIAL_PROFILES } = await import('../../../data/mockData');
  const { markOnboardingComplete } = await import('../../../context/AppContext');
  createLocalDevSession({ ...INITIAL_PROFILES.student, ...TEST_USER });
  markOnboardingComplete(TEST_USER.id);
  const App = (await import('../../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  });
  await act(async () => {
    window.history.pushState({}, '', '/?view=pyq');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((resolve) => setTimeout(resolve, 1200));
  });
};

beforeEach(() => {
  phone = true;
  localStorage.clear();
  sessionStorage.clear();
  installMatchMedia();
});

afterEach(() => {
  cleanup();
});

describe('PYQ route on a phone', () => {
  it('shows the supplied PYQ phone design', async () => {
    await bootPyq();
    await waitFor(() => expect(document.body.textContent).toMatch(/Your PYQ progress/), { timeout: 15000 });
    expect(document.body.textContent).toMatch(/Instant PYQ & chapter search/);
    expect(document.body.textContent).toMatch(/Subjects & Papers/);
  }, 40000);

  it('does not wrap it in the desktop PYQ workspace', async () => {
    await bootPyq();
    await waitFor(() => expect(document.body.textContent).toMatch(/Your PYQ progress/), { timeout: 15000 });
    expect(document.querySelector('.pyq-workspace')).toBeNull();
    expect(document.querySelector('main.pyq-workspace')).toBeNull();
  }, 40000);

  it('keeps the phone bottom bar so the section is reachable', async () => {
    await bootPyq();
    await waitFor(() => expect(document.body.textContent).toMatch(/Your PYQ progress/), { timeout: 15000 });
    expect(document.querySelector('[data-testid="student-mobile-portal"]')).toBeTruthy();
  }, 40000);
});

describe('PYQ route on a desktop', () => {
  it('keeps the desktop workspace', async () => {
    phone = false;
    installMatchMedia();
    await bootPyq();
    await waitFor(() => expect(document.querySelector('.pyq-workspace')).toBeTruthy(), { timeout: 15000 });
    expect(document.body.textContent).not.toMatch(/Your PYQ progress/);
  }, 40000);
});
