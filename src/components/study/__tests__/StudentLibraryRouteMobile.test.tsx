/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../context/ThemeContext';

/**
 * The LIBRARY route on a phone — the route, not the component.
 *
 * `?view=ncert` used to hand a phone the desktop hub (`StudentLibrary`'s
 * `.sl-workspace`: 248px sidebar, six-column book grid). The supplied phone
 * designs for NCERT books and the School Library shelf sat *behind* that desktop
 * page, so the Library tab looked like the laptop layout on a 390px screen —
 * the same bug the PYQ route had, found by booting the real app.
 *
 * These tests boot the real `<App />` and pin: the hub is the phone screen, the
 * NCERT design opens from it, and the desktop hub is untouched.
 */

vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const TEST_USER = {
  id: 'user_library_route_1',
  name: 'Riya Nair',
  email: 'riya.library@example.com',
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

const bootLibrary = async () => {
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
    window.history.pushState({}, '', '/?view=ncert');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((resolve) => setTimeout(resolve, 900));
  });
  // The route is lazy: wait for the screen, not just for *any* text. Each width
  // has its own marker (phone hub vs. the desktop `.sl-workspace`).
  await waitFor(
    () => {
      const text = document.body.textContent || '';
      expect(phone ? text.includes('Your library') : Boolean(document.querySelector('.sl-workspace'))).toBe(true);
    },
    { timeout: 20000 },
  );
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  phone = true;
  installMatchMedia();
  window.history.replaceState({}, '', '/');
});

afterEach(cleanup);

describe('Library route on a phone', () => {
  it('opens the phone hub instead of the desktop Library workspace', async () => {
    await bootLibrary();
    await waitFor(() => expect(document.querySelector('.sl-workspace')).toBeNull(), { timeout: 20000 });
    expect(document.querySelector('[data-testid="student-mobile-portal"]')).toBeTruthy();
    expect(document.body.textContent).not.toContain('This screen could not open');
    expect(document.body.textContent).toContain('Your library');
    expect(document.body.textContent).toContain('NCERT Books');
    expect(document.body.textContent).toContain('School Library');
    expect(document.body.textContent).toContain('Reference Books');
  }, 60000);

  it('opens the supplied NCERT phone design from the hub', async () => {
    await bootLibrary();
    const tile = await waitFor(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const found = buttons.find((button) => /NCERT Books/.test(button.textContent || ''));
      expect(found).toBeTruthy();
      return found!;
    }, { timeout: 20000 });
    await act(async () => {
      fireEvent.click(tile);
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    await waitFor(
      () => expect(document.body.textContent).toContain('NCERT & Library'),
      { timeout: 20000 },
    );
    expect(document.querySelector('.sl-workspace')).toBeNull();
    // The design's own controls, not a desktop table.
    expect(document.body.textContent).toContain('NCERT books');
  }, 60000);

  it('leaves the desktop hub alone above 768px', async () => {
    phone = false;
    installMatchMedia();
    await bootLibrary();
    await waitFor(() => expect(document.querySelector('.sl-workspace')).toBeTruthy(), { timeout: 20000 });
    expect(document.body.textContent).not.toContain('Your library');
  }, 60000);
});
