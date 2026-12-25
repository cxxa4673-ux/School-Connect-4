import React from 'react';
import type { MobilePillTab } from './RoleMobilePillStrip';
import { MobileTopbarBadge, MobileTopbarFrame } from './MobileTopbar';

export interface InstitutionMobileHeaderProps {
  /** The open screen ("Enrolled Students"), not the campus. */
  title: string;
  campusName: string;
  scInsCode?: string;
  initials: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenDrawer: () => void;
  onOpenProfile: () => void;
  tabs: MobilePillTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
}

export const InstitutionMobileHeader: React.FC<InstitutionMobileHeaderProps> = ({
  title, campusName, scInsCode, initials, theme, onToggleTheme, onOpenDrawer, onOpenProfile, tabs, activeTab, onSelectTab,
}) => (
  <div data-mobile-chrome="" className="md:hidden sticky top-0 z-30">
    <MobileTopbarFrame
      tone="institution"
      title={title}
      badge={<MobileTopbarBadge tone="institution">Institution</MobileTopbarBadge>}
      sub={[campusName, scInsCode].filter(Boolean).join(' · ')}
      onBack={activeTab !== 'overview' ? () => onSelectTab('overview') : undefined}
      backLabel="Back to campus overview"
      menu={{ label: 'Open campus menu', onClick: onOpenDrawer }}
      onProfile={onOpenProfile}
      initials={initials}
      quick={{
        theme,
        onToggleTheme,
        entries: tabs.map((tab) => ({ id: `tab-${tab.id}`, cat: 'Modules', title: tab.label, sub: 'Campus office', onSelect: () => onSelectTab(tab.id) })),
      }}
    />
  </div>
);
