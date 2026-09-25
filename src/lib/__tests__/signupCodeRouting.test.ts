// @vitest-environment jsdom
/**
 * Sign-up confirmation routing — "Gmail par OTP hi nahi aata", permanently.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * On a Supabase deployment the sign-up code used to depend entirely on
 * Supabase's own confirmation mail: a hard-rate-limited mailer (~2/hour) whose
 * DEFAULT template carries no `{{ .Token }}`, so the 6-digit code the confirm
 * screen asks for is not even in the message. That is the report this file pins
 * shut:
 *
 *   1. signup() ALSO asks this deployment's server for a code, so a working
 *      EMAIL_API_KEY is enough — no Supabase SMTP setup, no template editing;
 *   2. that request is best-effort: if it fails, Supabase's own confirmation
 *      mail (and its link) is still available;
 *   3. verification follows whichever mailer produced the code, and a rejected
 *      code on one route still tries the other — a code that DID arrive must
 *      never be reported as invalid;
 *   4. a resend replaces the mail the user is looking at (same mailer first).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  serverEmail: true,
  /** What `supabase.auth.signUp` resolves to. */
  signUpResult: { data: { user: null as unknown, session: null as unknown }, error: null as unknown },
  /** What `supabase.auth.verifyOtp` resolves to. */
  verifyResult: {
    data: null as null | { user: { id: string; email: string; user_metadata?: Record<string, unknown> } },
    error: null as { message: string } | null,
  },
  calls: [] as string[],
  signUp: vi.fn(),
  verifyOtp: vi.fn(),
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase',
  isSupabaseConfigured: () => true,
  isFirebaseConfigured: () => false,
  isServerEmailAvailable: () => state.serverEmail,
  isServerSmsAvailable: () => false,
  getSupabaseUrl: () => 'https://school.test.supabase.co',
  getSupabaseAnonKey: () => 'anon',
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: {
      signUp: (...args: unknown[]) => {
        state.calls.push('supabase.signUp');
        return state.signUp(...(args as []));
      },
      verifyOtp: (...args: unknown[]) => {
        state.calls.push(`supabase.verify:${(args[0] as { type: string }).type}`);
        return state.verifyOtp(...(args as []));
      },
      getUser: async () => ({ data: { user: null } }),
    },
    rpc: async () => ({ data: null, error: null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
  }),
  createEphemeralAuthClient: () => null,
}));

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: vi.fn(async () => ({})),
  getPersistedFirebaseUser: vi.fn(async () => null),
  signOutOfFirebase: vi.fn(async () => {}),
}));

vi.mock('../../services/dataService', () => ({
  upsertCollection: vi.fn(async () => ({ ok: true })),
}));

const fetchMock = vi.fn();

import {
  clearEmailOtpDelivery,
  emailOtpDeliveryFor,
  resendVerificationEmail,
  signup,
  verifyEmailOtp,
} from '../../services/authService';

/** One queued HTTP outcome for a specific path. */
function queueServer(path: string, body: Record<string, unknown>) {
  fetchMock.mockImplementationOnce(async (url: string) => {
    expect(url).toBe(path);
    return { ok: true, json: async () => body } as unknown as Response;
  });
}

const payload = {
  name: 'Riya Nair',
  email: 'Riya.Nair@Example.com',
  password: 'secret123',
  role: 'student' as const,
  accountType: 'independent' as const,
  targetExam: 'JEE Main' as const,
};

const newUnconfirmedUser = { id: 'auth-1', identities: [{ id: 'ident-1' }] };

