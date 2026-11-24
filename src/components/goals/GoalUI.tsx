import React from 'react';
import { motion } from 'motion/react';
import { clickableProps } from '../../lib/a11yClickable';

/**
 * Daily Targets page ke sajje hue tukde — "Automatic daily targets" aur
 * "Daily Study Goals & Streak" pehle do bilkul alag designs the (ek plain blue
 * panel, dusra amber banner) aur user ko do page jaisa lagta tha. Ab dono ek hi
 * page par, ek hi bhasha me likhe jaate hain:
 *
 *   • ek hi card chrome (slate-900/70 + border slate-800)
 *   • ek hi section heading (uppercase chip + hint)
 *   • ek hi progress bar (tone: amber = manual goal, cyan = auto count)
 *
 * Isliye kabhi bhi kuch add karna ho to yahin se utha lo — page fir se do
 * design me nahi bat jayega.
 */

export type GoalTone = 'amber' | 'cyan' | 'emerald';

const TONE: Record<GoalTone, { bar: string; text: string; soft: string; border: string }> = {
  amber: {
    bar: 'bg-gradient-to-r from-amber-500 to-orange-400',
    text: 'text-amber-300',
    soft: 'bg-amber-500/15',
    border: 'border-amber-500/30',
  },
  cyan: {
    bar: 'bg-gradient-to-r from-cyan-500 to-cyan-500',
    text: 'text-cyan-300',
    soft: 'bg-cyan-500/15',
    border: 'border-cyan-500/30',
  },
  emerald: {
    bar: 'bg-gradient-to-r from-emerald-500 to-teal-400',
    text: 'text-emerald-300',
    soft: 'bg-emerald-500/15',
    border: 'border-emerald-500/30',
  },
};

/** Page ka har block isi card me baithta hai. */
export const GoalCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ children, className = '', id }) => (
  <section
    id={id}
    className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 space-y-4 shadow-sm ${className}`}
  >
    {children}
  </section>
);

export const SectionHead: React.FC<{
  icon: React.ReactNode;
  title: string;
  hint?: string;
  tone: GoalTone;
  right?: React.ReactNode;
}> = ({ icon, title, hint, tone, right }) => (
  <div className="flex items-start justify-between gap-3">
    <div className="flex items-start gap-3">
      <span
        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${TONE[tone].soft} ${TONE[tone].border} ${TONE[tone].text}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wide">{title}</h2>
        {hint && <p className="text-xs text-slate-400 mt-0.5">{hint}</p>}
      </div>
    </div>
    {right}
  </div>
);

/** Chip/pill — count, badge, ya "auto" jaise label ke liye. */
export const Pill: React.FC<{
  children: React.ReactNode;
  tone?: GoalTone | 'slate';
  className?: string;
}> = ({ children, tone = 'slate', className = '' }) => {
  const cls =
    tone === 'slate'
      ? 'bg-slate-800 border-slate-700 text-slate-300'
      : `${TONE[tone].soft} ${TONE[tone].border} ${TONE[tone].text}`;
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${cls} ${className}`}>
      {children}
    </span>
  );
};

/**
 * Progress bar — label ke saath. `value`/`max` dono diye jaate hain; max 0 ho
 * (target set nahi) to bar ki jagah saaf text aata hai, NaN width nahi.
 */
export const ProgressBar: React.FC<{
  value: number;
  max: number;
  tone: GoalTone;
  label?: string;
  right?: React.ReactNode;
}> = ({ value, max, tone, label, right }) => {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const pct = safeMax ? Math.min(100, Math.round((Math.max(0, value) / safeMax) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      {(label || right) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-semibold text-slate-300">{label}</span>}
          {right}
        </div>
      )}
      <div
        className="w-full bg-slate-800 h-2 rounded-full overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <motion.div
          className={`h-full rounded-full ${TONE[tone].bar}`}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 260, damping: 30 }}
        />
      </div>
      {safeMax === 0 && (
        <p className="text-xs text-slate-500">Target set karo — progress yahin dikhegi.</p>
      )}
    </div>
  );
};

/** Hero ka circular progress (SVG) — "aaj kitna ho gaya". */
export const RadialProgress: React.FC<{
  pct: number;
  tone: GoalTone;
  size?: number;
  children?: React.ReactNode;
  label: string;
}> = ({ pct, tone, size = 84, children, label }) => {
  const safe = Math.max(0, Math.min(100, Math.round(pct)));
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const colors: Record<GoalTone, string> = {
    amber: '#fbbf24',
    cyan: '#22d3ee',
    emerald: '#34d399',
  };
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          className="stroke-slate-800"
          fill="none"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          stroke={colors[tone]}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (safe / 100) * c }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
};

/**
 * Ek goal/target ki row — manual goal aur auto target dono isi shape me
 * dikhte hain (pehle ek list aur ek grid the). `onToggle` dene par row
 * clickable/checkbox ban jati hai.
 */
export const GoalRow: React.FC<{
  title: React.ReactNode;
  meta?: React.ReactNode;
  tone: GoalTone;
  done?: boolean;
  onToggle?: () => void;
  right?: React.ReactNode;
  progress?: { value: number; max: number };
  testId?: string;
}> = ({ title, meta, tone, done = false, onToggle, right, progress, testId }) => {
  const clickable = Boolean(onToggle);
  // A goal row IS a checkbox: it has an on/off state and one action. It used to
  // be a bare <div onClick>, which meant a keyboard user could neither reach the
  // row nor tick a goal, and a screen reader announced plain text with no state.
  // `role="checkbox"` + aria-checked is the honest semantic; the Enter/Space
  // handler comes from the shared helper so every card-like control in the app
  // behaves the same way.
  const interaction = clickable
    ? {
        ...clickableProps(() => onToggle?.()),
        role: 'checkbox' as const,
        'aria-checked': done,
      }
    : {};
  return (
    <div
      data-testid={testId}
      {...interaction}
      className={`p-3.5 rounded-xl border flex flex-col gap-2.5 transition ${
        done
          ? 'bg-slate-900/60 border-slate-800 text-slate-500'
          : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200'
      } ${clickable ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {clickable && (
            <div
              className={`w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 transition ${
                done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-600 bg-slate-800'
              }`}
              aria-hidden="true"
            >
              {done && <CheckMark />}
            </div>
          )}
          <div className="min-w-0">
            <span
              className={`block text-sm font-semibold truncate ${
                done ? 'line-through text-slate-500' : 'text-white'
              }`}
              title={typeof title === 'string' ? title : undefined}
            >
              {title}
            </span>
            {meta && <span className="block text-xs text-slate-400 mt-0.5">{meta}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">{right}</div>
      </div>
      {progress && (
        <ProgressBar
          value={progress.value}
          max={progress.max}
          tone={tone}
          right={
            <span className={`font-mono text-xs font-bold ${TONE[tone].text}`}>
              {progress.value}
              {progress.max > 0 ? ` / ${progress.max}` : ''}
            </span>
          }
        />
      )}
    </div>
  );
};

const CheckMark: React.FC = () => (
  <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5}>
    <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
