/**
 * Sign-up confirmation codes — the pure half (src/server/signupOtp.ts).
 *
 * These tests pin the two properties that make the flow trustworthy:
 *   1. NOTHING the client sends is trusted blindly — the parked identity is
 *      whitelisted and clamped before it can become `user_metadata`, and a
 *      claimed role can never leave the four the app knows;
 *   2. the copy the VISITOR sees never names an env var, provider or template —
 *      the deployer half lives in `deployerDetail()`'s `detail` field instead.
 */
import { describe, expect, it } from 'vitest';
import {
  SIGNUP_OTP_RESEND_COOLDOWN_MS,
  SIGNUP_OTP_TTL_MS,
  buildSignupCodeEmail,
  normalizeSignupEmail,
  sanitizeSignupMeta,
  signupCodeWasDelivered,
  signupDeliveryMessage,
  signupResendWaitSeconds,
  signupUserMetadata,
} from '../signupOtp';

describe('normalizeSignupEmail', () => {
  it('trims and lowercases a usable address (one spelling = one store key)', () => {
    expect(normalizeSignupEmail('  Riya.Nair@Example.COM ')).toBe('riya.nair@example.com');
  });

  it.each(['', '   ', 'riya', 'riya@', '@example.com', 'a@b', 'has space@example.com'])(
    'rejects %j instead of guessing',
    (raw) => {
      expect(normalizeSignupEmail(raw)).toBe('');
    }
  );

  it('rejects non-strings and absurd lengths', () => {
    expect(normalizeSignupEmail(undefined)).toBe('');
    expect(normalizeSignupEmail(42)).toBe('');
    expect(normalizeSignupEmail(`${'a'.repeat(250)}@example.com`)).toBe('');
  });
});

describe('signupResendWaitSeconds', () => {
  it('lets the first request through', () => {
    expect(signupResendWaitSeconds(undefined, 1_000)).toBe(0);
  });

  it('counts down inside the cooldown and opens up after it', () => {
    const now = 1_000_000;
    expect(signupResendWaitSeconds(now, now)).toBe(Math.ceil(SIGNUP_OTP_RESEND_COOLDOWN_MS / 1000));
    expect(signupResendWaitSeconds(now - SIGNUP_OTP_RESEND_COOLDOWN_MS + 5_000, now)).toBe(5);
    expect(signupResendWaitSeconds(now - SIGNUP_OTP_RESEND_COOLDOWN_MS, now)).toBe(0);
    expect(signupResendWaitSeconds(now - 10 * SIGNUP_OTP_RESEND_COOLDOWN_MS, now)).toBe(0);
  });
});

describe('sanitizeSignupMeta', () => {
  it('keeps a valid identity untouched', () => {
    const meta = sanitizeSignupMeta(
      {
        name: 'Riya Nair',
        role: 'student',
        accountType: 'independent',
        targetExam: 'NEET UG',
        standardClass: 'Class 12',
        subject: 'Biology',
      },
      'riya@example.com'
    );
    expect(meta).toMatchObject({
      name: 'Riya Nair',
      role: 'student',
      accountType: 'independent',
      targetExam: 'NEET UG',
      standardClass: 'Class 12',
      subject: 'Biology',
    });
  });

  it('drops a role it does not know (no privilege escalation via metadata)', () => {
    const meta = sanitizeSignupMeta({ name: 'X', role: 'admin', accountType: 'superuser' }, 'x@y.com');
    expect(meta.role).toBe('student');
    expect(meta.accountType).toBe('independent');
  });

  it('normalises role spellings an operator might type', () => {
    expect(sanitizeSignupMeta({ role: 'Institution Admin' }, 'x@y.com').role).toBe('institution_admin');
    expect(sanitizeSignupMeta({ role: 'TEACHER' }, 'x@y.com').role).toBe('teacher');
  });

  it('falls back to the email local part when no name is given', () => {
    expect(sanitizeSignupMeta({}, 'riya.nair@example.com').name).toBe('riya.nair');
    expect(sanitizeSignupMeta({ name: '   ' }, 'riya@example.com').name).toBe('riya');
  });

  it('clamps lengths and collapses whitespace (never a 10 MB metadata value)', () => {
    const meta = sanitizeSignupMeta(
      { name: `  Riya \n\n Nair ${'x'.repeat(500)}`, city: 'a'.repeat(500) },
      'r@e.com'
    );
    expect(meta.name.length).toBeLessThanOrEqual(80);
    expect(meta.name.startsWith('Riya Nair')).toBe(true);
    expect(meta.city?.length).toBeLessThanOrEqual(60);
  });

  it('drops unknown keys entirely', () => {
    const meta = sanitizeSignupMeta({ name: 'X', isAdmin: true, role: 'student' }, 'x@y.com');
    expect(Object.keys(meta)).not.toContain('isAdmin');
  });

  it('ignores a non-object payload', () => {
    expect(sanitizeSignupMeta('nope', 'x@y.com').role).toBe('student');
    expect(sanitizeSignupMeta(null, 'x@y.com').name).toBe('x');
  });
});

