import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeOtpDigits } from '../../lib/otpNormalize';
import { normalizePhoneE164 } from '../../lib/phoneE164';
import { consumeOtp, type OtpStore } from '../authCore';
import { deletePermitKey, verifyDeletePermit } from '../deletePermit';
import {
  DELETE_OTP_CHALLENGE_PREFIX,
  DELETE_OTP_CHALLENGE_TTL_MS,
  deleteOtpChallengeKey,
  isDeleteOtpChallenge,
  mintDeleteOtpChallenge,
  verifyDeleteOtpChallenge,
} from '../deleteOtpChallenge';

const SECRET = 'unit-test-service-role-secret-key-0123456789';
const keyFrom = (env: Record<string, string | undefined>) =>
  deleteOtpChallengeKey((k) => env[k]);

describe('normalizeOtpDigits', () => {
  it('strips spaces, hyphens, and zero-width characters from pasted codes', () => {
    expect(normalizeOtpDigits(' 123 456 ')).toBe('123456');
    expect(normalizeOtpDigits('123-456')).toBe('123456');
    expect(normalizeOtpDigits('\u200B98\u00A076\u200D54')).toBe('987654');
  });

  it('converts Devanagari, Bengali, Arabic-Indic, and Fullwidth digits to ASCII', () => {
    expect(normalizeOtpDigits('१२३४५६')).toBe('123456');
    expect(normalizeOtpDigits('১২৩৪৫৬')).toBe('123456');
    expect(normalizeOtpDigits('١٢٣٤٥٦')).toBe('123456');
    expect(normalizeOtpDigits('۱۲۳۴۵۶')).toBe('123456');
    expect(normalizeOtpDigits('１２３４５６')).toBe('123456');
  });
});

describe('normalizePhoneE164 — Indian trunk-zero numbers', () => {
  it('strips the leading trunk 0 on 11-digit Indian mobile numbers', () => {
    expect(normalizePhoneE164('09876543210')).toEqual({
      ok: true,
      value: '+919876543210',
    });
    expect(normalizePhoneE164('+91 098765 43210')).toEqual({
      ok: true,
      value: '+919876543210',
    });
  });
});

describe('deleteOtpChallenge — stateless serverless OTP verification', () => {
  const key = keyFrom({ SUPABASE_SERVICE_ROLE_KEY: SECRET })!;

  it('verifies a provider-delivered OTP on a cold instance with zero shared state', () => {
    const { token } = mintDeleteOtpChallenge({
      userId: '11111111-2222-3333-4444-555555555555',
      contact: 'Student@Example.com ',
      channel: 'email',
      delivery: 'provider',
      otp: '482910',
      key,
      now: 1_700_000_000_000,
    });
    expect(token.startsWith(DELETE_OTP_CHALLENGE_PREFIX)).toBe(true);
    expect(isDeleteOtpChallenge(token)).toBe(true);

    const verdict = verifyDeleteOtpChallenge(token, {
      userId: '11111111-2222-3333-4444-555555555555',
      contact: 'student@example.com',
      code: '482 910',
      key,
      now: 1_700_000_030_000,
    });
    expect(verdict.ok).toBe(true);
    if (verdict.ok) {
      expect(verdict.delivery).toBe('provider');
      expect(verdict.claims.contact).toBe('student@example.com');
    }
  });

  it('accepts regional Devanagari digits and E.164-normalised Indian phone variants', () => {
    const { token } = mintDeleteOtpChallenge({
      userId: 'user-phone-1',
      contact: '9876543210',
      channel: 'phone',
      delivery: 'provider',
      otp: '739204',
      key,
      now: 1_700_000_000_000,
    });

    const verdict = verifyDeleteOtpChallenge(token, {
      userId: 'user-phone-1',
      contact: '09876543210',
      code: '७३९२०४',
      key,
      now: 1_700_000_010_000,
    });
    expect(verdict.ok).toBe(true);
  });

  it('returns wrong-code with claims.jti intact so per-challenge attempts can be counted', () => {
    const { token, claims } = mintDeleteOtpChallenge({
      userId: 'user-1',
      contact: 'a@b.in',
      channel: 'email',
      delivery: 'provider',
      otp: '111222',
      key,
      now: 1_700_000_000_000,
    });

    const verdict = verifyDeleteOtpChallenge(token, {
      userId: 'user-1',
      contact: 'a@b.in',
      code: '111223',
      key,
      now: 1_700_000_005_000,
    });
    expect(verdict).toEqual({
      ok: false,
      reason: 'wrong-code',
      claims,
    });
  });

  it('marks Supabase-delivered challenges so the server delegates digit verification to GoTrue', () => {
    const { token } = mintDeleteOtpChallenge({
      userId: 'user-supa',
      contact: 'teacher@school.in',
      channel: 'email',
      delivery: 'supabase',
      key,
      now: 1_700_000_000_000,
    });
    const verdict = verifyDeleteOtpChallenge(token, {
      userId: 'user-supa',
      contact: 'teacher@school.in',
      code: '654321',
      key,
      now: 1_700_000_005_000,
    });
    expect(verdict.ok).toBe(true);
    if (verdict.ok) {
      expect(verdict.delivery).toBe('supabase');
      expect(verdict.claims.dig).toBe('');
    }
  });

  it('refuses expired, wrong-user, wrong-contact, and tampered challenges', () => {
    const now = 1_700_000_000_000;
    const { token } = mintDeleteOtpChallenge({
      userId: 'owner-1',
      contact: 'owner@school.in',
      channel: 'email',
      delivery: 'provider',
      otp: '909090',
      key,
      now,
    });

    expect(
      verifyDeleteOtpChallenge(token, {
        userId: 'owner-2',
        contact: 'owner@school.in',
        code: '909090',
        key,
        now,
      }).ok
    ).toBe(false);

    expect(
      verifyDeleteOtpChallenge(token, {
        userId: 'owner-1',
        contact: 'other@school.in',
        code: '909090',
        key,
        now,
      }).ok
    ).toBe(false);

    const expired = verifyDeleteOtpChallenge(token, {
      userId: 'owner-1',
      contact: 'owner@school.in',
      code: '909090',
      key,
      now: now + DELETE_OTP_CHALLENGE_TTL_MS,
    });
    expect(expired).toMatchObject({ ok: false, reason: 'expired' });

    const tampered = token.slice(0, -2) + (token.endsWith('aa') ? 'bb' : 'aa');
    expect(
      verifyDeleteOtpChallenge(tampered, {
        userId: 'owner-1',
        contact: 'owner@school.in',
        code: '909090',
        key,
        now,
      })
    ).toEqual({ ok: false, reason: 'bad-signature' });
  });

  it('uses domain-separated keys that cannot cross-verify as delete permits', () => {
    const permitKey = deletePermitKey((k) => ({ SUPABASE_SERVICE_ROLE_KEY: SECRET })[k])!;
    const { token } = mintDeleteOtpChallenge({
      userId: 'owner-1',
      contact: 'owner@school.in',
      channel: 'email',
      delivery: 'provider',
      otp: '123456',
      key,
    });
    expect(verifyDeletePermit(token, { userId: 'owner-1', key: permitKey }).ok).toBe(false);
  });
});

