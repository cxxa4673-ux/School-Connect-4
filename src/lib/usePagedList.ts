/**
 * usePagedList — one hook for every server-paged list.
 *
 * What it gives a screen for free:
 *   • page state (0-based) that resets when the filter key changes
 *   • a per-filter cache (`Map<page, rows>`) so going back to page 2 is instant
 *   • stale-while-loading: the previous page stays visible (dimmed by the
 *     caller) while the next one is fetched — no layout jump, no blank list
 *   • request guarding: a slow old response can never overwrite a newer page
 *   • `total` is only re-counted on page 0 / filter change; every other page
 *     asks the server to skip the (expensive) exact count
 *   • idle-time prefetch of the next page, so "Next" feels local
 *   • optional URL sync (`?page=3`) so refresh / back lands on the same page
 *
 * The fetcher is the only thing a caller writes:
 *
 *   usePagedList({
 *     key: JSON.stringify(filters),           // changes → page 0, cache cleared
 *     pageSize: 25,
 *     fetchPage: async (page, { withCount, signal }) => ({ rows, total }),
 *   })
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { userFacingMessage } from './userFacingError';
import { clampPage, readPageParam, totalPagesFor, writePageParam } from './pagination';

export interface PagedFetchArgs {
  /** Ask the server for an exact total (page 0 / after a filter change only). */
  withCount: boolean;
  signal: AbortSignal;
  pageSize: number;
  /** Row offset of this page (`page * pageSize`). */
  offset: number;
}

export interface PagedFetchResult<Row, Extra = Record<string, never>> {
  rows: Row[];
  /** Exact total when `withCount` was true; may be omitted / null otherwise. */
  total?: number | null;
  /** Anything else the screen wants from the response (badges, facets …). */
  extra?: Extra;
  /** Return an error string instead of throwing to keep the old rows visible. */
  error?: string | null;
}

export interface UsePagedListOptions<Row, Extra> {
  key: string;
  pageSize: number;
  fetchPage: (page: number, args: PagedFetchArgs) => Promise<PagedFetchResult<Row, Extra>>;
  /** `?page=` query-string key. Omit for no URL sync. */
  urlParam?: string;
  /** Prefetch the following page once the current one has rendered (default true). */
  prefetchNext?: boolean;
  /** Set false to pause (e.g. while the backend is not configured). */
  enabled?: boolean;
}

export interface UsePagedListState<Row, Extra> {
  rows: Row[];
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
  loading: boolean;
  /** True while `rows` belong to a previous page/filter and a fetch is running. */
  stale: boolean;
  error: string | null;
  extra: Extra | null;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  /** Drop the cache and re-read the current page (after a write). */
  refresh: () => void;
}

interface CacheEntry<Row, Extra> {
  rows: Row[];
  extra?: Extra;
}

const idle = (cb: () => void): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof w.requestIdleCallback === 'function') {
    const id = w.requestIdleCallback(cb, { timeout: 1500 });
    return () => w.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(cb, 300);
  return () => window.clearTimeout(id);
};

