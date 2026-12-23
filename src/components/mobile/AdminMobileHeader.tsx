import React from 'react';
import { ArrowLeft, Shield } from 'lucide-react';
import { RoleMobilePillStrip, type MobilePillTab } from './RoleMobilePillStrip';

export interface AdminMobileHeaderProps {
  onExitAdmin: () => void;
  areas: MobilePillTab[];
  activeArea: string;
  onSelectArea: (id: string) => void;
  modules: MobilePillTab[];
  activeModule: string;
  onSelectModule: (id: string) => void;
}

export const AdminMobileHeader: React.FC<AdminMobileHeaderProps> = ({
  onExitAdmin, areas, activeArea, onSelectArea, modules, activeModule, onSelectModule,
}) => (
  <div data-mobile-tone="admin" className="sc-mobile-reference-topbar md:hidden sticky top-0 z-30 border-b border-slate-200 bg-[#f8fafc]/95 px-3 pt-2 pb-1.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#020617]/95">
    <div className="flex items-center justify-between gap-2 pb-1">
      <div className="flex items-center gap-2">
        {activeArea !== 'overview' && (
          <button
            type="button"
            aria-label="Back to admin overview"
            onClick={() => onSelectArea('overview')}
            className="grid h-8 w-8 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
          >
            <ArrowLeft size={15} />
          </button>
        )}
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
          <Shield size={16} />
        </span>
        <div>
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Platform Admin</div>
          <div className="sc-text-10 text-indigo-600 dark:text-indigo-400">Permission Overlay</div>
        </div>
      </div>
      <button
        type="button"
        onClick={onExitAdmin}
        className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1.5 sc-text-11 font-bold text-indigo-700 dark:border-indigo-400/40 dark:bg-indigo-500/15 dark:text-indigo-200"
      >
        <ArrowLeft size={13} /> Exit Admin
      </button>
    </div>
    <RoleMobilePillStrip role="admin" tabs={areas} activeTab={activeArea} onSelect={onSelectArea} label="Admin workspaces" />
    {modules.length > 0 && (
      <div className="mt-1 border-t border-slate-200/70 pt-1 dark:border-slate-800/80">
        <RoleMobilePillStrip role="admin" tabs={modules} activeTab={activeModule} onSelect={onSelectModule} label="Admin modules" />
      </div>
    )}
  </div>
);
