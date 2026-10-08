/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * "Continue with Google" must never be a dead button.
 *
 * Supabase redirect first: when Google accepts both routes, the direct
 * top-level Supabase redirect is more reliable than a Firebase popup and
 * establishes the app's normal Supabase session. The cached route check can
 * select Firebase when Supabase is known to be unavailable; if Supabase fails
 * before redirecting, Firebase is tried immediately. A Supabase callback error
 * is also completed through Firebase by LoginPage — see
 * googleRedirectFallback.test.tsx.
 *
 * These tests pin the routing decision, not the SDKs: Supabase and Firebase are
 * both fakes, so what is asserted is WHICH provider ran.
 */

const supabaseSignInWithOAuth = vi.fn();
const firebasePopup = vi.fn();
const firebaseRedirect = vi.fn();

let firebaseConfigured = true;
let bridgeBody: Record<string, unknown>;

vi.mock('../../lib/config', async () => {
  const actual = await vi.importActual<typeof import('../config')>('../config');
  return {
    ...actual,
    getStorageMode: () => 'supabase' as const,
    isSupabaseConfigured: () => true,
    getSupabaseUrl: () => 'https://project.supabase.co',
    getSupabaseAnonKey: () => 'anon-key',
    getFirebaseAuthDomain: () => 'p.firebaseapp.com',
    isFirebaseConfigured: () => firebaseConfigured,
  };
});

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: {
      signInWithOAuth: supabaseSignInWithOAuth,
      // The Google bridge exchanges a magic-link token hash for a real session.
      verifyOtp: vi.fn(async () => ({ error: null })),
    },
  }),
  subscribeAuth: () => () => {},
  subscribeToChatMessages: () => () => {},
  createTypingPresence: () => null,
}));

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: async () => ({
    signInWithGooglePopup: firebasePopup,
    signInWithGoogleRedirect: firebaseRedirect,
    getGoogleRedirectResult: async () => null,
  }),
  preloadFirebaseAuth: () => {},
  isFirebaseAvailable: () => firebaseConfigured,
}));

const GOOGLE_USER = {
  uid: 'g-uid-1',
  email: 'riya@gmail.com',
  displayName: 'Riya Nair',
  photoURL: '',
  // The popup now carries the Firebase ID token for the /api/auth/google-session
  // bridge exchange.
  idToken: 'firebase.google.id.token',
};

/** jsdom refuses real navigation, so location is replaced with a spy object. */
let assign: ReturnType<typeof vi.fn>;

const settingsResponse = (google: boolean) => ({
  ok: true,
  json: async () => ({ external: { google } }),
});

const auth = () => import('../../services/authService');

const doctorReport = (supabaseVerdict: string, firebaseVerdict: string, prefer: string | null = null) => ({
  checkedAt: new Date().toISOString(),
  appOrigin: 'https://app.example.com',
  routes: [
    {
      route: 'supabase',
      configured: supabaseVerdict !== 'not_configured',
      verdict: supabaseVerdict,
      clientId: '',
      redirectUri: 'https://project.supabase.co/auth/v1/callback',
      detail: `Supabase: ${supabaseVerdict}`,
    },
    {
      route: 'firebase',
      configured: firebaseVerdict !== 'not_configured',
      verdict: firebaseVerdict,
      clientId: '',
      redirectUri: 'https://p.firebaseapp.com/__/auth/handler',
      detail: `Firebase: ${firebaseVerdict}`,
    },
  ],
  prefer,
  addRedirectUris: [],
  addOrigins: [],
  steps: [],
});

async function preflightWith(report: ReturnType<typeof doctorReport>) {
  const fetchSpy = vi.fn(async (url: unknown) => {
    const target = String(url);
    if (target.includes('/api/auth/google-check')) {
      return { ok: true, status: 200, json: async () => report } as unknown as Response;
    }
    if (target.includes('/api/auth/google-session')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          provider: 'firebase',
          user: { id: 'u1', email: 'riya@gmail.com', name: 'Riya Nair', role: 'student' },
          newAccount: false,
          supabaseTokenHash: null,
          ...bridgeBody,
        }),
      } as unknown as Response;
    }
    return settingsResponse(true);
  });
  vi.stubGlobal('fetch', fetchSpy);
  const { fetchGoogleLoginCheck } = await import('../../lib/googleLoginCheck');
  await fetchGoogleLoginCheck();
  return fetchSpy;
}

beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
  firebaseConfigured = true;
  supabaseSignInWithOAuth.mockReset().mockResolvedValue({
    data: { url: 'https://project.supabase.co/auth/v1/authorize?provider=google' },
    error: null,
  });
  firebasePopup.mockReset().mockResolvedValue(GOOGLE_USER);
  firebaseRedirect.mockReset().mockResolvedValue(undefined);
  bridgeBody = {};

  assign = vi.fn();
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...window.location, origin: 'https://app.example.com', assign, href: 'https://app.example.com/' },
  });

  // Default network answers: the Google-session bridge succeeds, and no cached
  // route doctor verdict is on file (so Supabase redirect-first applies).
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: unknown) => {
      const u = String(url);
      if (u.includes('/api/auth/google-session')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            provider: 'firebase',
            user: { id: 'u1', email: 'riya@gmail.com', name: 'Riya Nair', role: 'student' },
            newAccount: false,
            supabaseTokenHash: null,
            ...bridgeBody,
          }),
        } as unknown as Response;
      }
      // /api/auth/google-check and /auth/v1/settings: nothing cached/unknown.
      if (u.includes('google-check')) return settingsResponse(true);
      return settingsResponse(true);
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('signInWithGoogle → Supabase redirect first with Firebase fallback', () => {
  it('uses Supabase OAuth by default when no preflight report is ready', async () => {
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(firebasePopup).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('sc_google_route')).toBe('supabase');
  });

  it('uses Firebase when preflight knows Supabase is rejected, then exchanges its ID token', async () => {
    const doctorReport = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [
        {
          route: 'supabase',
          configured: true,
          verdict: 'mismatch',
          clientId: '',
          redirectUri: 'https://project.supabase.co/auth/v1/callback',
          detail: 'Google rejected the Supabase callback.',
        },
        {
          route: 'firebase',
          configured: true,
          verdict: 'ok',
          clientId: '',
          redirectUri: 'https://p.firebaseapp.com/__/auth/handler',
          detail: 'Google accepts the Firebase handler.',
        },
      ],
      prefer: 'firebase',
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    const fetchSpy = vi.fn(async (url: unknown) => {
      const target = String(url);
      if (target.includes('/api/auth/google-check')) {
        return { ok: true, status: 200, json: async () => doctorReport } as unknown as Response;
      }
      if (target.includes('/api/auth/google-session')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            provider: 'firebase',
            user: { id: 'u1', email: 'riya@gmail.com', name: 'Riya Nair', role: 'student' },
            newAccount: false,
            supabaseTokenHash: null,
            ...bridgeBody,
          }),
        } as unknown as Response;
      }
      return settingsResponse(true);
    });
    vi.stubGlobal('fetch', fetchSpy);
    const { fetchGoogleLoginCheck } = await import('../../lib/googleLoginCheck');
    await fetchGoogleLoginCheck();
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('riya@gmail.com');
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
    const bridgeCalls = fetchSpy.mock.calls.filter(([url]) => String(url).includes('/api/auth/google-session'));
    expect(bridgeCalls).toHaveLength(1);
    const [, init] = bridgeCalls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.idToken).toBe('firebase.google.id.token');
    expect(String(init.body).toLowerCase()).not.toContain('password');
  });

  it('uses Supabase OAuth when this build has no Firebase config', async () => {
    firebaseConfigured = false;
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(firebasePopup).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('sc_google_route')).toBe('supabase');
  });

  it('automatically falls back to Firebase if Supabase cannot start OAuth', async () => {
    supabaseSignInWithOAuth.mockResolvedValue({
      data: null,
      error: { message: 'Google provider is not enabled' },
    });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('sc_google_route')).toBe('firebase');

    // Future attempts in this browser skip the provider that already refused
    // OAuth and go straight to the Firebase backup while the check is unknown.
    const retry = await signInWithGoogle();
    expect(retry.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(firebasePopup).toHaveBeenCalledTimes(2);
  });

  it('does NOT try a second route when the user cancels Firebase sign-in', async () => {
    await preflightWith(doctorReport('mismatch', 'ok', 'firebase'));
    firebasePopup.mockRejectedValue(new Error('auth/popup-closed-by-user'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/cancel/i);
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('does not call either provider when preflight knows both routes are broken', async () => {
    await preflightWith(doctorReport('mismatch', 'provider_disabled', null));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
    expect(firebasePopup).not.toHaveBeenCalled();
    expect(String(res.error)).not.toMatch(/OTP/i);
  });

  it('reports a Google-only error when no available provider can start', async () => {
    firebaseConfigured = false;
    supabaseSignInWithOAuth.mockResolvedValue({
      data: null,
      error: { message: 'Google provider is not enabled' },
    });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/Supabase/i);
    expect(String(res.error)).not.toMatch(/OTP/i);
  });

  it('prefers Supabase when both routes pass, even with a stale Firebase preference', async () => {
    await preflightWith(doctorReport('ok', 'ok', 'firebase'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(firebasePopup).not.toHaveBeenCalled();
  });

  it('does not wait for an unfinished preflight before the Supabase redirect', async () => {
    let releaseCheck!: (value: Response) => void;
    const pendingCheck = new Promise<Response>((resolve) => {
      releaseCheck = resolve;
    });
    const fetchSpy = vi.fn(async (url: unknown) => {
      const target = String(url);
      if (target.includes('/api/auth/google-check')) return pendingCheck;
      if (target.includes('/api/auth/google-session')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            provider: 'firebase',
            user: { id: 'u1', email: 'riya@gmail.com', name: 'Riya Nair', role: 'student' },
            supabaseTokenHash: null,
          }),
        } as unknown as Response;
      }
      return settingsResponse(true);
    });
    vi.stubGlobal('fetch', fetchSpy);

    // Simulate the page's background prefetch still being in flight at the
    // precise moment the user clicks; the direct redirect must not wait for it.
    const { prefetchGoogleLoginCheck } = await import('../../lib/googleLoginCheck');
    void prefetchGoogleLoginCheck();
    const { signInWithGoogle } = await auth();
    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(firebasePopup).not.toHaveBeenCalled();
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/auth/google-check'))).toBe(true);
    // Settle the background request to avoid leaving a dangling promise.
    releaseCheck(settingsResponse(true) as unknown as Response);
  });

  it('uses Firebase when preflight shows it is the only working route', async () => {
    await preflightWith(doctorReport('not_configured', 'ok', 'firebase'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('never sends the user through Firebase when preflight marks its handler as mismatched', async () => {
    await preflightWith(doctorReport('ok', 'mismatch', 'supabase'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(firebasePopup).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
  });
});
