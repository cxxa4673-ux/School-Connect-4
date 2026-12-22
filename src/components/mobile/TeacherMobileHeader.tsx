import React from 'react';
import { ArrowLeft, Menu, Moon, Sparkles, Sun } from 'lucide-react';
import { RoleMobilePillStrip, type MobilePillTab } from './RoleMobilePillStrip';

export interface TeacherMobileHeaderProps {
  title: string;
  institutionName?: string | null;
  initials: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenDrawer: () => void;
  onOpenProfile: () => void;
  /** Opens the Connect AI Mentor (the bottom bar has no AI slot for faculty). */
  onOpenAI?: () => void;
  tabs: MobilePillTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
}

export const TeacherMobileHeader: React.FC<TeacherMobileHeaderProps> = ({
  title, institutionName, initials, theme, onToggleTheme,
  onOpenDrawer, onOpenProfile, onOpenAI, tabs, activeTab, onSelectTab,
}) => (
  <div data-mobile-tone="teacher" className="sc-mobile-reference-topbar md:hidden sticky top-0 z-30 border-b border-[#dfd5c2] bg-[#fffcf5]/95 px-3 py-2 backdrop-blur-md dark:border-[#2c3832] dark:bg-[#18201c]/95">
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          aria-label="Open menu"
          onClick={onOpenDrawer}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dfd5c2] bg-[#ebe3d3] text-[#1a241f] dark:border-[#2c3832] dark:bg-[#202a25] dark:text-[#f3ede1]"
        >
          <Menu size={18} />
        </button>
        {activeTab !== 'overview' && (
          <button
            type="button"
            aria-label="Back to overview"
            onClick={() => onSelectTab('overview')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dfd5c2] bg-[#ebe3d3] text-[#1d5a41] dark:border-[#2c3832] dark:bg-[#202a25] dark:text-[#83c9a2]"
          >
            <ArrowLeft size={16} />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5"><span className="truncate font-serif text-sm font-bold text-[#1a241f] dark:text-[#f3ede1]">{title}</span><span className="shrink-0 rounded-full border border-[#1d5a41]/30 bg-[#1d5a41]/10 px-2 py-0.5 sc-text-10 font-medium text-[#1d5a41] dark:border-[#83c9a2]/30 dark:bg-[#83c9a2]/10 dark:text-[#83c9a2]">Faculty</span></div>
          <div className="truncate sc-text-10 text-[#58665d] dark:text-[#9eb0a5]">
            {institutionName || 'Faculty Desk'}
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
            className="grid h-9 w-9 place-items-center rounded-xl border border-[#dfd5c2] bg-[#ebe3d3] text-[#1d5a41] dark:border-[#2c3832] dark:bg-[#202a25] dark:text-[#83c9a2]"
          >
            <Sparkles size={16} />
          </button>
        )}
        <button
          type="button"
          aria-label="Toggle theme"
          onClick={onToggleTheme}
          className="grid h-9 w-9 place-items-center rounded-xl border border-[#dfd5c2] bg-[#ebe3d3] text-[#1d5a41] dark:border-[#2c3832] dark:bg-[#202a25] dark:text-[#83c9a2]"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button
          type="button"
          aria-label="Open profile"
          onClick={onOpenProfile}
          className="grid h-9 w-9 place-items-center rounded-xl bg-[#1d5a41] text-xs font-bold text-[#fdf8ec] dark:bg-[#83c9a2] dark:text-[#111714]"
        >
          {initials}
        </button>
      </div>
    </div>
    <div className="-mx-3 mt-2 border-t border-current/10 px-3 pt-1">
      <RoleMobilePillStrip tabs={tabs} activeTab={activeTab} onSelect={onSelectTab} role="teacher" label="Faculty sections" />
    </div>
  </div>
);
