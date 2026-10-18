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
export const analyticsCardClass = 'card-desk';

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
}> = ({ label, value, icon: Icon, hint }) => (
  <div className="stat">
    <div className="flex items-center justify-between gap-2">
      <span className="stat-label">{label}</span>
      <Icon className="ic" aria-hidden="true" />
    </div>
    <p className="stat-value">{value}</p>
    {hint && <p className="stat-note">{hint}</p>}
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
  columns = 'grid-cols-2 md:grid-cols-4',
  children,
  right,
}) => (
  <section id={id} className="space-y-2.5">
    <div className="flex items-end justify-between gap-3 flex-wrap">
      <div>
        <p className="card-eyebrow mb-1">{title}</p>
        {hint && <p className="gb-note mb-0">{hint}</p>}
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
  // The tones survive as names, but they resolve to the template's chip tones.
  const tones = {
    indigo: 'chip-quiet',
    cyan: 'chip-sci',
    emerald: 'chip-emerald',
    amber: 'chip-marking',
    slate: 'chip-quiet',
  } as const;
  return <span className={`chip ${tones[tone]} ${className}`}>{children}</span>;
};

/** Reporting-period selector — dono page par same control. */
export const PeriodSelect: React.FC<{
  value: number;
  onChange: (days: number) => void;
  options: readonly number[];
  label?: string;
}> = ({ value, onChange, options, label = 'Reporting period' }) => (
  <label className="flex items-center gap-2 gb-note">
    <span className="card-eyebrow mb-0">{label}</span>
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="form-control form-control-sm"
      style={{ width: 'auto' }}
    >
      {options.map((d) => (
        <option key={d} value={d}>
          Last {d} days
        </option>
      ))}
    </select>
  </label>
);
