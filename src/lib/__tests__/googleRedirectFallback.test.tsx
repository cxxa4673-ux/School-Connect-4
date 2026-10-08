/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup, act } from '@testing-library/react';

/**
 * The third fallback point: the browser is already BACK from Supabase, carrying
 * `?error=…` because the Google provider is off / misconfigured there.
 *
 * Before this, that state rendered "Google sign-in did not complete" and asked
 * the visitor to go fix a Supabase dashboard they have no access to. Now the
 * same Google sign-in is finished through Firebase automatically — unless the
 * user cancelled, which must always be respected.
 */

const viaFirebase = vi.fn();

vi.mock('../../services/authService', () => ({
  signInWithGoogleViaFirebase: (...args: unknown[]) => viaFirebase(...args),
  clearGoogleRoute: vi.fn(),
  googleFallbackAlreadyTried: () => sessionStorage.getItem('sc_google_fb_fallback') === '1',
  markGoogleFallbackTried: () => sessionStorage.setItem('sc_google_fb_fallback', '1'),
  clearGoogleFallbackTried: () => sessionStorage.removeItem('sc_google_fb_fallback'),
}));

vi.mock('../../lib/config', async () => {
  const actual = await vi.importActual<typeof import('../config')>('../config');
  return { ...actual, isFirebaseConfigured: () => true };
});

// The card behind the spinner needs the app provider; these tests only exercise
// the OAuth phases in front of it.
vi.mock('../../components/auth/AuthCard', () => ({ AuthCard: () => <div>auth card</div> }));
vi.mock('../../components/AuthForm', () => ({ default: () => <div>standalone card</div> }));

const GOOGLE_PROFILE = {
  id: 'user_google_1',
  name: 'Riya Nair',
  email: 'riya@gmail.com',
  role: 'student' as const,
  accountType: 'independent' as const,
};

const at = (search: string) => window.history.replaceState({}, '', `/${search}`);

const renderPage = async () => {
  const { LoginPage } = await import('../../components/auth/LoginPage');
  await act(async () => {
    render(<LoginPage />);
  });
};

beforeEach(() => {
  vi.resetModules();
  sessionStorage.clear();
  localStorage.clear();
  viaFirebase.mockReset().mockResolvedValue({ ok: true, user: GOOGLE_PROFILE });
});

afterEach(() => {
  cleanup();
  at('');
});

describe('Google redirect failure → Firebase completes the sign-in', () => {
  it('switches to Firebase when Supabase says the provider is not enabled', async () => {
    at('?error=server_error&error_code=unauthorized_client');
    await renderPage();

    await waitFor(() => expect(viaFirebase).toHaveBeenCalledTimes(1));
    // And the URL is scrubbed, so a refresh cannot replay the dead handshake.
    expect(window.location.search).not.toContain('error');
  });

  it('tells the user what is happening while it switches', async () => {
    at('?error_code=provider_not_enabled');
    let resolve!: (v: unknown) => void;
    viaFirebase.mockReturnValue(new Promise((r) => (resolve = r)));

    await renderPage();

    await waitFor(() => expect(screen.getByText(/Finishing Google Sign-In/i)).toBeTruthy());
    expect(document.body.textContent).toMatch(/backup provider/i);
    await act(async () => {
      resolve({ ok: true, user: GOOGLE_PROFILE });
    });
  });

  it('does NOT reopen Google when the user cancelled', async () => {
    at('?error=access_denied&error_code=access_denied');
    await renderPage();

    await waitFor(() => expect(screen.getByText(/did not complete/i)).toBeTruthy());
    expect(viaFirebase).not.toHaveBeenCalled();
    expect(document.body.textContent).toMatch(/cancelled/i);
  });

  it('falls back only once, so a failing Firebase cannot loop', async () => {
    sessionStorage.setItem('sc_google_fb_fallback', '1');
    at('?error_code=unauthorized_client');
    await renderPage();

    await waitFor(() => expect(screen.getByText(/did not complete/i)).toBeTruthy());
    expect(viaFirebase).not.toHaveBeenCalled();
    // The loop guard is cleared after this failed cycle so a manual retry can
    // start a new Google attempt and receive its own one-time fallback.
    expect(sessionStorage.getItem('sc_google_fb_fallback')).toBe(null);
  });

  it('surfaces both failures when Firebase cannot finish either', async () => {
    viaFirebase.mockResolvedValue({ ok: false, error: 'auth/unauthorized-domain' });
    at('?error_code=unauthorized_client');
    await renderPage();

    await waitFor(() => expect(document.body.textContent).toMatch(/unauthorized-domain/i));
    expect(document.body.textContent).toMatch(/not enabled|We also tried Firebase/i);
  });

  it('keeps the spinner up when Firebase continues via a redirect', async () => {
    viaFirebase.mockResolvedValue({ ok: true }); // navigating away, no user yet
    at('?error_code=unauthorized_client');
    await renderPage();

    await waitFor(() => expect(viaFirebase).toHaveBeenCalled());
    expect(screen.getByText(/Finishing Google Sign-In/i)).toBeTruthy();
  });

  it('prefetches the public Google route verdict as soon as the login page mounts', async () => {
    at('');
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Not Found' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    await renderPage();

    await waitFor(() =>
      expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/auth/google-check'))).toBe(true)
    );
    expect(viaFirebase).not.toHaveBeenCalled();
  });

  it('stays out of the way when there is no OAuth error at all', async () => {
    at('');
    await renderPage();

    expect(viaFirebase).not.toHaveBeenCalled();
    expect(screen.getByText(/auth card/i)).toBeTruthy();
  });
});

describe('OAuth error classification', () => {
  it('reads the code and a friendly message from search or hash', async () => {
    const { readOAuthErrorFromUrl } = await import('../oauthErrors');
    expect(readOAuthErrorFromUrl('?error_code=unauthorized_client', '')).toEqual({
      code: 'unauthorized_client',
      message: 'Google sign-in is not enabled for this app yet.',
      description: '',
    });
    expect(readOAuthErrorFromUrl('', '#error=server_error').code).toBe('server_error');
    expect(readOAuthErrorFromUrl('?view=dashboard', '')).toEqual({ code: '', message: '', description: '' });
  });

  it('falls back for configuration failures, never for a cancellation', async () => {
    const { shouldAutoFallbackToFirebase } = await import('../oauthErrors');
    expect(shouldAutoFallbackToFirebase('unauthorized_client')).toBe(true);
    expect(shouldAutoFallbackToFirebase('provider_not_enabled')).toBe(true);
    expect(shouldAutoFallbackToFirebase('server_error')).toBe(true);
    expect(shouldAutoFallbackToFirebase('access_denied')).toBe(false);
    expect(shouldAutoFallbackToFirebase('invalid_request', 'user denied the request')).toBe(false);
    expect(shouldAutoFallbackToFirebase('')).toBe(false);
  });
});
