/**
 * The two buckets that grow without a ceiling must degrade, not throw.
 *
 * `questions_<uid>` (an installed bank) and `testAttempts_<uid>` (a response per
 * question, per attempt) were written through a `saveLocal` that swallowed a
 * quota error — so past ~5 MB the app stopped persisting the syllabus ticks,
 * bookmarks and chat transcript too, silently, until the next reload.
 * `writeWithinBudget` tries ever-smaller shapes and reports which one landed.
 */
import { describe, expect, it } from 'vitest';
import { newestFirstVariants, writeWithinBudget } from '../quotaSafeStorage';

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `${i}` }));

describe('writeWithinBudget', () => {
  it('writes the full shape when the browser accepts it', () => {
    const writes: string[] = [];
    const result = writeWithinBudget(
      (json) => writes.push(json),
      newestFirstVariants(rows(3), [500]),
    );
    expect(result).toEqual({ written: 'all 3', trimmed: false });
    expect(writes).toHaveLength(1);
  });

  it('falls through to a smaller shape and says so', () => {
    const writes: string[] = [];
    let attempt = 0;
    const result = writeWithinBudget(
      (json) => {
        attempt += 1;
        if (attempt === 1) throw new Error('QuotaExceededError');
        writes.push(json);
      },
      newestFirstVariants(rows(900), [1500, 500, 150]),
    );
    expect(result.written).toBe('newest 500 of 900');
    expect(result.trimmed).toBe(true);
    expect(JSON.parse(writes[0])).toHaveLength(500);
  });

  it('keeps the NEWEST rows, not the oldest', () => {
    const writes: string[] = [];
    writeWithinBudget(
      (json) => {
        if (!writes.length && json.length > 40) throw new Error('QuotaExceededError');
        writes.push(json);
      },
      newestFirstVariants(rows(10), [2]),
    );
    expect(JSON.parse(writes[0]).map((r: { id: string }) => r.id)).toEqual(['0', '1']);
  });

  it('reports that nothing fit rather than pretending', () => {
    const result = writeWithinBudget(
      () => {
        throw new Error('QuotaExceededError');
      },
      newestFirstVariants(rows(5), [2]),
    );
    expect(result).toEqual({ written: null, trimmed: true });
  });
});

describe('newestFirstVariants', () => {
  it('skips limits that would not shrink anything', () => {
    const variants = newestFirstVariants(rows(4), [1500, 10, 4]);
    expect(variants.map((v) => v.label)).toEqual(['all 4']);
  });

  it('de-duplicates repeated limits', () => {
    const variants = newestFirstVariants(rows(10), [5, 5, 2]);
    expect(variants.map((v) => v.label)).toEqual([
      'all 10',
      'newest 5 of 10',
      'newest 2 of 10',
    ]);
  });
});