export function usePagedList<Row, Extra = Record<string, never>>(
  opts: UsePagedListOptions<Row, Extra>,
): UsePagedListState<Row, Extra> {
  const { key, fetchPage, urlParam, prefetchNext = true, enabled = true } = opts;
  const [pageSize, setPageSizeState] = useState(opts.pageSize);
  const [page, setPageState] = useState(() => (urlParam ? readPageParam(urlParam) ?? 0 : 0));
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [extra, setExtra] = useState<Extra | null>(null);
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const cache = useRef(new Map<string, CacheEntry<Row, Extra>>());
  const cacheKeyRef = useRef(key);
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const totalRef = useRef(0);
  totalRef.current = total;
  const firstKey = useRef(true);

  // Filter / page-size change → start over.
  useEffect(() => {
    const scope = `${key}::${pageSize}`;
    if (cacheKeyRef.current === scope && !firstKey.current) return;
    const wasFirst = firstKey.current;
    firstKey.current = false;
    cacheKeyRef.current = scope;
    cache.current.clear();
    if (!wasFirst) setPageState(0);
  }, [key, pageSize]);

  const entryKey = useCallback((p: number) => `${cacheKeyRef.current}#${p}`, []);

  // URL ↔ page.
  useEffect(() => {
    if (urlParam) writePageParam(urlParam, page);
  }, [page, urlParam]);

  // The read itself.
  useEffect(() => {
    if (!enabled) return;
    const cached = cache.current.get(entryKey(page));
    const needCount = page === 0 || totalRef.current === 0;
    if (cached && !needCount) {
      setRows(cached.rows);
      if (cached.extra !== undefined) setExtra(cached.extra);
      setStale(false);
      setLoading(false);
      setError(null);
      return;
    }
    const id = ++requestId.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setStale(true);
    let cancelled = false;
    fetchRef.current(page, { withCount: needCount, signal: controller.signal, pageSize, offset: page * pageSize })
      .then((res) => {
        if (cancelled || id !== requestId.current) return;
        if (res.error) {
          setError(res.error);
          setLoading(false);
          setStale(false);
          return;
        }
        const nextTotal = typeof res.total === 'number' ? res.total : totalRef.current;
        // A delete can make the current page vanish — fall back to the last page.
        const pages = totalPagesFor(nextTotal, pageSize);
        if (res.rows.length === 0 && page > 0 && pages > 0 && page > pages - 1) {
          setTotal(nextTotal);
          setPageState(clampPage(page, pages));
          return;
        }
        cache.current.set(entryKey(page), { rows: res.rows, extra: res.extra });
        setRows(res.rows);
        setTotal(nextTotal);
        if (res.extra !== undefined) setExtra(res.extra ?? null);
        setError(null);
        setLoading(false);
        setStale(false);
      })
      .catch((err: unknown) => {
        if (cancelled || id !== requestId.current) return;
        if ((err as Error)?.name === 'AbortError') return;
        // `err.message` on a fetch rejection is "Failed to fetch" — developer
        // text in a user-facing panel.
        setError(userFacingMessage((err as Error)?.message || '', 'Load failed'));
        setLoading(false);
        setStale(false);
      });
    return () => {
      cancelled = true;
    };
    // `key`/`pageSize` are folded into the cache scope; `version` forces a re-read.
  }, [page, key, pageSize, version, enabled, entryKey]);

  // Idle prefetch of the next page (never counts, never shows a spinner).
  useEffect(() => {
    if (!enabled || !prefetchNext || loading) return;
    const pages = totalPagesFor(total, pageSize);
    const next = page + 1;
    if (next >= pages || cache.current.has(entryKey(next))) return;
    const scopeAtSchedule = cacheKeyRef.current;
    const controller = new AbortController();
    const cancel = idle(() => {
      fetchRef
        .current(next, { withCount: false, signal: controller.signal, pageSize, offset: next * pageSize })
        .then((res) => {
          if (res.error || scopeAtSchedule !== cacheKeyRef.current) return;
          cache.current.set(`${scopeAtSchedule}#${next}`, { rows: res.rows, extra: res.extra });
        })
        .catch(() => {
          /* prefetch is best-effort */
        });
    });
    return () => {
      cancel();
      controller.abort();
    };
  }, [enabled, prefetchNext, loading, page, total, pageSize, entryKey]);

  const setPage = useCallback(
    (p: number) => {
      const pages = totalPagesFor(totalRef.current, pageSize);
      setPageState(pages > 0 ? clampPage(p, pages) : Math.max(0, Math.floor(p)));
    },
    [pageSize],
  );
  const setPageSize = useCallback((size: number) => {
    const clean = Math.max(1, Math.floor(size));
    setPageSizeState(clean);
  }, []);
  const refresh = useCallback(() => {
    cache.current.clear();
    setTotal(0); // forces a fresh count on the next read
    setVersion((v) => v + 1);
  }, []);

  const totalPages = useMemo(() => totalPagesFor(total, pageSize), [total, pageSize]);

  return { rows, total, totalPages, page, pageSize, loading, stale, error, extra, setPage, setPageSize, refresh };
}
