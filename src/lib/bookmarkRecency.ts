import type { BookmarkItem } from '../types';

/** Millisecond value used for sorting; malformed legacy values sort last. */
export function bookmarkSavedTime(savedAt: string): number {
  const value = Date.parse(String(savedAt || ''));
  return Number.isFinite(value) ? value : 0;
}

/**
 * Produce a full, monotonically increasing ISO timestamp for a new bookmark.
 *
 * Two clicks can happen in the same millisecond (especially in browser tests),
 * and a device clock can move backwards. Looking at the user's existing rows
 * makes the new record strictly distinguishable and newer without relying on a
 * process-global counter that is lost on refresh.
 */
export function nextBookmarkSavedAt(
  existing: Pick<BookmarkItem, 'savedAt'>[],
  now: Date = new Date()
): string {
  const newest = existing.reduce((max, item) => Math.max(max, bookmarkSavedTime(item.savedAt)), 0);
  return new Date(Math.max(now.getTime(), newest + 1)).toISOString();
}

/** Timestamp embedded by the old `bm_<epoch>` id format, when available. */
function legacyIdTime(id: string): number {
  const match = String(id || '').match(/^bm_(\d{10,})/);
  const value = match ? Number(match[1]) : 0;
  return Number.isFinite(value) ? value : 0;
}

/**
 * Stable recency comparator. Legacy rows often contain only `YYYY-MM-DD`, so
 * their timestamps tie. The old id timestamp then breaks the tie, followed by
 * immutable ids/question ids. The result is deterministic on every reload even
 * when a database returns equal-date rows in a different order.
 */
export function compareBookmarkRecency(
  a: Pick<BookmarkItem, 'id' | 'questionId' | 'savedAt'>,
  b: Pick<BookmarkItem, 'id' | 'questionId' | 'savedAt'>,
  direction: 'newest' | 'oldest' = 'newest'
): number {
  const sign = direction === 'newest' ? -1 : 1;
  const bySavedAt = bookmarkSavedTime(a.savedAt) - bookmarkSavedTime(b.savedAt);
  if (bySavedAt) return sign * bySavedAt;
  const byLegacyIdTime = legacyIdTime(a.id) - legacyIdTime(b.id);
  if (byLegacyIdTime) return sign * byLegacyIdTime;
  const byId = String(a.id).localeCompare(String(b.id));
  if (byId) return sign * byId;
  return sign * String(a.questionId).localeCompare(String(b.questionId));
}

/** Full precision for new rows; an honest date-only label for legacy rows. */
export function formatBookmarkSavedAt(savedAt: string): string {
  const date = new Date(savedAt);
  if (!Number.isFinite(date.getTime())) return 'unknown time';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(savedAt);
  return dateOnly
    ? `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })} (legacy date)`
    : date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
}
