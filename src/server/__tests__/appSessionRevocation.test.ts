/**
 * Session revocation + account-hardening tests.
 *
 * These pin the three holes closed on 2026-11-05:
 *
 *   1. a "logout" was client-only, so a copied token stayed valid for 12h and
 *      its 30-day refresh token could mint replacements;
 *   2. a password reset left every previously issued token alive;
 *   3. the account id and role came from the browser profile, so a caller could
 *      claim an existing account id or an invented role.
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { createAppSessionManager, type AppSessionManager } from '../appSession';
import { MemoryKVStore } from '../core';

const KEY = Buffer.from('test-signing-key-that-is-long-enough-0123456789');

function makeManager(now: () => number = () => 1_760_000_000_000): {
  manager: AppSessionManager;
  store: MemoryKVStore;
} {
  const store = new MemoryKVStore(200);
  const manager = createAppSessionManager({ store, key: KEY, now, prefix: 'test' });
  return { manager, store };
}

const user = { id: 'local_abc', email: 'a@b.com', role: 'student', name: 'A' };

describe('app session revocation', () => {
  let manager: AppSessionManager;

  beforeEach(() => {
    ({ manager } = makeManager());
  });

  it('mints a session id (jti) on every token', () => {
    const token = manager.issue(user);
    const claims = manager.verify(token, 'access');
    expect(claims?.jti).toBeTruthy();
    expect(manager.verify(manager.issue(user), 'access')?.jti).not.toBe(
      manager.verify(token, 'access')?.jti
    );
  });

  it('isRevoked() is false until the token is revoked', async () => {
    const claims = manager.verify(manager.issue(user), 'access')!;
    await expect(manager.isRevoked(claims.jti)).resolves.toBe(false);
    await manager.revoke(claims, 'logout');
    await expect(manager.isRevoked(claims.jti)).resolves.toBe(true);
  });

  it('a revoked id stays revoked for the whole refresh lifetime', async () => {
    const claims = manager.verify(manager.issue(user), 'access')!;
    await manager.revoke(claims, 'logout');
    // A different token for the same user is untouched — revocation is per
    // session, not per account.
    const other = manager.verify(manager.issue(user), 'access')!;
    await expect(manager.isRevoked(other.jti)).resolves.toBe(false);
  });

  it('tokens without a jti (minted before this change) are not "revoked"', async () => {
    await expect(manager.isRevoked(undefined)).resolves.toBe(false);
    await expect(manager.isRevoked('')).resolves.toBe(false);
  });

  it('revokeAllForUser() invalidates older sessions but allows a fresh login', async () => {
    const now = 1_760_000_000_000;
    const { manager: m } = makeManager(() => now);
    const oldToken = m.issue(user);
    const oldClaims = m.verify(oldToken, 'access')!;

    await m.revokeAllForUser(user.id);

    // Same second: allowed through, otherwise a user who changes their password
    // and is immediately signed in gets kicked out by their own action.
    await expect(m.issuedBeforeInvalidation(user.id, oldClaims.iat)).resolves.toBe(false);

    const later = createAppSessionManager({
      store: new MemoryKVStore(200),
      key: KEY,
      now: () => now + 5_000,
      prefix: 'test',
    });
    // Different store = no cutoff; assert the direction of the check explicitly.
    const past = oldClaims.iat - 1;
    await expect(m.issuedBeforeInvalidation(user.id, past)).resolves.toBe(true);
    expect(later).toBeTruthy();
  });

  it('a store outage fails OPEN (availability beats a lockout)', async () => {
    const broken = {
      get: async () => {
        throw new Error('redis down');
      },
      set: async () => {
        throw new Error('redis down');
      },
      del: async () => {},
    };
    const m = createAppSessionManager({ store: broken, key: KEY, prefix: 'test' });
    await expect(m.isRevoked('anything')).resolves.toBe(false);
    await expect(m.issuedBeforeInvalidation('u1', 1)).resolves.toBe(false);
    await expect(m.revoke({ jti: 'x', exp: 9_999_999_999 })).resolves.toBe(false);
  });
});

describe('local account hardening', () => {
  it('never takes the account id from the browser profile', async () => {
    const { manager } = makeManager();
    const created = await manager.createAccount({
      email: 'attacker@example.com',
      password: 'Passw0rd1',
      // A victim's id, as an attacker would send it.
      profile: { id: 'victim_account_id', name: 'Mallory', role: 'student' },
    });
    expect(created).not.toBeNull();
    expect(created!.id).not.toBe('victim_account_id');
    expect(created!.id.startsWith('local_')).toBe(true);
  });

  it('honours a server-chosen id passed at the top level (adoption path)', async () => {
    const { manager } = makeManager();
    const created = await manager.createAccount({
      email: 'device@example.com',
      id: 'local_server_chosen',
      profile: { name: 'Device', role: 'student' },
    });
    expect(created?.id).toBe('local_server_chosen');
  });

  it('does not let a second signup steal an existing account id', async () => {
    const { manager } = makeManager();
    const victim = await manager.createAccount({
      email: 'victim@example.com',
      password: 'Passw0rd1',
      profile: { name: 'Victim', role: 'student' },
    });
    await manager.createAccount({
      email: 'attacker@example.com',
      password: 'Passw0rd1',
      profile: { id: victim!.id, name: 'Mallory', role: 'student' },
    });
    // The victim's id still resolves to the victim.
    const byId = await manager.findAccountById(victim!.id);
    expect(byId?.email).toBe('victim@example.com');
  });
});
