import React from 'react';
import { useApp } from '../../context/AppContext';
import { isDemoCampus } from '../../lib/demoCampus';
import InstitutionStudentsLive from './InstitutionStudentsLive';
import RegistrarStudents from './RegistrarStudents';

/**
 * The campus roster.
 *
 * The demo campus shows the Registrar pack's 652-pupil table; a real school
 * keeps `InstitutionStudentsLive` (its own roster, enrolment invite, CSV and
 * student sheet). See `InstitutionOverview.tsx` for why the split is at the
 * screen.
 */
const InstitutionStudents: React.FC<{
  initialQuery?: string;
  openStudentId?: string | null;
  onOpenStudent: (studentId: string | null) => void;
  initialBatchId?: string;
  onOpenTests?: (studentId: string) => void;
  /** The dashboard's "Add student" hands over with this set. */
  openAddInitially?: boolean;
}> = ({ initialQuery = '', openStudentId = null, onOpenStudent, initialBatchId = '', onOpenTests, openAddInitially }) => {
  const { institution } = useApp();

  if (isDemoCampus(institution)) {
    return (
      <RegistrarStudents
        onOpenStudent={(studentId) => onOpenStudent(studentId || null)}
        openStudentId={openStudentId}
        openAddInitially={openAddInitially}
        initialQuery={initialQuery}
      />
    );
  }

  return (
    <InstitutionStudentsLive
      initialQuery={initialQuery}
      openStudentId={openStudentId}
      onOpenStudent={onOpenStudent}
      initialBatchId={initialBatchId}
      onOpenTests={onOpenTests}
    />
  );
};

export default InstitutionStudents;
