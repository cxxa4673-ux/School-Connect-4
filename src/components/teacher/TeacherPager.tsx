import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ClientPageState } from '../../lib/useClientPage';

/**
 * Page footer for the faculty desk.
 *
 * The campus console speaks `.table-foot`; the teacher desk has its own sheet
 * and its own tokens, so the same control is rendered with `gb-` classes rather
 * than borrowing Registrar CSS. The range line is always present — it is what
 * tells a teacher that the list is longer than the page — and the arrows only
 * appear when there is somewhere to go.
 */
export const TeacherPager: React.FC<{ p: ClientPageState; label?: string }> = ({
  p,
  label = 'items',
}) => {
  const from = p.total === 0 ? 0 : p.page * p.pageSize + 1;
  const to = Math.min(p.total, (p.page + 1) * p.pageSize);
  const pages = Math.max(1, p.totalPages);
  return (
    <div className="gb-pager">
      <p className="gb-pager-count">
        {p.total === 0 ? `No ${label}` : `${from}–${to} of ${p.total} ${label}`}
      </p>
      {pages > 1 ? (
        <div className="gb-pager-nav" role="group" aria-label="Pagination">
          <button
            type="button"
            className="gb-pager-btn"
            onClick={() => p.setPage(p.page - 1)}
            disabled={p.page <= 0}
            aria-label="Previous page"
          >
            <ChevronLeft className="ic" aria-hidden="true" />
          </button>
          <span className="gb-pager-page" aria-live="polite">
            Page {p.page + 1} of {pages}
          </span>
          <button
            type="button"
            className="gb-pager-btn"
            onClick={() => p.setPage(p.page + 1)}
            disabled={p.page >= pages - 1}
            aria-label="Next page"
          >
            <ChevronRight className="ic" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default TeacherPager;
