/**
 * One definition of "a key we can spend", shared by both AI routes.
 *
 * The bug this pins: `/api/ai/chat` and `/api/freeai/study` each had their own
 * literal copy of the Gemini key regex. When the copies drift — or when a client
 * sends a key shaped for a newer Google format — the server silently drops it and
 * answers with the platform or community key while the panel's badge still says
 * "your own key". Dropping is fine; dropping *silently* is what told students
 * their own quota was being spent when it was not.
 */
import { describe, expect, it } from 'vitest';
import { readByokKey } from '../byokKey';
import { GEMINI_KEY_PATTERN } from '../../lib/geminiKey';

const goodKey = `AIza${'a'.repeat(35)}`;

describe('readByokKey', () => {
  it('treats absent / empty input as "no key", not as a refusal', () => {
    for (const value of [undefined, null, '', '   ']) {
      expect(readByokKey(value)).toEqual({ ignored: false });
    }
  });

  it('accepts a real-shaped key and trims a pasted one', () => {
    expect(readByokKey(goodKey)).toEqual({ key: goodKey, ignored: false });
    expect(readByokKey(`  ${goodKey}\n`)).toEqual({ key: goodKey, ignored: false });
  });

  it('strips control characters a copy-paste drags along', () => {
    expect(readByokKey(`${goodKey.slice(0, 4)}\u0000${goodKey.slice(4)}`)).toEqual({
      key: goodKey,
      ignored: false,
    });
  });

  it('refuses a key that cannot answer, and says it was refused', () => {
    // Too short, wrong prefix, and arbitrary text — all of them would have been
    // forwarded by the old shape-blind quota engine and dropped here silently.
    for (const value of ['AIzaShort', 'sk-live-0123456789abcdef0123456789', 'hello world', goodKey.slice(0, 20)]) {
      expect(readByokKey(value)).toEqual({ ignored: true });
    }
  });

  it('disagrees with the shared pattern on nothing', () => {
    // The point of the module: this reader is not a second opinion.
    for (const value of [goodKey, 'AIzaShort', 'AIza' + 'z'.repeat(200)]) {
      expect(readByokKey(value).key).toBe(GEMINI_KEY_PATTERN.test(value) ? value : undefined);
    }
  });

  it('never returns more than the body cap, even for a giant paste', () => {
    const read = readByokKey(`AIza${'q'.repeat(5000)}`);
    expect(read.key).toBeUndefined();
    expect(read.ignored).toBe(true);
  });
});
