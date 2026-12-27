/**
 * MobileLayout — shared mobile-native building blocks for the <768px interior
 * conversion (school_connect_mobile_design.html).
 *
 * Every role tab keeps its desktop JSX untouched inside <DesktopShell>
 * (`hidden md:block`) and renders a dedicated mobile layout inside
 * <MobileShell> (`md:hidden pb-24 space-y-3`). These primitives carry the
 * design's exact per-role Dark/Light palettes:
 *
 *   student      Obsidian + Blue        (#020617/#0b1120/#3b82f6 | #f8fafc/#0284c7)
 *   teacher      Forest Green + Cream   (#111714/#18201c/#83c9a2 | #f3ede1/#1d5a41)
 *   parent       Obsidian + Gold        (#101921/#1a2732/#f4c26f | #faf6f0/#a66a19)
 *   institution  Registrar Teal         (#0c1316/#131c20/#5cc2ba | #f2f5f6/#0e5e61)
 *   admin        Slate + Indigo         (#020617/#0f172a/#818cf8 | #f8fafc/#4f46e5)
 *
 * This file is a shared button host (see scripts/button-inventory.mjs): its
 * compact controls are the mobile design system's own primitives.
 */
import React from 'react';
import { Search } from 'lucide-react';

export type MobileTone = 'student' | 'teacher' | 'parent' | 'institution' | 'admin';

