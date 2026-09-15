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

  // ---------------------------------------------------------------------
  // LOCAL MODE
  //
  // This block used to be a single test asserting
  //   `verifyCurrentUserPassword('anything') === { ok: true }`
  // i.e. it pinned the BUG: local mode short-circuited with `return { ok: true }`
  // on the claim that "local mode never stores a password". It does — saveDemoAccount()
  // writes a salted pbkdf2-100k digest into sc_demo_accounts and findDemoAccount()
  // verifies it. The consequence was that ProfileModal's "prove it is really you"
  // step accepted ANY current password, so an unlocked session alone could rotate
  // the account password and take the account over.
  //
  // These tests pin the fixed behaviour instead.
  // ---------------------------------------------------------------------
  describe('in local mode it verifies the stored digest instead of waving everything through', () => {
    const EMAIL = 'probe.local@example.com';
    const PASSWORD = 'Str0ng!passw0rd';

    beforeEach(async () => {
      cfg.storageMode = 'local';
      localStorage.clear();
      sessionStorage.clear();
      const auth = await import('../../services/authService');
      const res = await auth.signup({
        email: EMAIL,
        password: PASSWORD,
        name: 'Local Probe',
        role: 'teacher',
        accountType: 'independent',
        targetExam: 'JEE Main',
      });
      expect(res.ok).toBe(true);
      // Local signup leaves a pending email confirmation — verify the OTP the
      // way sweepUtils.signupConfirmed() does, then sign in to write the session.
      expect(res.needsConfirmation).toBe(true);
      const verified = await auth.verifyEmailOtp(EMAIL, res.devOtp as string);
      expect(verified.ok).toBe(true);
      const signin = await auth.signin(EMAIL, PASSWORD);
      expect(signin.ok).toBe(true);
    });

    it('rejects a WRONG current password (the account-takeover hole)', async () => {
      const r = await verifyCurrentUserPassword('CompletelyWrong!9');
      expect(r.ok).toBe(false);
      expect(r.error).toBe('Current password is incorrect.');
    });

    it('accepts the RIGHT current password', async () => {
      await expect(verifyCurrentUserPassword(PASSWORD)).resolves.toEqual({ ok: true });
    });

    it('refuses an empty password rather than treating it as proof', async () => {
      const r = await verifyCurrentUserPassword('');
      expect(r.ok).toBe(false);
    });

    it('never touches the Supabase probe client in local mode', async () => {
      await verifyCurrentUserPassword(PASSWORD);
      await verifyCurrentUserPassword('nope');
      expect(probe.signInWithPassword).not.toHaveBeenCalled();
      expect(appClient.signInWithPassword).not.toHaveBeenCalled();
    });

    it('says so when there is no signed-in account to prove anything about', async () => {
      localStorage.removeItem('sc_auth_session');
      sessionStorage.removeItem('sc_auth_session');
      const r = await verifyCurrentUserPassword(PASSWORD);
      expect(r.ok).toBe(false);
      expect(r.error).toBe('No signed-in account found.');
    });

    it('has nothing to prove for a passwordless (phone/Google) local account', async () => {
      // rememberLocalPhoneAccount()/rememberLocalGoogleAccount() register with an
      // empty digest — there is no password secret on them, so refusing here
      // would lock those users out of setting one.
      const auth = await import('../../services/authService');
      auth.rememberLocalPhoneAccount({
        id: 'user_phone_probe',
        name: 'Phone Only',
        role: 'student',
        schoolConnectId: 'SC-STU-0001',
        phone: '+919000000001',
        avatar: '',
      } as never);
      localStorage.setItem(
        'sc_auth_session',
        JSON.stringify({ email: 'phone+919000000001@local', uid: 'user_phone_probe' })
      );
      await expect(verifyCurrentUserPassword('')).resolves.toEqual({ ok: true });
    });
  });
});
