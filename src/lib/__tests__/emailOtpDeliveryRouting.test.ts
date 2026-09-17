// @vitest-environment jsdom
/**
 * Email login-OTP delivery routing.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * On a Supabase-mode deployment there are TWO mailers that can deliver a login
 * code: Supabase's own (`supabase.auth.signInWithOtp`) and this project's server
 * (`POST /api/auth/send-login-otp`, backed by EMAIL_API_KEY — Brevo/Resend —
 * with a Supabase fallback of its own). Whichever one mails the code is the ONLY
 * one that can verify it.
 *
 * The old code hard-coded the Supabase route whenever the storage mode was
 * Supabase, so a deployment with a healthy Brevo/Resend key still mailed through
 * Supabase's rate-limited default SMTP — which is exactly the "Gmail par OTP hi
 * nahi aata" report this file pins shut:
 *
 *   1. the deployment's own mailer is tried FIRST when `/api/public-config`
 *      says it exists (`channels.email`);
 *   2. a failed send falls through to the other mailer instead of dead-ending;
 *   3. verification follows the mailer that delivered, not a fixed route;
 *   4. a WRONG code never spends the second mailer's rate limit.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  /** The deployment has its own mail provider behind /api/auth/send-login-otp. */
  serverEmail: false,
  /** What Supabase's signInWithOtp resolves to for the next call. */
  supabaseSend: { error: null as { message: string } | null },
  /** What Supabase's verifyOtp resolves to for the next call. */
  supabaseVerify: {
    data: null as null | { user: { id: string; email: string; user_metadata?: Record<string, unknown> } },
    error: null as { message: string } | null,
  },
  /** Responses for POST /api/auth/send-login-otp (in order). */
  serverSend: [] as Array<{ ok: boolean; message?: string; error?: string; devOtp?: string }>,
  /** Responses for POST /api/auth/verify-login-otp (in order). */
  serverVerify: [] as Array<Record<string, unknown>>,
  calls: [] as string[],
  signInWithOtp: vi.fn(async () => ({ ...state.supabaseSend })),
  verifyOtp: vi.fn(async () => ({ ...state.supabaseVerify })),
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
      signInWithOtp: (...args: unknown[]) => {
        state.calls.push('supabase.send');
        return state.signInWithOtp(...(args as []));
      },
      verifyOtp: (...args: unknown[]) => {
        state.calls.push('supabase.verify');
        return state.verifyOtp(...(args as []));
      },
    },
  }),
  createEphemeralAuthClient: () => null,
}));

// The email-OTP path never touches Firebase; the mock exists so importing
// authService does not drag the real SDK in.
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
  rememberEmailOtpDelivery,
  requestLoginOtp,
  verifyLoginOtp,
} from '../../services/authService';

/** One POST /api/auth/send-login-otp or /api/auth/verify-login-otp outcome. */
function queueServer(path: '/api/auth/send-login-otp' | '/api/auth/verify-login-otp', body: Record<string, unknown>) {
  fetchMock.mockImplementationOnce(async (url: string) => {
    expect(url).toBe(path);
    return { ok: true, json: async () => body } as unknown as Response;
  });
}

