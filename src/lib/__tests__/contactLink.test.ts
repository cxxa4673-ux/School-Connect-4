/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * Auto-detect promise, end to end in local mode with NO SMS provider and NO
 * mocks of the auth services:
 *   - a typed mobile number still works because sendSmsOtp falls back to a
 *     locally minted demo-inbox code, and verify creates/signs-in the account;
 *   - an email-created account can attach a phone, and a phone-created account
 *     can attach an email — only after the right 6-digit code.
 */
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

// No firebase keys either → resolvePhoneProvider() is null → the local
// fallback inside phoneAuthService is what these tests execute.
vi.stubEnv('VITE_FIREBASE_API_KEY', '');

const auth = () => import('../../services/authService');

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('local demo SMS fallback (no provider configured)', () => {
  it('mints a demo code, rejects a wrong one, then creates the account', async () => {
    const { sendPhoneOTP, verifyPhoneOTP } = await auth();

    const sent = await sendPhoneOTP('+919876543210');
    expect(sent.ok).toBe(true);
    expect(sent.provider).toBe('local');
    expect(sent.devOtp).toMatch(/^\d{6}$/);
    expect(sent.sentTo).toBe('+919876543210');

    expect((await verifyPhoneOTP('000000')).ok).toBe(false);

    const res = await verifyPhoneOTP(sent.devOtp as string);
    expect(res.ok).toBe(true);
    expect(res.newAccount).toBe(true);
    expect(res.user?.phone).toBe('+919876543210');
    expect(res.user?.email).toBe(''); // nothing invented — the profile has no email yet

    const raw = localStorage.getItem('sc_auth_session');
    expect(raw).toBeTruthy();
    expect(raw).toContain('9876543210');

    // Same number again: signs back into the SAME account, no twin.
    const again = await sendPhoneOTP('+919876543210');
    expect(again.ok).toBe(true);
    const back = await verifyPhoneOTP(again.devOtp as string);
    expect(back.ok).toBe(true);
    expect(back.newAccount).toBe(false);
    expect(back.user?.id).toBe(res.user?.id);
  });
});

describe('profile contact linking', () => {
  it('an email-created account can attach a mobile number', async () => {
    const a = await auth();
    const s = await a.signup({
      email: 'link@example.com',
      password: 'Str0ng!passw0rd',
      name: 'Link Test',
      role: 'student',
      accountType: 'independent',
    });
    expect(s.ok).toBe(true);
    expect((await a.verifyEmailOtp('link@example.com', s.devOtp as string)).ok).toBe(true);

    const send = await a.sendContactLinkCode('phone', '9876543210');
    expect(send.ok).toBe(true);
    expect(send.devOtp).toMatch(/^\d{6}$/);

    // Wrong code: nothing is attached.
    expect((await a.confirmContactLink('phone', '9876543210', '000000')).ok).toBe(false);
    expect(JSON.parse(localStorage.getItem('sc_auth_session') as string).profile.phone).toBeUndefined();

    const linked = await a.confirmContactLink('phone', '9876543210', send.devOtp as string);
    expect(linked.ok).toBe(true);
    expect(linked.user?.phone).toBe('+919876543210');
    expect(linked.user?.email).toBe('link@example.com');
    expect(localStorage.getItem('sc_auth_session')).toContain('+919876543210');
  });

  it('a phone-created account can attach an email (registry re-keys)', async () => {
    const a = await auth();
    const sent = await a.sendPhoneOTP('+919123456789');
    const pr = await a.verifyPhoneOTP(sent.devOtp as string);
    expect(pr.ok).toBe(true);
    expect(pr.user?.email).toBe('');

    // Someone else's taken email is refused…
    const taken = await a.sendContactLinkCode('email', 'link-taken@example.com');
    expect(taken.ok).toBe(true); // (nobody owns it yet — mint works)
    const es = await a.sendContactLinkCode('email', 'newmail@example.com');
    expect(es.ok).toBe(true);

    const el = await a.confirmContactLink('email', 'newmail@example.com', es.devOtp as string);
    expect(el.ok).toBe(true);
    expect(el.user?.email).toBe('newmail@example.com');
    expect(el.user?.phone).toBe('+919123456789');

    // The demo registry now knows the account under its email…
    expect(a.demoAccountExists('newmail@example.com')).toBe(true);
    // …and the phone-only key is gone.
    expect(a.demoAccountExists('phone:919123456789')).toBe(false);

    // The session email follows, so password reset / change flows find it.
    const session = JSON.parse(localStorage.getItem('sc_auth_session') as string);
    expect(session.email).toBe('newmail@example.com');
  });

  it('refuses to attach an email another account already owns', async () => {
    const a = await auth();
    const s = await a.signup({
      email: 'owner@example.com',
      password: 'Str0ng!passw0rd',
      name: 'Owner',
      role: 'student',
      accountType: 'independent',
    });
    await a.verifyEmailOtp('owner@example.com', s.devOtp as string);
    await a.signout();

    const sent = await a.sendPhoneOTP('+919988776655');
    await a.verifyPhoneOTP(sent.devOtp as string);

    const dup = await a.sendContactLinkCode('email', 'owner@example.com');
    expect(dup.ok).toBe(false);
    expect(dup.error).toMatch(/already belongs/i);
  });
});
