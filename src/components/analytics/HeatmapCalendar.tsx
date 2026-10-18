import React, { useMemo, useState } from 'react';
import { buildHeatmapDays, dayKey, formatMinutes } from '../../lib/studyKit';
import { Button } from '../ui/Button';

/**
 * Heatmap Calendar — a GitHub-style contribution grid of study minutes.
 *
 * Data comes from `allSessions` (focus timer + logged sessions + CBT attempts),
 * so a day only lights up when something was actually recorded. Cells are real
 * buttons: keyboard reachable, titled, and clickable down to the day.
 */

interface HeatmapCalendarProps {
  /** minutes per local day (`YYYY-MM-DD`). */
  minutesByDay: Record<string, number>;
  weeks?: number;
  onSelectDay?: (day: string) => void;
  selectedDay?: string | null;
}

const LEVEL_BG = ['bg-[var(--surface-2)]', 'bg-[var(--brand-soft)]', 'bg-[color-mix(in_srgb,var(--brand-fill)_45%,var(--surface))]', 'bg-[color-mix(in_srgb,var(--brand-fill)_70%,var(--surface))]', 'bg-[var(--brand-fill)]'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_HEADINGS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

export const HeatmapCalendar: React.FC<HeatmapCalendarProps> = ({ minutesByDay, weeks = 26, onSelectDay, selectedDay }) => {
  const [hover, setHover] = useState<{ day: string; minutes: number; x: number } | null>(null);

  const columns = useMemo(() => buildHeatmapDays(minutesByDay, weeks), [minutesByDay, weeks]);

  const totals = useMemo(() => {
    const values = Object.values(minutesByDay || {});
    const total = values.reduce((a, b) => a + b, 0);
    const active = values.filter((v) => v > 0).length;
    const best = values.length ? Math.max(...values) : 0;
    const bestDay = Object.keys(minutesByDay || {}).reduce((acc, k) => (!acc || minutesByDay[k] > minutesByDay[acc] ? k : acc), '');
    return { total, active, best, bestDay };
  }, [minutesByDay]);

  // Month labels: mark the column whose first cell starts a new month.
  const monthMarks = useMemo(() => {
    const marks: { index: number; label: string }[] = [];
    let lastMonth = -1;
    columns.forEach((col, i) => {
      const first = col[0];
      if (!first) return;
      const m = first.date.getMonth();
      if (m !== lastMonth) {
        marks.push({ index: i, label: MONTHS[m] });
        lastMonth = m;
      }
    });
    // A 26-week window touches ~7 months; thin out when cramped.
    return marks.length > 9 ? marks.filter((_, i) => i % 2 === 0) : marks;
  }, [columns]);

  const todayKey = dayKey();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
          <span>
            <strong className="text-[var(--ink)] text-sm font-bold">{formatMinutes(totals.total)}</strong> studied in {weeks * 7} days
          </span>
          <span className="text-[var(--muted)]">•</span>
          <span>
            <strong className="text-[var(--ink)] font-bold">{totals.active}</strong> active day{totals.active === 1 ? '' : 's'}
          </span>
          {totals.best > 0 && (
            <>
              <span className="text-[var(--muted)]">•</span>
              <span>
                best <strong className="text-[var(--brand-ink)] font-bold">{formatMinutes(totals.best)}</strong>
                {totals.bestDay ? ` on ${new Date(`${totals.bestDay}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1 text-xs text-[var(--muted)]">
          <span>Less</span>
          {LEVEL_BG.map((bg, i) => (
            <span key={i} className={`w-2.5 h-2.5 rounded-xs ${bg}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="relative overflow-x-auto custom-scrollbar pb-1" onMouseLeave={() => setHover(null)}>
        <div className="inline-flex flex-col gap-1 min-w-full">
          <div className="flex gap-1 pl-8">
            {Array.from({ length: columns.length }).map((_, i) => {
              const mark = monthMarks.find((m) => m.index === i);
              return (
                <div key={i} className="w-[13px] shrink-0 text-xs text-[var(--muted)] leading-none">
                  {mark ? mark.label : ''}
                </div>
              );
            })}
          </div>

          <div className="flex gap-1">
            <div className="flex flex-col gap-[3px] pr-1 pt-[3px]">
              {WEEKDAY_HEADINGS.map((label, i) => (
                <span key={i} className="h-[13px] text-xs leading-[13px] text-[var(--muted)] w-6 text-right">
                  {label}
                </span>
              ))}
            </div>

            {columns.map((col, ci) => (
              <div key={ci} className="flex flex-col gap-[3px]">
                {col.map((cell) => {
                  const isToday = cell.day === todayKey;
                  const isSelected = selectedDay === cell.day;
                  return (
                    <Button variant="ghost"
                      size="cell"
                      key={cell.day}
                      type="button"
                      disabled={cell.inFuture}
                      onMouseEnter={() => setHover({ day: cell.day, minutes: cell.minutes, x: ci })}
                      onFocus={() => setHover({ day: cell.day, minutes: cell.minutes, x: ci })}
                      onClick={() => onSelectDay?.(cell.day)}
                      /* FIX(INFO): these cells are disabled because the day has
                         not happened yet, but the label read "2026-09-15: 0
                         minutes" and said nothing about why it could not be
                         selected — so it looked like a dead control rather than a
                         future date. State the reason. */
                      aria-label={
                        cell.inFuture
                          ? `${cell.day}: future date, not selectable yet`
                          : `${cell.day}: ${cell.minutes} minutes`
                      }
                      title={`${new Date(`${cell.day}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} — ${
                        cell.inFuture ? 'future date, nothing logged yet' : `${cell.minutes} min`
                      }`}
                      className={`w-[13px] h-[13px] rounded-xs transition ${LEVEL_BG[cell.level]} ${
                        cell.inFuture ? 'opacity-25 cursor-not-allowed' : 'hover:ring-2 hover:ring-blue-400/70'
                      } ${isToday ? 'ring-1 ring-cyan-300' : ''} ${isSelected ? 'ring-2 ring-white' : ''}`} stateful />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {hover && (
          <div className="absolute top-0 right-0 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] px-2.5 py-1 text-xs text-[var(--ink)] shadow-xl pointer-events-none">
            <strong>{hover.minutes > 0 ? formatMinutes(hover.minutes) : 'No study logged'}</strong>{' '}
            <span className="text-[var(--muted)]">
              · {new Date(`${hover.day}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
