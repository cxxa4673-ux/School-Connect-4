/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deadlineSignal } from '../requestDeadline';

/**
 * `deadlineSignal()` used to return `undefined` whenever `AbortSignal.timeout`
 * was missing — Safari before 16, and any older embedded WebView. The AI call
 * then had no deadline at all: the one failure mode this module exists to
 * prevent (a stalled server + a spinner that never stops) was live on exactly
 * those browsers. The fallback has to produce a real, abortable signal.
 */
const originalTimeout = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');

afterEach(() => {
  if (originalTimeout) Object.defineProperty(AbortSignal, 'timeout', originalTimeout);
  else delete (AbortSignal as unknown as { timeout?: unknown }).timeout;
  vi.useRealTimers();
});

describe('deadlineSignal', () => {
  it('still hands back an abortable signal without AbortSignal.timeout', () => {
    delete (AbortSignal as unknown as { timeout?: unknown }).timeout;

    const signal = deadlineSignal(60_000);

    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
  });

  it('aborts on its own deadline, so a stalled request cannot hang forever', () => {
    delete (AbortSignal as unknown as { timeout?: unknown }).timeout;
    vi.useFakeTimers();

    const signal = deadlineSignal(5_000);
    expect(signal?.aborted).toBe(false);

    vi.advanceTimersByTime(5_000);

    expect(signal?.aborted).toBe(true);
  });

  it('leaves a request that finished in time alone', () => {
    delete (AbortSignal as unknown as { timeout?: unknown }).timeout;
    vi.useFakeTimers();

    const signal = deadlineSignal(5_000);
    vi.advanceTimersByTime(1_000);

    expect(signal?.aborted).toBe(false);
  });
});
