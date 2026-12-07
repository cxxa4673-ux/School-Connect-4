/**
 * @vitest-environment jsdom
 *
 * The teacher rail's open / closed contract.
 *
 * What went wrong in the deployed build: below `lg` the rail is a fixed drawer
 * with a full-screen scrim, at `lg` it is a sticky column. The hamburger in the
 * compact topbar called `setDrawerOpen(true)` at *every* width, so on a desktop
 * the drawer state only produced the scrim — a full-screen layer at z-index
 * 1990 sitting above the rail (1030) and above the page. Nothing could be
 * clicked and the close button was underneath it: "the sidebar will not close".
 *
 * These tests pin the three halves of the fix:
 *   1. a desktop toggle folds the rail to its icon column and never draws a scrim,
 *   2. a phone drawer opens *and* closes, and hands the page back untouched,
 *   3. crossing the breakpoint with the drawer open retires it instead of
 *      stranding the desk under an unclickable overlay.
 */
import React from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup, waitFor } from '@testing-library/react';

vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

/**
 * A matchMedia stand-in we can drive. jsdom has no layout engine, so the real
 * one cannot answer `(min-width: 992px)`; the shell reads exactly that query.
 */
function installMatchMedia(initialDesktop: boolean, initialPhone = false) {
  let desktop = initialDesktop;
  /**
   * Below 768px the faculty desk is the supplied phone portal (bottom bar, no
   * rail). 768–991px is still the drawer, which is what these rail tests pin,
   * so "not desktop" must NOT automatically mean "phone" any more — the two
   * breakpoints are now separate states.
   */
  let phone = initialPhone;
  const listeners = new Set<(event: { matches: boolean }) => void>();
  /**
   * Answer the query that was actually asked.
   *
   * The previous stand-in ignored its argument and returned one boolean for
   * every query, so `(max-width: 767px)` (the phone-portal switch the faculty
   * dashboard reads) reported "matches" on a desktop and the phone desk
   * replaced the desktop one. A mock that claims `media: '(min-width: 992px)'`
   * has to answer as that query would: a min-width query matches when the
   * viewport is desktop, a max-width query matches when it is not.
   */
  const matchesFor = (query: string) =>
    /max-width/.test(query) ? phone : desktop;
  const makeMql = (query: string) => ({
    get matches() {
      return matchesFor(query);
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, handler: (event: { matches: boolean }) => void) => {
      listeners.add(handler);
    },
    removeEventListener: (_: string, handler: (event: { matches: boolean }) => void) => {
      listeners.delete(handler);
    },
    addListener: (handler: (event: { matches: boolean }) => void) => listeners.add(handler),
    removeListener: (handler: (event: { matches: boolean }) => void) => listeners.delete(handler),
    dispatchEvent: () => true,
  });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => makeMql(query || '(min-width: 992px)'),
  });
  return {
    async setDesktop(next: boolean) {
      desktop = next;
      await act(async () => {
        listeners.forEach((handler) => handler({ matches: next }));
      });
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
  document.body.style.paddingRight = '';
});

const bootDesk = async ({ expectPortal = true }: { expectPortal?: boolean } = {}) => {
  const { createLocalDevSession } = await import('../../../services/authService');
  const { INITIAL_PROFILES } = await import('../../../data/mockData');
  const { markOnboardingComplete } = await import('../../../context/AppContext');
  const { ThemeProvider } = await import('../../../context/ThemeContext');

  createLocalDevSession({ ...INITIAL_PROFILES.teacher });
  markOnboardingComplete(INITIAL_PROFILES.teacher.id);

  const App = (await import('../../../App')).default;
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
        expectPortal ? document.querySelector('.gb-portal') : document.querySelector('[data-tch-mobile]'),
      ).toBeTruthy(),
    { timeout: 20000 },
  );
  await act(async () => {
    window.history.pushState({}, '', '/?view=teacher-portal');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((resolve) => setTimeout(resolve, 1200));
  });
  if (expectPortal) {
    await waitFor(() => expect(document.querySelector('.gb-portal .sidebar')).toBeTruthy());
  }
  return document.querySelector<HTMLElement>('.gb-portal')!;
};

