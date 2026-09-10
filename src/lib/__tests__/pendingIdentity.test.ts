// @vitest-environment jsdom
/**
 * One email = one account (the "role student raha, naam parent wala" bug).
 *
 * Repro from production: sign up as a STUDENT (name A), then — before
 * confirming — sign up again with the SAME email as a PARENT (name B). The
 * second attempt overwrote `sc_pending_signup` while the server kept the
 * FIRST attempt's role, so the confirmed account came out as role=student +
 * name=B: a mixed identity from two different intents.
 *
 * The fix: a fresh parked signup blocks a retry with a DIFFERENT name/role
 * (alreadyPending → finish the first signup), an identical retry stays
 * idempotent, confirmed duplicates clear the parked payload, and the parked
 * name only ever applies to its own email address.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
  storageMode: 'local' as 'local' | 'supabase',
  signUpCalls: 0,
  /** What `supabase.auth.signUp` resolves to. */
  signUpResult: { data: { user: null as unknown, session: null as unknown }, error: null as unknown },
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
      ? {
          auth: {
            signUp: vi.fn(async () => {
              config.signUpCalls += 1;
              return { ...config.signUpResult };
            }),
          },
        }
      : null,
}));

vi.mock('../../services/dataService', () => ({
  upsertCollection: vi.fn(async () => {}),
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
}));

import {
  signup,
  verifyEmailOtp,
  readPendingSignupFor,
  clearPendingSignup,
} from '../../services/authService';

const student = {
  name: 'Riya Nair',
  email: 'same.family@example.com',
  password: 'Student123',
  role: 'student' as const,
  accountType: 'independent' as const,
};
const parentRetry = {
  name: 'Rajesh Sharma',
  email: 'same.family@example.com',
  password: 'Parent1234',
  role: 'parent' as const,
  accountType: 'independent' as const,
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  config.storageMode = 'local';
  config.signUpCalls = 0;
  config.signUpResult = { data: { user: null as unknown, session: null as unknown }, error: null as unknown };
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
});

describe('local mode: same-email retry cannot mix identities', () => {
  it('blocks a different-identity retry and keeps the first attempt intact', async () => {
    const first = await signup(student);
    expect(first.ok).toBe(true);
    expect(first.needsConfirmation).toBe(true);
    expect(first.devOtp).toMatch(/^\d{6}$/);

    const retry = await signup(parentRetry);
    expect(retry.ok).toBe(true);
    expect(retry.needsConfirmation).toBe(true);
    expect(retry.alreadyPending).toBe(true);
    expect(retry.message).toMatch(/one account/i);

    // The parked identity is still the FIRST attempt's — nothing overwritten.
    expect(readPendingSignupFor(student.email)?.name).toBe('Riya Nair');

    // And the first attempt still confirms into exactly what was typed:
    // role=student, name=Riya Nair (never the parent retry's name).
    const verified = await verifyEmailOtp(student.email, first.devOtp as string);
    expect(verified.ok).toBe(true);
    expect(verified.user?.role).toBe('student');
    expect(verified.user?.name).toBe('Riya Nair');
  });

  it('an identical retry stays idempotent (re-mints the code)', async () => {
    const first = await signup(student);
    const retry = await signup({ ...student });
    expect(retry.ok).toBe(true);
    expect(retry.needsConfirmation).toBe(true);
    expect(retry.alreadyPending).toBeUndefined();
    expect(retry.devOtp).toMatch(/^\d{6}$/);
    // Either code path works — the point is the retry was honoured, not blocked.
    expect(first.devOtp).toBeDefined();
  });

  it('a confirmed duplicate clears the parked payload', async () => {
    const first = await signup(student);
    await verifyEmailOtp(student.email, first.devOtp as string);
    // Pending is consumed on verify; plant a stale one to prove the dup clears it.
    localStorage.setItem(
      'sc_pending_signup',
      JSON.stringify({ email: student.email, name: 'Stale Name', at: Date.now() })
    );
    const dup = await signup(parentRetry);
    expect(dup.ok).toBe(false);
    expect(dup.accountExists).toBe(true);
    expect(readPendingSignupFor(student.email)).toBeNull();
  });

  it('an abandoned (>24h) parked signup does not block a fresh one', async () => {
    localStorage.setItem(
      'sc_pending_signup',
      JSON.stringify({ email: student.email, name: 'Old Attempt', role: 'teacher', at: Date.now() - 25 * 60 * 60 * 1000 })
    );
    const fresh = await signup(student);
    expect(fresh.ok).toBe(true);
    expect(fresh.alreadyPending).toBeUndefined();
    expect(readPendingSignupFor(student.email)?.name).toBe('Riya Nair');
  });
});

