/**
 * MobileLayout — shared mobile-native building blocks for the <768px interior
 * conversion (school_connect_mobile_design.html).
 *
 * Every role tab keeps its desktop JSX untouched inside <DesktopShell>
 * (`hidden md:block`) and renders a dedicated mobile layout inside
 * <MobileShell> (`md:hidden pb-24 space-y-3`). These primitives carry the
 * design's exact per-role Dark/Light palettes:
 *
 *   student      Obsidian + Blue        (#020617/#0b1120/#3b82f6 | #f8fafc/#2563eb)
 *   teacher      Forest Green + Cream   (#111714/#18201c/#83c9a2 | #f3ede1/#1d5a41)
 *   parent       Obsidian + Gold        (#101921/#1a2732/#f4c26f | #faf6f0/#a66a19)
 *   institution  Registrar Teal         (#0c1316/#131c20/#5cc2ba | #f2f5f6/#0e5e61)
 *   admin        Slate + Indigo         (#020617/#0f172a/#818cf8 | #f8fafc/#4f46e5)
 *
 * This file is a shared button host (see scripts/button-inventory.mjs): its
 * compact controls are the mobile design system's own primitives.
 */
import React from 'react';

export type MobileTone = 'student' | 'teacher' | 'parent' | 'institution' | 'admin';

interface Tone {
  text: string;
  muted: string;
  faint: string;
  card: string;
  cardSoft: string;
  accent: string;
  accentSolid: string;
  accentSoft: string;
  amber: string;
  field: string;
  hairline: string;
}

export const MOBILE_TONES: Record<MobileTone, Tone> = {
  student: {
    text: 'text-slate-900 dark:text-slate-100',
    muted: 'text-slate-500 dark:text-slate-400',
    faint: 'text-slate-400 dark:text-slate-500',
    card: 'rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1120]',
    cardSoft: 'rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0f172a]/70',
    // Reference design's exact student accent: #0284c7 on light, #38BDF8 on dark.
    accent: 'text-[#0284c7] dark:text-[#38BDF8]',
    accentSolid: 'bg-[#0284c7] text-white dark:bg-[#38BDF8] dark:text-[#020617]',
    accentSoft: 'border-[#0284c7]/40 bg-[#0284c7]/10 text-[#0284c7] dark:border-[#38BDF8]/40 dark:bg-[#38BDF8]/10 dark:text-[#38BDF8]',
    amber: 'text-amber-600 dark:text-amber-400',
    field: 'rounded-xl border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0f172a] dark:text-slate-100',
    hairline: 'border-slate-200 dark:border-slate-800',
  },
  teacher: {
    text: 'text-[#1e2a23] dark:text-[#ede6d6]',
    muted: 'text-[#5f6961] dark:text-[#9ea79f]',
    faint: 'text-[#8a938b] dark:text-[#7d877f]',
    card: 'rounded-2xl border border-[#e4dac7] bg-[#fffcf5] dark:border-[#2c3832] dark:bg-[#18201c]',
    cardSoft: 'rounded-xl border border-[#e4dac7] bg-[#f8f2e6] dark:border-[#2c3832] dark:bg-[#242e29]/70',
    accent: 'text-[#1d5a41] dark:text-[#83c9a2]',
    accentSolid: 'bg-[#1d5a41] text-[#fffcf5] dark:bg-[#83c9a2] dark:text-[#111714]',
    accentSoft: 'border-[#1d5a41]/35 bg-[#e1ece3] text-[#1d5a41] dark:border-[#83c9a2]/40 dark:bg-[#1f3a2d] dark:text-[#83c9a2]',
    amber: 'text-[#b45309] dark:text-[#e0845a]',
    field: 'rounded-xl border border-[#d9cdb5] bg-white text-[#1e2a23] dark:border-[#2c3832] dark:bg-[#242e29] dark:text-[#ede6d6]',
    hairline: 'border-[#e4dac7] dark:border-[#2c3832]',
  },
  parent: {
    text: 'text-[#1e1b18] dark:text-[#f5f1e9]',
    muted: 'text-[#6d655c] dark:text-[#bec7c8]',
    faint: 'text-[#928a7e] dark:text-[#8d9797]',
    card: 'rounded-2xl border border-[#eae1d3] bg-white dark:border-[#34414a] dark:bg-[#1a2732]',
    cardSoft: 'rounded-xl border border-[#eae1d3] bg-[#fdfbf7] dark:border-[#34414a] dark:bg-[#22313b]/70',
    accent: 'text-[#a66a19] dark:text-[#f4c26f]',
    accentSolid: 'bg-[#a66a19] text-white dark:bg-[#f4c26f] dark:text-[#3b2305]',
    accentSoft: 'border-[#a66a19]/35 bg-[#fbead2] text-[#a66a19] dark:border-[#f4c26f]/40 dark:bg-[#433526] dark:text-[#f4c26f]',
    amber: 'text-[#b45309] dark:text-[#f4c26f]',
    field: 'rounded-xl border border-[#e2d7c4] bg-white text-[#1e1b18] dark:border-[#34414a] dark:bg-[#22313b] dark:text-[#f5f1e9]',
    hairline: 'border-[#eae1d3] dark:border-[#34414a]',
  },
  institution: {
    text: 'text-[#15222b] dark:text-[#e5ecef]',
    muted: 'text-[#5c6a75] dark:text-[#93a2ab]',
    faint: 'text-[#8394a0] dark:text-[#6f818c]',
    card: 'rounded-2xl border border-[#e2e7eb] bg-white dark:border-[#223138] dark:bg-[#131c20]',
    cardSoft: 'rounded-xl border border-[#e2e7eb] bg-[#f6f8f9] dark:border-[#223138] dark:bg-[#1d292e]/70',
    accent: 'text-[#0e5e61] dark:text-[#5cc2ba]',
    accentSolid: 'bg-[#0e5e61] text-white dark:bg-[#5cc2ba] dark:text-[#0c1316]',
    accentSoft: 'border-[#0e5e61]/35 bg-[#e3eeee] text-[#0e5e61] dark:border-[#5cc2ba]/40 dark:bg-[#5cc2ba]/15 dark:text-[#5cc2ba]',
    amber: 'text-[#b45309] dark:text-[#efb342]',
    field: 'rounded-xl border border-[#d3dade] bg-white text-[#15222b] dark:border-[#223138] dark:bg-[#1d292e] dark:text-[#e5ecef]',
    hairline: 'border-[#e2e7eb] dark:border-[#223138]',
  },
  admin: {
    text: 'text-slate-900 dark:text-slate-100',
    muted: 'text-slate-500 dark:text-slate-400',
    faint: 'text-slate-400 dark:text-slate-500',
    card: 'rounded-2xl border border-slate-200 bg-white dark:border-[#1e293b] dark:bg-[#0f172a]',
    cardSoft: 'rounded-xl border border-slate-200 bg-slate-50 dark:border-[#1e293b] dark:bg-[#1e293b]/50',
    accent: 'text-indigo-600 dark:text-indigo-400',
    accentSolid: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
    accentSoft: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300',
    amber: 'text-amber-600 dark:text-amber-400',
    field: 'rounded-xl border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0f172a] dark:text-slate-100',
    hairline: 'border-slate-200 dark:border-slate-800',
  },
};

