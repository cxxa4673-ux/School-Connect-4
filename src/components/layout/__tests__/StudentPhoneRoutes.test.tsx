/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../../../context/ThemeContext';

/**
 * Every student route, on a phone, in one boot.
 *
 * This file exists because the bugs it guards were invisible from the component
 * side: `PYQMobile`, the NCERT phone design and `ClassroomTestsMobile` all
 * rendered, but `<App />` (or the screen around them) put a DESKTOP frame on top
 * at every width — so a phone student saw the laptop page, and the phone design
 * looked like it had never shipped.
 *
 * The rule this pins: below 768px no student route may end on the error card,
 * and each route must show *something* — the phone frame or the route's own
 * content. It is a smoke test, not a design review; the per-screen suites assert
 * the details.
 */

vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const TEST_USER = {
  id: 'user_phone_routes_1',
  name: 'Riya Nair',
  email: 'riya.routes@example.com',
  role: 'student' as const,
  accountType: 'independent' as const,
};

/** Routes a student may open, each with a run of text that screen really draws. */
const ROUTES: Array<[string, RegExp]> = [
  ['dashboard', /Dashboard|Aaj ka|Good (morning|afternoon|evening)/i],
  ['pyq', /Instant PYQ & chapter search|PYQ Bank/],
  ['ncert', /Your library|NCERT & Library/],
  ['test-series', /Classroom Tests|Mock tests & series|Test series/],
  ['study', /Study|Library|Material/i],
  ['revise', /Revise|Revision/i],
  ['bookmarks', /Bookmark/i],
  ['analytics', /Analytics|Readiness/i],
  ['friends', /Friend/i],
  ['forum', /Forum|Discussion/i],
  ['study-groups', /Study group/i],
  ['ai-tools', /AI|Tutor|Mentor/i],
  ['history', /Test history|history/i],
  ['daily-goals', /Goal|Target/i],
  ['book-store', /Store|Book/i],
  ['institutes', /Institute/i],
  ['mind-maps', /Mind map|Flashcard/i],
];

/**
 * Desktop-only shells. If one of these is on screen below 768px, the route is
 * drawing its laptop layout: `.th-page` is the shared student desktop page,
 * `.bs-shell` the store's wallet sidebar, `.sl-workspace` the library hub.
 */
const DESKTOP_SHELLS = ['.th-page', '.bs-shell', '.sl-workspace'];

/** Any of these means a supplied phone design really mounted. */
const PHONE_SURFACES = [
  '[data-testid="student-mobile-portal"]',
  '[data-testid="student-mobile-secondary"]',
  '.smp-frame',
];

function installMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: /max-width/.test(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  installMatchMedia();
});

afterEach(cleanup);

describe('every student route on a phone', () => {
  it('renders each route without the error card, with the phone frame', async () => {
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

    const failures: string[] = [];

    for (const [view, expected] of ROUTES) {
      await act(async () => {
        window.history.pushState({}, '', `/?view=${view}`);
        window.dispatchEvent(new PopStateEvent('popstate'));
        await new Promise((resolve) => setTimeout(resolve, 700));
      });

      // Routes are lazy chunks: wait until THIS route's own content is on
      // screen (a fixed sleep was shorter than PYQ's chunk and produced a false
      // "no phone surface").
      await waitFor(
        () => expect(document.body.textContent || '').toMatch(expected),
        { timeout: 15000 },
      ).catch(() => undefined);

      const text = document.body.textContent || '';
      if (text.includes('This screen could not open')) {
        failures.push(`${view}: error card → ${text.slice(text.indexOf('This screen could not open'), text.indexOf('This screen could not open') + 220)}`);
        continue;
      }
      if (!expected.test(text)) {
        failures.push(`${view}: expected /${expected.source}/ in the screen`);
      }
      // It is not enough that the screen *rendered*: a phone design can be
      // mounted inside a desktop frame and look like no design at all (that is
      // exactly how PYQ, Library, Book Store and the three community tabs went
      // wrong). Require a phone surface and forbid the laptop shells.
      const phones = PHONE_SURFACES.map((sel) => document.querySelectorAll(sel).length)
        .reduce((a, b) => a + b, 0);
      if (phones === 0) failures.push(`${view}: no phone surface on a 390px screen`);
      for (const shell of DESKTOP_SHELLS) {
        if (document.querySelector(shell)) failures.push(`${view}: desktop ${shell} shell on a phone`);
      }
      if (view === 'pyq' && document.querySelector('.pyq-workspace')) {
        failures.push(`${view}: desktop .pyq-workspace frame on a phone`);
      }
      // Exactly one bottom bar. A screen that draws its own portal nested inside
      // `StudentSecondaryPage` used to stack two bars on top of each other.
      const navBars = document.querySelectorAll('.smp-nav').length;
      if (navBars > 1) failures.push(`${view}: ${navBars} bottom bars stacked`);
    }

    expect(failures).toEqual([]);
  }, 240000);
});
