/**
 * Firebase ID-token verification (the trust boundary of phone sign-in).
 *
 * The whole security argument for exchanging a Firebase token instead of a
 * derived password rests on this function actually rejecting anything that is not
 * a genuine, current, phone-signed-in Firebase token for THIS project. So each
 * rejection rule gets its own case, using a locally generated RSA key — no
 * network, no real project.
 */

import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyFirebaseIdToken } from '../../server/firebaseAuth';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

const b64url = (input: Buffer | string): string =>
  Buffer.from(input as never).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const signToken = (claims: Record<string, unknown>, opts: { kid?: string; alg?: string } = {}) => {
  const header = { alg: opts.alg || 'RS256', typ: 'JWT', kid: opts.kid || 'key-1' };
  const body = b64url(JSON.stringify(header));
  const payload = b64url(JSON.stringify(claims));
  const signature = crypto
    .sign('RSA-SHA256', Buffer.from(`${body}.${payload}`), privateKey)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${body}.${payload}.${signature}`;
};

const nowSec = () => Math.floor(Date.now() / 1000);

const validClaims = (over: Record<string, unknown> = {}) => ({
  iss: 'https://securetoken.google.com/demo-project',
  aud: 'demo-project',
  sub: 'fb-uid-1',
  iat: nowSec(),
  exp: nowSec() + 3600,
  phone_number: '+919876543210',
  firebase: { sign_in_provider: 'phone' },
  ...over,
});

const deps = (overrides: Record<string, unknown> = {}) => ({
  projectId: 'demo-project',
  fetchCerts: async () => ({ 'key-1': publicPem }) as Record<string, string>,
  ...overrides,
});

describe('verifyFirebaseIdToken', () => {
  it('accepts a correctly signed token from this project with a phone sign-in', async () => {
    const res = await verifyFirebaseIdToken(signToken(validClaims()), deps());
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.claims.phone_number).toBe('+919876543210');
  });

  it('rejects a tampered payload (signature check, not JSON parsing, is the gate)', async () => {
    const token = signToken(validClaims());
    const [h, , sig] = token.split('.');
    const evil = b64url(
      JSON.stringify(
        validClaims({ phone_number: '+919999999999', sub: 'someone-elses-uid', exp: nowSec() + 999999 })
      )
    );
    const res = await verifyFirebaseIdToken(`${h}.${evil}.${sig}`, deps());
    expect(res.ok).toBe(false);
    expect(String((res as { error?: string }).error)).toMatch(/signature/i);
  });

  it('rejects another project\'s token (aud/iss)', async () => {
    const otherAud = await verifyFirebaseIdToken(
      signToken(validClaims({ aud: 'other-project' })),
      deps()
    );
    expect(otherAud.ok).toBe(false);

    const otherIss = await verifyFirebaseIdToken(
      signToken(validClaims({ iss: 'https://securetoken.google.com/evil' })),
      deps()
    );
    expect(otherIss.ok).toBe(false);
    expect(String((otherIss as { error?: string }).error)).toMatch(/issuer/i);
  });

  it('rejects an expired token', async () => {
    const res = await verifyFirebaseIdToken(
      signToken(validClaims({ iat: nowSec() - 7200, exp: nowSec() - 3600 })),
      deps()
    );
    expect(res.ok).toBe(false);
    expect(String((res as { error?: string }).error)).toMatch(/expired/i);
  });

  it('rejects a non-phone/non-Google sign-in, so a Firebase password login cannot mint an app session', async () => {
    const res = await verifyFirebaseIdToken(
      signToken(validClaims({ firebase: { sign_in_provider: 'password' } })),
      deps()
    );
    expect(res.ok).toBe(false);
    expect(String((res as { error?: string }).error)).toMatch(/phone or Google|different method|unknown/i);
  });

  it('accepts a correctly signed GOOGLE sign-in token and normalises the email', async () => {
    const googleClaims = {
      iss: 'https://securetoken.google.com/demo-project',
      aud: 'demo-project',
      sub: 'fb-google-uid',
      iat: nowSec(),
      exp: nowSec() + 3600,
      email: 'Riya.Nair@Example.com',
      email_verified: true,
      name: 'Riya Nair',
      picture: 'https://example.com/a.png',
      firebase: { sign_in_provider: 'google.com' },
    };
    const res = await verifyFirebaseIdToken(signToken(googleClaims), deps());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.claims.email).toBe('riya.nair@example.com');
      expect(res.claims.name).toBe('Riya Nair');
    }
  });

  it('rejects a Google token with no email on it', async () => {
    const claims = {
      iss: 'https://securetoken.google.com/demo-project',
      aud: 'demo-project',
      sub: 'fb-google-uid',
      iat: nowSec(),
      exp: nowSec() + 3600,
      firebase: { sign_in_provider: 'google.com' },
    };
    const res = await verifyFirebaseIdToken(signToken(claims), deps());
    expect(res.ok).toBe(false);
    expect(String((res as { error?: string }).error)).toMatch(/email/i);
  });

  it('rejects a phone token with no phone number on it', async () => {
    const claims = validClaims();
    delete (claims as Record<string, unknown>).phone_number;
    const res = await verifyFirebaseIdToken(signToken(claims), deps());
    expect(res.ok).toBe(false);
    expect(String((res as { error?: string }).error)).toMatch(/phone number/i);
  });

  it('rejects an unknown signing key and a wrong algorithm', async () => {
    const unknownKid = await verifyFirebaseIdToken(signToken(validClaims(), { kid: 'rotated' }), deps());
    expect(unknownKid.ok).toBe(false);
    expect(String((unknownKid as { error?: string }).error)).toMatch(/unknown key/i);

    const none = signToken(validClaims(), { alg: 'none' });
    const badAlg = await verifyFirebaseIdToken(none, deps());
    expect(badAlg.ok).toBe(false);
    expect(String((badAlg as { error?: string }).error)).toMatch(/algorithm/i);
  });

  it('reports a missing project id as a config gap rather than a bad token', async () => {
    const res = await verifyFirebaseIdToken(signToken(validClaims()), deps({ projectId: '' }));
    expect(res.ok).toBe(false);
    expect(String((res as { error?: string }).error)).toMatch(/FIREBASE_PROJECT_ID/);
  });

  it('does not accept garbage where a token should be', async () => {
    expect((await verifyFirebaseIdToken('', deps())).ok).toBe(false);
    expect((await verifyFirebaseIdToken('abc', deps())).ok).toBe(false);
    expect((await verifyFirebaseIdToken(undefined, deps())).ok).toBe(false);
  });
});
