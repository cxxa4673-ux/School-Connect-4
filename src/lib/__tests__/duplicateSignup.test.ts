// @vitest-environment jsdom
/**
 * Duplicate-signup tests.
 *
 * Supabase deliberately hides account existence on signUp (anti-enumeration):
 * for an already-registered email it answers success with NO session and an
 * EMPTY `identities` array. The service must translate that into an explicit
 * "already exists" result — otherwise the caller lands on the 6-digit confirm
 * screen waiting for a code Supabase never sends for confirmed accounts.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
  storageMode: 'supabase' as 'local' | 'supabase',
  /** What `supabase.auth.signUp` resolves to for the next call. */
  signUpResult: { data: { user: null as unknown, session: null as unknown }, error: null as unknown },
  upsertCalls: 0,
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => config.storageMode,
  isSupabaseConfigured: () => config.storageMode === 'supabase',
  isFirebaseConfigured: () => false,
  getSupabaseUrl: () => 'https://example.supabase.co',
  getSupabaseAnonKey: () => 'anon-key',
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () =>
    config.storageMode === 'supabase'
      ? { auth: { signUp: vi.fn(async () => ({ ...config.signUpResult })) } }
      : null,
}));

vi.mock('../../services/dataService', () => ({
  upsertCollection: vi.fn(async () => {
    config.upsertCalls += 1;
  }),
  insertNewProfileWithIdRetry: vi.fn(async (profile) => {
    config.upsertCalls += 1;
    return profile;
  }),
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

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: vi.fn(),
}));

import { signup, signUpWithEmail, AuthError } from '../../services/authService';

const payload = (email: string) => ({
  name: 'Test User',
  email,
  password: 'secret123',
  role: 'student' as const,
  accountType: 'independent' as const,
  targetExam: 'JEE Main' as const,
});

beforeEach(() => {
  config.storageMode = 'supabase';
  config.upsertCalls = 0;
  config.signUpResult = { data: { user: null, session: null }, error: null };
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    /* ignore */
  }
});

describe('duplicate signup (supabase mode)', () => {
  it('reports accountExists when Supabase returns an obfuscated user (empty identities)', async () => {
    config.signUpResult = {
      data: { user: { id: 'obfuscated', identities: [] }, session: null },
      error: null,
    };
    const res = await signup(payload('old@example.com'));
    expect(res.ok).toBe(false);
    expect(res.accountExists).toBe(true);
    expect(res.needsConfirmation).toBeFalsy();
    expect(res.error || '').toMatch(/already exists/i);
    // No profile row, no session for a phantom user.
    expect(config.upsertCalls).toBe(0);
  });

  it('still gates a genuinely new account behind confirmation (no regression)', async () => {
    config.signUpResult = {
      data: { user: { id: 'new-user', identities: [{ id: 'ident-1' }] }, session: null },
      error: null,
    };
    const res = await signup(payload('new@example.com'));
    expect(res.ok).toBe(true);
    expect(res.needsConfirmation).toBe(true);
    expect(res.accountExists).toBeFalsy();
  });

  it('still signs straight in when Supabase returns a session (no regression)', async () => {
    config.signUpResult = {
      data: {
        user: { id: 'u1', identities: [{ id: 'ident-1' }] },
        session: { access_token: 't' },
      },
      error: null,
    };
    const res = await signup(payload('instant@example.com'));
    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('instant@example.com');
  });

  it('signUpWithEmail throws auth/email-already-in-use for the obfuscated user', async () => {
    config.signUpResult = {
      data: { user: { id: 'obfuscated', identities: [] }, session: null },
      error: null,
    };
    const err = await signUpWithEmail('old@example.com', 'secret123', { name: 'X' }).catch(
      (e: unknown) => e
    );
    expect(err).toBeInstanceOf(AuthError);
    expect((err as AuthError).code).toBe('auth/email-already-in-use');
  });
});

describe('duplicate signup (local mode)', () => {
  it('flags accountExists for a confirmed local account', async () => {
    config.storageMode = 'local';
    // First signup mints an unconfirmed account + code; confirm it, then retry.
    const first = await signup(payload('dup@example.com'));
    expect(first.ok).toBe(true);
    expect(first.devOtp).toMatch(/^\d{6}$/);
    const { verifyEmailOtp } = await import('../../services/authService');
    const confirmed = await verifyEmailOtp('dup@example.com', first.devOtp as string);
    expect(confirmed.ok).toBe(true);

    const retry = await signup(payload('dup@example.com'));
    expect(retry.ok).toBe(false);
    expect(retry.accountExists).toBe(true);
    expect(retry.error || '').toMatch(/already exists/i);
  });
});
