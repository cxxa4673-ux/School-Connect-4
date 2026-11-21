/**
 * Stateless signed account-deletion OTP challenges — survive serverless hops.
 *
 * WHY THIS EXISTS (live bug: "sahi OTP daala fir bhi galat bata raha hai")
 * -----------------------------------------------------------------------
 * Account deletion with OTP is a two-step exchange BEFORE `DELETE /api/auth/account`:
 *
 *   1. POST /api/auth/delete-account/send-code
 *      → delivers a 6-digit code via email/SMS (or Supabase Auth fallback)
 *   2. POST /api/auth/delete-account/verify-code
 *      → checks the 6-digit code and mints `deleteToken` (`scdp1.…`)
 *
 * `deletePermit.ts` previously made `deleteToken` stateless between step 2 and
 * `DELETE /api/auth/account`, yet step 1 → step 2 still kept the pending OTP
 * ONLY in `deleteOtpStore` (per-instance memory whenever `REDIS_URL` is unset).
 * On Vercel serverless:
 *   • Provider email (Brevo/Resend/SendGrid) or SMS (2Factor/Twilio) minted the
 *     code on Instance A; `verify-code` hit Instance B where `deleteOtpStore`
 *     was empty, fell through to `verifyOtpEmailViaSupabase` (which never issued
 *     that code), and rejected a 100% valid OTP!
 *   • Clicking "Resend code" wrote OTP #2 (or `delivery: 'supabase'`) on
 *     Instance A while Instance B kept stale OTP #1 in memory, so `verify-code`
 *     on Instance B compared OTP #2 against OTP #1 and answered
 *     "Invalid code. (4 attempts remaining)".
 *
 * SECURITY DESIGN
 *   • Two domain-separated 256-bit keys are derived from server-only secrets
 *     (`DELETE_PERMIT_SECRET` → `APP_SESSION_SECRET` → `SUPABASE_SERVICE_ROLE_KEY`):
 *       - `signingKey` signs the outer envelope (`scdo1.<payload>.<hmac>`);
 *       - `otpKey` computes `dig = HMAC-SHA256(otpKey, jti|uid|contact|ch|otp)`.
 *   • Because `dig` is an HMAC under a 256-bit server-only secret (never a raw
 *     hash), offline brute-forcing the 6-digit space from `challengeToken` is
 *     cryptographically infeasible without the server secret.
 *   • `uid`, normalised `contact`, `ch` (`email` | `phone`), `dlv`
 *     (`provider` | `supabase`), `exp`, and `jti` are all bound inside the
 *     signed claims. The server still tracks `jti` attempts/burn in
 *     `deleteOtpStore` where shared state is available.
 */
import crypto from 'node:crypto';
import { normalizeIdentifier } from './authCore';
import { normalizeOtpDigits } from '../lib/otpNormalize';

export const DELETE_OTP_CHALLENGE_PREFIX = 'scdo1.';
export const DELETE_OTP_CHALLENGE_TTL_MS = 10 * 60 * 1000;

export type DeleteOtpDelivery = 'provider' | 'supabase';
export type DeleteOtpChannel = 'email' | 'phone';

export interface DeleteOtpChallengeKeys {
  signingKey: Buffer;
  otpKey: Buffer;
}

export interface DeleteOtpChallengeClaims {
  /** Authenticated user id that requested the deletion code. */
  uid: string;
  /** Normalised email or E.164 phone number the code was sent to. */
  contact: string;
  /** Channel used to deliver the code. */
  ch: DeleteOtpChannel;
  /** Whether our server minted the code ('provider') or Supabase Auth did ('supabase'). */
  dlv: DeleteOtpDelivery;
  /** Keyed HMAC of the 6-digit code when `dlv === 'provider'`, empty when `'supabase'`. */
  dig: string;
  /** Expiry epoch ms. */
  exp: number;
  /** Issued-at epoch ms. */
  iat: number;
  /** Unique challenge id for per-challenge attempt counting and single-use burn. */
  jti: string;
}

export type DeleteOtpChallengeFailure =
  | 'malformed'
  | 'bad-signature'
  | 'wrong-user'
  | 'wrong-contact'
  | 'expired'
  | 'wrong-code';

/**
 * Derive domain-separated signing + OTP-HMAC keys from server-only secrets.
 * Distinct prefixes ensure these keys cannot forge `scdp1.` delete permits or
 * `scs1.` app sessions even when derived from the same underlying env secret.
 */
