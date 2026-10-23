import React from 'react';
import { useApp } from '../../context/AppContext';
import { isDemoCampus } from '../../lib/demoCampus';
import InstitutionAttendanceLive from './InstitutionAttendanceLive';
import RegistrarAttendance from './RegistrarAttendance';

/** The register: the demo campus's own, or the live read-only office view. */
const InstitutionAttendance: React.FC = () => {
  const { institution } = useApp();
  if (isDemoCampus(institution)) return <RegistrarAttendance />;
  return <InstitutionAttendanceLive />;
};

export default InstitutionAttendance;
