import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DELETE_PERMIT_PREFIX,
  DELETE_PERMIT_TTL_MS,
  deletePermitKey,
  isDeletePermit,
  mintDeletePermit,
  verifyDeletePermit,
} from '../deletePermit';

/**
 * "Code sahi dala, phir bhi 'Verification required'" — the delete permit.
 *
 * Live bug: the permit lived ONLY in the KV store. Without REDIS_URL that store
 * is a per-process Map, and on a serverless host the verify request and the
 * delete request can land on different instances (or after a cold start). The
 * lookup then found nothing and a correct 6-digit code still ended at
 * "Verification required. Confirm your password or the deletion code first."
 *
 * The fix: the permit is a signed, self-contained token, so EVERY instance can
 * verify it with no shared state. These tests pin the crypto and the binding.
 */

const KEY = crypto.createHash('sha256').update('test-delete-key').digest();
const OTHER_KEY = crypto.createHash('sha256').update('other-key').digest();
const UID = 'auth-user-1';

describe('delete permit — signing', () => {
  it('round-trips for the same user', () => {
    const { token, claims } = mintDeletePermit({ userId: UID, key: KEY });
    expect(token.startsWith(DELETE_PERMIT_PREFIX)).toBe(true);
    expect(isDeletePermit(token)).toBe(true);
    const verdict = verifyDeletePermit(token, { userId: UID, key: KEY });
    expect(verdict.ok).toBe(true);
    if (verdict.ok) expect(verdict.claims.jti).toBe(claims.jti);
  });

  it('verifies on a DIFFERENT instance — no shared store involved', () => {
    // Two independent verifications, as two serverless instances would do.
    const { token } = mintDeletePermit({ userId: UID, key: KEY, now: 1_000 });
    expect(verifyDeletePermit(token, { userId: UID, key: KEY, now: 2_000 }).ok).toBe(true);
    expect(verifyDeletePermit(token, { userId: UID, key: KEY, now: 3_000 }).ok).toBe(true);
  });

  it('refuses a permit minted for somebody else', () => {
    const { token } = mintDeletePermit({ userId: UID, key: KEY });
    const verdict = verifyDeletePermit(token, { userId: 'someone-else', key: KEY });
    expect(verdict).toEqual({ ok: false, reason: 'wrong-user' });
  });

  it('refuses a tampered payload (uid swapped in the body)', () => {
    const { token } = mintDeletePermit({ userId: UID, key: KEY });
    const body = token.slice(DELETE_PERMIT_PREFIX.length);
    const [payload, signature] = body.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    claims.uid = 'someone-else';
    const forgedPayload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
    const forged = `${DELETE_PERMIT_PREFIX}${forgedPayload}.${signature}`;
    expect(verifyDeletePermit(forged, { userId: 'someone-else', key: KEY })).toEqual({
      ok: false,
      reason: 'bad-signature',
    });
  });

  it('refuses a permit signed with another key', () => {
    const { token } = mintDeletePermit({ userId: UID, key: OTHER_KEY });
    expect(verifyDeletePermit(token, { userId: UID, key: KEY })).toEqual({
      ok: false,
      reason: 'bad-signature',
    });
  });

  it('expires', () => {
    const now = 10_000;
    const { token } = mintDeletePermit({ userId: UID, key: KEY, now, ttlMs: 1_000 });
    expect(verifyDeletePermit(token, { userId: UID, key: KEY, now: now + 999 }).ok).toBe(true);
    expect(verifyDeletePermit(token, { userId: UID, key: KEY, now: now + 1_000 })).toEqual({
      ok: false,
      reason: 'expired',
    });
  });

  it('defaults to a ten-minute life', () => {
    const { claims } = mintDeletePermit({ userId: UID, key: KEY, now: 5_000 });
    expect(claims.exp - claims.iat).toBe(DELETE_PERMIT_TTL_MS);
    expect(DELETE_PERMIT_TTL_MS).toBe(10 * 60 * 1000);
  });

  it.each([[''], ['nope'], ['scdp1.'], ['scdp1.onlypayload'], ['scdp1..sig']])(
    'rejects malformed input %j',
    (token) => {
      const verdict = verifyDeletePermit(token, { userId: UID, key: KEY });
      expect(verdict.ok).toBe(false);
    }
  );
});

describe('delete permit — signing key', () => {
  const env = (values: Record<string, string>) => (name: string) => values[name] ?? '';

  it('prefers DELETE_PERMIT_SECRET', () => {
    const fromDedicated = deletePermitKey(env({ DELETE_PERMIT_SECRET: 'a', APP_SESSION_SECRET: 'b' }));
    const fromDedicatedAgain = deletePermitKey(env({ DELETE_PERMIT_SECRET: 'a' }));
    expect(fromDedicated?.equals(fromDedicatedAgain!)).toBe(true);
    expect(fromDedicated?.equals(deletePermitKey(env({ APP_SESSION_SECRET: 'b' }))!)).toBe(false);
  });

  it('falls back to the service-role key, so no new env var is required', () => {
    // Deletion already needs the service key; a deployment that can delete can
    // therefore also sign a permit.
    expect(deletePermitKey(env({ SUPABASE_SERVICE_ROLE_KEY: 'service' }))).not.toBeNull();
  });

  it('is null when the deployment has no server secret at all', () => {
    expect(deletePermitKey(env({}))).toBeNull();
  });

  it('is domain-separated from app sessions (same secret, different key)', () => {
    const secret = 'shared-secret';
    const permitKey = deletePermitKey(env({ APP_SESSION_SECRET: secret }))!;
    // An app-session signature is HMAC(secret) over the payload; a permit key is
    // sha256(prefix|secret). They must not be interchangeable.
    const rawSessionKey = Buffer.from(secret, 'utf8');
    expect(permitKey.equals(rawSessionKey)).toBe(false);
    const { token } = mintDeletePermit({ userId: UID, key: rawSessionKey });
    expect(verifyDeletePermit(token, { userId: UID, key: permitKey }).ok).toBe(false);
  });
});

describe('DELETE /api/auth/account accepts a signed permit', () => {
  const server = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
  const start = server.indexOf("app.delete('/api/auth/account'");
  const next = server.indexOf('\napp.', start + 10);
  const handler = server.slice(start, next > start ? next : start + 20000);

  it('mints a signed permit when a secret exists', () => {
    expect(server).toMatch(/mintDeletePermit\(\{ userId, key \}\)\.token/);
  });

  it('checks the store OR the signature, never only the store', () => {
    expect(handler).toMatch(/deleteTokenStore\.get\(deleteToken\)/);
    expect(handler).toMatch(/verifyDeletePermit\(deleteToken, \{ userId: user\.id, key: permitKey \}\)/);
    expect(handler).toMatch(/permitAccepted/);
    // The 403 must carry a code the client can translate into "send a new code".
    expect(handler).toMatch(/code: 'DELETE_PERMIT_INVALID'/);
  });

  it('still burns a stored permit before wiping', () => {
    const burn = handler.indexOf('await deleteTokenStore.delete(deleteToken)');
    const firstWipe = handler.indexOf('await wipe(');
    expect(burn).toBeGreaterThan(-1);
    expect(burn).toBeLessThan(firstWipe);
  });

  it('verifies a code through Supabase when this instance has no record of it', () => {
    // send-code may have run on ANOTHER instance; the address is already proven
    // to be the caller's own, so Supabase can answer for the code.
    expect(server).toMatch(/canVerifySupabaseTokens\(\)/);
    expect(server).toMatch(/verifyOtpEmailViaSupabase\(cleanContact, String\(code \|\| ''\)\)/);
  });
});
