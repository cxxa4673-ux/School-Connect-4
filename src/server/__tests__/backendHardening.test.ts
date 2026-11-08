import { describe, expect, it, vi } from 'vitest';
import { MemoryKVStore, requireAuth } from '../core';
import {
  buildSessionClearCookies,
  buildSessionSetCookies,
  isSafeCookieRequest,
  readCookieValue,
} from '../sessionCookie';
import { createTurnstileMiddleware } from '../turnstile';
import { isAiUserOverCallLimit } from '../aiUserRateLimit';

describe('HttpOnly session cookie + CSRF origin guard', () => {
  it('sets HttpOnly SameSite=Lax cookies and Secure in production', () => {
    const prodCookies = buildSessionSetCookies('scs1.access', 'scs1.refresh', true);
    expect(prodCookies[0]).toContain('sc_session=scs1.access');
    expect(prodCookies[0]).toContain('HttpOnly');
    expect(prodCookies[0]).toContain('SameSite=Lax');
    expect(prodCookies[0]).toContain('Secure');

    const cleared = buildSessionClearCookies(true);
    expect(cleared[0]).toContain('Max-Age=0');
  });

  it('extracts cookie values and blocks cross-origin cookie-only POSTs', () => {
    expect(readCookieValue('foo=1; sc_session=scs1.abc; bar=2', 'sc_session')).toBe('scs1.abc');
    expect(
      isSafeCookieRequest('POST', {
        origin: 'https://evil.example.com',
        host: 'school-connect-4-bvtv.vercel.app',
      }),
    ).toBe(false);
    expect(
      isSafeCookieRequest('POST', {
        origin: 'https://school-connect-4-bvtv.vercel.app',
        host: 'school-connect-4-bvtv.vercel.app',
      }),
    ).toBe(true);
  });

  it('authenticates via HttpOnly cookie when Authorization header is absent', async () => {
    const mw = requireAuth(async (token) =>
      token === 'scs1.valid' ? { id: 'u-1', role: 'student' } : null,
    );
    const req: { method?: string; headers: Record<string, string>; user?: { id: string } } = {
      method: 'GET',
      headers: { cookie: 'sc_session=scs1.valid' },
    };
    const next = vi.fn();
    await mw(req, {} as never, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.user?.id).toBe('u-1');
  });
});

describe('Cloudflare Turnstile middleware', () => {
  it('passes through when TURNSTILE_SECRET_KEY is not configured', async () => {
    const mw = createTurnstileMiddleware(() => '');
    const next = vi.fn();
    await mw({ body: {}, headers: {} } as never, {} as never, next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('rejects missing token with 400 when secret is configured', async () => {
    const mw = createTurnstileMiddleware(() => 'secret_test_key');
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const next = vi.fn();
    await mw({ body: {}, headers: {} } as never, { status } as never, next);
    expect(status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('per-user AI call rate limiter (10/min and 100/day)', () => {
  it('allows 10 calls in 1 minute and blocks the 11th call', async () => {
    const store = new MemoryKVStore();
    for (let i = 1; i <= 10; i += 1) {
      const res = await isAiUserOverCallLimit(store, 'student-42', { perMinute: 10, perDay: 100 });
      expect(res.overLimit).toBe(false);
    }
    const eleventh = await isAiUserOverCallLimit(store, 'student-42', { perMinute: 10, perDay: 100 });
    expect(eleventh).toEqual({ overLimit: true, window: 'minute', used: 11, limit: 10 });
  });

  it('enforces the daily cap independently of the per-minute cap', async () => {
    const store = new MemoryKVStore();
    for (let i = 1; i <= 3; i += 1) {
      expect(
        (await isAiUserOverCallLimit(store, 'student-99', { perMinute: 50, perDay: 3 })).overLimit,
      ).toBe(false);
    }
    const fourth = await isAiUserOverCallLimit(store, 'student-99', { perMinute: 50, perDay: 3 });
    expect(fourth).toEqual({ overLimit: true, window: 'day', used: 4, limit: 3 });
  });
});
