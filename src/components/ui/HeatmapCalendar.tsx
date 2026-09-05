/**
 * Study Activity Heatmap (GitHub-style contribution calendar).
 *
 * Renders the last ~20 weeks of the student's REAL activity (completed daily
 * goals + finished CBT tests) as a colour-graded grid of day cells, with:
 *   - staggered fade/scale entrance (motion),
 *   - hover tooltip showing that day's goals/tests,
 *   - month labels, weekday labels and a Less→More legend,
 *   - a highlighted "today" ring,
 *   - summary chips (active days, current & longest streak).
 *
 * Purely presentational — all data comes from buildActivitySummary().
 */
import React, { useMemo, useState } from 'react';
// ✨ Animation library: motion/react
import { motion } from 'motion/react';
import { Flame, CalendarCheck, Target, Trophy } from 'lucide-react';
import {
  buildActivitySummary,
  chunkWeeks,
  type DayActivity,
} from '../../lib/activity';
import type { DailyGoal, TestAttempt } from '../../types';

// ✨ Animation: cell entrance — quick springy pop when the calendar mounts
const cellVariants = {
  hidden: { opacity: 0, scale: 0.4 },
  show: (i: number) => ({
    opacity: 1,
    scale: 1,
    transition: { delay: Math.min(i * 0.004, 0.6), type: 'spring' as const, stiffness: 500, damping: 28 },
  }),
};

// Level → Tailwind classes (dark theme, emerald/cyan ramp like GitHub green).
const LEVEL_BG: Record<number, string> = {
  0: 'bg-slate-800/70 hover:bg-slate-700',
  1: 'bg-emerald-900/80 hover:bg-emerald-800',
  2: 'bg-emerald-600/80 hover:bg-emerald-500',
  3: 'bg-emerald-400 hover:bg-emerald-300',
  4: 'bg-cyan-300 hover:bg-cyan-200',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];

interface HeatmapCalendarProps {
  dailyGoals: DailyGoal[];
  testAttempts: TestAttempt[];
  /** Number of weeks to show (default 20 ≈ 5 months). */
  weeks?: number;
  className?: string;
}

export const HeatmapCalendar: React.FC<HeatmapCalendarProps> = ({
  dailyGoals,
  testAttempts,
  weeks = 20,
  className = '',
}) => {
  const [hovered, setHovered] = useState<DayActivity | null>(null);

  const summary = useMemo(
    () => buildActivitySummary(dailyGoals, testAttempts, weeks),
    [dailyGoals, testAttempts, weeks]
  );
  const columns = useMemo(() => chunkWeeks(summary.days), [summary.days]);

  // Month label positions: show a month label at the first column whose first
  // day is in a new month relative to the previous column.
  const monthLabels = useMemo(() => {
    const labels: { col: number; label: string }[] = [];
    let lastMonth = -1;
    columns.forEach((week, colIdx) => {
      const first = week[0];
      if (!first) return;
      const m = first.date.getMonth();
      if (m !== lastMonth) {
        labels.push({ col: colIdx, label: MONTHS[m] });
        lastMonth = m;
      }
    });
    return labels;
  }, [columns]);

  const tooltipText = (d: DayActivity) => {
    const dateLabel = d.date.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    if (d.level === 0) return `No activity · ${dateLabel}`;
    const parts: string[] = [];
    if (d.goals > 0) parts.push(`${d.goals} goal${d.goals === 1 ? '' : 's'}`);
    if (d.tests > 0) parts.push(`${d.tests} test${d.tests === 1 ? '' : 's'}`);
    return `${parts.join(' · ')} · ${dateLabel}`;
  };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">Study Activity Heatmap</h3>
        </div>
        <span className="text-[10px] text-slate-400 font-mono">
          {summary.activeDays} active day{summary.activeDays === 1 ? '' : 's'} · last {weeks} weeks
        </span>
      </div>

      {/* Summary chips */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/60 border border-slate-800">
          <Flame className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-black text-amber-300 leading-none">{summary.currentStreak}</div>
            <div className="text-[9px] text-slate-400 mt-0.5">day streak</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/60 border border-slate-800">
          <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-black text-emerald-300 leading-none">{summary.longestStreak}</div>
            <div className="text-[9px] text-slate-400 mt-0.5">longest run</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/60 border border-slate-800">
          <Target className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-black text-cyan-300 leading-none">{summary.consistency}<span className="text-[10px]">/7</span></div>
            <div className="text-[9px] text-slate-400 mt-0.5">days/wk avg</div>
          </div>
        </div>
      </div>

      {/* Calendar grid — scrolls horizontally on small screens */}
      <div className="overflow-x-auto no-scrollbar">
        <div className="inline-block min-w-full">
          {/* Month labels */}
          <div className="flex pl-7 mb-1 text-[9px] text-slate-500 font-medium" style={{ height: 12 }}>
            {columns.map((_, colIdx) => {
              const label = monthLabels.find((l) => l.col === colIdx);
              return (
                <div key={colIdx} className="w-[13px] sm:w-[15px] mr-[3px]">
                  {label && <span className="whitespace-nowrap">{label.label}</span>}
                </div>
              );
            })}
          </div>

          <div className="flex gap-[3px]">
            {/* Weekday labels column */}
            <div className="flex flex-col gap-[3px] mr-1">
              {WEEKDAYS.map((wd, i) => (
                <div key={i} className="h-[11px] sm:h-[13px] text-[8px] text-slate-500 leading-[13px] w-5">
                  {wd}
                </div>
              ))}
            </div>

            {/* Week columns */}
            {columns.map((week, colIdx) => (
              <div key={colIdx} className="flex flex-col gap-[3px]">
                {week.map((day, dayIdx) => {
                  const globalIndex = colIdx * 7 + dayIdx;
                  return (
                    <motion.div
                      key={day.key}
                      custom={globalIndex}
                      variants={cellVariants}
                      initial="hidden"
                      animate="show"
                      // ✨ Animation: heatmap cells pop in with a fast spring
                      onMouseEnter={() => !day.isFuture && setHovered(day)}
                      onMouseLeave={() => setHovered(null)}
                      className={`relative h-[11px] w-[11px] sm:h-[13px] sm:w-[13px] rounded-[3px] transition-colors ${
                        day.isFuture
                          ? 'bg-transparent'
                          : LEVEL_BG[day.level]
                      } ${day.isToday ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-slate-900' : ''}`}
                      title={day.isFuture ? '' : tooltipText(day)}
                    />
                  );
                })}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-end gap-1.5 mt-3 text-[9px] text-slate-500">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span key={lvl} className={`h-[10px] w-[10px] rounded-[2px] ${LEVEL_BG[lvl]}`} />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Hover detail line (also readable on touch, via title) */}
      <div className="mt-2 h-4 text-[11px] text-slate-400 font-mono">
        {hovered ? tooltipText(hovered) : '\u00A0'}
      </div>
    </div>
  );
};
