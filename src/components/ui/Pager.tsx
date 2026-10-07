/**
 * Pager — the product's one numbered pagination control.
 *
 *   ‹ Prev   1 … 4 [5] 6 … 42   Next ›        26–50 of 1,034 · 25 / page
 *
 * Works with `usePagedList` (or any 0-based `page` + `total`). Buttons are the
 * shared <Button> vocabulary so the design-system guard sees one style.
 */
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';
import { pageRangeLabel, pageWindow, totalPagesFor } from '../../lib/pagination';

export interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Optional page-size switcher (e.g. [25, 50, 100]). */
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  loading?: boolean;
  /** Noun for the range label ("questions", "tests"). */
  noun?: string;
  className?: string;
  /** Short mode hides the number buttons (mobile / tight rows). */
  compact?: boolean;
}

export const Pager: React.FC<PagerProps> = ({
  page,
  pageSize,
  total,
  onPageChange,
  pageSizeOptions,
  onPageSizeChange,
  loading = false,
  noun = 'items',
  className = '',
  compact = false,
}) => {
  const totalPages = totalPagesFor(total, pageSize);
  if (totalPages <= 1 && !pageSizeOptions) return null;
  const tokens = pageWindow(page, totalPages, 1);
  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 ${className}`}
    >
      <p className="text-[11px] text-slate-400" aria-live="polite">
        {pageRangeLabel(page, pageSize, total)} {noun}
        {loading ? ' · loading…' : ''}
      </p>
      <div className="flex items-center gap-1 flex-wrap">
        <Button
          size="sm"
          variant="ghost"
          aria-label="Previous page"
          disabled={page <= 0 || loading}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Prev</span>
        </Button>
        {!compact &&
          tokens.map((t, i) =>
            t === 'gap' ? (
              <span key={`gap-${i}`} className="px-1 text-xs text-slate-500" aria-hidden="true">
                …
              </span>
            ) : (
              <Button
                key={t}
                size="sm"
                variant={t === page ? 'primary' : 'ghost'}
                aria-label={`Page ${t + 1}`}
                aria-current={t === page ? 'page' : undefined}
                disabled={loading && t !== page}
                onClick={() => onPageChange(t)}
                className="min-w-9 px-2 font-mono"
              >
                {t + 1}
              </Button>
            ),
          )}
        {compact && (
          <span className="text-xs text-slate-400 font-mono px-1">
            {page + 1} / {totalPages}
          </span>
        )}
        <Button
          size="sm"
          variant="ghost"
          aria-label="Next page"
          disabled={page + 1 >= totalPages || loading}
          onClick={() => onPageChange(page + 1)}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </Button>
        {pageSizeOptions && onPageSizeChange && (
          <label className="ml-1 flex items-center gap-1 text-[11px] text-slate-400">
            <span className="sr-only">Rows per page</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Rows per page"
              className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[11px] focus:outline-none focus:border-blue-500"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </nav>
  );
};
