/**
 * @dev-text-gated-downstream
 * ID-token verification errors API response me jaate hain aur UI tak sirf `displayError()` sanitizer se pahunchte hain.
 *
 * Contract: dev-facing string UI tak SIRF sanitizer se pahunchti hai —
 * `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Bina sanitizer ke render karna nahi —
 * devTextHidden.test.tsx pakad lega.
 */
/**
 * Firebase ID-token verification for phone sign-in (server side).
 *
 * The browser gets a Firebase ID token after the SMS code is confirmed. That
 * token is the credential we accept — nothing else. In particular this module
 * exists so the app does NOT need the trick that circulates for this flow:
 * signing in to Supabase with a password derived from the Firebase UID and an
 * internal-email alias. A UID is not a secret, so a prefix+UID "password" is a
 * universal back door, and the alias accounts shadow the real ones.
 *
 * Verification follows Google's documented checks for Firebase ID tokens:
 *   1. RS256 signature over `${header}.${payload}`, using the current Google
 *      public certificates, selected by the token's `kid`.
 *   2. `iss` === https://securetoken.google.com/<projectId>
 *   3. `aud` === <projectId>
 *   4. `exp` / `iat` within skew, `sub` non-empty and <= 128 chars
 *   5. the sign-in method must be `phone` and a phone number must exist —
 *      otherwise a Firebase *password* login could be traded for an app session.
 *
 * No `firebase-admin` dependency is needed: certificate-based verification is a
 * handful of node:crypto calls, which keeps the deploy surface (and the supply
 * chain) smaller. `deps.fetchCerts` is injectable so this is unit-testable
 * without network access.
 */

import crypto from 'node:crypto';

const GOOGLE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
/** Google rotates these rarely; 1h matches the guidance and bounds staleness. */
const CERT_TTL_MS = 60 * 60 * 1000;
/** Clock skew tolerance. */
const SKEW_MS = 5 * 60 * 1000;

export interface FirebaseIdClaims {
  sub: string;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  phone_number?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  firebase?: { sign_in_provider?: string };
}

export type VerifyOutcome = { ok: true; claims: FirebaseIdClaims } | { ok: false; error: string };

/**
 * The Firebase sign-in providers this server will accept for an ID-token
 * session exchange. `phone` covers SMS OTP; `google.com` (and the legacy
 * `google.com` alias under `sign_in_provider`) covers Google sign-in.
 * Anything else — notably Firebase *password* login — is rejected, because a
 * token is an identity proof only for the method the user actually completed.
 */
export const ACCEPTED_FIREBASE_PROVIDERS: ReadonlySet<string> = new Set([
  'phone',
  'google.com',
]);

export interface VerifyDeps {
  /** Firebase project id — also the expected `aud`. */
  projectId: string;
  /** Injectable for tests / air-gapped verification. */
  fetchCerts?: () => Promise<Record<string, string>>;
  nowMs?: number;
}

let certCache: { at: number; map: Record<string, string> } | null = null;

async function fetchGoogleCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() - certCache.at < CERT_TTL_MS) return certCache.map;
  const res = await fetch(GOOGLE_CERT_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`certificate lookup failed with HTTP ${res.status}`);
  const json = (await res.json()) as Record<string, string>;
  if (!json || typeof json !== 'object' || Object.keys(json).length === 0) {
    throw new Error('certificate lookup returned no keys');
  }
  // Only replace the cache on success: a transient failure must not disable
  // sign-in for the next hour.
  certCache = { at: Date.now(), map: json };
  return json;
}

/** Base64url → UTF-8 string / Buffer. */
function fromBase64Url(part: string): Buffer {
  const padded = part.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded + '='.repeat((4 - (padded.length % 4)) % 4), 'base64');
}

/** `kid`-keyed cert PEM → a public key. Accepts an x509 cert or a bare PEM key. */
function publicKeyFromPem(pem: string): crypto.KeyObject {
  try {
    return new crypto.X509Certificate(pem).publicKey;
  } catch {
    return crypto.createPublicKey(pem);
  }
}

