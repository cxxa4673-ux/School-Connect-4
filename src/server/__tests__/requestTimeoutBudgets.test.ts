/**
 * QA-STU-18 (2026-09-15, found while rebasing the student-QA fixes onto `main`).
 *
 * `main` mounted `requestTimeout()` on `/api/` with a 30 s default and shipped
 * `extendTimeout()` for the slower routes — but never called it, and because the
 * middleware is mounted ~6000 lines BEFORE the AI routes are registered, a
 * per-route `extendTimeout` could not have worked anyway: by the time a route
 * handler runs, the timer is already armed. Result: every AI request was cut at
 * 30 s while the client sits and waits 60 s (chat) or 120 s (study tools) — a
 * student generating flashcards / a formula sheet / a TTS clip got
 * `503 {"code":"REQUEST_TIMEOUT"}` for a request that was simply working.
 *
 * These tests pin the budgets, and pin that the server stays *slower* than the
 * client so the student keeps getting the actionable client-side sentence.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { requestTimeoutMsFor, requestTimeout } from '../requestTimeout';

const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8');

describe('per-path budgets', () => {
  it('gives the AI families room and leaves data queries at the default', () => {
    const DEFAULT = 30_000;
    expect(requestTimeoutMsFor('/api/freeai/study', DEFAULT)).toBe(130_000);
    // /api/freeai/image was removed with the "More AI tools" cards; its old
    // 95 s budget must be gone too, so the path falls back to the default.
    expect(requestTimeoutMsFor('/api/freeai/image', DEFAULT)).toBe(DEFAULT);
    // TTS scales to ~90 s upstream for a 2000-char clip; the client waits 100 s.
    expect(requestTimeoutMsFor('/api/freeai/tts', DEFAULT)).toBe(105_000);
    expect(requestTimeoutMsFor('/api/ai/chat', DEFAULT)).toBe(75_000);
    expect(requestTimeoutMsFor('/api/ai/weakness-analysis', DEFAULT)).toBe(75_000);
    // Not AI: the 30 s default must still apply, or the middleware is pointless.
    expect(requestTimeoutMsFor('/api/auth/signin', DEFAULT)).toBe(DEFAULT);
    expect(requestTimeoutMsFor('/api/tests/abc/submit', DEFAULT)).toBe(DEFAULT);
    expect(requestTimeoutMsFor(undefined, DEFAULT)).toBe(DEFAULT);
  });

  it('ignores the query string when matching', () => {
    expect(requestTimeoutMsFor('/api/freeai/study?x=1', 30_000)).toBe(130_000);
  });

  /**
   * "Load demo school" answered "Request took too long. Please try again."
   *
   * The seed writes a whole campus (~5,000 rows across 12 tables) and the
   * default budget is 30 s — a cold serverless start plus a slow database is
   * enough to cross it, and the button looked broken while the rows were still
   * landing. The route now gets 55 s, which is under the 60 s `maxDuration` in
   * vercel.json so the function answers instead of being killed.
   */
  it('gives the demo seed/remove a budget inside the function limit', () => {
    const seed = requestTimeoutMsFor('/api/demo/seed', 30_000);
    expect(seed).toBe(55_000);
    expect(requestTimeoutMsFor('/api/demo', 30_000)).toBe(55_000);
    const vercel = JSON.parse(read('vercel.json'));
    const limitMs = Number(vercel.functions['api/index.mjs'].maxDuration) * 1000;
    expect(seed).toBeLessThan(limitMs);
  });

  it('every AI client deadline is SHORTER than the server budget above it', () => {
    const clientAi = Number(read('src/services/requestDeadline.ts').match(/DEFAULT_AI_TIMEOUT_MS = (\d+)_000/)?.[1] ?? 60);
    const clientStudy = Number(read('src/services/freeaiStudyService.ts').match(/STUDY_TIMEOUT_MS = (\d+)_000/)?.[1] ?? 120);
    const clientTts = Number(read('src/services/freeaiService.ts').match(/TTS_TIMEOUT_MS = (\d+)_000/)?.[1] ?? 100);
    expect(requestTimeoutMsFor('/api/ai/chat', 0)).toBeGreaterThan(clientAi * 1000);
    expect(requestTimeoutMsFor('/api/freeai/study', 0)).toBeGreaterThan(clientStudy * 1000);
    expect(requestTimeoutMsFor('/api/freeai/tts', 0)).toBeGreaterThan(clientTts * 1000);
  });

  it('is mounted once, before the routes, and no longer relies on extendTimeout', () => {
    const server = read('server.ts');
    const mount = server.indexOf("app.use('/api/', requestTimeout())");
    expect(mount).toBeGreaterThan(-1);
    expect(mount, 'the timeout middleware must run before the AI routes register')
      .toBeLessThan(server.indexOf("app.post('/api/ai/chat'"));
  });
});

describe('the middleware itself', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const makeRes = () => {
    const res: any = {
      headersSent: false,
      statusCode: 0,
      on: vi.fn(),
      setHeader: vi.fn(),
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json: vi.fn(),
      destroy: vi.fn(),
    };
    return res;
  };

  it('holds an AI request past the 30 s default and answers 503 at its own budget', async () => {
    const { requestTimeout: mk } = await import('../requestTimeout');
    const mw = mk();
    const req: any = { originalUrl: '/api/ai/chat', method: 'POST', url: '/api/ai/chat' };
    const res = makeRes();
    const next = vi.fn();

    mw(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(30_000);
    expect(res.json, 'the AI route must NOT be cut at the data-query default').not.toHaveBeenCalled();

    vi.advanceTimersByTime(45_000); // 75 s total
    expect(res.statusCode).toBe(503);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'REQUEST_TIMEOUT' }));
    expect(res.setHeader).toHaveBeenCalledWith('Retry-After', '75');
  });

  it('still times an ordinary route out at the default', async () => {
    const { requestTimeout: mk } = await import('../requestTimeout');
    const mw = mk();
    const req: any = { originalUrl: '/api/tests/t1/submit', method: 'POST', url: '/api/tests/t1/submit' };
    const res = makeRes();
    mw(req, res, vi.fn());
    vi.advanceTimersByTime(30_000);
    expect(res.statusCode).toBe(503);
  });

  it('clears its timer when the response finishes (no leaked per-request timers)', async () => {
    const { requestTimeout: mk } = await import('../requestTimeout');
    const mw = mk();
    const req: any = { originalUrl: '/api/ai/chat', method: 'POST', url: '/api/ai/chat' };
    const res = makeRes();
    mw(req, res, vi.fn());
    const finish = (res.on.mock.calls as unknown as Array<[string, () => void]>).find(([evt]) => evt === 'finish')?.[1];
    expect(finish).toBeTypeOf('function');
    finish?.();
    const before = vi.getTimerCount();
    vi.advanceTimersByTime(600_000);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(before);
    expect(res.json).not.toHaveBeenCalled();
  });
});
