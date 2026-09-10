/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Demo mode used to be a one-way door: `signin()` only ever compared against the
 * session that was already in storage, so after `signout()` — or on a second
 * device, or with "remember me" off in a fresh tab — the account you had just
 * created could not be signed into again.
 *
 * These run against the real `authService` (no mocks) in local mode, and also
 * pin two security properties the fixes must not cost: no password (or
 * password-equivalent) is written to storage, and a brand-new account cannot
 * reach a session without passing the 6-digit email-confirmation gate.
 */
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const auth = () => import('../../services/authService');

const PASSWORD = 'Str0ng!passw0rd';

const signup = async (email: string, name = 'Isha Verma') => {
  const { signup: signUp } = await auth();
  return signUp({ email, password: PASSWORD, name, role: 'student', accountType: 'independent' });
};

/** Sign-up now gates on a 6-digit code; this completes the gate like the UI does. */
const confirm = async (email: string, code: string) => {
  const { verifyEmailOtp } = await auth();
  return verifyEmailOtp(email, code);
};

/** Signup + confirmation in one step, for tests about other behaviour. */
const signupConfirmed = async (email: string, name = 'Isha Verma') => {
  const res = await signup(email, name);
  expect(res.ok).toBe(true);
  expect(res.needsConfirmation).toBe(true);
  expect(res.devOtp).toMatch(/^\d{6}$/);
  const verified = await confirm(email, res.devOtp as string);
  expect(verified.ok).toBe(true);
  return verified;
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('demo-mode accounts survive a sign-out', () => {
  it('signs in again with the same credentials after signing out', async () => {
    const { signin, signout } = await auth();
    await signupConfirmed('isha@example.com');
    await signout();
    expect(localStorage.getItem('sc_auth_session')).toBeNull();

    const again = await signin('isha@example.com', PASSWORD);
    expect(again.ok).toBe(true);
    expect(again.user?.name).toBe('Isha Verma');
  });

  it('rejects a wrong password, and does not reuse a stale session to bypass it', async () => {
    const { signin, writeSession } = await auth();
    await signupConfirmed('rohan@example.com');

    expect(await signin('rohan@example.com', 'wrong-password')).toMatchObject({
      ok: false,
      error: expect.stringMatching(/Incorrect password/i),
    });

    // Even a remembered session for that email must not make the password moot.
    const raw = localStorage.getItem('sc_auth_session');
    expect(raw).toBeTruthy();
    const session = JSON.parse(raw as string);
    writeSession(JSON.stringify({ ...session, email: 'rohan@example.com' }));
    expect((await signin('rohan@example.com', 'guess')).ok).toBe(false);
  });

  it('tells you the email is taken instead of silently creating a twin', async () => {
    await signupConfirmed('same@example.com');
    const second = await signup('same@example.com', 'Someone Else');
    expect(second).toMatchObject({ ok: false, error: expect.stringMatching(/already exists/i) });
  });

  it('re-hashes when the password is changed', async () => {
    const { signin, updatePassword } = await auth();
    await signupConfirmed('mira@example.com');
    expect((await signin('mira@example.com', PASSWORD)).ok).toBe(true);

    expect((await updatePassword('N3w-Str0ng!key')).ok).toBe(true);
    expect((await signin('mira@example.com', PASSWORD)).ok).toBe(false);
    expect((await signin('mira@example.com', 'N3w-Str0ng!key')).ok).toBe(true);
  });

  it('never writes the password to storage — only a salted digest', async () => {
    const { signup: signUp } = await auth();
    await signUp({
      email: 'noleak@example.com',
      password: PASSWORD,
      name: 'No Leak',
      role: 'student',
      accountType: 'independent',
    });

    const raw = localStorage.getItem('sc_demo_accounts');
    expect(raw).toBeTruthy();
    const store = JSON.parse(raw as string) as Record<string, { hash: string; salt: string; algo: string }>;
    const record = store['noleak@example.com'];
    expect(record.hash).toBeTruthy();
    expect(record.salt).toBeTruthy();
    expect(record.salt).not.toBe(record.hash);
    expect(raw).not.toContain(PASSWORD);
    // Two accounts with the same password must not share a digest.
    await signUp({
      email: 'noleak2@example.com',
      password: PASSWORD,
      name: 'No Leak Two',
      role: 'student',
      accountType: 'independent',
    });
    const again = JSON.parse(localStorage.getItem('sc_demo_accounts') as string) as Record<
      string,
      { hash: string }
    >;
    expect(again['noleak2@example.com'].hash).not.toBe(record.hash);

    // No session exists before confirmation…
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
    // …and the session written after confirmation stays password-free.
    const pending = JSON.parse(localStorage.getItem('sc_pending_confirmation') as string);
    await confirm('noleak@example.com', pending['confirm:noleak@example.com'].code);
    expect(localStorage.getItem('sc_auth_session')).not.toContain(PASSWORD);
  });

  it('corrupt registry data is ignored rather than thrown on', async () => {
    localStorage.setItem('sc_demo_accounts', '{');
    const { signin, demoAccountExists } = await auth();
    expect(demoAccountExists('anything@example.com')).toBe(false);
    expect((await signin('anything@example.com', 'x')).ok).toBe(false);
  });
});

describe('email confirmation gate (local mode)', () => {
  it('signup writes NO session until the 6-digit code is accepted', async () => {
    const res = await signup('gated@example.com');
    expect(res.ok).toBe(true);
    expect(res.needsConfirmation).toBe(true);
    expect(res.devOtp).toMatch(/^\d{6}$/);

    // Dashboard gate: no session, and the password path refuses with
    // needsConfirmation instead of letting the account in.
    expect(localStorage.getItem('sc_auth_session')).toBeNull();
    const { signin } = await auth();
    const blocked = await signin('gated@example.com', PASSWORD);
    expect(blocked.ok).toBe(false);
    expect(blocked.needsConfirmation).toBe(true);

    // A wrong code is rejected and still leaves no session.
    expect((await confirm('gated@example.com', '000000')).ok).toBe(false);
    expect(localStorage.getItem('sc_auth_session')).toBeNull();

    // The right code confirms the account and opens the session.
    const verified = await confirm('gated@example.com', res.devOtp as string);
    expect(verified.ok).toBe(true);
    expect(verified.user?.email).toBe('gated@example.com');
    expect(JSON.parse(localStorage.getItem('sc_auth_session') as string).profile.email).toBe('gated@example.com');

    // Now the password path works normally.
    expect((await signin('gated@example.com', PASSWORD)).ok).toBe(true);
  });

  it('expires codes and invalidates them after five wrong attempts', async () => {
    const res = await signup('expiry@example.com');

    // Age the pending code artificially.
    const map = JSON.parse(localStorage.getItem('sc_pending_confirmation') as string);
    map['confirm:expiry@example.com'].expiresAt = Date.now() - 1000;
    localStorage.setItem('sc_pending_confirmation', JSON.stringify(map));
    const expired = await confirm('expiry@example.com', res.devOtp as string);
    expect(expired.ok).toBe(false);
    expect(expired.error).toMatch(/expired/i);

    // Resend mints a fresh, working code.
    const { resendVerificationEmail } = await auth();
    const resent = await resendVerificationEmail('expiry@example.com');
    expect(resent.ok).toBe(true);
    expect(resent.devOtp).toMatch(/^\d{6}$/);

    // Five wrong tries invalidate it entirely.
    for (let i = 0; i < 4; i++) {
      expect((await confirm('expiry@example.com', '000000')).error).toMatch(/Incorrect/i);
    }
    const fifth = await confirm('expiry@example.com', '000000');
    expect(fifth.error).toMatch(/Too many/i);
    // Even the correct code is dead now — a fresh resend is required.
    expect((await confirm('expiry@example.com', resent.devOtp as string)).error).toMatch(/Send the code again/i);

    const fresh = await resendVerificationEmail('expiry@example.com');
    expect((await confirm('expiry@example.com', fresh.devOtp as string)).ok).toBe(true);
  });

  it('an unconfirmed email keeps its first identity; a confirmed one cannot be re-registered', async () => {
    const first = await signup('retry@example.com'); // left unconfirmed
    // A retry with a DIFFERENT name is not an overwrite: one email = one
    // account, so the first (unconfirmed) attempt must be finished first.
    // (The old behaviour — silently adopting the re-signup name — is what
    // produced mixed student/parent accounts; see pendingIdentity.test.ts.)
    const retry = await signup('retry@example.com', 'Renamed Person');
    expect(retry.ok).toBe(true);
    expect(retry.needsConfirmation).toBe(true);
    expect(retry.alreadyPending).toBe(true);

    // The ORIGINAL code still confirms into the ORIGINAL identity.
    const verified = await confirm('retry@example.com', first.devOtp as string);
    expect(verified.ok).toBe(true);
    expect(verified.user?.name).toBe('Isha Verma');

    const taken = await signup('retry@example.com');
    expect(taken.ok).toBe(false);
    expect(taken.error).toMatch(/already exists/i);
  });
});