export async function verifyFirebaseIdToken(
  idToken: unknown,
  deps: VerifyDeps
): Promise<VerifyOutcome> {
  const token = typeof idToken === 'string' ? idToken.trim() : '';
  if (!token) return { ok: false, error: 'Missing ID token. Complete the OTP step first.' };

  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, error: 'Malformed ID token.' };

  let header: Record<string, unknown>;
  let claims: FirebaseIdClaims;
  try {
    header = JSON.parse(fromBase64Url(parts[0]).toString('utf8'));
    claims = JSON.parse(fromBase64Url(parts[1]).toString('utf8'));
  } catch {
    return { ok: false, error: 'Malformed ID token payload.' };
  }

  if (header.alg !== 'RS256') return { ok: false, error: 'Unsupported token signing algorithm.' };
  const kid = typeof header.kid === 'string' ? header.kid : '';
  if (!kid) return { ok: false, error: 'ID token header has no key id.' };

  const projectId = String(deps.projectId || '').trim();
  if (!projectId) {
    return {
      ok: false,
      error:
        'Phone sign-in is not configured on the server: set FIREBASE_PROJECT_ID (the same project as VITE_FIREBASE_PROJECT_ID) and restart.',
    };
  }

  // Claims first — cheap rejections before a network round-trip for certs.
  const nowSec = Math.floor((deps.nowMs ?? Date.now()) / 1000);
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) {
    return { ok: false, error: 'ID token issuer does not match this project.' };
  }
  if (claims.aud !== projectId) {
    return { ok: false, error: 'ID token audience does not match this project.' };
  }
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec) {
    return { ok: false, error: 'That sign-in token expired. Request a new code.' };
  }
  if (typeof claims.iat !== 'number' || claims.iat > nowSec + SKEW_MS / 1000) {
    return { ok: false, error: 'ID token issued-at time is not valid.' };
  }
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) {
    return { ok: false, error: 'ID token has no valid subject.' };
  }
  const signInProvider = claims.firebase?.sign_in_provider || '';
  if (!ACCEPTED_FIREBASE_PROVIDERS.has(signInProvider)) {
    return {
      ok: false,
      error: `Only phone or Google sign-in can be exchanged here — this token came from "${signInProvider || 'an unknown'} method".`,
    };
  }
  // Phone tokens MUST carry a verified phone number; Google tokens MUST carry
  // an email address. The other claims shape is allowed, but a token with
  // neither cannot be turned into an account the app can render.
  const phone = String(claims.phone_number || '');
  const email = String(claims.email || '').trim().toLowerCase();
  if (signInProvider === 'phone' && !/^\+\d{8,15}$/.test(phone)) {
    return { ok: false, error: 'The verified Firebase account has no phone number on it.' };
  }
  if (signInProvider === 'google.com' && (!email || !email.includes('@'))) {
    return { ok: false, error: 'The verified Firebase Google account has no email on it.' };
  }
  if (signInProvider === 'google.com' && claims.email_verified !== true) {
    return { ok: false, error: 'Google account email must be verified before signing in.' };
  }

  let certs: Record<string, string>;
  try {
    certs = deps.fetchCerts ? await deps.fetchCerts() : await fetchGoogleCerts();
  } catch (err) {
    return {
      ok: false,
      error: `Could not fetch Google's signing certificates (${(err as Error)?.message || 'network error'}), so the token could not be verified.`,
    };
  }
  const pem = certs[kid];
  if (!pem) {
    // Unknown kid: Google may have rotated. Drop the cache once so the next
    // attempt refetches, and reject this token.
    certCache = null;
    return { ok: false, error: 'ID token was signed by an unknown key. Try again.' };
  }

  let verified = false;
  try {
    verified = crypto
      .createVerify('RSA-SHA256')
      .update(`${parts[0]}.${parts[1]}`)
      .verify(publicKeyFromPem(pem), fromBase64Url(parts[2]));
  } catch {
    verified = false;
  }
  if (!verified) return { ok: false, error: 'ID token signature is not valid.' };

  return {
    ok: true,
    claims: {
      ...claims,
      phone_number: phone,
      email: email || claims.email || '',
    },
  };
}
