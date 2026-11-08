import { describe, expect, it, vi } from 'vitest';
import { MemoryKVStore, redisKVStore } from '../core';

describe('atomic fixed-window rate counters', () => {
  it('does not lose concurrent increments in memory', async () => {
    const store = new MemoryKVStore();
    const values = await Promise.all(Array.from({ length: 100 }, () => store.changeRateCounter('login', 60_000, 1)));
    expect(values.map((value) => value.totalHits).sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect((await store.changeRateCounter('login', 60_000, -1)).totalHits).toBe(99);
  });

  it('starts a fresh window and does not count below zero', async () => {
    vi.useFakeTimers();
    try {
      const store = new MemoryKVStore();
      expect((await store.changeRateCounter('login', 1000, -1)).totalHits).toBe(0);
      await store.changeRateCounter('login', 1000, 1);
      vi.advanceTimersByTime(1001);
      expect((await store.changeRateCounter('login', 1000, 1)).totalHits).toBe(1);
    } finally { vi.useRealTimers(); }
  });

  it('uses one Redis EVAL operation for a shared counter', async () => {
    const evalFn = vi.fn().mockResolvedValue([2, 123456]);
    const store = redisKVStore({ get: vi.fn(), set: vi.fn(), del: vi.fn(), eval: evalFn }, 'sc:');
    const counter = await store.changeRateCounter!('rl:login:ip', 60_000, 1);
    expect(counter).toEqual({ totalHits: 2, resetTime: 123456 });
    expect(evalFn).toHaveBeenCalledOnce();
    expect(evalFn.mock.calls[0][0]).toContain("redis.call('SET'");
    expect(evalFn.mock.calls[0].slice(1, 3)).toEqual([1, 'sc:rl:login:ip']);
  });
});
