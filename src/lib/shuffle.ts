/**
 * One honest shuffle for the whole app.
 *
 * `list.sort(() => Math.random() - 0.5)` is NOT a shuffle. The comparator is
 * inconsistent (it can claim a < b and b < a in the same sort), so the result
 * depends on the engine's sort implementation and is measurably biased: with
 * V8's TimSort a 10-item list keeps its first item near the front far more
 * often than 1-in-10. For a "Random order" toggle over past-year questions
 * that means the same handful of questions keep showing up at the top, which
 * is exactly what the student picked random to avoid.
 *
 * Fisher–Yates is uniform (every permutation equally likely) and O(n).
 */

/** Random source: returns a float in [0, 1). Defaults to `Math.random`. */
export type RandomSource = () => number;

/** Shuffle a copy — the input array is never touched. */
export function shuffled<T>(list: readonly T[], rand: RandomSource = Math.random): T[] {
  const out = list.slice();
  shuffleInPlace(out, rand);
  return out;
}

/** Fisher–Yates, in place. Returns the same array for chaining. */
export function shuffleInPlace<T>(list: T[], rand: RandomSource = Math.random): T[] {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    // `rand()` outside [0, 1) (a bad injected source) must not drop items.
    const k = j < 0 ? 0 : j > i ? i : j;
    [list[i], list[k]] = [list[k]!, list[i]!];
  }
  return list;
}

/**
 * Small, fast, seeded PRNG. Same seed → same order, which is what "share this
 * practice set" and reproducible tests need. Not cryptographic.
 */
export function mulberry32(seed: number): RandomSource {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