describe('parked payload is scoped to its own email', () => {
  it('readPendingSignupFor returns null for a different address', () => {
    localStorage.setItem(
      'sc_pending_signup',
      JSON.stringify({ email: 'parent@example.com', name: 'Rajesh Sharma', at: Date.now() })
    );
    expect(readPendingSignupFor('student@example.com')).toBeNull();
    expect(readPendingSignupFor('parent@example.com')?.name).toBe('Rajesh Sharma');
  });

  it('clearPendingSignup(email) only clears the matching address', () => {
    localStorage.setItem(
      'sc_pending_signup',
      JSON.stringify({ email: 'a@example.com', name: 'A', at: Date.now() })
    );
    clearPendingSignup('b@example.com');
    expect(readPendingSignupFor('a@example.com')?.name).toBe('A');
    clearPendingSignup('a@example.com');
    expect(readPendingSignupFor('a@example.com')).toBeNull();
  });
});

describe('supabase mode: the backend is never asked twice for one email', () => {
  const unconfirmedUser = { id: 'auth_unconfirmed_1', identities: [{ id: 'id1' }] };

  it('parks the first attempt and blocks a mixed retry without a second signUp', async () => {
    config.storageMode = 'supabase';
    config.signUpResult = { data: { user: unconfirmedUser, session: null }, error: null };

    const first = await signup(student);
    expect(first.needsConfirmation).toBe(true);
    expect(config.signUpCalls).toBe(1);
    expect(readPendingSignupFor(student.email)?.name).toBe('Riya Nair');

    const retry = await signup(parentRetry);
    expect(retry.alreadyPending).toBe(true);
    expect(retry.needsConfirmation).toBe(true);
    // The mixed retry never reached Supabase, and the parked name is intact.
    expect(config.signUpCalls).toBe(1);
    expect(readPendingSignupFor(student.email)?.name).toBe('Riya Nair');
  });

  it('accountExists clears a parked payload for that email', async () => {
    config.storageMode = 'supabase';
    // Same-identity pending (e.g. user confirmed on another device, then
    // tapped "sign up" again here): no conflict, so Supabase is asked, the
    // empty-identities answer proves the account, and the stale payload dies.
    localStorage.setItem(
      'sc_pending_signup',
      JSON.stringify({ email: student.email, name: student.name, role: 'student', at: Date.now() })
    );
    config.signUpResult = { data: { user: { id: 'x', identities: [] }, session: null }, error: null };
    const dup = await signup(student);
    expect(dup.accountExists).toBe(true);
    expect(readPendingSignupFor(student.email)).toBeNull();
  });

  it('a conflicting retry while the account confirmed elsewhere still guides, never mixes', async () => {
    config.storageMode = 'supabase';
    // Fresh pending from THIS device's unconfirmed attempt; the email may or
    // may not have confirmed elsewhere — either way the retry must not reach
    // Supabase with a second identity, and the message must offer sign-in.
    localStorage.setItem(
      'sc_pending_signup',
      JSON.stringify({ email: student.email, name: student.name, role: 'student', at: Date.now() })
    );
    const retry = await signup(parentRetry);
    expect(retry.alreadyPending).toBe(true);
    expect(config.signUpCalls).toBe(0);
    expect(retry.message).toMatch(/sign in/i);
  });
});
