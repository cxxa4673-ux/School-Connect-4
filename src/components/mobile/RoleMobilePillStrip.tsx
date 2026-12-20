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
  role: 'teacher' | 'parent' | 'institution' | 'admin';
}

const ROLE_ACTIVE_CLS: Record<RoleMobilePillStripProps<string>['role'], string> = {
  teacher: 'bg-[#1d5a41] text-[#fdf8ec] border-[#1d5a41] dark:bg-[#83c9a2] dark:text-[#111714] dark:border-[#83c9a2]',
  parent: 'bg-[#a66a19] text-white border-[#a66a19] dark:bg-[#f4c26f] dark:text-[#101921] dark:border-[#f4c26f]',
  institution: 'bg-[#0e5e61] text-white border-[#0e5e61] dark:bg-[#5cc2ba] dark:text-[#0c1316] dark:border-[#5cc2ba]',
  admin: 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:text-white dark:border-indigo-500',
};

export function RoleMobilePillStrip<T extends string>({
  tabs,
  activeTab,
  onSelect,
  role,
}: RoleMobilePillStripProps<T>) {
  return (
    <div className="md:hidden flex gap-1.5 overflow-x-auto no-scrollbar py-1.5">
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            className={`shrink-0 rounded-xl border px-3 py-1.5 sc-text-11 font-semibold transition-colors ${
              active
                ? ROLE_ACTIVE_CLS[role]
                : 'border-slate-300/60 bg-transparent text-slate-600 dark:border-slate-700/70 dark:text-slate-300'
            }`}
          >
            {tab.label}
            {typeof tab.count === 'number' && tab.count > 0 ? ` (${tab.count})` : ''}
          </button>
        );
      })}
    </div>
  );
}
