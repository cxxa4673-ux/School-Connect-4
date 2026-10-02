/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * "Continue with Google" must never be a dead button.
 *
 * FIREBASE-FIRST (owner's rule: "pehle Firebase, agar Firebase na ho to
 * Supabase"): the button opens Firebase Auth first. Supabase OAuth is used only
 * when Firebase cannot run for a deployment-level reason:
 *   - this build has no Firebase config;
 *   - a pre-flight verdict says Google rejects the Firebase handler while the
 *     Supabase callback is accepted (rare; the cached doctor report drives it);
 *   - the Firebase popup fails with a CONFIG-class error (provider off,
 *     unauthorized domain, bad API key, popup + redirect both blocked).
 *
 * After a Supabase OAuth redirect, a Supabase bounce (?error=…) is completed
 * through Firebase by LoginPage — covered by googleRedirectFallback.test.tsx.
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
  // route doctor verdict is on file (so Firebase-first default applies).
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

describe('signInWithGoogle → Firebase-first with Supabase fallback', () => {
  it('uses Firebase (popup) by default when configured', async () => {
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('riya@gmail.com');
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    // Supabase OAuth is NOT started on the Firebase-first happy path.
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('sc_google_route')).toBe('firebase');
  });

  it('POSTs the Firebase Google ID token to the /api/auth/google-session bridge', async () => {
    const fetchSpy = vi.mocked(globalThis.fetch);
    const { signInWithGoogle } = await auth();

    await signInWithGoogle();

    const bridgeCalls = fetchSpy.mock.calls.filter(([url]) =>
      String(url).includes('/api/auth/google-session')
    );
    expect(bridgeCalls).toHaveLength(1);
    const [, init] = bridgeCalls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.idToken).toBe('firebase.google.id.token');
    // Never a password / synthetic email.
    const serialised = String(init.body).toLowerCase();
    expect(serialised).not.toContain('password');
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

  it('reverse-falls back to Supabase OAuth when Firebase reports a config-class error', async () => {
    // Firebase says the Google provider is disabled / not configured on the
    // Firebase project. Switching providers CAN help, so Supabase runs.
    firebasePopup.mockRejectedValue(new Error('auth/operation-not-allowed: provider disabled'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
  });

  it('reverse-falls back when Firebase reports an unauthorized-domain / API-key error', async () => {
    firebasePopup.mockRejectedValue(new Error('auth/unauthorized-domain: domain not allowed'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
  });

  it('does NOT reroute to Supabase when the user simply cancels the popup', async () => {
    firebasePopup.mockRejectedValue(new Error('auth/popup-closed-by-user'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/cancel/i);
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('reports an actionable error when neither provider can run', async () => {
    firebaseConfigured = false;
    // Supabase also refuses.
    supabaseSignInWithOAuth.mockResolvedValue({
      data: null,
      error: { message: 'provider is not enabled' },
    });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(String(res.error)).toMatch(/Firebase/i);
    expect(String(res.error)).toMatch(/Supabase/i);
    // The user is never left without a working way in.
    expect(String(res.error)).toMatch(/email|OTP|dashboard/i);
  });

  it('takes the Supabase route only when a cached verdict explicitly prefers it', async () => {
    // Doctor report: Firebase handler REJECTED, Supabase callback accepted.
    // The cached verdict (googleRouteAdvice → prefer) steers the click to
    // Supabase without opening the doomed Firebase popup.
    const doctorReport = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [
        {
          route: 'firebase',
          configured: true,
          verdict: 'mismatch',
          clientId: '',
          redirectUri: 'https://p.firebaseapp.com/__/auth/handler',
          detail: 'Error 400: redirect_uri_mismatch on the Firebase route.',
        },
        {
          route: 'supabase',
          configured: true,
          verdict: 'ok',
          clientId: '',
          redirectUri: 'https://project.supabase.co/auth/v1/callback',
          detail: 'Google accepted this request.',
        },
      ],
      prefer: 'supabase',
      addRedirectUris: ['https://p.firebaseapp.com/__/auth/handler'],
      addOrigins: [],
      steps: [],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: unknown) => {
        if (String(url).includes('/api/auth/google-check')) {
          return { ok: true, status: 200, json: async () => doctorReport } as unknown as Response;
        }
        return settingsResponse(true);
      })
    );
    const { fetchGoogleLoginCheck } = await import('../../lib/googleLoginCheck');
    await fetchGoogleLoginCheck(); // the login page does this before the click
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(firebasePopup).not.toHaveBeenCalled();
  });

  it('does not wait for a route-check network request before opening Firebase', async () => {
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
    // precise moment the user clicks; the click must remain popup-safe.
    const { prefetchGoogleLoginCheck } = await import('../../lib/googleLoginCheck');
    void prefetchGoogleLoginCheck();
    const { signInWithGoogle } = await auth();
    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/auth/google-check'))).toBe(true);
    // Settle the background request to avoid leaving a dangling promise.
    releaseCheck(settingsResponse(true) as unknown as Response);
  });

  it('still uses Firebase when both routes verify OK (Firebase wins ties)', async () => {
    const doctorReport = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [
        {
          route: 'supabase',
          configured: true,
          verdict: 'ok',
          clientId: '',
          redirectUri: 'https://project.supabase.co/auth/v1/callback',
          detail: 'ok',
        },
        {
          route: 'firebase',
          configured: true,
          verdict: 'ok',
          clientId: '',
          redirectUri: 'https://p.firebaseapp.com/__/auth/handler',
          detail: 'ok',
        },
      ],
      prefer: 'firebase',
      addRedirectUris: [],
      addOrigins: [],
      steps: [],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: unknown) => {
        if (String(url).includes('/api/auth/google-check')) {
          return { ok: true, status: 200, json: async () => doctorReport } as unknown as Response;
        }
        return settingsResponse(true);
      })
    );
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('says "redirect_uri_mismatch", not "you cancelled", when the Firebase popup route is blocked', async () => {
    const bothBlocked = {
      checkedAt: new Date().toISOString(),
      appOrigin: 'https://app.example.com',
      routes: [
        {
          route: 'supabase',
          configured: true,
          verdict: 'mismatch',
          clientId: '',
          redirectUri: 'https://project.supabase.co/auth/v1/callback',
          detail: 'Google rejected this request with Error 400: redirect_uri_mismatch.',
        },
        {
          route: 'firebase',
          configured: true,
          verdict: 'mismatch',
          clientId: '',
          redirectUri: 'https://p.firebaseapp.com/__/auth/handler',
          detail: 'Error 400: redirect_uri_mismatch on the Firebase route.',
        },
      ],
      prefer: 'firebase',
      addRedirectUris: ['https://project.supabase.co/auth/v1/callback'],
      addOrigins: [],
      steps: [],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: unknown) => {
        if (String(url).includes('/api/auth/google-check')) {
          return { ok: true, status: 200, json: async () => bothBlocked } as unknown as Response;
        }
        return settingsResponse(true);
      })
    );
    const { fetchGoogleLoginCheck } = await import('../../lib/googleLoginCheck');
    await fetchGoogleLoginCheck(); // mirrors the login page's pre-click diagnosis
    firebasePopup.mockRejectedValue(new Error('auth/popup-closed-by-user'));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(String(res.error)).not.toMatch(/cancelled/i);
    // The cached mismatch verdict names the Firebase handler as blocked.
    expect(String(res.error)).toMatch(/redirect_uri_mismatch/i);
    expect(String(res.error)).toContain('https://p.firebaseapp.com/__/auth/handler');
  });
});
