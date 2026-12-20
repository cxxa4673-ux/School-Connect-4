/**
 * @vitest-environment jsdom
 *
 * The phone surface, end to end: the REAL `<App/>` (AppProvider + routing +
 * local auth), not `NewMobileShell` in isolation.
 *
 * The failure this pins is the one that matters on a device: below 768px the
 * app must mount `public/mobile-app.html` and nothing else. A single leaked
 * desktop pane or legacy mobile bar on a phone is the "mobile looks nothing
 * like the design" bug, and it cannot be caught by rendering the shell alone.
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const PHONE_QUERY = '(max-width: 767px)';

/** jsdom has no layout engine, so we answer the one query the switch reads. */
function installViewport(isPhone: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query === PHONE_QUERY ? isPhone : !isPhone,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    }),
  });
}

/** Things only the desktop tree or the deleted mobile kit could paint. */
function legacyChrome() {
  return {
    portal: document.querySelector('.gb-portal'),
    scrim: document.querySelector('.gb-scrim'),
    oldBar: document.querySelector('#mobile-bottom-navigation-bar'),
    oldShell: document.querySelector('.sc-mobile-shell, [data-mobile-shell]'),
  };
}

const flush = async (ms = 1200) => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
};

const renderApp = async () => {
  const { ThemeProvider } = await import('../../context/ThemeContext');
  const App = (await import('../../App')).default;
  await act(async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>,
    );
  });
  await flush();
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, '', '/');
  document.body.innerHTML = '';
});

describe('phone viewport — the shell is the mobile product', () => {
  it('mounts /mobile-app.html for a signed-in account and paints no other chrome', async () => {
    installViewport(true);
    const { createLocalDevSession } = await import('../../services/authService');
    const { INITIAL_PROFILES } = await import('../../data/mockData');
    const { markOnboardingComplete } = await import('../../context/AppContext');
    createLocalDevSession({ ...INITIAL_PROFILES.teacher });
    markOnboardingComplete(INITIAL_PROFILES.teacher.id);

    await renderApp();
    await flush(1500);

    const shell = document.querySelector('[data-new-mobile-shell]');
    expect(shell, 'the mobile shell must be mounted below 768px').toBeTruthy();
    const iframe = shell!.querySelector('iframe');
    expect(iframe?.getAttribute('src'), 'and it must point at the design document').toBe(
      '/mobile-app.html',
    );

    const leaked = legacyChrome();
    expect(leaked.portal, 'no desktop pane on a phone').toBeNull();
    expect(leaked.scrim).toBeNull();
    expect(leaked.oldBar, 'the deleted legacy bottom bar must never come back').toBeNull();
    expect(leaked.oldShell).toBeNull();
  }, 60000);

  it('mounts it right after the in-app demo login the dev panel uses', async () => {
    installViewport(true);
    await renderApp();

    // Exactly what the login page's "Preview Student" button calls.
    const previewStudent = Array.from(document.querySelectorAll('button')).find((button) =>
      /Preview Student/i.test(button.textContent || ''),
    );
    expect(previewStudent, 'the dev preview panel offers a student login').toBeTruthy();

    await act(async () => {
      previewStudent!.click();
      await new Promise((resolve) => setTimeout(resolve, 1500));
    });

    expect(document.querySelector('[data-new-mobile-shell]')).toBeTruthy();
    expect(legacyChrome().oldBar).toBeNull();
  }, 60000);

  it('never renders the shell to a signed-out visitor (login owns that screen)', async () => {
    installViewport(true);
    await renderApp();
    await flush(800);

    expect(document.querySelector('[data-new-mobile-shell]')).toBeNull();
    // The sign-in surface is reachable, i.e. we did not blank the page either.
    expect(document.body.textContent || '').toMatch(/sign in|hello again|email/i);
  }, 60000);

  it('renders no shell at desktop width', async () => {
    installViewport(false);
    const { createLocalDevSession } = await import('../../services/authService');
    const { INITIAL_PROFILES } = await import('../../data/mockData');
    const { markOnboardingComplete } = await import('../../context/AppContext');
    createLocalDevSession({ ...INITIAL_PROFILES.teacher });
    markOnboardingComplete(INITIAL_PROFILES.teacher.id);

    await renderApp();
    await flush(1500);

    expect(document.querySelector('[data-new-mobile-shell]')).toBeNull();
    expect(document.querySelector('.gb-portal'), 'desktop keeps its own tree').toBeTruthy();
  }, 60000);
});
