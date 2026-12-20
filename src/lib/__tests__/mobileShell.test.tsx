/**
 * @vitest-environment jsdom
 *
 * The mobile viewport switch: below 768px the app must render ONE thing — the
 * new mobile shell document (`/mobile-app.html`) inside `NewMobileShell` — and
 * the legacy mobile React kit must not paint at all. Above 768px the shell must
 * render nothing so the untouched desktop app is the only thing on screen.
 */
import React from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const appState = {
  currentView: 'dashboard' as string,
  setCurrentView: vi.fn(),
  currentUser: { role: 'student', name: 'Aarav Sharma', schoolConnectId: 'SC-STU-4829' } as
    | { role: string; name: string; schoolConnectId: string }
    | null,
  platformAdmin: false,
  isAuthenticated: true,
  needsOnboarding: false,
};

vi.mock('../../context/AppContext', () => ({
  useApp: () => appState,
  AppProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { NewMobileShell, toShellRole } from '../../components/mobile/NewMobileShell';

const realMatchMedia = window.matchMedia;

function setMobileViewport(isMobile: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: isMobile && query.includes('max-width: 767px'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

describe('mobile viewport switch', () => {
  beforeEach(() => {
    appState.setCurrentView = vi.fn();
    appState.currentUser = { role: 'student', name: 'Aarav Sharma', schoolConnectId: 'SC-STU-4829' };
  });

  afterEach(() => {
    cleanup();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: realMatchMedia,
    });
  });

  it('renders the shell document below 768px', async () => {
    setMobileViewport(true);
    const { container } = render(<NewMobileShell />);
    await waitFor(() => expect(container.querySelector('iframe')).toBeTruthy());
    const frame = container.querySelector('iframe') as HTMLIFrameElement;
    expect(frame.getAttribute('src')).toBe('/mobile-app.html');
    expect(frame.getAttribute('title')).toBe('School-Connect Mobile');
    expect(container.querySelector('[data-new-mobile-shell="true"]')).toBeTruthy();
  });

  it('renders nothing at or above 768px (desktop stays untouched)', () => {
    setMobileViewport(false);
    const { container } = render(<NewMobileShell />);
    expect(container.firstChild).toBeNull();
  });

  it('mirrors the router when the shell reports a new screen', async () => {
    setMobileViewport(true);
    const { container } = render(<NewMobileShell />);
    const frame = container.querySelector('iframe') as HTMLIFrameElement;
    // jsdom does not give a usable contentWindow for a stub src; the bridge only
    // trusts messages whose `source` is that window, so fake it.
    const fakeWindow = { postMessage: vi.fn() } as unknown as Window;
    Object.defineProperty(frame, 'contentWindow', { configurable: true, value: fakeWindow });

    window.dispatchEvent(
      new MessageEvent('message', { data: { type: 'SC_VIEW_CHANGE', view: 'pyq' }, source: fakeWindow })
    );

    await waitFor(() => expect(appState.setCurrentView).toHaveBeenCalledWith('pyq'));
  });

  it('ignores shell views the app does not have', async () => {
    setMobileViewport(true);
    const { container } = render(<NewMobileShell />);
    const frame = container.querySelector('iframe') as HTMLIFrameElement;
    const fakeWindow = { postMessage: vi.fn() } as unknown as Window;
    Object.defineProperty(frame, 'contentWindow', { configurable: true, value: fakeWindow });

    window.dispatchEvent(
      new MessageEvent('message', { data: { type: 'SC_VIEW_CHANGE', view: 'made-up-screen' }, source: fakeWindow })
    );

    expect(appState.setCurrentView).not.toHaveBeenCalled();
  });
});

describe('toShellRole', () => {
  it('maps the data-level roles to the shell vocabulary', () => {
    expect(toShellRole('student')).toBe('student');
    expect(toShellRole('teacher')).toBe('teacher');
    expect(toShellRole('parent')).toBe('parent');
    expect(toShellRole('institution_admin')).toBe('institution');
    expect(toShellRole(undefined)).toBe('student');
    // A platform admin always lands on the admin console, whatever the row says.
    expect(toShellRole('student', true)).toBe('admin');
  });
});