/**
 * The dashboard carries both a phone hamburger and the desktop rail toggle in
 * the same topbar (CSS hides the irrelevant one; jsdom applies no CSS). Select
 * by the label the current width would actually offer.
 */
const railToggle = (label: RegExp = /collapse sidebar|expand sidebar/i) => {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.topbar .icon-btn'));
  const labelled = buttons.find((button) => label.test(button.getAttribute('aria-label') || ''));
  expect(labelled, `a rail control labelled ${label} must exist`).toBeTruthy();
  return labelled!;
};

describe('teacher rail — open and closed', () => {
  it('folds the rail on a desktop without ever drawing the drawer scrim', async () => {
    installMatchMedia(true);
    await bootDesk();

    expect(document.querySelector('.gb-scrim')).toBeNull();
    expect(document.querySelector('.gb-portal')!.classList.contains('sidebar-collapsed')).toBe(false);

    await act(async () => {
      fireEvent.click(railToggle());
    });

    expect(document.querySelector('.gb-portal')!.classList.contains('sidebar-collapsed')).toBe(true);
    // The bug: a desktop "open menu" click used to render this layer.
    expect(document.querySelector('.gb-scrim')).toBeNull();

    // And it opens again.
    await act(async () => {
      fireEvent.click(railToggle());
    });
    expect(document.querySelector('.gb-portal')!.classList.contains('sidebar-collapsed')).toBe(false);
    expect(document.querySelector('.gb-scrim')).toBeNull();
  }, 20000);

  it('can always be reopened from the rail itself, on a tab with no topbar', async () => {
    installMatchMedia(true);
    await bootDesk();

    // Gradebook has no topbar at all — the rail header is the only control.
    const sideButton = Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find(
      (button) => /gradebook/i.test(button.textContent || ''),
    )!;
    await act(async () => {
      fireEvent.click(sideButton);
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    // The full topbar (the dashboard's) is gone; only the CSS-hidden phone
    // strip remains in the tree, which jsdom cannot evaluate.
    expect(document.querySelector('.topbar:not(.topbar-mini)')).toBeNull();

    const railButton = () =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('#sidebar .sidebar-head .icon-btn')).find(
        (button) => /sidebar/i.test(button.getAttribute('aria-label') || ''),
      )!;
    expect(railButton(), 'the rail must carry its own open/close control').toBeTruthy();

    // Fold it from the rail…
    await act(async () => {
      fireEvent.click(railButton());
    });
    expect(document.querySelector('.gb-portal')!.classList.contains('sidebar-collapsed')).toBe(true);
    expect(railButton().getAttribute('aria-label')).toMatch(/expand sidebar/i);

    // …and open it again from the same button, with no topbar in sight. This is
    // the control that used to be hidden while collapsed, which left an 84px
    // stub and no way back on every tab except the dashboard.
    await act(async () => {
      fireEvent.click(railButton());
    });
    expect(document.querySelector('.gb-portal')!.classList.contains('sidebar-collapsed')).toBe(false);
  }, 20000);

  it('navigates from Chat back to a tab without a locked-screen banner', async () => {
    installMatchMedia(true);
    await bootDesk();

    const rail = (label: RegExp) =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('.side-link')).find((button) =>
        label.test((button.textContent || '').replace(/\s+/g, ' ').trim()),
      )!;

    fireEvent.click(rail(/^chat/i));
    await waitFor(() => expect(document.querySelector('[data-embedded-view="doubt-chat"]')).toBeTruthy(), { timeout: 15000 });
    expect(document.querySelector('[data-blocked-view]')).toBeNull();

    fireEvent.click(rail(/^gradebook/i));

    // The regression: leaving an embedded view asked the router for the
    // STUDENT dashboard, which a teacher may not open, so the desk answered
    // with "dashboard is a screen for… it stayed locked for your teacher".
    expect(document.querySelector('[data-blocked-view]')).toBeNull();
    await waitFor(() => expect(document.querySelector('.page-head h1')?.textContent).toMatch(/the gradebook/i), { timeout: 15000 });
    expect(rail(/^gradebook/i).getAttribute('aria-current')).toBe('page');
  }, 30000);

  it('opens and closes the phone drawer, leaving the page exactly as it was', async () => {
    installMatchMedia(false);
    await bootDesk();

    const sidebar = document.querySelector<HTMLElement>('.gb-portal .sidebar')!;
    const bodyOverflow = document.body.style.overflow;

    expect(sidebar.classList.contains('is-open')).toBe(false);
    expect(document.querySelector('.gb-scrim')).toBeNull();

    await act(async () => {
      fireEvent.click(railToggle(/open menu/i));
    });

    expect(sidebar.classList.contains('is-open')).toBe(true);
    expect(document.querySelector('.gb-scrim')).toBeTruthy();
    // The page behind a drawer must not scroll under the thumb.
    expect(document.body.style.overflow).toBe('hidden');

    // The rail's own close button — the control the report said did nothing.
    const close = screen.getByRole('button', { name: /close menu/i });
    await act(async () => {
      fireEvent.click(close);
    });

    expect(sidebar.classList.contains('is-open')).toBe(false);
    expect(document.querySelector('.gb-scrim')).toBeNull();
    expect(document.body.style.overflow).toBe(bodyOverflow);
  });

  it('retires an open drawer when the window grows past the breakpoint', async () => {
    const media = installMatchMedia(false);
    await bootDesk();

    await act(async () => {
      fireEvent.click(railToggle(/open menu/i));
    });
    expect(document.querySelector('.gb-scrim')).toBeTruthy();

    await media.setDesktop(true);

    // The regression: the scrim used to survive the resize and swallow every
    // click on the desk while sitting above the rail itself.
    await waitFor(() => expect(document.querySelector('.gb-scrim')).toBeNull());
    expect(document.querySelector<HTMLElement>('.gb-portal .sidebar')!.classList.contains('is-open')).toBe(
      false,
    );
    expect(document.body.style.overflow).toBe('');

    // The desk is usable again: the toggle folds the rail.
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /collapse sidebar/i })[0]);
    });
    expect(document.querySelector('.gb-portal')!.classList.contains('sidebar-collapsed')).toBe(true);
  });

  /**
   * Below 768px the desk is the SUPPLIED PHONE DESIGN (bottom bar + top bar),
   * not the rail in a drawer. The drawer tests above keep the 768–991px
   * tablet contract; this one pins the phone one, so a future change cannot
   * quietly bring the drawer back on a phone.
   */
  it('renders the supplied phone desk below 768px instead of the rail', async () => {
    installMatchMedia(false, true);
    await bootDesk({ expectPortal: false });

    expect(document.querySelector('[data-tch-mobile]')).toBeTruthy();
    expect(document.querySelector('.gb-portal')).toBeNull();
    expect(document.querySelector('.gb-scrim')).toBeNull();
    expect(document.querySelector('nav[aria-label="Faculty"]')).toBeTruthy();
  }, 20000);

  /**
   * A shared screen the desk hosts (here: the School library) keeps the phone
   * frame. Without the dedicated branch the phone portal stood aside for
   * embedded content and the click painted the desktop desk on a phone.
   */
  it('keeps the phone frame around a shared screen opened from the desk', async () => {
    installMatchMedia(false, true);
    await bootDesk({ expectPortal: false });

    await act(async () => {
      window.history.pushState({}, '', '/?view=ncert');
      window.dispatchEvent(new PopStateEvent('popstate'));
      await new Promise((resolve) => setTimeout(resolve, 800));
    });

    const frame = document.querySelector('[data-tch-mobile]');
    expect(frame).toBeTruthy();
    expect(frame!.textContent).toMatch(/School library/i);
    expect(document.querySelector('.gb-portal')).toBeNull();
  }, 30000);
});