/** True while rendering inside an outer <MobileShell> (nested sub-screens). */
const InsideMobileShellContext = React.createContext(false);
/** Active role palette inherited by child primitives when they omit `tone`. */
const MobileToneContext = React.createContext<MobileTone>('student');

export function useInsideMobileShell(): boolean {
  return React.useContext(InsideMobileShellContext);
}

export function useMobileTone(explicitTone?: MobileTone): MobileTone {
  const inherited = React.useContext(MobileToneContext);
  return explicitTone ?? inherited;
}

export function MobileShell({ tone, className = '', children }: { tone?: MobileTone; className?: string; children: React.ReactNode }) {
  const nested = React.useContext(InsideMobileShellContext);
  const resolvedTone = useMobileTone(tone);
  if (nested) {
    // Nested sub-screen: inherit the outer shell's px-3 / pb-24 — never double them.
    return (
      <div data-mobile-tone={resolvedTone} className={`sc-mobile-reference-shell md:hidden space-y-3 ${MOBILE_TONES[resolvedTone].text} ${className}`}>
        <MobileToneContext.Provider value={resolvedTone}>{children}</MobileToneContext.Provider>
      </div>
    );
  }
  return (
    <div data-mobile-shell-root="" data-mobile-tone={resolvedTone} className={`sc-mobile-reference-shell md:hidden px-3 pb-24 space-y-3 ${MOBILE_TONES[resolvedTone].text} ${className}`}>
      <InsideMobileShellContext.Provider value={true}>
        <MobileToneContext.Provider value={resolvedTone}>{children}</MobileToneContext.Provider>
      </InsideMobileShellContext.Provider>
    </div>
  );
}

export function roleToMobileTone(role?: string | null): MobileTone {
  if (role === 'teacher' || role === 'parent') return role;
  if (role === 'institution_admin' || role === 'institution') return 'institution';
  if (role === 'platform_admin' || role === 'admin') return 'admin';
  return 'student';
}