interface Tone {
  text: string;
  canvas: string;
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

// Teacher and campus surfaces say `bg-[#ffffff]`, not `bg-white`: both portal
// skins ship Bootstrap's `.bg-white { … !important }`, which would paint a white
// field over the `dark:` surface at night.
export const MOBILE_TONES: Record<MobileTone, Tone> = {
  student: {
    text: 'text-slate-900 dark:text-slate-100',
    muted: 'text-slate-500 dark:text-slate-400',
    faint: 'text-slate-400 dark:text-slate-500',
    canvas: 'bg-[#f8fafc] dark:bg-[#020617]',
    card: 'sc-mob-card border border-slate-200 bg-white dark:border-[#94a3b8]/[0.16] dark:bg-[#0b1120]',
    cardSoft: 'rounded-xl border border-slate-200 bg-slate-100/70 dark:border-[#94a3b8]/[0.16] dark:bg-[#172135]/70',
    // The design's student accent: #0284c7 by day, #3b82f6 at night.
    accent: 'text-[#0284c7] dark:text-[#3b82f6]',
    accentSolid: 'bg-[#0284c7] text-[#ffffff] dark:bg-[#3b82f6] dark:text-[#ffffff]',
    accentSoft: 'border-[#0284c7]/28 bg-[#0284c7]/10 text-[#0284c7] dark:border-[#3b82f6]/34 dark:bg-[#3b82f6]/14 dark:text-[#3b82f6]',
    amber: 'text-amber-600 dark:text-amber-400',
    field: 'rounded-xl border border-slate-200 bg-slate-100 text-slate-900 dark:border-[#94a3b8]/[0.16] dark:bg-[#172135] dark:text-slate-100',
    hairline: 'border-slate-200 dark:border-[#94a3b8]/[0.16]',
  },
  teacher: {
    text: 'text-[#1e2a23] dark:text-[#ede6d6]',
    muted: 'text-[#5f6961] dark:text-[#9ea79f]',
    faint: 'text-[#8a938b] dark:text-[#7d877f]',
    canvas: 'bg-[#f3ede1] dark:bg-[#111714]',
    card: 'sc-mob-card border border-[#e4dac7] bg-[#fffcf5] dark:border-[#2c3832] dark:bg-[#18201c]',
    cardSoft: 'rounded-xl border border-[#e4dac7] bg-[#f8f2e6] dark:border-[#2c3832] dark:bg-[#242e29]/70',
    accent: 'text-[#1d5a41] dark:text-[#83c9a2]',
    accentSolid: 'bg-[#1d5a41] text-[#fffcf5] dark:bg-[#83c9a2] dark:text-[#111714]',
    accentSoft: 'border-[#1d5a41]/35 bg-[#e1ece3] text-[#1d5a41] dark:border-[#83c9a2]/40 dark:bg-[#1f3a2d] dark:text-[#83c9a2]',
    amber: 'text-[#b45309] dark:text-[#e0845a]',
    field: 'rounded-xl border border-[#e4dac7] bg-[#f1e9d9] text-[#1e2a23] dark:border-[#2c3832] dark:bg-[#242e29] dark:text-[#ede6d6]',
    hairline: 'border-[#e4dac7] dark:border-[#2c3832]',
  },
  parent: {
    text: 'text-[#1e1b18] dark:text-[#f5f1e9]',
    muted: 'text-[#6d655c] dark:text-[#bec7c8]',
    faint: 'text-[#928a7e] dark:text-[#8d9797]',
    canvas: 'bg-[#faf6f0] dark:bg-[#101921]',
    card: 'sc-mob-card border border-[#eae1d3] bg-white dark:border-[#34414a] dark:bg-[#1a2732]',
    cardSoft: 'rounded-xl border border-[#eae1d3] bg-[#fdfbf7] dark:border-[#34414a] dark:bg-[#22313b]/70',
    accent: 'text-[#a66a19] dark:text-[#f4c26f]',
    accentSolid: 'bg-[#a66a19] text-[#ffffff] dark:bg-[#f4c26f] dark:text-[#101921]',
    accentSoft: 'border-[#a66a19]/35 bg-[#fbead2] text-[#a66a19] dark:border-[#f4c26f]/40 dark:bg-[#433526] dark:text-[#f4c26f]',
    amber: 'text-[#b45309] dark:text-[#f4c26f]',
    field: 'rounded-xl border border-[#eae1d3] bg-[#f8f1e7] text-[#1e1b18] dark:border-[#34414a] dark:bg-[#22313b] dark:text-[#f5f1e9]',
    hairline: 'border-[#eae1d3] dark:border-[#34414a]',
  },
  institution: {
    text: 'text-[#15222b] dark:text-[#e5ecef]',
    muted: 'text-[#5c6a75] dark:text-[#93a2ab]',
    faint: 'text-[#8394a0] dark:text-[#6f818c]',
    canvas: 'bg-[#f2f5f6] dark:bg-[#0c1316]',
    card: 'sc-mob-card border border-[#e2e7eb] bg-[#ffffff] dark:border-[#223138] dark:bg-[#131c20]',
    cardSoft: 'rounded-xl border border-[#e2e7eb] bg-[#f6f8f9] dark:border-[#223138] dark:bg-[#1d292e]/70',
    accent: 'text-[#0e5e61] dark:text-[#5cc2ba]',
    accentSolid: 'bg-[#0e5e61] text-[#ffffff] dark:bg-[#5cc2ba] dark:text-[#0c1316]',
    accentSoft: 'border-[#0e5e61]/35 bg-[#e3eeee] text-[#0e5e61] dark:border-[#5cc2ba]/40 dark:bg-[#5cc2ba]/15 dark:text-[#5cc2ba]',
    amber: 'text-[#b45309] dark:text-[#efb342]',
    field: 'rounded-xl border border-[#e2e7eb] bg-[#edf0f2] text-[#15222b] dark:border-[#223138] dark:bg-[#1d292e] dark:text-[#e5ecef]',
    hairline: 'border-[#e2e7eb] dark:border-[#223138]',
  },
  admin: {
    text: 'text-slate-900 dark:text-slate-100',
    muted: 'text-slate-500 dark:text-slate-400',
    faint: 'text-slate-400 dark:text-slate-500',
    canvas: 'bg-[#f8fafc] dark:bg-[#020617]',
    card: 'sc-mob-card border border-slate-200 bg-white dark:border-[#1e293b] dark:bg-[#0f172a]',
    cardSoft: 'rounded-xl border border-slate-200 bg-slate-100 dark:border-[#334155]/60 dark:bg-[#1e293b]',
    accent: 'text-[#4f46e5] dark:text-[#a5b4fc]',
    accentSolid: 'bg-[#4f46e5] text-[#ffffff] dark:bg-[#818cf8] dark:text-[#020617]',
    accentSoft: 'border-[#4f46e5]/28 bg-[#4f46e5]/10 text-[#4338ca] dark:border-[#818cf8]/35 dark:bg-[#818cf8]/14 dark:text-[#a5b4fc]',
    amber: 'text-amber-600 dark:text-amber-400',
    field: 'rounded-xl border border-slate-200 bg-slate-100 text-slate-900 dark:border-[#1e293b] dark:bg-[#1e293b] dark:text-slate-100',
    hairline: 'border-slate-200 dark:border-slate-800',
  },
};

/** True while rendering inside an outer <MobileShell> (nested sub-screens). */
const InsideMobileShellContext = React.createContext(false);
/** The admin console lists its rows as raised tiles inside one card, never as cards inside a card. */
const InsideMobileCardContext = React.createContext(false);
/** Active role palette inherited by child primitives when they omit `tone`. */
export const MobileToneContext = React.createContext<MobileTone>('student');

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
    // Nested sub-screen: inherit the outer shell's px-3.5 / pb-24 — never double them.
    return (
      <div className={`md:hidden space-y-3 ${MOBILE_TONES[resolvedTone].text} ${className}`}>
        <MobileToneContext.Provider value={resolvedTone}>{children}</MobileToneContext.Provider>
      </div>
    );
  }
  return (
    <div data-mobile-shell-root="" className={`md:hidden px-3.5 pb-24 space-y-3 ${MOBILE_TONES[resolvedTone].text} ${MOBILE_TONES[resolvedTone].canvas} ${className}`}>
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
  const resolved = useMobileTone(tone);
  const t = MOBILE_TONES[resolved];
  const tile = React.useContext(InsideMobileCardContext) && resolved === 'admin';
  return (
    <section className={`${tile ? `${t.cardSoft} p-2.5` : `${t.card} p-3.5`} ${className}`}>
      <InsideMobileCardContext.Provider value={true}>{children}</InsideMobileCardContext.Provider>
    </section>
  );
}

