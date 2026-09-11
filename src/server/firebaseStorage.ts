/**
 * @dev-text-gated-downstream
 * upload/token-exchange errors API response me jaate hain aur UI tak sirf `displayError()` sanitizer se pahunchte hain.
 *
 * Contract: dev-facing string UI tak SIRF sanitizer se pahunchti hai —
 * `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Bina sanitizer ke render karna nahi —
 * devTextHidden.test.tsx pakad lega.
 */
/**
 * Server-side Firebase Storage uploads — Tarika 1 (no `firebase-admin` dep).
 *
 * This repo deliberately avoids the `firebase-admin` dependency on the server
 * (see firebaseAuth.ts): certificate/credential work is done with `node:crypto`
 * so the deploy surface and supply chain stay small. Firebase Storage follows
 * the same rule here:
 *
 *   1. A Google service-account private key is read from env
 *      (FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY, or a base64 JSON service
 *      account in FIREBASE_SERVICE_ACCOUNT). It is never shipped to the browser.
 *   2. We mint a short-lived RS256 JWT assertion with `node:crypto`.
 *   3. We exchange it for an OAuth2 access token.
 *   4. We upload the bytes to the GCS JSON API for the Firebase Storage bucket.
 *
 * If Firebase is NOT configured this module is inert: every function returns
 * null/false so the caller falls back to Supabase Storage — meaning existing
 * behaviour is unchanged until the operator actually enables Firebase.
 */

import crypto from 'node:crypto';
import { envValue } from '../lib/envValue';

export interface FirebaseStorageConfig {
  /** e.g. "myproject.appspot.com" (Firebase default bucket). */
  bucket: string;
  clientEmail: string;
  /** PEM private key with literal newlines (already unescaped). */
  privateKey: string;
}

/**
 * Read and normalise the Firebase storage configuration from env, or return
 * null when not fully configured. A private key legitimately contains spaces
 * and newlines, so it cannot go through `envValue()` (which treats those as
 * unset) — read it directly and unescape any `\n`.
 */
export function getFirebaseStorageConfig(): FirebaseStorageConfig | null {
  const bucket = envValue('FIREBASE_STORAGE_BUCKET') || envValue('VITE_FIREBASE_STORAGE_BUCKET');
  const clientEmail = envValue('FIREBASE_CLIENT_EMAIL');
  let privateKey =
    process.env.FIREBASE_PRIVATE_KEY ||
    process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY ||
    '';

  // Optional whole-JSON service account (base64) — convenient for Vercel where a
  // multi-line JSON is awkward as an env var.
  const whole = envValue('FIREBASE_SERVICE_ACCOUNT');
  if (!clientEmail && whole) {
    try {
      const parsed = JSON.parse(Buffer.from(whole, 'base64').toString('utf8')) as {
        client_email?: string;
        private_key?: string;
        project_id?: string;
      };
      if (parsed.client_email && parsed.private_key) {
        return {
          bucket:
            bucket ||
            (parsed.project_id ? `${parsed.project_id}.appspot.com` : ''),
          clientEmail: parsed.client_email,
          privateKey: normalizePem(parsed.private_key),
        };
      }
    } catch {
      /* fall through to null below */
    }
  }

  if (!bucket || !clientEmail || !privateKey) return null;
  return { bucket, clientEmail, privateKey: normalizePem(privateKey) };
}

/** Unescape `\n` sequences a single-line env value may hold, then pad to a PEM. */
function normalizePem(key: string): string {
  const unescaped = key.replace(/\\n/g, '\n');
  const trimmed = unescaped.trim();
  if (trimmed.includes('-----BEGIN')) return `${trimmed}\n`;
  // A bare base64 body (no PEM headers) — wrap it.
  return `-----BEGIN PRIVATE KEY-----\n${trimmed}\n-----END PRIVATE KEY-----\n`;
}

/** base64url, no padding (JWT / OAuth requirement). */
function b64url(data: string | Buffer): string {
  const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : data;
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** Mint an RS256 signed JWT assertion (Google service-account auth). */
function signJwt(cfg: FirebaseStorageConfig, scope: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claims = {
    iss: cfg.clientEmail,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const sig = crypto.createSign('RSA-SHA256').update(signingInput).sign(cfg.privateKey);
  return `${signingInput}.${b64url(sig)}`;
}

async function fetchAccessToken(cfg: FirebaseStorageConfig): Promise<string> {
  const assertion = signJwt(
    cfg,
    // Uploads to a Firebase Storage (GCS) bucket.
    'https://www.googleapis.com/auth/devstorage.read_write'
  );
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`Firebase token exchange failed (${res.status}): ${detail}`);
  }
  const data = (await res.json()) as { access_token?: string; error?: string };
  if (!data.access_token) {
    throw new Error(`Firebase token exchange returned no token: ${data.error || '?'}`);
  }
  return data.access_token;
}

export interface FirebaseUploadResult {
  ok: boolean;
  url?: string;
  error?: string;
}

/**
 * Upload bytes to the Firebase Storage bucket. Returns `{ ok:false }` with a
 * human error when Firebase is unconfigured or the upload fails, so callers can
 * fall back to Supabase.
 */
export async function uploadToFirebaseStorage(opts: {
  buffer: Buffer;
  contentType: string;
  /** Object path *inside* the bucket, e.g. "<userId>/<ts>-<file>.png". */
  objectPath: string;
}): Promise<FirebaseUploadResult> {
  const cfg = getFirebaseStorageConfig();
  if (!cfg) return { ok: false, error: 'Firebase Storage is not configured.' };
  if (!cfg.bucket) return { ok: false, error: 'FIREBASE_STORAGE_BUCKET is not set.' };

  try {
    const token = await fetchAccessToken(cfg);
    // GCS JSON simple upload.
    const uploadUrl =
      `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(cfg.bucket)}/o` +
      `?uploadType=media&name=${encodeURIComponent(opts.objectPath)}`;
    const up = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': opts.contentType,
      },
      body: opts.buffer,
    });
    if (!up.ok) {
      const detail = (await up.text().catch(() => '')).slice(0, 200);
      return { ok: false, error: `Firebase upload failed (${up.status}): ${detail}` };
    }
    // M4: the old bare `?alt=media` URL either 403'd (private bucket) or needed
    // a fully PUBLIC bucket (everyone's uploads world-readable). Instead, stamp
    // an unguessable download token on the object: the URL works for anyone who
    // HOLDS it (chat recipients) but cannot be enumerated, matching Firebase's
    // own default sharing model.
    const downloadToken = crypto.randomUUID();
    const metaUrl =
      `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(cfg.bucket)}/o/` +
      encodeURIComponent(opts.objectPath);
    const meta = await fetch(metaUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ metadata: { firebaseStorageDownloadTokens: downloadToken } }),
    });
    if (!meta.ok) {
      const detail = (await meta.text().catch(() => '')).slice(0, 200);
      return { ok: false, error: `Firebase token stamp failed (${meta.status}): ${detail}` };
    }
    const url =
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(cfg.bucket)}/o/` +
      `${encodeURIComponent(opts.objectPath)}?alt=media&token=${downloadToken}`;
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: (err as Error)?.message || 'Firebase upload failed.' };
  }
}
