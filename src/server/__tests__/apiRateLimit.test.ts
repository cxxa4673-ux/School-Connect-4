import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { apiRateLimits, checkApiRateLimit, type ApiRateLimits, type RateLimitRecord } from '../apiRateLimit';
import { createAppSessionManager } from '../appSession';
import { MemoryKVStore } from '../core';

const limits: ApiRateLimits = { ipMax: 10, anonymousMax: 2, userMax: 2 };
const ip = '203.0.113.5';
const map = () => new Map<string, RateLimitRecord>();
const sessions = () => createAppSessionManager({ store: new MemoryKVStore(10), key: Buffer.alloc(48, 7) });

const useVerifiedAppSession = (session: ReturnType<typeof sessions>) =>
  async (token: string) => session.verify(token, 'access')?.id ?? null;

describe('NAT-aware API rate limit', () => {
  it('budgets independently per VERIFIED user behind a shared school IP', async () => {
    const session = sessions();
    const one = session.issue({ id: 'student-one' });
    const two = session.issue({ id: 'student-two' });
    const counters = map();
    const verify = useVerifiedAppSession(session);
    for (const token of [one, one, two, two]) {
      expect((await checkApiRateLimit(counters, limits, ip, token, verify, 0)).allowed).toBe(true);
    }
    const blocked = await checkApiRateLimit(counters, limits, ip, one, verify, 0);
    expect(blocked).toMatchObject({ allowed: false, key: 'user:student-one', retryAfter: 60 });
    // The same account cannot evade the user cap by changing IP.
    expect((await checkApiRateLimit(counters, limits, '203.0.113.6', two, verify, 0)).allowed).toBe(false);
    expect((await checkApiRateLimit(counters, limits, '203.0.113.6', two, verify, 60_000)).allowed).toBe(true);
  });

  it('anonymous and forged/refresh tokens stay on the IP budget', async () => {
    const session = sessions();
    const access = session.issue({ id: 'student' });
    const forged = `${access.slice(0, -1)}${access.endsWith('x') ? 'y' : 'x'}`;
    const refresh = session.issue({ id: 'student' }, { type: 'refresh' });
    const counters = map();
    const verify = useVerifiedAppSession(session);
    expect((await checkApiRateLimit(counters, limits, ip, null, verify, 1)).allowed).toBe(true);
    expect((await checkApiRateLimit(counters, limits, ip, forged, verify, 1)).key).toBe('ip:203.0.113.5');
    expect((await checkApiRateLimit(counters, limits, ip, refresh, verify, 1)).allowed).toBe(false);
    expect(counters.has('user:student')).toBe(false);
  });

  it('caps IP floods BEFORE expensive verification and falls back on verifier outages', async () => {
    const counters = map();
    const lower: ApiRateLimits = { ipMax: 2, anonymousMax: 2, userMax: 10 };
    const verify = vi.fn(async () => { throw new Error('GoTrue unavailable'); });
    expect((await checkApiRateLimit(counters, lower, ip, 'jwt', verify, 1)).allowed).toBe(true);
    expect((await checkApiRateLimit(counters, lower, ip, 'jwt', verify, 1)).allowed).toBe(true);
    expect((await checkApiRateLimit(counters, lower, ip, 'jwt', verify, 1)).allowed).toBe(false);
    expect(verify).toHaveBeenCalledTimes(2);
  });

  it('reads bounded, independently configurable env defaults', () => {
    expect(apiRateLimits(() => '')).toEqual({ ipMax: 6000, anonymousMax: 600, userMax: 180 });
    const vars: Record<string, string> = {
      API_RATE_LIMIT_IP_MAX: '9000', API_RATE_LIMIT_ANON_MAX: '700', API_RATE_LIMIT_USER_MAX: '250',
    };
    expect(apiRateLimits((key) => vars[key])).toEqual({ ipMax: 9000, anonymousMax: 700, userMax: 250 });
    expect(apiRateLimits(() => '-1')).toEqual({ ipMax: 6000, anonymousMax: 600, userMax: 180 });
    expect(apiRateLimits(() => '1')).toEqual({ ipMax: 120, anonymousMax: 60, userMax: 60 });
  });

  it('uses signed app tokens or verified Supabase identity, never a JWT claim string as a key', () => {
    const server = readFileSync('server.ts', 'utf8');
    const part = server.slice(server.indexOf('async function verifiedApiRateUser'), server.indexOf('const rateLimiter ='));
    expect(part).toContain("appSessions().verify(token, 'access')");
    expect(part).toContain('verifySupabaseJwtOffline(token)');
    expect(part).toContain('lookupSupabaseUser(token)');
    expect(part).not.toMatch(/JSON\.parse\(Buffer\.from\(token/);
    expect(server).toContain('app.use(\'/api/\', rateLimiter)');
    expect(server).toContain('const loginOtpVerifyLimiter = makeLimiter(');
    expect(server).toContain('const authMailLimiter = makeLimiter(');
  });
});
