import { Button } from '../ui/Button';
import React from 'react';
import { ArrowLeft, ChevronRight, Play } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Phone shelf shared by the three study-detail screens (video lectures,
 * revision notes, practice worksheets).
 *
 * The supplied designs are one dark card grid: title, a short meta line and a
 * single full-width/self-aligned action per card, with the section named in a
 * compact bar. They carry no data of their own, so this shell only renders the
 * rows the desktop screen already computed — filtering, ownership, playback and
 * the PDF hand-off all stay with the desktop component.
 */

export interface ShelfMobileRow {
  id: string;
  title: string;
  meta: string;
  /** Optional third line, e.g. the chapter name. */
  detail?: string;
  /** Right-hand or footer action label, e.g. "Read Notes", "Resume Lecture". */
  action: string;
  onOpen: () => void;
  /** Marks a played/resumable row; draws the small play badge. */
  playIcon?: boolean;
}

interface StudyShelfMobileProps {
  /** "Video Lectures" / "Revision Notes" / "Practice Worksheets" */
  title: string;
  subtitle: string;
  /** Breadcrumb target: back to the study overview. */
  onBack: () => void;
  /** Bottom-bar section this shelf belongs to (default: study). */
  active?: 'study' | 'ncert' | 'revise' | 'pyq';
  rows: ShelfMobileRow[];
  metaLine?: string;
  /** Optional filter row: labels only — the desktop owns the actual state. */
  filters?: string[];
  activeFilter?: string;
  onFilter?: (label: string) => void;
  /**
   * A second chip row under `filters` — the School Library needs class AND
   * shelf (Books / Notes / Practice…) at once, and stacking two rows is what
   * the phone has room for.
   */
  chips?: string[];
  activeChip?: string;
  onChip?: (label: string) => void;
  footer?: React.ReactNode;
  empty?: string;
  loading?: boolean;
}

export function StudyShelfMobile({
  title,
  subtitle,
  onBack,
  active = 'study',
  rows,
  metaLine,
  filters,
  activeFilter,
  onFilter,
  chips,
  activeChip,
  onChip,
  footer,
  empty,
  loading,
}: StudyShelfMobileProps) {
  return (
    <StudentNavigationPortal title={title} active={active}>
      <div className="smp-page" data-smp-mobile>
        <div className="smp-topbar">
          <Button variant="ghost" size="sm" data-glyph-cell="" onClick={onBack} aria-label="Back to study overview">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-bold text-smp-ink">{title}</h1>
            <p className="truncate text-xs text-smp-ink3">{subtitle}</p>
          </div>
        </div>

        <div className="smp-stack mt-1">
          {metaLine && <p className="smp-note">{metaLine}</p>}

          {filters && filters.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {filters.map((label) => (
                <Button
                  key={label}
                  variant="ghost"
                  size="sm"
                  onClick={() => onFilter?.(label)}
                  aria-pressed={activeFilter === label}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                    activeFilter === label
                      ? 'border-smp-brand bg-smp-brand-tint text-smp-brand'
                      : 'border-smp text-smp-ink3'
                  }`}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}

          {chips && chips.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {chips.map((label) => (
                <Button
                  key={label}
                  variant="ghost"
                  size="sm"
                  onClick={() => onChip?.(label)}
                  aria-pressed={activeChip === label}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                    activeChip === label
                      ? 'border-smp-brand bg-smp-brand-tint text-smp-brand'
                      : 'border-smp text-smp-ink3'
                  }`}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="smp-card smp-card--pad text-center text-sm text-smp-ink3">Loading…</div>
          ) : rows.length === 0 ? (
            <div className="smp-empty">
              <p>{empty || 'Nothing here yet.'}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => (
                <article key={row.id} className="rounded-2xl border border-smp bg-smp-card p-4">
                  <div className="flex items-start gap-2.5">
                    {row.playIcon && (
                      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-smp-brand text-white">
                        <Play className="h-4 w-4 fill-current" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[13px] font-bold leading-snug text-smp-ink">{row.title}</h2>
                      <p className="mt-0.5 text-xs text-smp-ink3">{row.meta}</p>
                      {row.detail && <p className="text-xs text-smp-ink3">{row.detail}</p>}
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={row.onOpen}
                    className="mt-3 rounded-xl text-xs font-bold"
                    aria-label={`${row.action}: ${row.title}`}
                  >
                    {row.action}
                    <ChevronRight className="ml-1 h-3.5 w-3.5" />
                  </Button>
                </article>
              ))}
            </div>
          )}

          {footer}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}
