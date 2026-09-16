import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppSessionManager, resolveSigningKey } from '../appSession';
import { MemoryKVStore } from '../core';

/**
 * The app-session signing key is what makes a login token verifiable on EVERY
 * instance. Behaviour pinned here:
 *
 *   1. APP_SESSION_SECRET (env) wins and reports source 'env';
 *   2. without it, a key file is created on first use ('generated') and reused
 *      afterwards ('file');
 *   3. with nowhere to persist (a serverless read-only filesystem), every boot
 *      gets a random key ('generated') — the state server.ts warns about in
 *      production, because each instance then rejects the others' tokens with
 *      intermittent 401s;
 *   4. the manager exposes the source as `keySource`, and an injected key
 *      reports 'provided' without touching env or disk.
 */

const tmpDirs: string[] = [];
afterEach(() => {
  while (tmpDirs.length) rmSync(tmpDirs.pop() as string, { recursive: true, force: true });
});

describe('resolveSigningKey', () => {
  it('prefers APP_SESSION_SECRET and reports source env', () => {
    const secret = 's'.repeat(48);
    const out = resolveSigningKey({ env: () => secret });
    expect(out.source).toBe('env');
    expect(out.key).toEqual(Buffer.from(secret, 'utf8'));
  });

  it('reports generated when there is nowhere to persist a key file', () => {
    const out = resolveSigningKey({ env: () => '', keyFile: '' });
    expect(out.source).toBe('generated');
    expect(out.key.length).toBe(48);
  });

  it('creates the key file once, then reuses it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sc-sess-'));
    tmpDirs.push(dir);
    const keyFile = join(dir, 'nested', 'app-session.key');
    const first = resolveSigningKey({ env: () => '', keyFile });
    expect(first.source).toBe('generated');
    const second = resolveSigningKey({ env: () => '', keyFile });
    expect(second.source).toBe('file');
    expect(second.key).toEqual(first.key);
  });
});

describe('createAppSessionManager keySource', () => {
  it('reports provided for an injected key and still signs/verifies', () => {
    const manager = createAppSessionManager({
      store: new MemoryKVStore(),
      key: Buffer.from('t'.repeat(48), 'utf8'),
    });
    expect(manager.keySource).toBe('provided');
    const token = manager.issue({ id: 'u1', email: 'u@example.com' });
    const claims = manager.verify(token);
    expect(claims?.id).toBe('u1');
  });
});
