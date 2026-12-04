import React from 'react';
import { Button } from '../ui/Button';
import { TeacherGlyph as Icon } from './TeacherPortalShell';

/**
 * The faculty desk's phone tab bar.
 *
 * WHY THE DESK NEEDED ONE
 * -----------------------
 * Every other role reaches its four core destinations with one thumb tap on
 * the shared bottom bar. The Gradebook desk replaces that bar entirely (it
 * owns the window), so on a phone a teacher had ONE way to a destination: open
 * the off-canvas rail, scroll it, tap a row, wait for the scrim to close. The
 * five places a teacher actually returns to all day — the desk, batches, a new
 * paper, the library and the store — now sit on a fixed bar that speaks the
 * same visual language as the shared one (`aria-current="page"`, brand pill,
 * safe-area padding), and the rail stays for everything else.
 *
 * The bar is CSS-gated (`max-width: 1023.98px` in
 * `src/styles/roleMobileTheme.css`): it is rendered once and invisible on a
 * laptop, so the desk's desktop layout is byte-for-byte unchanged.
 */

export type TeacherMobileTab = 'overview' | 'batches' | 'create-test' | 'library' | 'store';

interface TeacherMobileTabsProps {
  activeTab: string;
  /** Set while an embedded view owns the page slot (chat, library, store…). */
  activeView?: string | null;
  onSelect: (tab: TeacherMobileTab) => void;
}

/** The five destinations, in the order a teacher's day moves. */
const TABS: Array<{ id: TeacherMobileTab; label: string; icon: React.ReactNode }> = [
  {
    id: 'overview',
    label: 'Desk',
    icon: (
      <>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </>
    ),
  },
  {
    id: 'batches',
    label: 'Batches',
    icon: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
  },
  {
    id: 'create-test',
    label: 'New paper',
    icon: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6" />
        <path d="M12 18v-6M9 15h6" />
      </>
    ),
  },
  {
    id: 'library',
    label: 'Library',
    icon: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
      </>
    ),
  },
  {
    id: 'store',
    label: 'Store',
    icon: (
      <>
        <path d="M3 9h18l-1.5 11.5a2 2 0 0 1-2 1.5H6.5a2 2 0 0 1-2-1.5Z" />
        <path d="M8 9V6a4 4 0 0 1 8 0v3" />
      </>
    ),
  },
];

/** Which tab is "current" for the desk's open tab / embedded view. */
function isTabActive(tab: TeacherMobileTab, activeTab: string, activeView?: string | null): boolean {
  if (tab === 'library') return activeView === 'ncert';
  if (tab === 'store') return activeView === 'book-store' || activeView === 'seller-panel';
  if (activeView) return false;
  return activeTab === tab;
}

export const TeacherMobileTabs: React.FC<TeacherMobileTabsProps> = ({
  activeTab,
  activeView,
  onSelect,
}) => (
  <nav className="gb-mobile-tabs" aria-label="Faculty desk — phone navigation">
    {TABS.map((tab) => {
      const active = isTabActive(tab.id, activeTab, activeView);
      return (
        <Button
          key={tab.id}
          variant="ghost"
          size="sm"
          id={`gb-mobile-tab-${tab.id}`}
          aria-current={active ? 'page' : undefined}
          aria-label={tab.label}
          onClick={() => onSelect(tab.id)}
        >
          <Icon>{tab.icon}</Icon>
          <span className="gb-mobile-tab-label">{tab.label}</span>
        </Button>
      );
    })}
  </nav>
);
