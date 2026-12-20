import React from 'react';

interface AdminExamVerticalChartProps {
  entries: [string, number][];
}

export const AdminExamVerticalChart: React.FC<AdminExamVerticalChartProps> = ({ entries }) => {
  const maxCount = Math.max(1, ...entries.map(([, c]) => c));
  const gradients = [
    'from-indigo-600 via-blue-500 to-cyan-400',
    'from-emerald-600 via-teal-500 to-emerald-400',
    'from-violet-600 via-indigo-500 to-violet-400',
    'from-amber-600 via-amber-500 to-yellow-400',
    'from-sky-600 via-cyan-500 to-sky-400',
    'from-rose-600 via-rose-500 to-amber-400',
  ];

  return (
    <div className="mt-4 overflow-x-auto no-scrollbar rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800/80 dark:bg-slate-950/50 p-4">
      <div className="flex min-w-[260px] items-end justify-around gap-3 pt-2">
        {entries.slice(0, 6).map(([exam, count], index) => {
          const pct = Math.max(8, Math.round((count / maxCount) * 100));
          return (
            <div key={exam} className="flex min-w-[44px] flex-1 flex-col items-center gap-1.5">
              <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">{count}</span>
              <div className="flex h-36 w-full max-w-[44px] items-end rounded-t-xl bg-slate-200/80 dark:bg-slate-800/70 p-1">
                <div
                  className={`sc-vbar-anim w-full rounded-t-lg bg-gradient-to-t ${gradients[index % gradients.length]}`}
                  style={{ height: `${pct}%`, animationDelay: `${index * 80}ms` }}
                  role="img"
                  aria-label={`${exam}: ${count} attempts`}
                />
              </div>
              <span className="w-full truncate text-center sc-text-11 font-medium text-slate-600 dark:text-slate-400" title={exam}>
                {exam}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
