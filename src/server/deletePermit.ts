/**
 * Account-deletion permits — self-contained, so they survive a serverless hop.
 *
 * WHY THIS EXISTS (live bug)
 * --------------------------
 * The delete flow is two requests:
 *
 *   1. POST /api/auth/delete-account/verify-code (or verify-password)
 *      → proves ownership, mints a permit
 *   2. DELETE /api/auth/account  { deleteToken }
 *      → spends the permit and wipes the account
 *
 * The permit used to live ONLY in the KV store. With Redis that is fine, but a
 * deployment without `REDIS_URL` falls back to a per-process Map — and Vercel
 * runs many instances, each with its own memory, recycled at will. So request 2
 * regularly landed on a different instance than request 1, the lookup found
 * nothing, and the user got "Verification required. Confirm your password or the
 * deletion code first." right after typing a correct code. The same screen could
 * be retried forever without ever succeeding.
 *
 * The fix is to make the permit a SIGNED token instead of a stored lookup:
 *
 *   scdp1.<base64url(claims)>.<base64url(HMAC-SHA256)>
 *
 * It names the account it was minted for (`uid`) and when it dies (`exp`), and
 * is signed with a key derived from server-only configuration — so ANY instance
 * can verify it with no shared state. The KV store is still used, best-effort,
 * to burn permits (single use) and to keep the old opaque tokens working.
 *
 * SECURITY NOTES
 *   • The signature key is derived, domain-separated, from
 *     DELETE_PERMIT_SECRET → APP_SESSION_SECRET → SUPABASE_SERVICE_ROLE_KEY.
 *     All three are server-only; none is shipped to the browser.
 *   • `uid` is inside the signed payload AND compared with the authenticated
 *     caller, so a permit can only ever delete the account it was minted for.
 *   • Losing the store only loses the "single use" hint: re-using a permit
 *     requires the same user's own auth token and can only re-wipe an account
 *     that is already gone.
 */
import crypto from 'node:crypto';

export const DELETE_PERMIT_PREFIX = 'scdp1.';
export const DELETE_PERMIT_TTL_MS = 10 * 60 * 1000;

export interface DeletePermitClaims {
  /** Auth user id this permit was minted for. */
  uid: string;
  /** Expiry, epoch milliseconds. */
  exp: number;
  /** Issued at, epoch milliseconds. */
  iat: number;
  /** Random id — lets a shared store burn the permit exactly once. */
  jti: string;
}

export type DeletePermitFailure = 'malformed' | 'bad-signature' | 'expired' | 'wrong-user';

/**
 * The HMAC key for deletion permits, or null when the deployment has no
 * server-only secret at all.
 *
 * The service-role key is the last fallback on purpose: deletion already
 * requires it (the handler answers 503 without it), so a deployment that can
 * delete an account at all can also sign a permit — no new env var needed.
 */
export function deletePermitKey(
  read: (name: string) => string | undefined
): Buffer | null {
  const secret =
    (read('DELETE_PERMIT_SECRET') || '').trim() ||
    (read('APP_SESSION_SECRET') || '').trim() ||
    (read('SUPABASE_SERVICE_ROLE_KEY') || '').trim();
  if (!secret) return null;
  // Domain separation: this key must never validate an app-session token (or
  // vice versa) even when both are derived from the same secret.
  return crypto.createHash('sha256').update(`${DELETE_PERMIT_PREFIX}key|${secret}`).digest();
}

function sign(payload: string, key: Buffer): string {
  return crypto.createHmac('sha256', key).update(payload).digest('base64url');
}

/** Mint a signed permit for `userId`. */
export function mintDeletePermit(options: {
  userId: string;
  key: Buffer;
  now?: number;
  ttlMs?: number;
  jti?: string;
}): { token: string; claims: DeletePermitClaims } {
  const now = options.now ?? Date.now();
  const claims: DeletePermitClaims = {
    uid: options.userId,
    exp: now + (options.ttlMs ?? DELETE_PERMIT_TTL_MS),
    iat: now,
    jti: options.jti ?? crypto.randomBytes(18).toString('base64url'),
  };
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  return { token: `${DELETE_PERMIT_PREFIX}${payload}.${sign(payload, options.key)}`, claims };
}

/** True when the string even looks like one of ours (cheap pre-filter). */
export function isDeletePermit(token: unknown): token is string {
  return typeof token === 'string' && token.startsWith(DELETE_PERMIT_PREFIX);
}

/**
 * Verify a permit for `userId`. Constant-time signature compare; expiry and
 * owner are both checked.
 */
export function verifyDeletePermit(
  token: string,
  options: { userId: string; key: Buffer; now?: number }
):
  | { ok: true; claims: DeletePermitClaims }
  | { ok: false; reason: DeletePermitFailure } {
  if (!isDeletePermit(token)) return { ok: false, reason: 'malformed' };
  const body = token.slice(DELETE_PERMIT_PREFIX.length);
  const dot = body.lastIndexOf('.');
  if (dot <= 0 || dot === body.length - 1) return { ok: false, reason: 'malformed' };
  const payload = body.slice(0, dot);
  const given = body.slice(dot + 1);

  const expected = Buffer.from(sign(payload, options.key));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return { ok: false, reason: 'bad-signature' };
  }

  let claims: DeletePermitClaims;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as DeletePermitClaims;
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (!claims || typeof claims.uid !== 'string' || !claims.uid || typeof claims.exp !== 'number') {
    return { ok: false, reason: 'malformed' };
  }
  // Owner check BEFORE expiry: a valid-but-foreign permit is not "expired", and
  // the two answers lead to different log lines.
  if (claims.uid !== options.userId) return { ok: false, reason: 'wrong-user' };
  if (claims.exp <= (options.now ?? Date.now())) return { ok: false, reason: 'expired' };
  return { ok: true, claims };
}
