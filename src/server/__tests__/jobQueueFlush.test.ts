/**
 * QA-STU-19 (2026-09-15) — `jobQueue.flush()` promised "wait for all pending
 * jobs" and returned as soon as the array emptied. A job sitting in its retry
 * backoff (250 ms / 500 ms, after one failed attempt) is not in that array, so
 * shutdown logged "Job queue flushed" and dropped the receipt email / upload
 * audit row that was about to run. `getStats().pending` had the same blind spot,
 * which is what /api/health reports as the backlog.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

type QueueModule = typeof import('../queue');
async function freshQueue(): Promise<QueueModule> {
  vi.resetModules();
  return import('../queue');
}

beforeEach(() => {
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('flush waits for retry-parked work', () => {
  it('a job that fails once and then succeeds is still running when flush resolves', async () => {
    const { jobQueue } = await freshQueue();
    let attempts = 0;
    let resolved = false;
    jobQueue.register('mail', async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('provider 502');
      resolved = true;
    });

    jobQueue.enqueue('mail', { to: 'a@b.c' });
    const settled = await jobQueue.flush(3_000);

    expect(attempts, 'the retry never ran before shutdown').toBe(2);
    expect(resolved, 'flush returned while the retry was still pending').toBe(true);
    expect(settled).toBe(1);
  });

  it('the backlog is visible while a job is between attempts', async () => {
    const { jobQueue } = await freshQueue();
    let first = true;
    jobQueue.register('audit', async () => {
      if (first) {
        first = false;
        throw new Error('db busy');
      }
    });
    jobQueue.enqueue('audit', {});
    // Let the first attempt fail and park the retry, without draining the retry.
    await new Promise((r) => setTimeout(r, 0));
    expect(jobQueue.getStats().pending, 'a retry-parked job must count as backlog').toBeGreaterThanOrEqual(1);
    await jobQueue.flush(3_000);
    expect(jobQueue.getStats().pending).toBe(0);
  });

  it('a handler that never settles cannot hang the shutdown', async () => {
    const { jobQueue } = await freshQueue();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    jobQueue.register('stuck', () => new Promise<void>(() => {}));
    jobQueue.enqueue('stuck', {});

    const started = Date.now();
    const settled = await jobQueue.flush(120);
    const waited = Date.now() - started;

    expect(settled).toBe(0);
    expect(waited, 'flush must respect its own deadline').toBeLessThan(2_000);
    expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toMatch(/flush timed out/);
  });
});