describe('signupUserMetadata', () => {
  it('emits the keys the browser builds a profile from', () => {
    const meta = sanitizeSignupMeta(
      { name: 'Riya', role: 'teacher', accountType: 'institution', subject: 'Physics' },
      'r@e.com'
    );
    const md = signupUserMetadata(meta);
    // authService.signupMetadata() / ensureProfile() read exactly these names.
    expect(md).toMatchObject({
      name: 'Riya',
      role: 'teacher',
      accountType: 'institution',
      subject: 'Physics',
    });
  });

  it('omits blank extras rather than writing empty strings', () => {
    const md = signupUserMetadata(sanitizeSignupMeta({ name: 'Riya' }, 'r@e.com'));
    expect(md.standardClass).toBeUndefined();
    expect(md.institutionName).toBeUndefined();
  });
});

describe('buildSignupCodeEmail', () => {
  const mail = buildSignupCodeEmail({ code: '483920', email: 'riya@example.com', name: 'Riya' });

  it('carries the 6-digit code and the greeting', () => {
    expect(mail.subject).toContain('483920');
    expect(mail.html).toContain('483920');
    expect(mail.text).toContain('483920');
    expect(mail.html).toContain('Riya');
  });

  it('states the validity window from the TTL', () => {
    expect(mail.html).toContain(String(Math.round(SIGNUP_OTP_TTL_MS / 60000)));
  });

  it('escapes user-controlled text (a name can never inject markup)', () => {
    const evil = buildSignupCodeEmail({
      code: '111111',
      email: 'x@y.com',
      name: '<img src=x onerror="alert(1)">',
    });
    expect(evil.html).not.toContain('<img src=x');
    expect(evil.html).toContain('&lt;img src=x');
  });

  it('works without a name (nothing renders as "undefined")', () => {
    const anon = buildSignupCodeEmail({ code: '222222', email: 'x@y.com' });
    expect(anon.html).not.toContain('undefined');
    expect(anon.html).toContain('x@y.com');
  });
});

describe('visitor-facing delivery copy', () => {
  it('says a code is on its way, and never names a provider or env var', () => {
    const msg = signupDeliveryMessage('provider', 'riya@example.com');
    expect(msg).toContain('riya@example.com');
    expect(msg).toMatch(/6-digit/i);
    // The deployer half belongs in `detail`, not on the student's screen.
    for (const leak of ['Supabase', 'Brevo', 'Resend', 'SendGrid', 'EMAIL_API_KEY', 'SMTP', 'provider']) {
      expect(msg).not.toContain(leak);
    }
    expect(signupDeliveryMessage('supabase', 'riya@example.com')).toBe(msg);
  });

  it('separates "nothing could be sent" from "the code is on screen"', () => {
    const devMsg = signupDeliveryMessage(null, 'riya@example.com', true);
    expect(devMsg).toMatch(/on this screen/i);
    // Never claim a code was sent when only the dev echo exists…
    expect(devMsg).not.toMatch(/has been sent/i);
    // …and never name internals on the visitor's screen either.
    for (const leak of ['Supabase', 'Brevo', 'EMAIL_API_KEY', 'provider', 'deployment']) {
      expect(devMsg).not.toContain(leak);
    }

    const msg = signupDeliveryMessage(null, 'riya@example.com');
    expect(msg).toMatch(/could not send/i);
    expect(msg).toContain('riya@example.com');
    expect(signupCodeWasDelivered(null)).toBe(false);
    expect(signupCodeWasDelivered('provider')).toBe(true);
    expect(signupCodeWasDelivered('supabase')).toBe(true);
  });
});
