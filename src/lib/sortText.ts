/**
 * Null-safe text comparison for sorting user/DB rows.
 *
 * `a.chapter.localeCompare(b.chapter)` looks harmless, but the values come from
 * Supabase JSONB and localStorage snapshots written by older versions of the
 * app: a bookmark whose cached question predates the `chapter` field has
 * `chapter === undefined`, and `undefined.localeCompare` throws a TypeError
 * inside a `sort()` — which unmounts the whole page (the student sees a blank
 * screen instead of their bookmarks).
 *
 * Missing values sort LAST in ascending order so "no chapter" never jumps to
 * the top of a list, and every comparison is deterministic across devices since
 * the locale is pinned to 'en'.
 */
export function compareText(
  a: string | null | undefined,
  b: string | null | undefined,
  options?: { emptyLast?: boolean },
): number {
  const left = typeof a === 'string' ? a : '';
  const right = typeof b === 'string' ? b : '';
  if (options?.emptyLast) {
    if (!left && !right) return 0;
    if (!left) return 1;
    if (!right) return -1;
  }
  return left.localeCompare(right, 'en', { sensitivity: 'base', numeric: true });
}