describe('consumeOtp — Unicode & formatted digits vs wrong guesses', () => {
  it('accepts formatted/Devanagari OTPs and still increments attempts on wrong guesses', () => {
    const now = Date.now();
    const store: OtpStore = new Map([
      [
        'student@school.in',
        {
          identifier: 'student@school.in',
          otp: '314159',
          expiresAt: now + 60_000,
          attempts: 0,
          createdAt: now,
        },
      ],
    ]);

    const bad = consumeOtp(store, 'student@school.in', 'wrong', now);
    expect(bad.ok).toBe(false);
    expect(store.get('student@school.in')?.attempts).toBe(1);

    const good = consumeOtp(store, 'student@school.in', '३१४ १५९', now);
    expect(good.ok).toBe(true);
  });
});

describe('server.ts account-deletion OTP & wipe invariants', () => {
  const serverSrc = fs.readFileSync(
    path.resolve(__dirname, '../../../server.ts'),
    'utf8'
  );

  it('only persists deleteOtpStore AFTER delivery succeeds and never wipes active codes on failed resends', () => {
    const sendStart = serverSrc.indexOf("app.post('/api/auth/delete-account/send-code'");
    const verifyStart = serverSrc.indexOf("app.post('/api/auth/delete-account/verify-code'");
    expect(sendStart).toBeGreaterThan(-1);
    expect(verifyStart).toBeGreaterThan(sendStart);
    const sendHandler = serverSrc.slice(sendStart, verifyStart);

    // Must not delete an already-mailed OTP when a resend hits a 503/rate-limit.
    expect(sendHandler).not.toContain('deleteOtpStore.delete(cleanContact)');
    // Main `deleteOtpStore.set` must occur AFTER `if (!sent && !deleteDevOtp)` guard.
    const deadEndCheck = sendHandler.indexOf('if (!sent && !deleteDevOtp)');
    const mainStoreWrite = sendHandler.lastIndexOf('await deleteOtpStore.set(cleanContact');
    expect(deadEndCheck).toBeGreaterThan(-1);
    expect(mainStoreWrite).toBeGreaterThan(deadEndCheck);
    expect(sendHandler).toContain('mintDeleteOtpChallenge');
  });

  it('verifies stateless challengeTokens and tries email/signup/magiclink on GoTrue verify', () => {
    const verifyHelperStart = serverSrc.indexOf('async function verifyOtpEmailViaSupabase');
    const verifyHelperEnd = serverSrc.indexOf('\n}', verifyHelperStart);
    const verifyHelper = serverSrc.slice(verifyHelperStart, verifyHelperEnd);
    expect(verifyHelper).toContain("'email', 'signup', 'magiclink'");
    expect(verifyHelper).toContain('normalizeOtpDigits');

    const verifyStart = serverSrc.indexOf("app.post('/api/auth/delete-account/verify-code'");
    const pwStart = serverSrc.indexOf("app.post('/api/auth/delete-account/verify-password'");
    const verifyHandler = serverSrc.slice(verifyStart, pwStart);
    expect(verifyHandler).toContain('verifyDeleteOtpChallenge');
  });

  it('wipes study_friends by friend_school_connect_id, guards non-UUID accounts, and revokes sessions', () => {
    const delStart = serverSrc.indexOf("app.delete('/api/auth/account'");
    const nextApp = serverSrc.indexOf('\napp.', delStart + 10);
    const delHandler = serverSrc.slice(delStart, nextApp);

    expect(delHandler).not.toContain("'study_friends', 'friend_id'");
    expect(delHandler).toContain("'study_friends', 'friend_school_connect_id'");
    expect(delHandler).toContain('DELETE_UUID_RE.test(uid)');
    expect(delHandler).toContain('revokeAllForUser(uid)');
    expect(delHandler).toContain('retryDeleteToken');
  });
});