beforeEach(() => {
  state.serverEmail = false;
  state.supabaseSend = { error: null };
  state.supabaseVerify = { data: { user: { id: 'su-1', email: 'a@b.com' } }, error: null };
  state.serverSend = [];
  state.serverVerify = [];
  state.calls = [];
  state.signInWithOtp.mockClear();
  state.verifyOtp.mockClear();
  clearEmailOtpDelivery();
  try {
    sessionStorage.clear();
  } catch {
    /* nothing to clear */
  }
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('email login OTP — send routing', () => {
  it("uses the deployment's OWN mailer first when /api/public-config reported one", async () => {
    state.serverEmail = true;
    queueServer('/api/auth/send-login-otp', { ok: true, message: 'sent by brevo' });

    const res = await requestLoginOtp('A@B.com', 'email');

    expect(res.ok).toBe(true);
    expect(res.delivery).toBe('server');
    expect(state.calls).toEqual([]); // Supabase's mailer was never asked
    expect(emailOtpDeliveryFor('a@b.com')).toBe('server');
  });

  it('falls back to the server mailer when Supabase rate-limits the send', async () => {
    state.serverEmail = false; // no info → Supabase is the primary route
    state.supabaseSend = { error: { message: 'Email rate limit exceeded' } };
    queueServer('/api/auth/send-login-otp', { ok: true, message: 'sent by the server' });

    const res = await requestLoginOtp('student@gmail.com', 'email');

    expect(res.ok).toBe(true);
    expect(res.message).toBe('sent by the server');
    expect(res.delivery).toBe('server');
    expect(state.calls).toEqual(['supabase.send']);
  });

  it('falls back to Supabase when the server has no mail provider', async () => {
    queueServer('/api/auth/send-login-otp', {
      ok: false,
      error: 'We could not send a code to student@gmail.com right now. Please try again in a little while.',
    });

    const res = await requestLoginOtp('student@gmail.com', 'email');

    expect(res.ok).toBe(true);
    expect(res.delivery).toBe('supabase');
    expect(state.calls).toEqual(['supabase.send']);
  });

  it('reports the SPECIFIC failure (not the generic one) when both mailers refuse', async () => {
    state.supabaseSend = { error: { message: 'Email rate limit exceeded' } };
    queueServer('/api/auth/send-login-otp', {
      ok: false,
      error: 'We could not send a code to student@gmail.com right now. Please try again in a little while.',
    });

    const res = await requestLoginOtp('student@gmail.com', 'email');

    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/rate limit/i);
    expect(emailOtpDeliveryFor('student@gmail.com')).toBeNull();
  });

  it('rejects an identifier that is not an email address before any send', async () => {
    const res = await requestLoginOtp('not-an-email', 'email');
    expect(res.ok).toBe(false);
    expect(state.calls).toEqual([]);
  });
});

describe('email login OTP — verification follows the mailer that delivered', () => {
  it('verifies a server-mailed code at the server (never at Supabase)', async () => {
    rememberEmailOtpDelivery('a@b.com', 'server');
    queueServer('/api/auth/verify-login-otp', {
      ok: true,
      user: { id: 'u1', name: 'Test', email: 'a@b.com', role: 'student' },
      newAccount: false,
    });

    const res = await verifyLoginOtp('a@b.com', '123456', 'email');

    expect(res.ok).toBe(true);
    expect(state.calls).toEqual([]); // supabase.verifyOtp NOT called
    // A spent code forgets where it came from.
    expect(emailOtpDeliveryFor('a@b.com')).toBeNull();
  });

  it('verifies a Supabase-mailed code at Supabase (never at the server)', async () => {
    rememberEmailOtpDelivery('a@b.com', 'supabase');

    const res = await verifyLoginOtp('a@b.com', '123456', 'email');

    expect(res.ok).toBe(true);
    expect(state.calls).toEqual(['supabase.verify']);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does NOT burn the other channel when the code is simply wrong', async () => {
    rememberEmailOtpDelivery('a@b.com', 'supabase');
    state.supabaseVerify = { data: null, error: { message: 'Token has expired or is invalid' } };

    const res = await verifyLoginOtp('a@b.com', '000000', 'email');

    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/invalid/i);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(state.calls).toEqual(['supabase.verify']);
  });

  it('falls through to the other channel when the route itself is unreachable', async () => {
    rememberEmailOtpDelivery('a@b.com', 'supabase');
    state.supabaseVerify = { data: null, error: { message: 'Failed to fetch' } };
    queueServer('/api/auth/verify-login-otp', {
      ok: true,
      user: { id: 'u2', name: 'Test', email: 'a@b.com', role: 'student' },
    });

    const res = await verifyLoginOtp('a@b.com', '123456', 'email');

    expect(res.ok).toBe(true);
    expect(state.calls).toEqual(['supabase.verify']);
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/verify-login-otp', expect.anything());
  });

  it('remembers delivery per address, and only for a while', () => {
    rememberEmailOtpDelivery('one@b.com', 'server');
    expect(emailOtpDeliveryFor('one@b.com')).toBe('server');
    expect(emailOtpDeliveryFor('two@b.com')).toBeNull();

    // A stale record must not route a fresh code to the wrong mailer.
    sessionStorage.setItem(
      'sc_email_otp_delivery',
      JSON.stringify({ email: 'three@b.com', delivery: 'supabase', at: Date.now() - 16 * 60 * 1000 })
    );
    expect(emailOtpDeliveryFor('three@b.com')).toBeNull();
  });
});
