/**
 * @vitest-environment jsdom
 *
 * `revalidateSession()` is the ONLY place in the client that asks the server
 * whether the cached JWT still belongs to a live account. Its verdict drives
 * the sign-out decision, so the classification has to be exactly right in both
 * directions:
 *   - a genuinely dead session must be `valid: false`  → user is signed out
 *   - a network blip must be `transient: true`         → user is NOT signed out
 *     (getting this wrong is the "baar baar logout ho jaata hai" bug)
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const cfg = vi.hoisted(() => ({
  storageMode: 'supabase' as 'local' | 'supabase',
  session: null as unknown,
  userResult: { data: { user: null as unknown }, error: null as unknown },
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => cfg.storageMode,
  isSupabaseConfigured: () => cfg.storageMode === 'supabase',
  isFirebaseConfigured: () => false,
  getSupabaseUrl: () => 'https://example.supabase.co',
  getSupabaseAnonKey: () => 'anon-key',
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () =>
    cfg.storageMode === 'supabase'
      ? {
          auth: {
            getSession: vi.fn(async () => ({ data: { session: cfg.session }, error: null })),
            getUser: vi.fn(async () => ({
              data: cfg.userResult.data,
              error: cfg.userResult.error,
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
}));

import { revalidateSession } from '../../services/authService';

/** The stored JWT — still inside its expiry window, so getSession() returns it
 *  without ever touching the network. */
const CACHED_SESSION = {
  access_token: 'jwt',
  refresh_token: 'refresh',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: 'u1', email: 'a@b.co' },
};

beforeEach(() => {
  cfg.storageMode = 'supabase';
  cfg.session = CACHED_SESSION;
  cfg.userResult = { data: { user: { id: 'u1' } }, error: null };
});

describe('revalidateSession — deleted-account detection', () => {
  it('reports a live account as valid', async () => {
    const r = await revalidateSession();
    expect(r).toEqual({ valid: true });
  });

  it('reports valid in local mode without asking any server', async () => {
    cfg.storageMode = 'local';
    await expect(revalidateSession()).resolves.toEqual({ valid: true });
  });

  it('treats a missing local session as definitively invalid', async () => {
    cfg.session = null;
    const r = await revalidateSession();
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('No local session');
  });

  it('flags the missing-local-session verdict so callers can tell it apart from a server rejection', async () => {
    // "No Supabase session" is also what a Firebase/Google fallback login looks
    // like; that session is restored on purpose, so it must not be treated the
    // same way as GoTrue saying "this account is gone".
    cfg.session = null;
    const missing = await revalidateSession();
    expect(missing.noLocalSession).toBe(true);

    cfg.session = CACHED_SESSION;
    cfg.userResult = {
      data: { user: null },
      error: { message: 'User from sub claim in JWT does not exist', status: 403 },
    };
    const rejected = await revalidateSession();
    expect(rejected.noLocalSession).toBeUndefined();
  });

  it('detects the GoTrue deleted-user answer (403 "does not exist")', async () => {
    // This is the exact response after deleting the user in the dashboard:
    // the message contains neither "invalid" nor "not found".
    cfg.userResult = {
      data: { user: null },
      error: {
        name: 'AuthApiError',
        message: 'User from sub claim in JWT does not exist',
        status: 403,
        code: 'user_deleted',
      },
    };
    const r = await revalidateSession();
    expect(r.valid).toBe(false);
    expect(r.transient).toBeUndefined();
  });

  it('detects a deleted user even when only the message is present', async () => {
    cfg.userResult = {
      data: { user: null },
      error: { message: 'User from sub claim in JWT does not exist' },
    };
    await expect(revalidateSession()).resolves.toMatchObject({ valid: false });
  });

  it('detects a rejected session by GoTrue error code alone', async () => {
    cfg.userResult = {
      data: { user: null },
      error: { message: 'something unhelpful', status: 400, code: 'session_not_found' },
    };
    await expect(revalidateSession()).resolves.toMatchObject({ valid: false });
  });

  it('detects an expired/bad JWT (401)', async () => {
    cfg.userResult = {
      data: { user: null },
      error: { message: 'Invalid token', status: 401 },
    };
    await expect(revalidateSession()).resolves.toMatchObject({ valid: false });
  });

  it('treats a 500 as transient, NOT as a logout', async () => {
    cfg.userResult = {
      data: { user: null },
      error: { message: 'Internal server error', status: 500 },
    };
    const r = await revalidateSession();
    expect(r.valid).toBe(true);
    expect(r.transient).toBe(true);
  });

  it('treats a rate-limit 429 as transient, NOT as a logout', async () => {
    cfg.userResult = {
      data: { user: null },
      error: { message: 'Request rate limit reached', status: 429 },
    };
    const r = await revalidateSession();
    expect(r.valid).toBe(true);
    expect(r.transient).toBe(true);
  });

  it('reports invalid when the server answers 200 with no user', async () => {
    cfg.userResult = { data: { user: null }, error: null };
    const r = await revalidateSession();
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('No user returned from server');
  });
});
