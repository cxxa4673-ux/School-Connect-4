/**
 * @vitest-environment jsdom
 *
 * `upgradeLocalSessionToSupabase()` used to short-circuit on ANY stored
 * Supabase session: `{ ok: true, alreadySignedIn: true }`. When that session
 * belonged to a DIFFERENT account than the active device session (a fallback
 * Google/phone sign-in on a device that still held a previous account's JWT),
 * the mismatch stayed forever — every owner-scoped write failed RLS
 * ("new row violates row-level security policy for table study_sessions") and
 * the sync-issue banner pinned permanently.
 *
 * Pinned behaviour now:
 *  - session for ANOTHER account  → detach it (LOCAL scope only) and mint ours
 *  - session for the SAME account → alreadySignedIn, nothing touched
 *  - no device profile at all     → alreadySignedIn (legacy behaviour kept)
 */
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';

const cfg = vi.hoisted(() => ({
  storageMode: 'supabase' as 'local' | 'supabase',
  session: null as unknown,
  signOutCalls: [] as unknown[],
  fbUser: null as unknown,
  bridgeCalls: [] as string[],
  bridgePayload: { ok: true, supabaseTokenHash: 'token-hash-123' } as Record<string, unknown>,
}));

vi.mock('../config', () => ({
  getStorageMode: () => cfg.storageMode,
  isSupabaseConfigured: () => cfg.storageMode === 'supabase',
  isFirebaseConfigured: () => true,
  getSupabaseUrl: () => 'https://example.supabase.co',
  getSupabaseAnonKey: () => 'anon-key',
}));

vi.mock('../supabase', () => ({
  getSupabase: () =>
    cfg.storageMode === 'supabase'
      ? {
          auth: {
            getSession: vi.fn(async () => ({ data: { session: cfg.session }, error: null })),
            signOut: vi.fn(async (opts?: unknown) => {
              cfg.signOutCalls.push(opts);
              cfg.session = null;
              return { error: null };
            }),
            verifyOtp: vi.fn(async () => ({
              data: { session: { user: { id: 'auth_user_B' } }, user: { id: 'auth_user_B' } },
              error: null,
            })),
          },
        }
      : null,
}));

vi.mock('../../services/phoneAuthService', () => ({
  initRecaptcha: vi.fn(),
  sendSmsOtp: vi.fn(),
  verifySmsOtp: vi.fn(),
  resetPhoneOtpFlow: vi.fn(),
  activePhoneProvider: vi.fn(),
  isPhoneOtpUsable: vi.fn(),
  phoneOtpPendingFor: vi.fn(),
  normalizePhoneE164: (raw: string) => ({ ok: true, value: raw }),
  setPhoneOtpProviderPreference: vi.fn(),
}));

vi.mock('../../services/dataService', () => ({
  upsertCollection: vi.fn(async () => {}),
}));

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: vi.fn(),
  getPersistedFirebaseUser: async () => cfg.fbUser,
  signOutOfFirebase: vi.fn(async () => {}),
}));

import { upgradeLocalSessionToSupabase } from '../../services/authService';

const DEVICE_PROFILE = {
  id: 'auth_user_B',
  name: 'Bhavna',
  email: 'b@example.com',
  role: 'student',
  schoolConnectId: 'SC-4321',
};

/** A stored session for somebody who signed in on this device EARLIER. */
const FOREIGN_SESSION = {
  access_token: 'jwt-from-account-A',
  refresh_token: 'refresh-A',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: 'auth_user_A', email: 'a@example.com' },
};

const SAME_ACCOUNT_SESSION = {
  ...FOREIGN_SESSION,
  user: { id: 'auth_user_B', email: 'b@example.com' },
};

beforeEach(() => {
  localStorage.clear();
  cfg.storageMode = 'supabase';
  cfg.session = null;
  cfg.signOutCalls = [];
  cfg.fbUser = { idToken: 'fresh-firebase-id-token', providerId: 'google.com' };
  cfg.bridgeCalls = [];
  cfg.bridgePayload = { ok: true, supabaseTokenHash: 'token-hash-123' };

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: unknown) => {
      cfg.bridgeCalls.push(String(url));
      return {
        ok: true,
        json: async () => cfg.bridgePayload,
      } as Response;
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

function parkDeviceSession(): void {
  localStorage.setItem(
    'sc_auth_session',
    JSON.stringify({ mode: 'local', origin: 'supabase-fallback', profile: DEVICE_PROFILE })
  );
}

describe('upgradeLocalSessionToSupabase with a cross-account stored session', () => {
  it('detaches the foreign session (local scope) and mints the right one', async () => {
    parkDeviceSession();
    cfg.session = FOREIGN_SESSION;

    const result = await upgradeLocalSessionToSupabase('watchdog');

    // The stale JWT was detached — this browser only, never a server sign-out.
    expect(cfg.signOutCalls).toEqual([{ scope: 'local' }]);
    // …and the bridge ran with the Firebase identity to mint OUR session.
    expect(cfg.bridgeCalls.some((u) => u.includes('/api/auth/google-session'))).toBe(true);
    expect(result.ok).toBe(true);
    expect(result.alreadySignedIn).toBeUndefined();
  });

  it('still leaves the device session alone when the bridge cannot mint (no loop)', async () => {
    parkDeviceSession();
    cfg.session = FOREIGN_SESSION;
    cfg.bridgePayload = { ok: false, error: 'bridge-has-no-supabase-token' };

    const result = await upgradeLocalSessionToSupabase('watchdog');

    expect(cfg.signOutCalls).toEqual([{ scope: 'local' }]);
    expect(cfg.session).toBeNull(); // detached — writes now skip quietly instead of failing RLS
    expect(result.ok).toBe(false);
    // The stored device session (sc_auth_session) must survive: the user keeps
    // working offline-first and the watchdog retries on its next tick.
    expect(localStorage.getItem('sc_auth_session')).toContain('auth_user_B');
  });

  it('detaches first, then reports when no Firebase identity can mint a new session', async () => {
    parkDeviceSession();
    cfg.session = FOREIGN_SESSION;
    cfg.fbUser = null;

    const result = await upgradeLocalSessionToSupabase('boot');

    expect(cfg.signOutCalls).toEqual([{ scope: 'local' }]);
    expect(cfg.bridgeCalls).toHaveLength(0);
    expect(result).toEqual({ ok: false, reason: 'no-persisted-firebase-user' });
  });
});

describe('upgradeLocalSessionToSupabase with a healthy session', () => {
  it('a session for the SAME account is left untouched (no rotation)', async () => {
    parkDeviceSession();
    cfg.session = SAME_ACCOUNT_SESSION;

    const result = await upgradeLocalSessionToSupabase('watchdog');

    expect(result).toEqual({ ok: true, alreadySignedIn: true });
    expect(cfg.signOutCalls).toHaveLength(0);
    expect(cfg.bridgeCalls).toHaveLength(0);
    expect(cfg.session).toBe(SAME_ACCOUNT_SESSION);
  });

  it('a supabase-backed session with no parked device profile keeps legacy behaviour', async () => {
    // No sc_auth_session at all: restoreLocalSession() has nothing to compare
    // against, so "some session exists" must still mean "already signed in".
    cfg.session = FOREIGN_SESSION;

    const result = await upgradeLocalSessionToSupabase('watchdog');

    expect(result).toEqual({ ok: true, alreadySignedIn: true });
    expect(cfg.signOutCalls).toHaveLength(0);
    expect(cfg.bridgeCalls).toHaveLength(0);
  });
});
