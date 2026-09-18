import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiProviderConfig, deadlineExhausted, generateWithFallback, remainingAttemptMs } from '../aiProvider';

/**
 * The "big question" failure this pins down.
 *
 * A long question makes a provider think for longer, and the old code gave every
 * attempt the full `AI_TIMEOUT_MS` (45s) with no overall budget. On a serverless
 * function (Vercel: `maxDuration: 60`) the platform therefore killed the request
 * mid-call: the student's spinner died with a canned "try again", and every
 * server log line looked healthy — the worst kind of failure, because nothing
 * said which provider was slow or that the time had simply run out.
 *
 * The contract now: the caller sets ONE deadline, every attempt is capped to
 * `min(timeoutMs, remaining)`, and once the deadline is gone the chain stops
 * instead of starting a call the platform will kill.
 */

const ENV_KEYS = ['GROQ_API_KEY', 'GROQ_MODEL', 'FREEAI_API_KEY', 'FREEAI_MODEL', 'AI_TIMEOUT_MS', 'AI_PROVIDER_ORDER'];

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
  process.env.FREEAI_API_KEY = 'sk-free-test-key';
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ENV_KEYS) delete process.env[k];
});

const cfg = () => aiProviderConfig();

describe('remainingAttemptMs', () => {
  it('uses the per-call timeout when there is no deadline', () => {
    expect(remainingAttemptMs({}, cfg())).toBe(45_000);
    expect(remainingAttemptMs({ timeoutMs: 12_000 }, cfg())).toBe(12_000);
  });

  it('never lets an attempt outlive the request deadline', () => {
    const deadlineMs = Date.now() + 8_000;
    const allowance = remainingAttemptMs({ deadlineMs }, cfg());
    expect(allowance).toBeDefined();
    expect(allowance!).toBeLessThanOrEqual(8_000);
    // …and the per-call timeout still wins when it is the smaller of the two.
    expect(remainingAttemptMs({ deadlineMs, timeoutMs: 3_000 }, cfg())).toBe(3_000);
  });

  it('refuses an attempt that could not finish (rather than start a doomed call)', () => {
    expect(remainingAttemptMs({ deadlineMs: Date.now() + 500 }, cfg())).toBeUndefined();
    expect(deadlineExhausted({ deadlineMs: Date.now() + 500 })).toBe(true);
    expect(deadlineExhausted({ deadlineMs: Date.now() + 30_000 })).toBe(false);
    // No deadline at all is the container/dev case: nothing is "exhausted".
    expect(deadlineExhausted({})).toBe(false);
  });
});

describe('generateWithFallback with a deadline', () => {
  it('caps the provider call to what is left of the budget', async () => {
    const calls: Array<{ body: any }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: any, init: any = {}) => {
        calls.push({ body: JSON.parse(String(init.body || '{}')) });
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: 'Answer.' } }] }),
          text: async () => '',
        } as unknown as Response;
      })
    );

    const result = await generateWithFallback({
      prompt: 'A long multi-part question',
      deadlineMs: Date.now() + 20_000,
      label: 'test-deadline',
    });

    expect(result?.text).toBe('Answer.');
    expect(calls).toHaveLength(1);
  });

  it('does not start a provider call when the budget is already spent', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateWithFallback({
      prompt: 'A long multi-part question',
      deadlineMs: Date.now() - 1,
      label: 'test-deadline-exhausted',
    });

    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
