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
 * pin the security property the fix must not cost: no password, and no
 * password-equivalent, is written to storage.
 */
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

const auth = () => import('../../services/authService');

const PASSWORD = 'Str0ng!passw0rd';

const signup = async (email: string, name = 'Isha Verma') => {
  const { signup: signUp } = await auth();
  return signUp({ email, password: PASSWORD, name, role: 'student', accountType: 'independent' });
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('demo-mode accounts survive a sign-out', () => {
  it('signs in again with the same credentials after signing out', async () => {
    const { signin, signout } = await auth();
    expect((await signup('isha@example.com')).ok).toBe(true);
    await signout();
    expect(localStorage.getItem('sc_auth_session')).toBeNull();

    const again = await signin('isha@example.com', PASSWORD);
    expect(again.ok).toBe(true);
    expect(again.user?.name).toBe('Isha Verma');
  });

  it('rejects a wrong password, and does not reuse a stale session to bypass it', async () => {
    const { signin, writeSession } = await auth();
    await signup('rohan@example.com');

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
    await signup('same@example.com');
    const second = await signup('same@example.com', 'Someone Else');
    expect(second).toMatchObject({ ok: false, error: expect.stringMatching(/already exists/i) });
  });

  it('re-hashes when the password is changed', async () => {
    const { signin, updatePassword } = await auth();
    await signup('mira@example.com');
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

    // And the session payload itself stays password-free.
    expect(localStorage.getItem('sc_auth_session')).not.toContain(PASSWORD);
  });

  it('corrupt registry data is ignored rather than thrown on', async () => {
    localStorage.setItem('sc_demo_accounts', '{');
    const { signin, demoAccountExists } = await auth();
    expect(demoAccountExists('anything@example.com')).toBe(false);
    expect((await signin('anything@example.com', 'x')).ok).toBe(false);
  });
});
