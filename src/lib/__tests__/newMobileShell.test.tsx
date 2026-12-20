/** @vitest-environment jsdom */
/**
 * The unified mobile shell owns every viewport below 768px.
 *
 * The regression this pins: the phone used to render the React desktop tree
 * plus a stack of per-role mobile headers and a bottom bar. The design hand-off
 * replaces all of that with one full-screen `/mobile-app.html` frame, so a
 * phone must render the shell and NOTHING else — and a desktop must render the
 * normal app with no trace of the shell.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, waitFor, screen } from '@testing-library/react';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, completeOnboarding, signupConfirmed } from './sweepUtils';

const MOBILE_QUERY = '(max-width:767px)';

/** A matchMedia that answers by width, so every media query the app asks is honest. */
function installMatchMedia(width: number) {
  const listeners = new Set<() => void>();
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => {
      const max = /max-width:\s*(\d+)px/.exec(query);
      const min = /min-width:\s*(\d+)px/.exec(query);
      let matches = true;
      if (max) matches = width <= Number(max[1]);
      else if (min) matches = width >= Number(min[1]);
      return {
        get matches() {
          return matches;
        },
        media: query,
        onchange: null,
        addEventListener: (_: string, handler: () => void) => listeners.add(handler),
        removeEventListener: (_: string, handler: () => void) => listeners.delete(handler),
        addListener: (handler: () => void) => listeners.add(handler),
        removeListener: (handler: () => void) => listeners.delete(handler),
        dispatchEvent: () => true,
      };
    },
  });
  return async (next: number) => {
    width = next;
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: next });
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      listeners.forEach((handler) => handler());
    });
  };
}

const shell = () => document.querySelector('[data-new-mobile-shell="true"]');

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('NewMobileShell', () => {
  it('renders the mobile app frame on a phone and no legacy mobile chrome', async () => {
    installMatchMedia(390);
    await signupConfirmed('student', 'shell.mobile@example.com', 'Shell Student');
    await boot();
    await completeOnboarding('student');

    await waitFor(() => expect(shell()).toBeTruthy(), { timeout: 20000 });
    const frame = shell()!.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe('/mobile-app.html');

    // Nothing from the old mobile design may survive next to the frame.
    expect(document.getElementById('mobile-bottom-navigation-bar')).toBeNull();
    expect(document.querySelector('.sc-mob-stu-header')).toBeNull();
    expect(document.querySelector('#core-navigation-sidebar')).toBeNull();
  }, 120000);

  it('renders the desktop app (and not the shell) at 1200px', async () => {
    installMatchMedia(1200);
    await signupConfirmed('student', 'shell.desktop@example.com', 'Desk Student');
    await boot();
    await completeOnboarding('student');

    await waitFor(() => expect(document.body.textContent).toMatch(/Welcome back|Dashboard|Daily/i), {
      timeout: 20000,
    });
    expect(shell()).toBeNull();
  }, 120000);

  it('hands the phone over to the shell when the window narrows', async () => {
    const setWidth = installMatchMedia(1200);
    await signupConfirmed('student', 'shell.resize@example.com', 'Resize Student');
    await boot();
    await completeOnboarding('student');
    await waitFor(() => expect(shell()).toBeNull(), { timeout: 20000 });

    await setWidth(390);
    await waitFor(() => expect(shell()).toBeTruthy(), { timeout: 5000 });

    await setWidth(1200);
    await waitFor(() => expect(shell()).toBeNull(), { timeout: 5000 });
    expect(screen.queryByText(/Something went wrong/i)).toBeNull();
  }, 120000);
});

describe('NewMobileShell host bridge', () => {
  it('strips markup from the fields the frame interpolates and posts only to its own origin', async () => {
    installMatchMedia(390);
    const postMessage = vi.fn();
    Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
      configurable: true,
      get: () => ({ postMessage }),
    });

    const { default: Shell } = await import('../../components/mobile/NewMobileShell');
    const { render, fireEvent } = await import('@testing-library/react');
    const view = render(
      <Shell role="student" userName={'<img src=x onerror="alert(1)">Aarav & Co'} schoolConnectId="SC-<1>" />,
    );
    const frame = view.container.querySelector('iframe')!;
    await act(async () => {
      fireEvent.load(frame);
    });

    expect(postMessage).toHaveBeenCalled();
    const [payload, targetOrigin] = postMessage.mock.calls[postMessage.mock.calls.length - 1];
    expect(payload.type).toBe('SC_HOST_SYNC');
    expect(payload.name).toBe('img src=x onerror=alert(1)Aarav  Co');
    expect(payload.scId).toBe('SC-1');
    expect(JSON.stringify(payload)).not.toMatch(/[<>]/);
    expect(targetOrigin).toBe(window.location.origin);
  });
});
