/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GoogleLoginDoctor } from '../../components/auth/GoogleLoginDoctor';
import { clearGoogleLoginCheckCache, clearRememberedBrokenRoute } from '../googleLoginCheck';
import type { GoogleLoginCheckReport } from '../googleCheckTypes';

/**
 * The on-screen half of the doctor.
 *
 * Its job is to turn "Access blocked: This app's request is invalid" — an error
 * Google shows on its OWN page, where this app cannot help at all — into a
 * concrete, copy-pasteable fix on the login screen, and to stay invisible when
 * nothing is wrong.
 */

const report = (overrides: Partial<GoogleLoginCheckReport> = {}): GoogleLoginCheckReport => ({
  checkedAt: new Date().toISOString(),
  appOrigin: 'https://app.example.com',
  routes: [
    {
      route: 'supabase',
      configured: false,
      verdict: 'not_configured',
      clientId: '',
      redirectUri: '',
      detail: 'Supabase is not part of this build — Google sign-in goes through Firebase.',
    },
    {
      route: 'firebase',
      configured: true,
      verdict: 'mismatch',
      clientId: '1234-abc.apps.googleusercontent.com',
      redirectUri: 'https://proj.firebaseapp.com/__/auth/handler',
      detail:
        'Error 400: redirect_uri_mismatch on the Firebase route. Add "https://proj.firebaseapp.com/__/auth/handler" to the Authorized redirect URIs.',
      authorizedDomains: ['proj.firebaseapp.com'],
    },
  ],
  prefer: 'firebase',
  addRedirectUris: ['https://proj.firebaseapp.com/__/auth/handler'],
  addOrigins: ['https://app.example.com', 'https://proj.firebaseapp.com'],
  steps: ['1) Open https://console.cloud.google.com/apis/credentials', '2) ADD URI'],
  ...overrides,
});

const healthy = report({
  routes: [
    {
      route: 'supabase',
      configured: true,
      verdict: 'ok',
      clientId: 'c',
      redirectUri: 'https://proj.supabase.co/auth/v1/callback',
      detail: 'Google accepted this request.',
    },
    {
      route: 'firebase',
      configured: true,
      verdict: 'ok',
      clientId: 'c',
      redirectUri: 'https://proj.firebaseapp.com/__/auth/handler',
      detail: 'Google accepted the Firebase handler URL.',
    },
  ],
  prefer: 'supabase',
  addRedirectUris: [],
  steps: ['Google login is ready — the button will use the supabase route.'],
});

const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as unknown as Response;

beforeEach(() => {
  // The mount-time fetch resolves after render; without this flag React logs
  // "not configured to support act(...)" for every state update the test drives.
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  clearGoogleLoginCheckCache();
  clearRememberedBrokenRoute();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('GoogleLoginDoctor', () => {
  it('is a quiet link while nothing is known', () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(healthy)));
    render(<GoogleLoginDoctor />);

    expect(screen.getByText(/Google login check karo/i)).toBeTruthy();
    // A healthy deployment must not shout: the panel stays closed until asked.
    expect(screen.queryByText(/Google login diagnosis/i)).toBe(null);
  });

  it('opens itself and names the rejected URI when Google blocks a route', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(report())));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Google login diagnosis/i)).toBeTruthy());
    expect(document.body.textContent).toContain('https://proj.firebaseapp.com/__/auth/handler');
    expect(document.body.textContent).toMatch(/BLOCKED — redirect_uri_mismatch/i);
    expect(document.body.textContent).toMatch(/Authorized redirect URIs/i);
    expect(document.body.textContent).toContain('1234-abc.apps.googleusercontent.com');
    // And the link itself says what happened, in the words the user saw at Google.
    expect(screen.getByText(/Google login block ho raha hai/i)).toBeTruthy();
  });

  it('re-checks on demand after the console was edited', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(report()));
    vi.stubGlobal('fetch', fetchSpy);
    const user = userEvent.setup();
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Google login diagnosis/i)).toBeTruthy());
    fetchSpy.mockResolvedValue(jsonResponse(healthy));

    await act(async () => {
      await user.click(screen.getByRole('button', { name: /Re-check/i }));
    });

    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Google accepted the Firebase handler URL/i)
    );
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('refresh=1'))).toBe(true);
  });

  it('says the verdict could not be fetched instead of pretending all is well', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Not Found' }, 404)));
    const user = userEvent.setup();
    render(<GoogleLoginDoctor />);

    await act(async () => {
      await user.click(screen.getByText(/Google login check karo/i));
    });

    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Server se verdict nahi mil paya/i)
    );
  });

  it('forgets a remembered failure once the check comes back clean', async () => {
    localStorage.setItem('sc_google_broken_route', 'firebase');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(healthy)));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(localStorage.getItem('sc_google_broken_route')).toBe(null));
  });

  it('copies the URI it is asking the owner to paste', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(report())));
    // userEvent installs its own clipboard stub on setup, so the spy has to be
    // put in place afterwards to be the one the component actually calls.
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Google login diagnosis/i)).toBeTruthy());

    const copyButtons = screen.getAllByLabelText('Copy redirect URI');
    await act(async () => {
      await user.click(copyButtons[0]);
    });

    expect(writeText).toHaveBeenCalledWith('https://proj.firebaseapp.com/__/auth/handler');
  });
});
