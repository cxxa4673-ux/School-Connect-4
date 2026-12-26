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
 * and it is why a 195-student roster no longer looks like a four-row table.
 *
 * The buttons are the Registrar template's own: numbered pages with an
 * ellipsis window (`1 2 3 … 44`), a current page filled in the brand colour,
 * and arrows at each end. The old footer said "Page 2 of 5" and made a reader
 * click Next twice to reach page 4; a school office counts in page numbers.
 */
const pageWindow = (page: number, pages: number): Array<number | 'gap'> => {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const first = Math.max(2, Math.min(page - 1, pages - 4));
  const last = Math.min(pages - 1, Math.max(page + 1, 5));
  const window: Array<number | 'gap'> = [1];
  if (first > 2) window.push('gap');
  for (let n = first; n <= last; n += 1) window.push(n);
  if (last < pages - 1) window.push('gap');
  window.push(pages);
  return window;
};

export const Pager: React.FC<{
  page: number;
  pages: number;
  total: number;
  from: number;
  to: number;
  onPage: (page: number) => void;
  label?: string;
}> = ({ page, pages, total, from, to, onPage, label = 'rows' }) => (
  <div className="table-foot" data-single-page={pages > 1 ? undefined : ''}>
    <p className="table-count">
      {total === 0 ? `No ${label}` : `${from}–${to} of ${total} ${label}`}
    </p>
    {pages > 1 ? (
      <nav className="pager-wrap" aria-label="Pagination">
        <ul className="pager">
          <li>
            <button
              type="button"
              className="pager-btn"
              onClick={() => onPage(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
          </li>
          {pageWindow(page, pages).map((slot, index) =>
            slot === 'gap' ? (
              <li key={`gap-${index}`} className="pager-gap" aria-hidden="true">
                …
              </li>
            ) : (
              <li key={slot}>
                <button
                  type="button"
                  className={`pager-btn${slot === page ? ' is-current' : ''}`}
                  onClick={() => onPage(slot)}
                  aria-label={`Page ${slot}`}
                  aria-current={slot === page ? 'page' : undefined}
                >
                  {slot}
                </button>
              </li>
            ),
          )}
          <li>
            <button
              type="button"
              className="pager-btn"
              onClick={() => onPage(page + 1)}
              disabled={page >= pages}
              aria-label="Next page"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
        </ul>
      </nav>
    ) : null}
  </div>
);

/**
 * A status pill in the template's vocabulary.
 *
 * `.status-*` already ships in the design layer (green/amber/red/blue/grey with
 * the 6px dot); screens were writing `.badge badge-good` instead, which is the
 * Bootstrap fallback and looks nothing like the template.
 */
export const StatusPill: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  children: React.ReactNode;
}> = ({ tone, children }) => <span className={`status status-${tone}`}>{children}</span>;

/** A 0–100 meter; the template's attendance column. */
export const Meter: React.FC<{ value: number | null; title?: string }> = ({ value, title }) => {
  if (value === null) return <span className="num-muted" title={title || 'No register recorded'}>—</span>;
  const tone = value >= 90 ? 'meter-good' : value >= 75 ? 'meter-ok' : 'meter-low';
  return (
    <span className="att">
      <span className={`meter ${tone}`} aria-hidden="true">
        <span style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
      </span>
      <span className="num">{value}%</span>
    </span>
  );
};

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
