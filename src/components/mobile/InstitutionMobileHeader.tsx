import React from 'react';
import { ArrowLeft, Menu, Moon, Sparkles, Sun } from 'lucide-react';
import { RoleMobilePillStrip, type MobilePillTab } from './RoleMobilePillStrip';

export interface InstitutionMobileHeaderProps {
  campusName: string;
  scInsCode?: string;
  initials: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenDrawer: () => void;
  onOpenProfile: () => void;
  /** Opens the Connect AI Mentor (the bottom bar has no AI slot for campus staff). */
  onOpenAI?: () => void;
  tabs: MobilePillTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
}

export const InstitutionMobileHeader: React.FC<InstitutionMobileHeaderProps> = ({
  campusName, scInsCode, initials, theme, onToggleTheme,
  onOpenDrawer, onOpenProfile, onOpenAI, tabs, activeTab, onSelectTab,
}) => (
  <div data-mobile-tone="institution" className="sc-mobile-reference-topbar md:hidden sticky top-0 z-30 border-b border-[#d5e0e4] bg-white/95 px-3 py-2 backdrop-blur-md dark:border-[#233238] dark:bg-[#131c20]/95">
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          aria-label="Open campus menu"
          onClick={onOpenDrawer}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#d5e0e4] bg-[#eef3f5] text-[#10262a] dark:border-[#233238] dark:bg-[#1a272c] dark:text-[#e6f0f2]"
        >
          <Menu size={18} />
        </button>
        {activeTab !== 'overview' && (
          <button
            type="button"
            aria-label="Back to campus overview"
            onClick={() => onSelectTab('overview')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#d5e0e4] bg-[#eef3f5] text-[#0e5e61] dark:border-[#233238] dark:bg-[#1a272c] dark:text-[#5cc2ba]"
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <div className="min-w-0">
          <div className="truncate text-sm font-bold text-[#10262a] dark:text-[#e6f0f2]">{campusName}</div>
          <div className="truncate font-mono sc-text-10 font-semibold text-[#0e5e61] dark:text-[#5cc2ba]">
            {scInsCode || 'Campus Office'}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onOpenAI && (
          <button
            type="button"
            id="mobile-header-ai-mentor"
            aria-label="Open Connect AI Mentor"
            onClick={onOpenAI}
            className="grid h-9 w-9 place-items-center rounded-xl border border-[#d5e0e4] bg-[#eef3f5] text-[#0e5e61] dark:border-[#233238] dark:bg-[#1a272c] dark:text-[#5cc2ba]"
          >
            <Sparkles size={16} />
          </button>
        )}
        <button
          type="button"
          aria-label="Toggle theme"
          onClick={onToggleTheme}
          className="grid h-9 w-9 place-items-center rounded-xl border border-[#d5e0e4] bg-[#eef3f5] text-[#0e5e61] dark:border-[#233238] dark:bg-[#1a272c] dark:text-[#5cc2ba]"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button
          type="button"
          aria-label="Open profile"
          onClick={onOpenProfile}
          className="grid h-9 w-9 place-items-center rounded-xl bg-[#0e5e61] text-xs font-bold text-white dark:bg-[#5cc2ba] dark:text-[#0c1316]"
        >
          {initials}
        </button>
      </div>
    </div>
    <div className="-mx-3 mt-2 border-t border-current/10 px-3 pt-1">
      <RoleMobilePillStrip tabs={tabs} activeTab={activeTab} onSelect={onSelectTab} role="institution" label="Campus sections" />
    </div>
  </div>
);
