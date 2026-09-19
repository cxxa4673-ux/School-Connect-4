import { describe, expect, it } from 'vitest';
import {
  bookmarkSavedTime,
  compareBookmarkRecency,
  formatBookmarkSavedAt,
  nextBookmarkSavedAt,
} from '../bookmarkRecency';

const row = (id: string, savedAt: string, questionId = id) => ({ id, savedAt, questionId });

describe('bookmark recency', () => {
  it('creates full, strictly distinguishable timestamps even inside one millisecond', () => {
    const now = new Date('2026-09-18T12:30:45.123Z');
    const first = nextBookmarkSavedAt([], now);
    const second = nextBookmarkSavedAt([row('a', first)], now);

    expect(first).toBe('2026-09-18T12:30:45.123Z');
    expect(second).toBe('2026-09-18T12:30:45.124Z');
    expect(bookmarkSavedTime(second)).toBeGreaterThan(bookmarkSavedTime(first));
    expect(formatBookmarkSavedAt(second)).toMatch(/2026/);
    expect(formatBookmarkSavedAt(second)).toMatch(/45/); // seconds remain visible
  });

  it('sorts full timestamps by recency', () => {
    const older = row('bm_a', '2026-09-18T12:30:45.123Z');
    const newer = row('bm_b', '2026-09-18T12:30:45.124Z');
    expect([older, newer].sort((a, b) => compareBookmarkRecency(a, b, 'newest')).map((b) => b.id)).toEqual([
      'bm_b',
      'bm_a',
    ]);
    expect([older, newer].sort((a, b) => compareBookmarkRecency(a, b, 'oldest')).map((b) => b.id)).toEqual([
      'bm_a',
      'bm_b',
    ]);
  });

  it('breaks legacy date-only ties by the old id timestamp deterministically', () => {
    const rows = [
      row('bm_1700000000001', '2026-08-21'),
      row('bm_1700000000003', '2026-08-21'),
      row('bm_1700000000002', '2026-08-21'),
    ];
    expect([...rows].sort((a, b) => compareBookmarkRecency(a, b, 'newest')).map((b) => b.id)).toEqual([
      'bm_1700000000003',
      'bm_1700000000002',
      'bm_1700000000001',
    ]);
    expect(formatBookmarkSavedAt('2026-08-21')).toMatch(/legacy date/i);
  });
});
