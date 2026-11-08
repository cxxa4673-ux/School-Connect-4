import crypto from 'crypto';
import type { KVStore } from './core';

const ALLOWED_JWT_ALGS = new Set(['HS256', 'HS384', 'HS512', 'RS256', 'RS384', 'RS512', 'ES256', 'ES384']);

export interface JwtClaimValidationOptions {
  expectedIssuers?: string[];
  expectedAudiences?: string[];
  clockSkewSeconds?: number;
  nowEpochSeconds?: number;
}

export type JwtClaimVerdict =
  | {
      ok: true;
      header: { alg: string; typ?: string; kid?: string };
      payload: Record<string, unknown>;
    }
  | {
      ok: false;
      code:
        | 'MALFORMED_JWT'
        | 'UNSAFE_JWT_ALG'
        | 'MISSING_SUBJECT'
        | 'TOKEN_EXPIRED'
        | 'TOKEN_NOT_YET_VALID'
        | 'INVALID_ISSUER'
        | 'INVALID_AUDIENCE';
      reason: string;
    };

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Validates JWT structural integrity, algorithm safety (explicitly blocking
 * `alg: "none"` and unknown algorithms), expiration (`exp`), issued-at (`iat`
 * / `nbf`), subject (`sub`), issuer (`iss`), and audience (`aud`) BEFORE or
 * alongside cryptographic / upstream auth verification.
 */
export function validateJwtStructureAndClaims(
  token: string,
  options: JwtClaimValidationOptions = {},
): JwtClaimVerdict {
  const trimmed = String(token || '').trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return { ok: false, code: 'MALFORMED_JWT', reason: 'Token is not a three-segment JWT.' };
  }

  const header = decodeBase64UrlJson(parts[0]);
  const payload = decodeBase64UrlJson(parts[1]);
  if (!header || !payload) {
    return { ok: false, code: 'MALFORMED_JWT', reason: 'Token header or payload is invalid JSON.' };
  }

  const alg = String(header.alg || '');
  if (!alg || alg.toLowerCase() === 'none' || !ALLOWED_JWT_ALGS.has(alg)) {
    return { ok: false, code: 'UNSAFE_JWT_ALG', reason: 'Token signing algorithm is not permitted.' };
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!sub) {
    return { ok: false, code: 'MISSING_SUBJECT', reason: 'Token is missing subject claim.' };
  }

  const now = options.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
  const skew = Math.max(0, options.clockSkewSeconds ?? 30);

  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp + skew <= now) {
    return { ok: false, code: 'TOKEN_EXPIRED', reason: 'Token has expired.' };
  }

  if (typeof payload.nbf === 'number' && Number.isFinite(payload.nbf) && payload.nbf - skew > now) {
    return { ok: false, code: 'TOKEN_NOT_YET_VALID', reason: 'Token is not yet valid.' };
  }

  if (typeof payload.iat === 'number' && Number.isFinite(payload.iat) && payload.iat - skew > now + 300) {
    return { ok: false, code: 'TOKEN_NOT_YET_VALID', reason: 'Token issued-at timestamp is in the future.' };
  }

  if (options.expectedIssuers && options.expectedIssuers.length > 0) {
    const iss = typeof payload.iss === 'string' ? payload.iss.replace(/\/+$/, '') : '';
    const allowedIss = options.expectedIssuers.map((i) => i.replace(/\/+$/, ''));
    if (!iss || !allowedIss.includes(iss)) {
      return { ok: false, code: 'INVALID_ISSUER', reason: 'Token issuer does not match project issuer.' };
    }
  }

  if (options.expectedAudiences && options.expectedAudiences.length > 0) {
    const audClaim = payload.aud;
    const audiences = Array.isArray(audClaim)
      ? audClaim.map(String)
      : typeof audClaim === 'string'
        ? [audClaim]
        : [];
    if (!audiences.some((a) => options.expectedAudiences!.includes(a))) {
      return { ok: false, code: 'INVALID_AUDIENCE', reason: 'Token audience is not accepted.' };
    }
  }

  return {
    ok: true,
    header: {
      alg,
      typ: typeof header.typ === 'string' ? header.typ : undefined,
      kid: typeof header.kid === 'string' ? header.kid : undefined,
    },
    payload,
  };
}

export interface SessionFingerprintInput {
  userAgent?: string;
  acceptLanguage?: string;
  secChUa?: string;
  ip?: string;
  country?: string;
}

export interface AnomalyAssessment {
  anomalous: boolean;
  reasons: Array<'device_changed' | 'country_changed' | 'subnet_and_device_changed'>;
  fingerprint: string;
}

export function computeDeviceFingerprint(input: SessionFingerprintInput): string {
  const ua = String(input.userAgent || '').trim().slice(0, 256);
  const lang = String(input.acceptLanguage || '').split(',')[0]?.trim().toLowerCase().slice(0, 32) || '';
  const chUa = String(input.secChUa || '').trim().slice(0, 128);
  return crypto.createHash('sha256').update(`${ua}|${lang}|${chUa}`, 'utf8').digest('hex').slice(0, 24);
}

function ipSubnetPrefix(ip: string | undefined): string {
  const clean = String(ip || '').trim();
  if (!clean) return '';
  if (clean.includes('.')) {
    return clean.split('.').slice(0, 3).join('.');
  }
  if (clean.includes(':')) {
    return clean.split(':').slice(0, 3).join(':').toLowerCase();
  }
  return clean;
}

interface StoredSessionTelemetry {
  fp: string;
  subnet: string;
  country: string;
  seenAt: number;
}

/**
 * Tracks per-user device fingerprint, IP subnet, and edge country code to surface
 * suspicious mid-session jumps (e.g., stolen session token replayed from a new
 * country and browser) without falsely locking out mobile carrier handoffs.
 */
export async function assessSessionAnomaly(
  kv: KVStore,
  userId: string,
  input: SessionFingerprintInput,
  ttlMs = 24 * 60 * 60 * 1000,
): Promise<AnomalyAssessment> {
  const fingerprint = computeDeviceFingerprint(input);
  const subnet = ipSubnetPrefix(input.ip);
  const country = String(input.country || '').trim().toUpperCase().slice(0, 4);
  const key = `sec:fp:${userId}`;

  let prev: StoredSessionTelemetry | null = null;
  try {
    const raw = await kv.get(key);
    if (raw) prev = JSON.parse(raw) as StoredSessionTelemetry;
  } catch {
    prev = null;
  }

  const reasons: AnomalyAssessment['reasons'] = [];
  if (prev) {
    const fpChanged = Boolean(prev.fp && fingerprint && prev.fp !== fingerprint);
    const subnetChanged = Boolean(prev.subnet && subnet && prev.subnet !== subnet);
    const countryChanged = Boolean(prev.country && country && prev.country !== country);

    if (countryChanged) reasons.push('country_changed');
    if (fpChanged && subnetChanged) reasons.push('subnet_and_device_changed');
    else if (fpChanged) reasons.push('device_changed');
  }

  try {
    const nextState: StoredSessionTelemetry = {
      fp: fingerprint,
      subnet,
      country,
      seenAt: Date.now(),
    };
    await kv.set(key, JSON.stringify(nextState), ttlMs);
  } catch {
    // Telemetry persistence is best-effort
  }

  return {
    anomalous: reasons.includes('country_changed') || reasons.includes('subnet_and_device_changed'),
    reasons,
    fingerprint,
  };
}