export function deleteOtpChallengeKey(
  read: (name: string) => string | undefined
): DeleteOtpChallengeKeys | null {
  const secret =
    (read('DELETE_PERMIT_SECRET') || '').trim() ||
    (read('APP_SESSION_SECRET') || '').trim() ||
    (read('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  if (!secret) return null;
  return {
    signingKey: crypto
      .createHash('sha256')
      .update(`${DELETE_OTP_CHALLENGE_PREFIX}sign|${secret}`)
      .digest(),
    otpKey: crypto
      .createHash('sha256')
      .update(`${DELETE_OTP_CHALLENGE_PREFIX}otp|${secret}`)
      .digest(),
  };
}

function hmacBase64Url(data: string, key: Buffer): string {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest('base64url');
}

function computeOtpDigest(
  otpKey: Buffer,
  params: { jti: string; uid: string; contact: string; channel: DeleteOtpChannel; code: string }
): string {
  return hmacBase64Url(
    `${params.jti}|${params.uid}|${params.contact}|${params.channel}|${params.code}`,
    otpKey
  );
}

function constantTimeStringEqual(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function isDeleteOtpChallenge(token: unknown): token is string {
  return typeof token === 'string' && token.startsWith(DELETE_OTP_CHALLENGE_PREFIX);
}

/** Mint a stateless signed OTP challenge token for `send-code`. */
export function mintDeleteOtpChallenge(options: {
  userId: string;
  contact: string;
  channel: DeleteOtpChannel;
  delivery: DeleteOtpDelivery;
  otp?: string;
  key: DeleteOtpChallengeKeys;
  now?: number;
  ttlMs?: number;
  jti?: string;
}): { token: string; claims: DeleteOtpChallengeClaims } {
  const now = options.now ?? Date.now();
  const cleanContact = normalizeIdentifier(options.contact);
  const jti = options.jti ?? crypto.randomBytes(16).toString('base64url');
  const cleanOtp = normalizeOtpDigits(options.otp ?? '') || String(options.otp ?? '').trim();
  const dig =
    options.delivery === 'provider'
      ? computeOtpDigest(options.key.otpKey, {
          jti,
          uid: options.userId,
          contact: cleanContact,
          channel: options.channel,
          code: cleanOtp,
        })
      : '';

  const claims: DeleteOtpChallengeClaims = {
    uid: options.userId,
    contact: cleanContact,
    ch: options.channel,
    dlv: options.delivery,
    dig,
    exp: now + (options.ttlMs ?? DELETE_OTP_CHALLENGE_TTL_MS),
    iat: now,
    jti,
  };
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = hmacBase64Url(payload, options.key.signingKey);
  return {
    token: `${DELETE_OTP_CHALLENGE_PREFIX}${payload}.${sig}`,
    claims,
  };
}

/** Verify a signed OTP challenge token for `verify-code`. */
export function verifyDeleteOtpChallenge(
  token: string,
  options: {
    userId: string;
    contact: string;
    code: string;
    key: DeleteOtpChallengeKeys;
    now?: number;
  }
):
  | { ok: true; delivery: DeleteOtpDelivery; claims: DeleteOtpChallengeClaims }
  | { ok: false; reason: DeleteOtpChallengeFailure; claims?: DeleteOtpChallengeClaims } {
  if (!isDeleteOtpChallenge(token)) return { ok: false, reason: 'malformed' };
  const body = token.slice(DELETE_OTP_CHALLENGE_PREFIX.length);
  const dot = body.lastIndexOf('.');
  if (dot <= 0 || dot === body.length - 1) return { ok: false, reason: 'malformed' };
  const payload = body.slice(0, dot);
  const givenSig = body.slice(dot + 1);

  const expectedSig = hmacBase64Url(payload, options.key.signingKey);
  if (!constantTimeStringEqual(expectedSig, givenSig)) {
    return { ok: false, reason: 'bad-signature' };
  }

  let claims: DeleteOtpChallengeClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as DeleteOtpChallengeClaims;
  } catch {
    return { ok: false, reason: 'malformed' };
  }

  if (
    !claims ||
    typeof claims.uid !== 'string' ||
    !claims.uid ||
    typeof claims.contact !== 'string' ||
    !claims.contact ||
    (claims.ch !== 'email' && claims.ch !== 'phone') ||
    (claims.dlv !== 'provider' && claims.dlv !== 'supabase') ||
    typeof claims.exp !== 'number' ||
    typeof claims.jti !== 'string' ||
    !claims.jti
  ) {
    return { ok: false, reason: 'malformed' };
  }

  if (claims.uid !== options.userId) {
    return { ok: false, reason: 'wrong-user', claims };
  }
  const cleanContact = normalizeIdentifier(options.contact);
  if (claims.contact !== cleanContact) {
    return { ok: false, reason: 'wrong-contact', claims };
  }
  if (claims.exp <= (options.now ?? Date.now())) {
    return { ok: false, reason: 'expired', claims };
  }

  if (claims.dlv === 'supabase') {
    return { ok: true, delivery: 'supabase', claims };
  }

  const submitted = normalizeOtpDigits(options.code) || String(options.code ?? '').trim();
  if (!submitted || !claims.dig) {
    return { ok: false, reason: 'wrong-code', claims };
  }
  const expectedDig = computeOtpDigest(options.key.otpKey, {
    jti: claims.jti,
    uid: claims.uid,
    contact: claims.contact,
    channel: claims.ch,
    code: submitted,
  });
  if (!constantTimeStringEqual(expectedDig, claims.dig)) {
    return { ok: false, reason: 'wrong-code', claims };
  }
  return { ok: true, delivery: 'provider', claims };
}
