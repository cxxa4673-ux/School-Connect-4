import React from 'react';
import { useApp } from '../../context/AppContext';
import { isDemoCampus } from '../../lib/demoCampus';
import type { InstitutionTab } from './InstitutionPortalShell';
import InstitutionOverviewLive from './InstitutionOverviewLive';
import RegistrarDashboard from './RegistrarDashboard';

/**
 * The campus dashboard.
 *
 * Two data planes, one design:
 *
 *   - the demo campus (browser-only, `inst_apex_1`) draws the Registrar pack's
 *     own dashboard from `src/data/registrarDemo.ts`;
 *   - every real school keeps the screen in `InstitutionOverviewLive.tsx`,
 *     which reads its own roster, register and papers.
 *
 * Splitting at the screen, rather than sprinkling `if (demo)` through one
 * component, keeps the live numbers honest: a demo figure can never leak into a
 * school's dashboard, because the live screen has no access to it.
 */
const InstitutionOverview: React.FC<{
  onTabChange: (tab: InstitutionTab) => void;
  onOpenStudent: (studentId: string) => void;
  onAddStudent?: () => void;
}> = ({ onTabChange, onOpenStudent, onAddStudent }) => {
  const { institution } = useApp();

  if (isDemoCampus(institution)) {
    return (
      <RegistrarDashboard
        onTabChange={onTabChange}
        onOpenStudent={onOpenStudent}
        onAddStudent={onAddStudent || (() => onTabChange('students'))}
      />
    );
  }

  return <InstitutionOverviewLive onTabChange={onTabChange} onOpenStudent={onOpenStudent} />;
};

export default InstitutionOverview;
