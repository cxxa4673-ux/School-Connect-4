/**
 * dismissTimer — behaviour of the one re-armable dismiss timer.
 *
 * The stacked-timer bug is exactly what this asserts against: with two
 * messages 100 ms apart and a 300 ms timeout, the FIRST message's timer used to
 * blank the second message at 300 ms. Re-arming moves the clear to 400 ms.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rearmTimer } from '../dismissTimer';

describe('rearmTimer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('clears only after the LAST message, not the first', () => {
    const state = { current: 'first' };
    const holder: { current: number | null } = { current: null };

    rearmTimer(holder, () => (state.current = ''), 300);
    vi.advanceTimersByTime(100);
    state.current = 'second';
    rearmTimer(holder, () => (state.current = ''), 300);

    // 200 ms after the first arm — the old timer would have fired here.
    vi.advanceTimersByTime(200);
    expect(state.current).toBe('second');

    vi.advanceTimersByTime(150);
    expect(state.current).toBe('');
  });

  it('leaves one live timer, not one per call', () => {
    const holder: { current: number | null } = { current: null };
    const clear = vi.fn();
    rearmTimer(holder, clear, 500);
    rearmTimer(holder, clear, 500);
    rearmTimer(holder, clear, 500);
    vi.advanceTimersByTime(600);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('does not blow up when the holder starts empty', () => {
    const holder: { current: number | null } = { current: null };
    expect(() => rearmTimer(holder, () => {}, 10)).not.toThrow();
    vi.advanceTimersByTime(20);
  });
});
