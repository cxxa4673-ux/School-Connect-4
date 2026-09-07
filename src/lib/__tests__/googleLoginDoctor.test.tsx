/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GoogleLoginDoctor } from '../../components/auth/GoogleLoginDoctor';
import { clearGoogleLoginCheckCache, clearRememberedBrokenRoute, getCachedGoogleLoginCheck } from '../googleLoginCheck';
import { clearAuthPanelCache } from '../authDiagnostics';
import type { AuthDiagnostics } from '../authCheckTypes';
import type { GoogleLoginCheckReport } from '../googleCheckTypes';

/**
 * The on-screen half of the login diagnostics.
 *
 * Its job is to turn three unverifiable-by-eye questions — will Google accept
 * this redirect URI, will the email provider actually deliver, is Firebase's
 * Phone provider on — into a copy-pasteable fix on the login screen, and to stay
 * invisible when nothing is wrong.
 */

const googleReport = (overrides: Partial<GoogleLoginCheckReport> = {}): GoogleLoginCheckReport => ({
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

const healthyGoogle = googleReport({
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

/** A full /api/auth/diagnostics payload: Google blocked, email rejected, SMS off. */
const diagnostics = (overrides: Partial<AuthDiagnostics> = {}): AuthDiagnostics => ({
  checkedAt: new Date().toISOString(),
  appOrigin: 'https://app.example.com',
  server: {
    isProd: true,
    supabaseUrl: false,
    supabaseAnonKey: false,
    supabaseServiceRoleKey: false,
    emailProvider: 'brevo',
    emailFrom: 'someone@gmail.com',
    smtpConfigured: false,
    twilioConfigured: false,
    redis: false,
  },
  client: { storageMode: 'local', supabase: false, firebase: true },
  channels: [
    {
      channel: 'google',
      label: 'Google login',
      provider: 'firebase',
      verdict: 'rejected',
      works: false,
      detail: 'Error 400: redirect_uri_mismatch on the Firebase route.',
      fix: ['Add https://proj.firebaseapp.com/__/auth/handler'],
    },
    {
      channel: 'email',
      label: 'Email OTP (login / reset code)',
      provider: 'brevo',
      verdict: 'rejected',
      works: false,
      detail: 'Brevo API key sahi hai, lekin EMAIL_FROM_EMAIL verified senders me nahi hai.',
      fix: ['Brevo → Senders me EMAIL_FROM_EMAIL verify karo.'],
    },
    {
      channel: 'sms',
      label: 'Mobile OTP (SMS code)',
      provider: 'firebase',
      verdict: 'missing-config',
      works: false,
      detail: 'Firebase Phone provider OFF hai.',
      fix: ['Firebase Console → Authentication → Sign-in method → Phone → ENABLE.'],
    },
  ],
  google: googleReport(),
  summary: ['⛔ Google login: firebase', '⛔ Email OTP: brevo', '❌ Mobile OTP: firebase'],
  ...overrides,
});

const allHealthy = diagnostics({
  channels: [
    { channel: 'google', label: 'Google login', provider: 'supabase', verdict: 'ok', works: true, detail: 'Google "supabase" route accept kar raha hai.', fix: [] },
    { channel: 'email', label: 'Email OTP (login / reset code)', provider: 'brevo', verdict: 'ok', works: true, detail: 'Brevo API key valid hai, sender verified hai.', fix: [] },
    { channel: 'sms', label: 'Mobile OTP (SMS code)', provider: 'firebase', verdict: 'ok', works: true, detail: 'Firebase Phone provider ENABLED hai.', fix: [] },
  ],
  google: healthyGoogle,
});

const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) }) as unknown as Response;

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  clearAuthPanelCache();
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
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(allHealthy)));
    render(<GoogleLoginDoctor />);

    expect(screen.getByText(/Login check karo/i)).toBeTruthy();
    // A healthy deployment must not shout: the panel stays closed until asked.
    expect(screen.queryByText(/Login diagnosis/i)).toBe(null);
  });

  it('opens itself and shows all three channels when something is broken', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(diagnostics())));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Login diagnosis/i)).toBeTruthy());

    expect(screen.getByTestId('channel-google').textContent).toMatch(/BLOCKED/i);
    expect(screen.getByTestId('channel-email').textContent).toContain('verified senders me nahi hai');
    expect(screen.getByTestId('channel-sms').textContent).toContain('Phone provider OFF');
    expect(screen.getByTestId('channel-sms').textContent).toContain('Sign-in method → Phone → ENABLE');
    // The Google detail rows and the exact URI to paste are still there.
    expect(document.body.textContent).toContain('https://proj.firebaseapp.com/__/auth/handler');
    expect(document.body.textContent).toContain('1234-abc.apps.googleusercontent.com');
    expect(screen.getByText(/Login channels me problem hai/i)).toBeTruthy();
  });

  it('flags a bundle that is running in LOCAL mode', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(diagnostics())));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Login diagnosis/i)).toBeTruthy());
    expect(document.body.textContent).toMatch(/LOCAL mode/i);
    // The fix line must name the env vars to set (server-side now works too,
    // because the app fetches them at boot via /api/public-config).
    expect(document.body.textContent).toMatch(/SUPABASE_URL/);
    expect(document.body.textContent).toMatch(/public-config/);
  });

  it('seeds the Google route cache so the click handler never waits on the network', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(diagnostics())));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(getCachedGoogleLoginCheck()).not.toBe(null));
    expect(getCachedGoogleLoginCheck()?.prefer).toBe('firebase');
  });

  it('still understands an older server that only answers the Google report', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(googleReport())));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Login diagnosis/i)).toBeTruthy());
    expect(document.body.textContent).toMatch(/BLOCKED — redirect_uri_mismatch/i);
    expect(document.body.textContent).toContain('https://proj.firebaseapp.com/__/auth/handler');
  });

  it('re-checks on demand after the console was edited', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(diagnostics()));
    vi.stubGlobal('fetch', fetchSpy);
    const user = userEvent.setup();
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Login diagnosis/i)).toBeTruthy());
    fetchSpy.mockResolvedValue(jsonResponse(allHealthy));

    await act(async () => {
      await user.click(screen.getByRole('button', { name: /Re-check/i }));
    });

    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Google accepted the Firebase handler URL/i)
    );
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('refresh=1'))).toBe(true);
    // The browser's own bundle state rides along with the request.
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('clientMode='))).toBe(true);
  });

  it('says the verdict could not be fetched instead of pretending all is well', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Not Found' }, 404)));
    const user = userEvent.setup();
    render(<GoogleLoginDoctor />);

    await act(async () => {
      await user.click(screen.getByText(/Login check karo/i));
    });

    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Server se verdict nahi mil paya/i)
    );
  });

  it('forgets a remembered failure once the check comes back clean', async () => {
    localStorage.setItem('sc_google_broken_route', 'firebase');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(allHealthy)));
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(localStorage.getItem('sc_google_broken_route')).toBe(null));
  });

  it('copies the URI it is asking the owner to paste', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(diagnostics())));
    // userEvent installs its own clipboard stub on setup, so the spy has to be
    // put in place afterwards to be the one the component actually calls.
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<GoogleLoginDoctor />);

    await waitFor(() => expect(screen.getByText(/Login diagnosis/i)).toBeTruthy());

    const copyButtons = screen.getAllByLabelText('Copy redirect URI');
    await act(async () => {
      await user.click(copyButtons[0]);
    });

    expect(writeText).toHaveBeenCalledWith('https://proj.firebaseapp.com/__/auth/handler');
  });
});
