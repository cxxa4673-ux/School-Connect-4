/**
 * @vitest-environment jsdom
 *
 * `verifyCurrentUserPassword()` answers one question: "is this the password for
 * the account that is signed in right now?" It is called from a profile modal
 * before a destructive action.
 *
 * It used to answer that by calling `signInWithPassword` on the APP's Supabase
 * client — the one built with `persistSession: true`. Which meant every
 * password check:
 *
 *   1. overwrote the stored session (a second login for the same user),
 *   2. rotated the refresh token, invalidating tokens held by other
 *      devices/tabs of the same account,
 *   3. fired a `SIGNED_IN` event that every `onAuthStateChange` subscriber
 *      reacted to — profile refetches from a modal that wanted a yes/no.
 *
 * These tests pin the check to a throwaway client that persists and refreshes
 * nothing, and assert the app client is never used to sign in.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const cfg = vi.hoisted(() => ({
  storageMode: 'supabase' as 'local' | 'supabase',
  email: 'me@westhigh.edu' as string | undefined,
  /** What the probe's signInWithPassword returns. */
  signInError: null as null | { message: string },
}));

const probe = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
}));

const appClient = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  getUser: vi.fn(),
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
            getUser: appClient.getUser,
            // If the implementation regressed to signing in on the app client,
            // these spies would record it.
            signInWithPassword: appClient.signInWithPassword,
            signOut: appClient.signOut,
          },
        }
      : null,
  createEphemeralAuthClient: () => ({
    auth: {
      signInWithPassword: probe.signInWithPassword,
      signOut: probe.signOut,
    },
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

vi.mock('../../services/dataService', () => ({
  upsertCollection: vi.fn(async () => {}),
}));

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: vi.fn(),
}));

import { verifyCurrentUserPassword } from '../../services/authService';

beforeEach(() => {
  vi.clearAllMocks();
  cfg.storageMode = 'supabase';
  cfg.email = 'me@westhigh.edu';
  cfg.signInError = null;
  appClient.getUser.mockResolvedValue({ data: { user: { id: 'u1', email: cfg.email } }, error: null });
  probe.signInWithPassword.mockImplementation(async () => ({ data: {}, error: cfg.signInError }));
});

describe('verifyCurrentUserPassword — checks the password without disturbing the session', () => {
  it('accepts a correct password', async () => {
    await expect(verifyCurrentUserPassword('right')).resolves.toEqual({ ok: true });
  });

  it('rejects a wrong password', async () => {
    cfg.signInError = { message: 'Invalid login credentials' };
    const r = await verifyCurrentUserPassword('wrong');
    expect(r.ok).toBe(false);
    expect(r.error).toBe('Incorrect password.');
  });

  it('NEVER signs in on the app client (the bug this pins)', async () => {
    await verifyCurrentUserPassword('right');
    // The password must be checked on the throwaway client only.
    expect(appClient.signInWithPassword).not.toHaveBeenCalled();
    expect(appClient.signOut).not.toHaveBeenCalled();
    expect(probe.signInWithPassword).toHaveBeenCalledWith({
      email: 'me@westhigh.edu',
      password: 'right',
    });
  });

  it('reads the email from the live session without signing in', async () => {
    await verifyCurrentUserPassword('right');
    expect(appClient.getUser).toHaveBeenCalled();
  });

  it('revokes the throwaway session afterwards so no refresh token is orphaned', async () => {
    await verifyCurrentUserPassword('right');
    expect(probe.signOut).toHaveBeenCalled();
  });

  it('still revokes the throwaway session when the password is wrong', async () => {
    cfg.signInError = { message: 'Invalid login credentials' };
    await verifyCurrentUserPassword('wrong');
    expect(probe.signOut).toHaveBeenCalled();
  });

  it('does not report success when a probe sign-out fails — but does not fail the verdict either', async () => {
    probe.signOut.mockRejectedValueOnce(new Error('network down'));
    // The password WAS correct; a failed clean-up must not flip the verdict.
    await expect(verifyCurrentUserPassword('right')).resolves.toEqual({ ok: true });
  });

  it('refuses when the signed-in account has no email', async () => {
    cfg.email = undefined;
    appClient.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const r = await verifyCurrentUserPassword('right');
    expect(r.ok).toBe(false);
    expect(r.error).toBe('No signed-in account found.');
    expect(probe.signInWithPassword).not.toHaveBeenCalled();
  });

  it('reports ok in local mode — there is no stored password to check', async () => {
    cfg.storageMode = 'local';
    await expect(verifyCurrentUserPassword('anything')).resolves.toEqual({ ok: true });
    expect(probe.signInWithPassword).not.toHaveBeenCalled();
  });
});
