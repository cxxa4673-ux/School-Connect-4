import React from 'react';
import { ChevronLeft, ChevronRight, Download, Inbox } from 'lucide-react';
import type { ClientPageState } from '../../lib/useClientPage';

/**
 * The furniture every campus screen repeats.
 *
 * The template's own markup vocabulary (`.panel`, `.page-head`, `.badge`,
 * `.pager`) is used as-is — these wrappers only exist so eleven screens cannot
 * drift into eleven slightly different page heads.
 */

export const InstitutionPageHead: React.FC<{
  eyebrow?: string;
  title: string;
  sub?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, sub, actions }) => (
  <div className="page-head">
    <div>
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h1 className="page-title">{title}</h1>
      {sub ? <p className="page-sub">{sub}</p> : null}
    </div>
    {actions ? <div className="page-actions">{actions}</div> : null}
  </div>
);

export const Panel: React.FC<{
  title?: string;
  sub?: string;
  id?: string;
  tools?: React.ReactNode;
  flush?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ title, sub, id, tools, flush, children, className }) => (
  <section className={`panel${className ? ` ${className}` : ''}`} aria-labelledby={title ? id : undefined}>
    {title ? (
      <div className="panel-head">
        <div>
          <h2 className="panel-title" id={id}>
            {title}
          </h2>
          {sub ? <p className="panel-sub">{sub}</p> : null}
        </div>
        {tools ? <div className="panel-tools">{tools}</div> : null}
      </div>
    ) : null}
    <div className={flush ? 'panel-body p-0' : 'panel-body'}>{children}</div>
  </section>
);

export const EmptyState: React.FC<{
  title: string;
  text?: string;
  action?: React.ReactNode;
  icon?: React.ElementType;
}> = ({ title, text, action, icon }) => {
  const Icon = icon || Inbox;
  return (
    <div className="inst-empty">
      <span className="inst-empty-icon">
        <Icon size={22} aria-hidden="true" />
      </span>
      <p className="inst-empty-title">{title}</p>
      {text ? <p className="inst-empty-text">{text}</p> : null}
      {action}
    </div>
  );
};

export const RosterAvatar: React.FC<{ name: string; src?: string; size?: number }> = ({
  name,
  src,
  size = 34,
}) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
  return (
    <span className="inst-avatar" style={{ width: size, height: size }} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initials || '·'}
    </span>
  );
};

/**
 * The footer of every paged table.
 *
 * It always states the range ("9–16 of 58 papers") — that line is the only
 * thing on the page that tells a reader the list is longer than what they see,
 * and it is why a 195-student roster no longer looks like a four-row table. The
 * buttons only appear when there is somewhere to go, so a 6-row list does not
 * wear a dead pager.
 */
export const Pager: React.FC<{
  page: number;
  pages: number;
  total: number;
  from: number;
  to: number;
  onPage: (page: number) => void;
  label?: string;
}> = ({ page, pages, total, from, to, onPage, label = 'rows' }) => (
  <div className="table-foot">
    <p className="table-count">
      {total === 0 ? `No ${label}` : `${from}–${to} of ${total} ${label}`}
    </p>
    {pages > 1 ? (
      <div className="pager" role="group" aria-label="Pagination">
        <button
          type="button"
          className="pager-btn"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <span className="pager-page" aria-live="polite">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          className="pager-btn"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
          aria-label="Next page"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    ) : null}
  </div>
);

export type { ClientPageState } from '../../lib/useClientPage';

/**
 * Footer for a list paged with `useClientPage` (0-based in code, 1-based on
 * screen). Every console tab uses this instead of hand-wiring from/to maths,
 * so the range line can never drift from what is actually rendered.
 */
export const ClientPager: React.FC<{ p: ClientPageState; label?: string }> = ({ p, label }) => (
  <Pager
    page={p.page + 1}
    pages={Math.max(1, p.totalPages)}
    total={p.total}
    from={p.total === 0 ? 0 : p.page * p.pageSize + 1}
    to={Math.min(p.total, (p.page + 1) * p.pageSize)}
    onPage={(next) => p.setPage(next - 1)}
    label={label}
  />
);

/**
 * Save a CSV from the browser.
 *
 * Deliberately client-side: the roster is already in memory, the file is a few
 * hundred kilobytes at worst, and a round trip would mean the school's list of
 * children travels through the server for no reason. The BOM is there because
 * Excel opens UTF-8 without one as mojibake — and Indian names are not ASCII.
 */
export function downloadCsv(filename: string, csv: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a tick to start the download before the URL dies.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const CsvButton: React.FC<{
  onClick: () => void;
  label?: string;
  disabled?: boolean;
}> = ({ onClick, label = 'Export CSV', disabled }) => (
  <button type="button" className="btn btn-outline-secondary" onClick={onClick} disabled={disabled}>
    <Download size={16} aria-hidden="true" />
    <span>{label}</span>
  </button>
);

export const LoadingRows: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="inst-stack" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, index) => (
      <div key={index} className="inst-skeleton" style={{ height: 44 }} />
    ))}
  </div>
);

/** The themed replacement for the app's dark `Chip`. */
export const Tag: React.FC<{ tone?: 'good' | 'warn' | 'bad' | 'muted'; children: React.ReactNode }> = ({
  tone = 'muted',
  children,
}) => <span className={`badge badge-${tone === 'muted' ? 'soft' : tone}`}>{children}</span>;
