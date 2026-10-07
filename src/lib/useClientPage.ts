/**
 * useClientPage — pagination for a list that is ALREADY in memory.
 *
 * Server paging (`usePagedList`) is for big tables; this is for the lists the
 * app legitimately holds client-side (a student's own attempts, bookmarks,
 * the test catalogue) that still should not become 400 DOM cards at once.
 * The page resets whenever `resetKey` (your filter/search state) changes and
 * is clamped if the list shrinks under it.
 */
import { useEffect, useMemo, useState } from 'react';
import { clampPage, totalPagesFor } from './pagination';

export function useClientPage<T>(items: readonly T[], pageSize: number, resetKey = '') {
  const [page, setPage] = useState(0);
  useEffect(() => {
    setPage(0);
  }, [resetKey]);
  const totalPages = totalPagesFor(items.length, pageSize);
  const safePage = clampPage(page, totalPages);
  const visible = useMemo(
    () => items.slice(safePage * pageSize, (safePage + 1) * pageSize),
    [items, safePage, pageSize],
  );
  return { page: safePage, setPage, visible, total: items.length, totalPages, pageSize };
}
