import { describe, expect, it } from 'vitest';
import { probeOutbound } from '../netProbe';

/**
 * The probe exists because a deployment could not reach Google while the
 * student's key was fine. These tests pin that it (a) asks the right host,
 * (b) survives a blackholed one, and (c) never sends a credential.
 */
describe('outbound reachability probe', () => {
  const httpsOk = (async (url: string) => {
    expect(url).toContain('generativelanguage.googleapis.com');
    return { status: 403, text: '{}' };
  }) as any;

  it('reports DNS/TCP facts for Google and for a control host', async () => {
    const result = await probeOutbound({
      profile: async (host: string) => `dns 2x4/2x6 tcp4 ok 40ms tcp6 no 3500ms (${host})`,
      https: httpsOk,
      nodeVersion: 'v22.0.0',
    });

    expect(result.ok).toBe(true);
    expect(result.node).toBe('v22.0.0');
    expect(Object.keys(result.hosts)).toEqual([
      'generativelanguage.googleapis.com',
      'api.groq.com',
    ]);
    expect(result.hosts['generativelanguage.googleapis.com'].profile).toContain('tcp6 no');
  });

  it('turns a key-less 403 into proof that TLS + HTTP work', async () => {
    const result = await probeOutbound({ profile: async () => 'dns 2x4', https: httpsOk });
    expect(result.hosts['generativelanguage.googleapis.com'].https).toMatch(/^HTTP 403 \d+ms$/);
  });

  it('names the failure instead of throwing when the host is unreachable', async () => {
    const result = await probeOutbound({
      profile: async () => {
        throw new Error('boom');
      },
      https: (async () => {
        const err: NodeJS.ErrnoException = new Error('connect ETIMEDOUT');
        err.code = 'ETIMEDOUT';
        throw err;
      }) as any,
    });

    expect(result.ok).toBe(true);
    expect(result.hosts['generativelanguage.googleapis.com'].profile).toBe('probe failed');
    expect(result.hosts['generativelanguage.googleapis.com'].https).toMatch(/^error ETIMEDOUT/);
  });

  it('never sends a credential and never takes a caller-supplied URL', async () => {
    const seen: Array<{ url: string; headers?: unknown }> = [];
    await probeOutbound({
      profile: async () => 'dns 2x4',
      https: (async (url: string, opts: any) => {
        seen.push({ url, headers: opts?.headers });
        return { status: 400, text: '{}' };
      }) as any,
    });

    expect(seen).toHaveLength(2);
    for (const call of seen) {
      expect(call.url).toMatch(/^https:\/\/(generativelanguage|api)\./);
      expect(call.headers || {}).not.toHaveProperty('x-goog-api-key');
    }
  });
});
