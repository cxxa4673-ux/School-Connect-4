import React from 'react';
import { MobileTopbarBadge, MobileTopbarFrame, mobileInitials } from './MobileTopbar';
import type { MobilePillTab } from './RoleMobilePillStrip';

export interface AdminMobileHeaderProps {
  title: string;
  subtitle: string;
  userName?: string | null;
  onProfile?: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onOpenMenu?: () => void;
  areas: MobilePillTab[];
  activeArea: string;
  onSelectArea: (id: string) => void;
  /** Every admin module, for Quick Search. */
  allModules?: MobilePillTab[];
}

export const AdminMobileHeader: React.FC<AdminMobileHeaderProps> = ({
  title, subtitle, userName, onProfile, theme, onToggleTheme, onOpenMenu, areas, activeArea, onSelectArea, allModules = [],
}) => (
  <div data-mobile-chrome="" className="md:hidden sticky top-0 z-30 bg-[#f8fafc]/95 dark:bg-[#020617]/95">
    <MobileTopbarFrame
      tone="admin"
      title={title}
      badge={<MobileTopbarBadge tone="admin">Owner</MobileTopbarBadge>}
      sub={<span>{subtitle}</span>}
      onBack={activeArea !== 'overview' ? () => onSelectArea('overview') : undefined}
      backLabel="Back to admin overview"
      menu={onOpenMenu ? { label: 'Open admin navigation', onClick: onOpenMenu } : null}
      initials={mobileInitials(userName)}
      onProfile={onProfile}
      quick={{
        only: true,
        theme,
        onToggleTheme,
        entries: [...areas, ...allModules].map((tab) => ({ id: `admin-${tab.id}`, cat: 'Modules', title: tab.label, sub: 'Platform admin', onSelect: () => onSelectArea(tab.id) })),
      }}
    />
  </div>
);
