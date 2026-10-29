/**
 * Pagination helpers shared by every paged list (admin question bank, test
 * series, history, bookmarks …). Pure functions — no React, no DOM — so the
 * numbered-pager maths is unit-tested once and reused everywhere.
 */

export type PageToken = number | 'gap';

/**
 * The page numbers a numbered pager should render for `page` (0-based) out of
 * `totalPages`, with `siblings` neighbours either side of the current page and
 * the first/last page always present. A `'gap'` marks an ellipsis.
 *
 *   pageWindow(0, 10)  → [0, 1, 2, 'gap', 9]
 *   pageWindow(5, 10)  → [0, 'gap', 4, 5, 6, 'gap', 9]
 *   pageWindow(9, 10)  → [0, 'gap', 7, 8, 9]
 *   pageWindow(2, 5)   → [0, 1, 2, 3, 4]
 */
export function pageWindow(page: number, totalPages: number, siblings = 1): PageToken[] {
  const total = Math.max(0, Math.floor(totalPages));
  if (total === 0) return [];
  const current = Math.min(Math.max(0, Math.floor(page)), total - 1);
  const span = siblings * 2 + 5; // first, gap, siblings…current…siblings, gap, last
  if (total <= span) return Array.from({ length: total }, (_, i) => i);

  const out: PageToken[] = [0];
  let lo = Math.max(1, current - siblings);
  let hi = Math.min(total - 2, current + siblings);
  // Keep the window the same width near the edges so the control never jumps.
  const width = siblings * 2 + 1;
  if (hi - lo + 1 < width) {
    if (lo === 1) hi = Math.min(total - 2, lo + width - 1);
    else if (hi === total - 2) lo = Math.max(1, hi - width + 1);
  }
  if (lo > 1) out.push(lo === 2 ? 1 : 'gap');
  for (let i = lo; i <= hi; i++) out.push(i);
  if (hi < total - 2) out.push(hi === total - 3 ? total - 2 : 'gap');
  out.push(total - 1);
  return out;
}

/** Clamp a page index into `[0, totalPages - 1]` (0 when there are no pages). */
export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(page) || totalPages <= 0) return 0;
  return Math.min(Math.max(0, Math.floor(page)), Math.max(0, totalPages - 1));
}

export function totalPagesFor(total: number, pageSize: number): number {
  if (!Number.isFinite(total) || total <= 0 || pageSize <= 0) return 0;
  return Math.ceil(total / pageSize);
}

/** "26–50 of 1,234" style range label for the current page. */
export function pageRangeLabel(page: number, pageSize: number, total: number): string {
  if (total <= 0) return '0';
  const from = page * pageSize + 1;
  const to = Math.min((page + 1) * pageSize, total);
  return `${from.toLocaleString('en-IN')}–${to.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')}`;
}

/**
 * Read / write a single integer query parameter (`?page=3`) without touching
 * the rest of the URL. Pages are 1-based in the URL (human friendly) and
 * 0-based in code. Safe in non-browser environments (tests, SSR).
 */
/**
 * Highest page a link may ask for (1-based). Anything deeper is a typo, a
 * truncated copy-paste or a hand-edited URL — not a page this product has.
 *
 * Without a cap, `?page=1e21` produced an offset of 1e21 * pageSize and the
 * server answered with an out-of-range error, so a stale bookmark left the list
 * stuck on "load failed" instead of simply opening page 1.
 */
const MAX_PAGE_PARAM = 10_000;

export function readPageParam(key: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get(key);
    if (!raw) return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > MAX_PAGE_PARAM) return null;
    return n - 1;
  } catch {
    return null;
  }
}

export function writePageParam(key: string, page: number): void {
  if (typeof window === 'undefined' || typeof window.history?.replaceState !== 'function') return;
  try {
    const url = new URL(window.location.href);
    if (page <= 0) url.searchParams.delete(key);
    else url.searchParams.set(key, String(page + 1));
    const next = url.pathname + (url.search ? url.search : '') + url.hash;
    const cur = window.location.pathname + window.location.search + window.location.hash;
    if (next !== cur) window.history.replaceState(window.history.state, '', next);
  } catch {
    /* URL sync is a convenience, never a failure */
  }
}
