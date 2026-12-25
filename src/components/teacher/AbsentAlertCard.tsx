import React from 'react';
import type { EnrolledStudent } from '../../types';
import { studentKey } from '../../lib/campusFamily';
import { saveCsv, toCsv } from '../../lib/csv';
import { absenceMessage } from '../../lib/parentMessages';
import { MessageActions } from '../mobile/MessageActions';
import { MobileButton, MobileCard, MobileInput, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';

/**
 * Tell the families of today's absentees, one message per child. The register
 * shows it only once saved, so nobody is messaged about a mark that then changes.
 */
export function AbsentAlertCard({ batchName, date, students, phones }: { batchName: string; date: string; students: EnrolledStudent[]; phones: Record<string, string> }) {
  const [note, setNote] = React.useState('Please share the reason if this was planned.');
  return (
    <MobileCard tone="teacher" className="space-y-2.5">
      <MobileSectionTitle
        tone="teacher"
        action={
          <MobileButton
            tone="teacher"
            variant="ghost"
            className="sc-text-11"
            onClick={() =>
              saveCsv(
                `absent-${date}.csv`,
                toCsv(['Date', 'Batch', 'Student', 'School-Connect ID'], students.map((s) => [date, batchName, s.studentName, s.studentId])),
              )
            }
          >
            CSV
          </MobileButton>
        }
      >
        Inform parents · {students.length} absent
      </MobileSectionTitle>
      <MobileInput tone="teacher" aria-label="Note for parents" placeholder="Note for parents (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div>
        {students.map((student, index) => (
          <div key={student.studentId} className={`flex items-center justify-between gap-2 py-2 ${index ? `border-t ${MOBILE_TONES.teacher.hairline}` : ''}`}>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold">{student.studentName}</div>
              {student.guardianName && <div className={`truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{student.guardianName}</div>}
            </div>
            <MessageActions tone="teacher" about={student.studentName} phone={phones[studentKey(student.studentId)]} message={absenceMessage({ studentName: student.studentName, batchName, date, note })} />
          </div>
        ))}
      </div>
      <p className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Each message names only that child.{students.every((student) => phones[studentKey(student.studentId)]) ? '' : ' Where the office has not saved a number, WhatsApp asks you to pick the contact.'}</p>
    </MobileCard>
  );
}
