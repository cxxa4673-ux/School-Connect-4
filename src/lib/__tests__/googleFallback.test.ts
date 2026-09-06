/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * "Continue with Google" must never be a dead button.
 *
 * A deployment can have Supabase wired up for data while the Google provider is
 * still switched off in the dashboard — the exact state this project shipped in.
 * The click then travelled all the way to Supabase and bounced back with
 * `?error=…`, and the user was told to go and configure a dashboard they do not
 * own. Google sign-in now falls back to Firebase automatically at three points:
 * a pre-flight probe, a failed/empty authorize URL, and the redirect return
 * (that last one is LoginPage's job and is covered by its own test).
 *
 * These tests pin the routing decision, not the SDKs: Supabase and Firebase are
 * both fakes, so what is asserted is WHICH provider ran.
 */

const supabaseSignInWithOAuth = vi.fn();
const firebasePopup = vi.fn();
const firebaseRedirect = vi.fn();

let firebaseConfigured = true;

vi.mock('../../lib/config', async () => {
  const actual = await vi.importActual<typeof import('../config')>('../config');
  return {
    ...actual,
    getStorageMode: () => 'supabase' as const,
    isSupabaseConfigured: () => true,
    getSupabaseUrl: () => 'https://project.supabase.co',
    getSupabaseAnonKey: () => 'anon-key',
    isFirebaseConfigured: () => firebaseConfigured,
  };
});

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({ auth: { signInWithOAuth: supabaseSignInWithOAuth } }),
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
  supabaseSignInWithOAuth.mockReset();
  firebasePopup.mockReset().mockResolvedValue(GOOGLE_USER);
  firebaseRedirect.mockReset().mockResolvedValue(undefined);

  assign = vi.fn();
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...window.location, origin: 'https://app.example.com', assign, href: 'https://app.example.com/' },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('signInWithGoogle → automatic Supabase-to-Firebase fallback', () => {
  it('skips Supabase entirely when the project has the Google provider disabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(settingsResponse(false)));
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('riya@gmail.com');
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    // The whole point: no pointless round-trip to a provider that is switched off.
    expect(supabaseSignInWithOAuth).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it('uses Supabase when the provider is enabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(settingsResponse(true)));
    supabaseSignInWithOAuth.mockResolvedValue({
      data: { url: 'https://project.supabase.co/auth/v1/authorize?provider=google' },
      error: null,
    });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(assign).toHaveBeenCalledWith(
      'https://project.supabase.co/auth/v1/authorize?provider=google'
    );
    expect(firebasePopup).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('sc_google_route')).toBe('supabase');
  });

  it('falls back when Supabase errors on the click, whatever the wording', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(settingsResponse(true)));
    // Deliberately a message the old regex (not enabled|disabled|oauth|…) missed.
    supabaseSignInWithOAuth.mockResolvedValue({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code' },
    });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('riya@gmail.com');
    expect(firebasePopup).toHaveBeenCalledTimes(1);
  });

  it('falls back when Supabase returns no authorization URL', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(settingsResponse(true)));
    supabaseSignInWithOAuth.mockResolvedValue({ data: { url: null }, error: null });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(true);
    expect(firebasePopup).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalled();
  });

  it('still tries Supabase when the probe cannot answer (offline / CORS)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    supabaseSignInWithOAuth.mockResolvedValue({
      data: { url: 'https://project.supabase.co/auth/v1/authorize?provider=google' },
      error: null,
    });
    const { signInWithGoogle } = await auth();

    await signInWithGoogle();

    // "Unknown" must not be read as "broken" — one flaky request should never
    // divert a working Supabase login.
    expect(supabaseSignInWithOAuth).toHaveBeenCalledTimes(1);
    expect(firebasePopup).not.toHaveBeenCalled();
  });

  it('reports an actionable error when neither provider can run', async () => {
    firebaseConfigured = false;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(settingsResponse(false)));
    supabaseSignInWithOAuth.mockResolvedValue({
      data: null,
      error: { message: 'provider is not enabled' },
    });
    const { signInWithGoogle } = await auth();

    const res = await signInWithGoogle();

    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Supabase/i);
    expect(res.error).toMatch(/VITE_FIREBASE|Firebase/i);
    // The user is never left without a working way in.
    expect(res.error).toMatch(/email|OTP/i);
  });

  it('probes the provider only once per page load', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(settingsResponse(true));
    vi.stubGlobal('fetch', fetchSpy);
    supabaseSignInWithOAuth.mockResolvedValue({
      data: { url: 'https://project.supabase.co/auth/v1/authorize' },
      error: null,
    });
    const { signInWithGoogle } = await auth();

    await signInWithGoogle();
    await signInWithGoogle();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
