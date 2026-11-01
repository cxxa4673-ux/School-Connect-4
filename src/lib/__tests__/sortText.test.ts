/**
 * compareText — sorting must never throw on a missing value.
 *
 * Rows come from Supabase JSONB and from localStorage snapshots written by
 * older versions, so a field the TypeScript interface promises can be absent at
 * runtime. `undefined.localeCompare` throws inside `Array.prototype.sort`, which
 * unmounted the whole page (bookmarks, test history).
 */
import { describe, expect, it } from 'vitest';
import { compareText } from '../sortText';

describe('compareText', () => {
  it('never throws on null / undefined', () => {
    expect(() => [undefined, 'b', null, 'a'].sort(compareText as never)).not.toThrow();
  });

  it('is case-insensitive and numeric-aware', () => {
    expect(compareText('alpha', 'Beta')).toBeLessThan(0);
    expect(compareText('Chapter 2', 'Chapter 10')).toBeLessThan(0);
  });

  it('can push missing values to the end', () => {
    const rows = [{ v: undefined }, { v: 'b' }, { v: 'a' }];
    const sorted = [...rows].sort((x, y) => compareText(x.v, y.v, { emptyLast: true }));
    expect(sorted.map((r) => r.v)).toEqual(['a', 'b', undefined]);
  });

  it('treats null and undefined as equal to each other', () => {
    expect(compareText(null, undefined, { emptyLast: true })).toBe(0);
  });
});
