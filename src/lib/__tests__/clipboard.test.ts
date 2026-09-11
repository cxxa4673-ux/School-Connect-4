/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { copyText } from '../clipboard';

/**
 * copyText must report the TRUTH: several buttons used to fire
 * navigator.clipboard.writeText and flip to "Copied!" even when the promise
 * rejected (http origins, older WebViews) — the user pasted nothing.
 */
describe('copyText', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as any).clipboard;
  });

  it('returns true when the async clipboard API succeeds', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await expect(copyText('SC-STU-4821')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('SC-STU-4821');
  });

  it('falls back to execCommand when the async API rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const exec = vi.fn().mockReturnValue(true);
    (document as any).execCommand = exec;
    await expect(copyText('hello')).resolves.toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
  });

  it('returns false (never throws) when every strategy fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    (document as any).execCommand = vi.fn().mockReturnValue(false);
    await expect(copyText('hello')).resolves.toBe(false);
  });

  it('handles a missing clipboard API entirely', async () => {
    (document as any).execCommand = vi.fn().mockReturnValue(false);
    await expect(copyText('x')).resolves.toBe(false);
  });
});
