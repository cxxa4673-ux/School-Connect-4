import React from 'react';

export interface MobilePillTab<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

interface RoleMobilePillStripProps<T extends string> {
  tabs: MobilePillTab<T>[];
  activeTab: T;
  onSelect: (id: T) => void;
  role: 'student' | 'teacher' | 'parent' | 'institution' | 'admin';
  /** Screen-reader name for the rail (it is a nav landmark). */
  label?: string;
  /** Sticks the rail under the topbar while the page scrolls. */
  sticky?: boolean;
}

/**
 * Active-pill palette per role, taken from the reference design's own tokens:
 * student blue (#0284c7 on light / #3b82f6 on dark), teacher forest, parent gold,
 * institution registrar teal, admin indigo.
 */
const ROLE_ACTIVE_CLS: Record<RoleMobilePillStripProps<string>['role'], string> = {
  student: 'bg-[#0284c7] text-white border-[#0284c7] dark:bg-[#3b82f6] dark:text-white dark:border-[#3b82f6]',
  teacher: 'bg-[#1d5a41] text-[#fdf8ec] border-[#1d5a41] dark:bg-[#83c9a2] dark:text-[#111714] dark:border-[#83c9a2]',
  parent: 'bg-[#a66a19] text-white border-[#a66a19] dark:bg-[#f4c26f] dark:text-[#101921] dark:border-[#f4c26f]',
  institution: 'bg-[#0e5e61] text-white border-[#0e5e61] dark:bg-[#5cc2ba] dark:text-[#0c1316] dark:border-[#5cc2ba]',
  admin: 'bg-[#4f46e5] text-white border-[#4f46e5] dark:bg-[#818cf8] dark:text-[#020617] dark:border-[#818cf8]',
};

export function RoleMobilePillStrip<T extends string>({
  tabs,
  activeTab,
  onSelect,
  role,
  label = 'Modules',
  sticky = false,
}: RoleMobilePillStripProps<T>) {
  return (
    <nav
      aria-label={label}
      className={`md:hidden flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 ${
        sticky ? 'sticky top-0 z-20 backdrop-blur-md' : ''
      }`}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(tab.id)}
            className={`shrink-0 rounded-xl border px-3 py-2 sc-text-11 font-semibold transition-colors ${
              active
                ? ROLE_ACTIVE_CLS[role]
                : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-[#334155]/60 dark:bg-[#1e293b] dark:text-slate-400'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' && tab.count > 0 ? ` (${tab.count})` : ''}
          </button>
        );
      })}
    </nav>
  );
}
