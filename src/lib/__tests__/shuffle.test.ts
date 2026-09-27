import { describe, expect, it } from 'vitest';
import { mulberry32, shuffleInPlace, shuffled } from '../shuffle';

/**
 * Regression guard for the "Random order" toggle on the PYQ chapter page,
 * which used `list.sort(() => Math.random() - 0.5)`. That comparator is
 * inconsistent, so the result is whatever the engine's sort happens to do —
 * and in V8 the first items stay near the front far more often than chance.
 * These tests fail loudly if anybody swaps Fisher-Yates back for a sort.
 */
describe('shuffle', () => {
  it('keeps every element exactly once', () => {
    const input = Array.from({ length: 50 }, (_, i) => i);
    const out = shuffled(input);
    expect(out).toHaveLength(input.length);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });

  it('does not touch the caller\'s array', () => {
    const input = [1, 2, 3, 4, 5];
    const copy = [...input];
    shuffled(input, mulberry32(7));
    expect(input).toEqual(copy);
  });

  it('is uniform: every position sees every item roughly equally often', () => {
    const n = 6;
    const runs = 12000;
    const rand = mulberry32(2026);
    // counts[position][item]
    const counts = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    for (let r = 0; r < runs; r += 1) {
      const out = shuffled([0, 1, 2, 3, 4, 5], rand);
      out.forEach((item, pos) => {
        counts[pos]![item] += 1;
      });
    }
    const expected = runs / n; // 2000
    for (const row of counts) {
      for (const seen of row) {
        // A biased shuffle (the old sort comparator) misses this by a mile:
        // item 0 lands in position 0 several times more often than expected.
        expect(Math.abs(seen - expected) / expected).toBeLessThan(0.15);
      }
    }
  });

  it('is deterministic for a given seed, and different for another', () => {
    const list = Array.from({ length: 20 }, (_, i) => i);
    expect(shuffled(list, mulberry32(42))).toEqual(shuffled(list, mulberry32(42)));
    expect(shuffled(list, mulberry32(42))).not.toEqual(shuffled(list, mulberry32(43)));
  });

  it('survives degenerate inputs and a misbehaving random source', () => {
    expect(shuffled([])).toEqual([]);
    expect(shuffled(['only'])).toEqual(['only']);
    // Out-of-range values must not drop or duplicate elements.
    const wild = shuffleInPlace([1, 2, 3, 4], () => 5);
    expect([...wild].sort()).toEqual([1, 2, 3, 4]);
    const negative = shuffleInPlace([1, 2, 3, 4], () => -3);
    expect([...negative].sort()).toEqual([1, 2, 3, 4]);
  });
});
