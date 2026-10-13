import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { checkApiRateLimit, evictOldestApiRateBuckets, type RateLimitRecord } from '../apiRateLimit';

const record = (resetTime = 60_000): RateLimitRecord => ({ count: 1, resetTime });

describe('bounded API rate-limit buckets', () => {
  it('evicts one FIFO batch at overflow without sorting or clearing other budgets', () => {
    const buckets = new Map<string, RateLimitRecord>();
    for (let i = 0; i <= 5000; i++) buckets.set(`ip:${i}`, record());
    const sort = vi.spyOn(Array.prototype, 'sort');
    try {
      expect(evictOldestApiRateBuckets(buckets, 5000)).toBe(501);
      expect(sort).not.toHaveBeenCalled();
      expect(buckets.size).toBe(4500);
      expect(buckets.has('ip:0')).toBe(false);
      expect(buckets.has('ip:5000')).toBe(true);
      expect(buckets.get('ip:5000')?.count).toBe(1);

      // Another 500 new clients do not trigger repeated eviction/sorts.
      for (let i = 0; i < 500; i++) {
        buckets.set(`user:new-${i}`, record());
        expect(evictOldestApiRateBuckets(buckets, 5000)).toBe(0);
      }
      buckets.set('user:overflow', record());
      expect(evictOldestApiRateBuckets(buckets, 5000)).toBe(501);
      expect(buckets.has('user:overflow')).toBe(true);
      expect(sort).not.toHaveBeenCalled();
    } finally {
      sort.mockRestore();
    }
  });

  it('moves an expired-and-renewed bucket to the tail before choosing oldest keys', async () => {
    const buckets = new Map<string, RateLimitRecord>();
    const verify = async () => null;
    const limits = { ipMax: 100, anonymousMax: 100, userMax: 100 };
    for (let i = 1; i <= 10; i++) {
      await checkApiRateLimit(buckets, limits, `192.0.2.${i}`, null, verify, i * 1000);
    }
    // First IP was oldest; renewing it after its window moves it to the tail.
    await checkApiRateLimit(buckets, limits, '192.0.2.1', null, verify, 70_000);
    expect([...buckets.keys()].at(-1)).toBe('ip:192.0.2.1');
    buckets.set('ip:192.0.2.11', record(130_000));
    expect(evictOldestApiRateBuckets(buckets, 10)).toBe(2); // target 9
    expect(buckets.has('ip:192.0.2.2')).toBe(false);
    expect(buckets.has('ip:192.0.2.1')).toBe(true);
  });

  it('wires batch eviction into the request path instead of a sort', () => {
    const source = readFileSync('server.ts', 'utf8');
    const hotPath = source.slice(source.indexOf('const rateLimiter ='), source.indexOf("app.use('/api/', requestTimeout())"));
    expect(hotPath).toContain('evictOldestApiRateBuckets(rateLimitMap, MAX_TRACKED_API_KEYS)');
    expect(hotPath).not.toContain('.sort(');
  });
});
