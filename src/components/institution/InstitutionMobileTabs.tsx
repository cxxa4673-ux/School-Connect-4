import React from 'react';
import {
  Award,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import { Button } from '../ui/Button';
import type { InstitutionTab } from './InstitutionPortalShell';

/**
 * The campus console's phone tab bar.
 *
 * WHY THE CONSOLE NEEDED ONE
 * --------------------------
 * The campus console replaces the shared app shell (it ships its own rail and
 * topbar), so the shared mobile tab bar never renders for an institution
 * admin — on a phone the only way to change tab was the off-canvas rail. Five
 * office screens account for most of an admin's day: the overview, the
 * roster, the register and the week's grid, and the papers. They are one tap
 * away here, in the console's own teal palette, with the same
 * `aria-current="page"` contract as the shared bar.
 *
 * Every tab is designation-gated by the console itself: `items` is the
 * cap-filtered rail, and a tab an account may not open is not rendered (a
 * visible-but-dead control would bounce through `onTabChange` and refuse).
 */

interface InstitutionMobileTabsProps {
  activeTab: InstitutionTab;
  /** Set while a School tool (library, store, AI tools…) owns the page slot. */
  activeToolView?: string | null;
  onTabChange: (tab: InstitutionTab) => void;
  /** The cap-filtered rail, in the console's own order. */
  items: Array<{ id: InstitutionTab; label: string }>;
}

/** Short bar labels — the rail's labels are full sentences at this width. */
const SHORT_LABEL: Partial<Record<InstitutionTab, string>> = {
  overview: 'Campus',
  students: 'Students',
  faculty: 'Faculty',
  batches: 'Batches',
  tests: 'Tests',
  attendance: 'Register',
  timetable: 'Week',
  settings: 'Setup',
  payments: 'Fees',
  'public-profile': 'Profile',
  'join-requests': 'Requests',
  audit: 'Audit',
};

const ICONS: Partial<Record<InstitutionTab, React.ElementType>> = {
  overview: LayoutDashboard,
  students: Users,
  faculty: Users,
  batches: LayoutDashboard,
  tests: Award,
  attendance: ClipboardCheck,
  timetable: CalendarDays,
};

/** The five destinations the bar keeps, in the order an office day moves. */
const PRIORITY: InstitutionTab[] = ['overview', 'students', 'attendance', 'timetable', 'tests'];

export const InstitutionMobileTabs: React.FC<InstitutionMobileTabsProps> = ({
  activeTab,
  activeToolView,
  onTabChange,
  items,
}) => {
  const allowed = new Set(items.map((item) => item.id));
  const tabs = PRIORITY.filter((tab) => allowed.has(tab));
  if (tabs.length < 2) return null;

  return (
    <nav className="inst-mobile-tabs" aria-label="Campus console — phone navigation">
      {tabs.map((tab) => {
        const Glyph = ICONS[tab] || LayoutDashboard;
        // A School tool owns the page slot: no tab claims to be current then,
        // the same rule the shared bar uses for an embedded screen.
        const active = !activeToolView && activeTab === tab;
        return (
          <Button
            key={tab}
            variant="ghost"
            size="sm"
            id={`inst-mobile-tab-${tab}`}
            aria-current={active ? 'page' : undefined}
            aria-label={SHORT_LABEL[tab] || tab}
            onClick={() => onTabChange(tab)}
          >
            <Glyph aria-hidden="true" />
            <span className="inst-mobile-tab-label">{SHORT_LABEL[tab] || tab}</span>
          </Button>
        );
      })}
    </nav>
  );
};