export function DesktopShell({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <div className={`hidden md:block ${className}`}>{children}</div>;
}

export function MobileCard({ tone, className = '', children }: { tone?: MobileTone; className?: string; children: React.ReactNode }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return <section className={`sc-mobile-reference-card ${t.card} p-3.5 ${className}`}>{children}</section>;
}

export function MobileKpiGrid({ cols = 2, className = '', children }: { cols?: 2 | 3 | 4; className?: string; children: React.ReactNode }) {
  const grid = cols === 3 ? 'grid-cols-3' : cols === 4 ? 'grid-cols-4' : 'grid-cols-2';
  return <div className={`grid ${grid} gap-2.5 ${className}`}>{children}</div>;
}

export function MobileKpi({ tone, label, value, sub, valueClass = '' }: { tone?: MobileTone; label: string; value: React.ReactNode; sub?: React.ReactNode; valueClass?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className={`sc-mobile-reference-kpi ${t.card} p-3`}>
      <div className={`sc-text-10 font-bold uppercase tracking-wider ${t.accent}`}>{label}</div>
      <div className={`mt-0.5 text-xl font-bold ${valueClass || t.text}`}>{value}</div>
      {sub != null && <div className={`sc-text-10 mt-0.5 ${t.muted}`}>{sub}</div>}
    </div>
  );
}

export function MobileRowCard({ tone, title, sub, right, onClick, className = '', children, ...rest }: { tone?: MobileTone; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; onClick?: () => void; className?: string; children?: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const left = (
    <div className="min-w-0 flex-1">
      <div className="text-sm font-bold leading-tight">{title}</div>
      {sub != null && <div className={`sc-text-11 mt-0.5 ${t.muted}`}>{sub}</div>}
    </div>
  );
  return (
    <div {...rest} className={`sc-mobile-reference-row ${t.card} p-3 ${onClick ? 'cursor-pointer' : ''} ${className}`}>
      <div className="flex items-center justify-between gap-2">
        {onClick ? (
          <button type="button" onClick={onClick} className="min-w-0 flex-1 text-left">
            {left}
          </button>
        ) : (
          left
        )}
        {right != null && <div className="flex shrink-0 items-center gap-1.5">{right}</div>}
      </div>
      {children}
    </div>
  );
}

export function MobilePillStrip({ tone, items, onSelect, className = '' }: { tone?: MobileTone; items: { id: string; label: React.ReactNode; active?: boolean }[]; onSelect?: (id: string) => void; className?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className={`sc-mobile-reference-pills no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 ${className}`} role="tablist">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.active ? true : undefined}
          onClick={() => onSelect?.(item.id)}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            item.active ? t.accentSoft : `${t.cardSoft} ${t.muted}`
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function MobileSegmented({ tone, items, onSelect }: { tone?: MobileTone; items: { id: string; label: React.ReactNode; active?: boolean }[]; onSelect?: (id: string) => void }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className={`sc-mobile-reference-segmented grid grid-cols-3 gap-1.5 rounded-2xl border p-1 ${t.cardSoft}`}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelect?.(item.id)}
          className={`rounded-xl py-1.5 sc-text-11 font-semibold transition-colors ${item.active ? `${t.accentSolid}` : t.muted}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function MobileSectionTitle({ tone, children, action }: { tone?: MobileTone; children: React.ReactNode; action?: React.ReactNode }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-bold">{children}</h2>
      {action != null && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function MobileButton({ tone, variant = 'solid', type = 'button', onClick, disabled, full, className = '', ariaLabel, children, ...rest }: { tone?: MobileTone; variant?: 'solid' | 'soft' | 'ghost' | 'danger'; type?: 'button' | 'submit'; onClick?: () => void; disabled?: boolean; full?: boolean; className?: string; ariaLabel?: string; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onClick' | 'disabled' | 'className' | 'children'>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const look =
    variant === 'solid'
      ? `${t.accentSolid} border-transparent shadow-sm`
      : variant === 'soft'
        ? `${t.accentSoft} border`
        : variant === 'danger'
          ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
          : `border ${t.hairline} ${t.cardSoft} ${t.accent}`;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      {...rest}
      className={`sc-mobile-reference-button inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-opacity disabled:opacity-50 ${look} ${full ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
}

export function MobileIconButton({ tone, onClick, ariaLabel, children, className = '', ...rest }: { tone?: MobileTone; onClick?: () => void; ariaLabel?: string; className?: string; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'className' | 'children'>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel} {...rest} className={`sc-mobile-reference-icon-button grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${t.hairline} ${t.cardSoft} ${className}`}>
      {children}
    </button>
  );
}

export function MobileField({ tone, label, children, className = '' }: { tone?: MobileTone; label: string; children: React.ReactNode; className?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <label className={`block ${className}`}>
      <span className={`sc-text-10 font-semibold uppercase tracking-wider ${t.muted}`}>{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function MobileInput({ tone, className = '', ...props }: { tone?: MobileTone; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const widthCls = /(?:^|\s)!?w-/.test(className) ? '' : 'w-full';
  return <input {...props} className={`sc-mobile-reference-field ${widthCls} px-3 py-2 text-xs ${t.field} ${className}`} />;
}

export function MobileSelect({ tone, className = '', children, ...props }: { tone?: MobileTone; className?: string; children: React.ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const widthCls = /(?:^|\s)!?w-/.test(className) ? '' : 'w-full';
  return (
    <select {...props} className={`sc-mobile-reference-field ${widthCls} px-3 py-2 text-xs ${t.field} ${className}`}>
      {children}
    </select>
  );
}

export function MobileTextArea({ tone, className = '', ...props }: { tone?: MobileTone; className?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const widthCls = /(?:^|\s)!?w-/.test(className) ? '' : 'w-full';
  return <textarea {...props} className={`sc-mobile-reference-field ${widthCls} px-3 py-2 text-xs ${t.field} ${className}`} />;
}

export function MobileBadge({ tone, children, className = '' }: { tone?: MobileTone; children: React.ReactNode; className?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 sc-text-10 font-semibold ${t.accentSoft} ${className}`}>{children}</span>;
}
