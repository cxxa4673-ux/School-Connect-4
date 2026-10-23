import React from 'react';
import { useApp } from '../../context/AppContext';
import { isDemoCampus } from '../../lib/demoCampus';
import InstitutionTimetableLive from './InstitutionTimetableLive';
import RegistrarTimetable from './RegistrarTimetable';

/**
 * The weekly grid: the demo campus's template week, or the editable live grid
 * a real school's office writes to.
 */
const InstitutionTimetable: React.FC = () => {
  const { institution } = useApp();
  if (isDemoCampus(institution)) return <RegistrarTimetable />;
  return <InstitutionTimetableLive />;
};

export default InstitutionTimetable;
