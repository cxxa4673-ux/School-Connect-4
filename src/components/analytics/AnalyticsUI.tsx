import React from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Analytics page ke shared tukde.
 *
 * Study Analytics par pehle do design bhashayein thi: upar blue `Panel`
 * ("Exam readiness overview", PrepUI se) aur neeche indigo hero + slate
 * tiles. User ne kaha yeh ek jaisa hona chahiye — isliye tile/card/heading ab
 * yahin se aate hain, aur readiness bhi Study Analytics ki hi tiles/cards
 * me baithta hai.
 */

/** Page ka standard card — Study Analytics ke baaki cards ke saath ek hi shape. */
export const analyticsCardClass =
  'bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur';

export const AnalyticsCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ children, className = '', id }) => (
  <div id={id} className={`${analyticsCardClass} ${className}`}>
    {children}
  </div>
);

/** Ek hi tile design — readiness ke chaar aur study-time ke chhe, dono isi se. */
export const StatTile: React.FC<{
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: string;
  hint?: string;
}> = ({ label, value, icon: Icon, tone = 'text-indigo-300', hint }) => (
  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">{label}</span>
      <Icon className={`w-4 h-4 shrink-0 ${tone}`} aria-hidden="true" />
    </div>
    <p className="text-2xl font-black text-white mt-1.5">{value}</p>
    {hint && <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{hint}</p>}
  </div>
);

/**
 * Tiles ka group — heading + grid. Readiness group aur study-time group dono
 * isi se bante hain, isliye "do design" wali feeling dobara nahi aayegi.
 */
export const TileGroup: React.FC<{
  id?: string;
  icon: LucideIcon;
  title: string;
  hint?: string;
  tone?: string;
  columns?: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}> = ({
  id,
  icon: Icon,
  title,
  hint,
  tone = 'text-indigo-300',
  columns = 'grid-cols-2 md:grid-cols-4',
  children,
  right,
}) => (
  <section id={id} className="space-y-2.5">
    <div className="flex items-end justify-between gap-3 flex-wrap">
      <div>
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Icon className={`w-4 h-4 ${tone}`} aria-hidden="true" />
          {title}
        </h2>
        {hint && <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>}
      </div>
      {right}
    </div>
    <div className={`grid gap-3 ${columns}`}>{children}</div>
  </section>
);

/** Chhota label — hero badges aur lists ke liye, dono jagah same. */
export const Pill: React.FC<{
  children: React.ReactNode;
  tone?: 'indigo' | 'cyan' | 'emerald' | 'amber' | 'slate';
  className?: string;
}> = ({ children, tone = 'slate', className = '' }) => {
  const tones = {
    indigo: 'bg-indigo-500/20 text-indigo-200 border-indigo-500/30',
    cyan: 'bg-cyan-500/20 text-cyan-200 border-cyan-500/30',
    emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/30',
    amber: 'bg-amber-500/20 text-amber-200 border-amber-500/30',
    slate: 'bg-slate-800 text-slate-300 border-slate-700',
  } as const;
  return (
    <span
      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

/** Reporting-period selector — dono page par same control. */
export const PeriodSelect: React.FC<{
  value: number;
  onChange: (days: number) => void;
  options: readonly number[];
  label?: string;
}> = ({ value, onChange, options, label = 'Reporting period' }) => (
  <label className="flex items-center gap-2 text-[11px] text-slate-400">
    <span className="font-semibold uppercase tracking-wider">{label}</span>
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
    >
      {options.map((d) => (
        <option key={d} value={d}>
          Last {d} days
        </option>
      ))}
    </select>
  </label>
);