/** Progress ring. `percent: null` draws an empty track and a dash, never a zero. */
export function MobileRing({ tone, percent, size = 56, label }: { tone?: MobileTone; percent: number | null; size?: number; label: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const value = percent === null ? 0 : Math.min(100, Math.max(0, percent));
  return (
    <div role="img" aria-label={label} className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-slate-400/25" />
        {value > 0 && (
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${value} 100`}
            className={t.accent}
          />
        )}
      </svg>
      <span className="text-xs font-bold">{percent === null ? '—' : `${Math.round(value)}%`}</span>
    </div>
  );
}

/** Thin progress bar. `color` is a real value colour, so it stays inline. */
export function MobileBar({ percent, color, className = '' }: { percent: number | null; color?: string; className?: string }) {
  const value = percent === null ? 0 : Math.min(100, Math.max(0, percent));
  return (
    <span className={`block h-1.5 overflow-hidden rounded-full bg-slate-400/25 ${className}`} aria-hidden="true">
      <span className="block h-full rounded-full transition-[width]" style={{ width: `${value}%`, background: color || 'var(--sc-accent-ink)' }} />
    </span>
  );
}

/** Four-up figures inside a hero card (label under the number). */
export function MobileMiniStat({ tone, label, value, valueClass = '' }: { tone?: MobileTone; label: string; value: React.ReactNode; valueClass?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className={`${t.cardSoft} min-w-0 px-1 py-2 text-center`}>
      <div className={`text-sm font-bold leading-tight ${valueClass}`}>{value}</div>
      <div className={`mt-0.5 truncate sc-text-10 ${t.muted}`}>{label}</div>
    </div>
  );
}

export function MobileKpiGrid({ cols = 2, className = '', children }: { cols?: 2 | 3 | 4; className?: string; children: React.ReactNode }) {
  const grid = cols === 3 ? 'grid-cols-3' : cols === 4 ? 'grid-cols-4' : 'grid-cols-2';
  return <div className={`grid ${grid} gap-2.5 ${className}`}>{children}</div>;
}

export function MobileKpi({ tone, label, value, sub, valueClass = '', icon, plain }: { tone?: MobileTone; label: string; value: React.ReactNode; sub?: React.ReactNode; valueClass?: string; icon?: React.ReactNode; plain?: boolean }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className={`${t.card} p-3`}>
      <div className={`flex items-center justify-between gap-1.5 sc-text-10 ${plain ? '' : 'font-bold uppercase tracking-wider'} ${icon ? t.accent : t.muted}`}>
        <span className="min-w-0">{label}</span>
        {icon}
      </div>
      <div className={`mt-0.5 ${plain ? 'text-lg' : 'text-xl'} font-bold ${valueClass || t.text}`}>{value}</div>
      {sub != null && <div className={`sc-text-10 mt-0.5 ${t.muted}`}>{sub}</div>}
    </div>
  );
}

export function MobileRowCard({ tone, title, sub, right, onClick, className = '', children, ...rest }: { tone?: MobileTone; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; onClick?: () => void; className?: string; children?: React.ReactNode } & React.HTMLAttributes<HTMLElement>) {
  const resolved = useMobileTone(tone);
  const t = MOBILE_TONES[resolved];
  const tile = React.useContext(InsideMobileCardContext) && resolved === 'admin';
  const left = (
    <div className="min-w-0 flex-1">
      <div className={tile ? 'text-xs font-semibold leading-snug' : 'sc-text-13 font-bold leading-tight'}>{title}</div>
      {sub != null && <div className={`${tile ? 'sc-text-10' : 'sc-text-11'} mt-0.5 ${t.muted}`}>{sub}</div>}
    </div>
  );
  return (
    <div {...rest} className={`${tile ? `${t.cardSoft} p-2.5` : `${t.card} px-3.5 py-3`} ${onClick ? 'cursor-pointer' : ''} ${className}`}>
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

export function MobilePillStrip({ tone, variant, items, onSelect, className = '' }: { tone?: MobileTone; variant?: 'pill' | 'chip'; items: { id: string; label: React.ReactNode; active?: boolean }[]; onSelect?: (id: string) => void; className?: string }) {
  const resolved = useMobileTone(tone);
  const t = MOBILE_TONES[resolved];
  // The campus console draws its filters as small solid tabs; the other roles use soft pills.
  // `pill` / `chip` opt into the mobile design's soft filter chips (chat filters,
  // library tabs) instead of the console's square solid tabs.
  const square = resolved === 'institution' || resolved === 'admin';
  const shape = variant === 'chip' ? 'rounded-xl px-3.5 text-xs font-semibold' : variant === 'pill' ? 'rounded-full px-3 text-xs font-semibold' : resolved === 'institution' ? 'rounded-lg px-2.5 sc-text-11 font-semibold' : resolved === 'admin' ? 'rounded-lg px-2.5 sc-text-10 font-semibold' : 'rounded-full px-3 text-xs font-medium';
  // Keep the open tab in sight when the strip is wider than the screen.
  const strip = React.useRef<HTMLDivElement>(null);
  const activeId = items.find((item) => item.active)?.id;
  React.useEffect(() => {
    const box = strip.current;
    const tab = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !tab || box.scrollWidth <= box.clientWidth) return;
    box.scrollLeft = tab.offsetLeft - box.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [activeId]);
  return (
    <div ref={strip} className={`no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 ${className}`} role="tablist">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.active ? true : undefined}
          onClick={() => onSelect?.(item.id)}
          className={`shrink-0 border transition-colors ${variant === 'chip' ? 'py-1.5' : 'py-1'} ${shape} ${
            variant ? (item.active ? t.accentSoft : `${t.cardSoft} ${variant === 'chip' ? '!rounded-xl' : '!rounded-full'} ${t.muted}`) : item.active ? (resolved === 'institution' ? `${t.accentSolid} border-transparent` : resolved === 'admin' ? 'sc-adm-chip' : t.accentSoft) : resolved === 'admin' ? `${t.hairline} ${t.muted}` : `${t.cardSoft} ${square ? '!rounded-lg' : '!rounded-full'} ${t.muted}`
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function MobileSegmented({ tone, items, onSelect }: { tone?: MobileTone; items: { id: string; label: React.ReactNode; active?: boolean }[]; onSelect?: (id: string) => void }) {
  const resolved = useMobileTone(tone);
  const t = MOBILE_TONES[resolved];
  // The campus console draws two free-standing buttons instead of one joined track.
  const split = resolved === 'institution';
  return (
    <div className={`grid ${items.length === 2 ? 'grid-cols-2' : items.length === 4 ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5 ${split ? '' : `border p-1 ${t.cardSoft} !rounded-2xl`}`}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelect?.(item.id)}
          className={`${split ? 'border py-2 text-xs' : 'py-1.5 sc-text-11'} rounded-xl font-semibold transition-colors ${item.active ? `${t.accentSolid} ${split ? 'border-transparent' : ''}` : split ? `${t.cardSoft} ${t.muted}` : t.muted}`}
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
      <h2 className="text-xs font-bold">{children}</h2>
      {action != null && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function MobileButton({ tone, variant = 'solid', type = 'button', onClick, disabled, full, className = '', ariaLabel, children, ...rest }: { tone?: MobileTone; variant?: 'solid' | 'soft' | 'ghost' | 'danger' | 'plain'; type?: 'button' | 'submit'; onClick?: () => void; disabled?: boolean; full?: boolean; className?: string; ariaLabel?: string; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onClick' | 'disabled' | 'className' | 'children'>) {
  const resolved = useMobileTone(tone);
  const t = MOBILE_TONES[resolved];
  const look =
    variant === 'solid'
      ? `${resolved === 'admin' ? 'sc-adm-solid' : t.accentSolid} border-transparent shadow-sm`
      : variant === 'soft'
        ? `${t.accentSoft} border`
        : variant === 'danger'
          ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
          : variant === 'plain'
            ? `border-transparent ${t.muted}`
          : `border ${t.hairline} ${t.cardSoft} ${t.accent}`;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 font-semibold transition-opacity disabled:opacity-50 ${look} ${full ? 'w-full py-2 text-xs' : 'py-1.5 sc-text-11'} ${className}`}
    >
      {children}
    </button>
  );
}

/** A tappable surface with no look of its own: whole cards, list rows and tiles that open something. */
export const MobileTap = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(function MobileTap({ type = 'button', ...props }, ref) {
  return <button ref={ref} type={type} {...props} />;
});

export function MobileIconButton({ tone, onClick, ariaLabel, children, className = '', ...rest }: { tone?: MobileTone; onClick?: () => void; ariaLabel?: string; className?: string; children: React.ReactNode } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'className' | 'children'>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel} {...rest} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border disabled:opacity-40 ${t.hairline} ${t.cardSoft} ${className}`}>
      {children}
    </button>
  );
}

export function MobileField({ tone, label, children, className = '' }: { tone?: MobileTone; label: string; children: React.ReactNode; className?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <label className={`block ${className}`}>
      <span className={`sc-text-10 font-medium ${t.muted}`}>{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function MobileInput({ tone, className = '', ...props }: { tone?: MobileTone; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const widthCls = /(?:^|\s)!?w-/.test(className) ? '' : 'w-full';
  return <input {...props} className={`${widthCls} px-3 py-2 text-xs ${t.field} ${className}`} />;
}

/** The design's search row: glass inside the field, the screen's main action beside it. */
export function MobileSearch({ tone, action, className = '', ...props }: { tone?: MobileTone; action?: React.ReactNode; className?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="relative min-w-0 flex-1">
        <Search size={16} className={`pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 ${t.muted}`} aria-hidden="true" />
        <input {...props} className={`w-full py-2 !pl-9 pr-3 text-xs ${t.field}`} />
      </div>
      {action != null && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
    </div>
  );
}

export function MobileSelect({ tone, className = '', children, ...props }: { tone?: MobileTone; className?: string; children: React.ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const widthCls = /(?:^|\s)!?w-/.test(className) ? '' : 'w-full';
  return (
    <select {...props} className={`${widthCls} px-3 py-2 text-xs ${t.field} ${className}`}>
      {children}
    </select>
  );
}

export function MobileTextArea({ tone, className = '', ...props }: { tone?: MobileTone; className?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  const widthCls = /(?:^|\s)!?w-/.test(className) ? '' : 'w-full';
  return <textarea {...props} className={`${widthCls} px-3 py-2 text-xs ${t.field} ${className}`} />;
}

export function MobileBadge({ tone, children, className = '' }: { tone?: MobileTone; children: React.ReactNode; className?: string }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 sc-text-10 font-semibold ${t.accentSoft} ${className}`}>{children}</span>;
}

/** Screen heading: small eyebrow, title, one line of context, and the actions on the right. */
export function MobilePageHead({ tone, eyebrow, title, sub, action }: { tone?: MobileTone; eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <header className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        {eyebrow && <p className={`truncate sc-text-10 font-semibold uppercase tracking-wider ${t.accent}`}>{eyebrow}</p>}
        <h1 className="text-sm font-bold leading-snug">{title}</h1>
        {sub && <p className={`sc-text-11 ${t.muted}`}>{sub}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
    </header>
  );
}

/** Small column chart. `percent: null` leaves the column empty with a dash. */
export function MobileColumns({ tone, label, items }: { tone?: MobileTone; label: string; items: { id: string; label: string; value: React.ReactNode; percent: number | null; color?: string }[] }) {
  const t = MOBILE_TONES[useMobileTone(tone)];
  return (
    <div role="img" aria-label={label} className="flex items-end gap-1.5">
      {items.map((item) => (
        <div key={item.id} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span className="sc-text-10 font-bold leading-none">{item.value}</span>
          <div className="flex h-16 w-full items-end">
            <div
              className={`w-full rounded-t-md ${item.color || 'bg-emerald-500'}`}
              style={{ height: item.percent === null ? 2 : `${Math.max(3, Math.min(100, item.percent))}%`, opacity: item.percent === null ? 0.35 : 1 }}
            />
          </div>
          <span className={`max-w-full truncate sc-text-10 leading-none ${t.muted}`}>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