beforeEach(() => {
  state.serverEmail = true;
  state.signUpResult = { data: { user: newUnconfirmedUser, session: null }, error: null };
  state.verifyResult = { data: null, error: null };
  state.calls = [];
  state.signUp = vi.fn(async () => ({ ...state.signUpResult }));
  state.verifyOtp = vi.fn(async () => ({ ...state.verifyResult }));
  clearEmailOtpDelivery();
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    /* nothing to clear */
  }
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('signup() asks this deployment to mail the confirmation code', () => {
  it('requests a code and remembers which mailer sent it', async () => {
    queueServer('/api/auth/send-signup-otp', {
      ok: true,
      deliveredVia: 'provider',
      message: 'A 6-digit sign-up code has been sent to riya.nair@example.com.',
    });

    const res = await signup(payload);

    expect(res.ok).toBe(true);
    expect(res.needsConfirmation).toBe(true);
    expect(res.otpMail).toBe('server');
    expect(res.message).toMatch(/6-digit/);
    // The confirm screen must verify at the mailer that produced the code.
    expect(emailOtpDeliveryFor('riya.nair@example.com')).toBe('server');
  });

  it('records the Supabase fallback when the server used Supabase to deliver', async () => {
    queueServer('/api/auth/send-signup-otp', {
      ok: true,
      deliveredVia: 'supabase',
      message: 'A 6-digit sign-up code has been sent to riya.nair@example.com.',
    });

    const res = await signup(payload);

    expect(res.otpMail).toBe('supabase');
    expect(emailOtpDeliveryFor('riya.nair@example.com')).toBe('supabase');
  });

  it('never blocks a sign-up when the code mail fails (Supabase mail still exists)', async () => {
    queueServer('/api/auth/send-signup-otp', {
      ok: false,
      error: 'We could not send a sign-up code right now.',
    });

    const res = await signup(payload);

    expect(res.ok).toBe(true);
    expect(res.needsConfirmation).toBe(true);
    expect(res.otpMail).toBe('none');
    expect(res.otpMailError).toMatch(/could not send/i);
    // Nothing was recorded, so the confirm screen keeps both routes open.
    expect(emailOtpDeliveryFor('riya.nair@example.com')).toBeNull();
  });

  it('still reports an existing account without asking the server for a code', async () => {
    state.signUpResult = { data: { user: { id: 'ghost', identities: [] }, session: null }, error: null };

    const res = await signup(payload);

    expect(res.accountExists).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('verifyEmailOtp() follows the mailer that delivered the code', () => {
  it('verifies at the server first when our mailer sent the code', async () => {
    queueServer('/api/auth/send-signup-otp', { ok: true, deliveredVia: 'provider' });
    await signup(payload);

    queueServer('/api/auth/confirm-signup-otp', {
      ok: true,
      message: 'Sign-up confirmed — your account is ready.',
      user: {
        id: 'auth-1',
        name: 'Riya Nair',
        email: 'riya.nair@example.com',
        role: 'student',
        accountType: 'independent',
        schoolConnectId: 'SC-STU-1234',
        avatar: 'https://example.com/a.png',
        targetExam: 'JEE Main',
        createdAt: '2026-09-25T00:00:00.000Z',
      },
      newAccount: true,
    });

    state.calls = [];
    const res = await verifyEmailOtp('riya.nair@example.com', '483920');

    expect(res.ok).toBe(true);
    expect(res.user?.email).toBe('riya.nair@example.com');
    expect(state.calls).toEqual([]); // Supabase never verified this code
  });

  it('falls through to Supabase when our server rejects the code', async () => {
    queueServer('/api/auth/send-signup-otp', { ok: true, deliveredVia: 'provider' });
    await signup(payload);

    // Our route says "wrong code" — but the mail Supabase itself sent carries a
    // code too, so the chain must not dead-end on the first refusal.
    queueServer('/api/auth/confirm-signup-otp', { ok: false, error: 'That code is invalid or has expired.' });
    state.verifyResult = {
      data: { user: { id: 'auth-1', email: 'riya.nair@example.com' } },
      error: null,
    };

    state.calls = [];
    const res = await verifyEmailOtp('riya.nair@example.com', '111111');

    expect(res.ok).toBe(true);
    expect(state.calls).toEqual(['supabase.verify:signup']);
  });

  it('tries Supabase first when the code came from Supabase', async () => {
    queueServer('/api/auth/send-signup-otp', { ok: true, deliveredVia: 'supabase' });
    await signup(payload);
    state.verifyResult = {
      data: { user: { id: 'auth-1', email: 'riya.nair@example.com' } },
      error: null,
    };

    state.calls = [];
    const res = await verifyEmailOtp('riya.nair@example.com', '222222');

    expect(res.ok).toBe(true);
    // Supabase's /auth/v1/otp mails the Magic-Link template → type 'email'.
    expect(state.calls[0]).toBe('supabase.verify:email');
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/confirm-signup-otp', expect.anything());
  });

  it('reports a real failure only after every route refused', async () => {
    queueServer('/api/auth/send-signup-otp', { ok: true, deliveredVia: 'provider' });
    await signup(payload);

    queueServer('/api/auth/confirm-signup-otp', { ok: false, error: 'That code is invalid or has expired.' });
    state.verifyResult = { data: null, error: { message: 'Token has expired or is invalid' } };

    const res = await verifyEmailOtp('riya.nair@example.com', '000000');

    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/invalid|expired/i);
  });
});

describe('resendVerificationEmail()', () => {
  it('re-sends through our mailer so the code the user types still works', async () => {
    queueServer('/api/auth/send-signup-otp', {
      ok: true,
      deliveredVia: 'provider',
      message: 'A 6-digit sign-up code has been sent to riya.nair@example.com.',
    });

    const res = await resendVerificationEmail('riya.nair@example.com');

    expect(res.ok).toBe(true);
    expect(res.message).toMatch(/6-digit/);
  });

  it('falls back to Supabase when our mailer refuses', async () => {
    queueServer('/api/auth/send-signup-otp', { ok: false, error: 'We could not send a sign-up code right now.' });
    queueServer('/api/auth/resend-verification', { ok: true, message: 'Confirmation email sent again.' });

    const res = await resendVerificationEmail('riya.nair@example.com');

    expect(res.ok).toBe(true);
    expect(res.message).toMatch(/sent again/i);
  });

  it('uses Supabase first when this deployment has no mailer of its own', async () => {
    state.serverEmail = false;
    queueServer('/api/auth/resend-verification', { ok: true, message: 'Confirmation email sent again.' });

    const res = await resendVerificationEmail('riya.nair@example.com');

    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
