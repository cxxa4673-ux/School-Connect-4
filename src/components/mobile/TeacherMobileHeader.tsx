import React from 'react';
import type { MobilePillTab } from './RoleMobilePillStrip';
import { MobileTopbarBadge, MobileTopbarFrame } from './MobileTopbar';

export interface TeacherMobileHeaderProps {
  title: string;
  /** "Dr. Meera Iyer · SC-TCH-104" */
  subtitle?: string | null;
  initials: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenDrawer: () => void;
  onOpenProfile: () => void;
  tabs: MobilePillTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
}

export const TeacherMobileHeader: React.FC<TeacherMobileHeaderProps> = ({
  title, subtitle, initials, theme, onToggleTheme, onOpenDrawer, onOpenProfile, tabs, activeTab, onSelectTab,
}) => (
  <div data-mobile-chrome="" className="md:hidden sticky top-0 z-30">
    <MobileTopbarFrame
      tone="teacher"
      title={title}
      badge={<MobileTopbarBadge tone="teacher">Faculty</MobileTopbarBadge>}
      sub={subtitle || 'Faculty desk'}
      onBack={activeTab !== 'overview' ? () => onSelectTab('overview') : undefined}
      backLabel="Back to overview"
      menu={{ label: 'Open menu', onClick: onOpenDrawer }}
      onProfile={onOpenProfile}
      initials={initials}
      quick={{
        theme,
        onToggleTheme,
        entries: tabs.map((tab) => ({ id: `tab-${tab.id}`, cat: 'Modules', title: tab.label, sub: 'Teaching desk', onSelect: () => onSelectTab(tab.id) })),
      }}
    />
  </div>
);
