import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Eye } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  attendanceByDate,
  batchAttendanceFor,
  buildRoster,
  studentsNeedingFollowUp,
} from '../../lib/institutionPortalData';
import { dateInAppZone } from '../../lib/appDate';
import { useClientPage } from '../../lib/useClientPage';
import { PAGE_SIZE } from '../../lib/pageSizes';
import {
  ClientPager,
  EmptyState,
  InstitutionPageHead,
  LoadingRows,
  Panel,
  RosterAvatar,
} from './InstitutionUi';
import { useCampusClassroom } from './useCampusClassroom';

// The register's "today" is the SCHOOL's day (Asia/Kolkata), not UTC's.
// `toISOString().slice(0, 10)` opened yesterday's register until 05:30 IST.
const todayIso = (): string => dateInAppZone();

/**
 * The register, read by the office.
 *
 * Read-only on purpose. The teacher who takes the class is the one who marks
 * it — an office that can silently change a child's attendance is a different
 * product, and a worse one. This screen answers the questions the office
 * actually has: who was in today, who keeps missing, and did every batch get
 * marked at all.
 */
const InstitutionAttendance: React.FC = () => {
  const { institution, setCurrentView } = useApp();
  const classroom = useCampusClassroom();
  const batches = institution.batches || [];

  const [batchId, setBatchId] = useState(() => String(batches[0]?.id || ''));
  const [date, setDate] = useState(todayIso());

  const activeBatch = batches.find((batch) => String(batch.id) === batchId) || batches[0];

  const roster = useMemo(
    () =>
      buildRoster(
        (institution.enrolledStudents || []).filter((row) => String(row.batchId) === String(activeBatch?.id || '')),
        institution.batches,
        [],
        classroom.records,
      ),
    [institution.enrolledStudents, institution.batches, activeBatch, classroom.records],
  );

  const dayRecords = useMemo(
    () => classroom.records.filter((record) => record.classDate === date),
    [classroom.records, date],
  );

  const statusFor = (studentId: string): 'present' | 'absent' | 'late' | null => {
    const key = studentId.toUpperCase();
    const row = dayRecords.find(
      (record) =>
        String(record.studentId).toUpperCase() === key &&
        String(record.batchId) === String(activeBatch?.id || ''),
    );
    return row ? row.status : null;
  };

  const summary = useMemo(
    () => batchAttendanceFor(classroom.records, String(activeBatch?.id || ''), date),
    [classroom.records, activeBatch, date],
  );

  const week = useMemo(() => {
    const days = attendanceByDate(
      classroom.records.filter((record) => String(record.batchId) === String(activeBatch?.id || '')),
    );
    return days.slice(-7).reverse();
  }, [classroom.records, activeBatch]);

  const followUp = useMemo(() => {
    const scoped = new Set(
      (institution.enrolledStudents || [])
        .filter((row) => String(row.batchId) === String(activeBatch?.id || ''))
        .map((row) => String(row.studentId).toUpperCase()),
    );
    return studentsNeedingFollowUp(classroom.records, 3).filter((row) => scoped.has(row.studentId.toUpperCase()));
  }, [classroom.records, institution.enrolledStudents, activeBatch]);

  // The register is read one page at a time: a 40-child batch should not push
  // the "call home" panel a screen and a half down.
  const rosterPages = useClientPage(roster, PAGE_SIZE.register, `${activeBatch?.id || ''}|${date}`);
  const pagedRoster = rosterPages.visible;

  const batchNames = useMemo(
    () => new Map(batches.map((batch) => [String(batch.id), String(batch.name)])),
    [batches],
  );

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · Academics"
        title="Attendance"
        sub="What the faculty recorded, read back to the office. The register itself is written by the teacher who took the class."
      />

      <div className="inst-toolbar">
        <div>
          <label className="form-label" htmlFor="att-batch">
            Batch
          </label>
          <select
            id="att-batch"
            className="form-select"
            value={batchId}
            onChange={(event) => setBatchId(event.target.value)}
            disabled={batches.length === 0}
          >
            {batches.length === 0 ? <option value="">No batches yet</option> : null}
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label" htmlFor="att-date">
            Date
          </label>
          <input
            id="att-date"
            type="date"
            className="form-control"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <span className="inst-tag-soft">
          <Eye size={14} aria-hidden="true" />
          Read-only
        </span>
      </div>

      {batches.length === 0 ? (
        <Panel title="No batches yet" id="inst-att-empty-title">
          <EmptyState
            icon={ClipboardCheck}
            title="Nothing to mark"
            text="Attendance follows batches. Create one, enrol students, and the register starts filling from the faculty side."
            action={
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setCurrentView('institution-batches')}
              >
                Create a batch
              </button>
            }
          />
        </Panel>
      ) : (
        <div className="inst-split">
          <Panel
            title={`Register · ${activeBatch?.name || 'Batch'}`}
            id="inst-att-register-title"
            sub={
              summary.total
                ? `${summary.present} present, ${summary.late} late, ${summary.absent} absent of ${summary.total} marked`
                : 'No register for this day'
            }
          >
            {classroom.loading ? (
              <LoadingRows rows={4} />
            ) : roster.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title="No students in this batch"
                text="Enrol students into the batch and their names appear here on the day the faculty marks them."
              />
            ) : (
              <div className="table-scroll">
                <table className="table-data">
                  <caption className="visually-hidden">Register for {activeBatch?.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Student</th>
                      <th scope="col" className="text-end">
                        Overall
                      </th>
                      <th scope="col">This day</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRoster.map((row) => {
                      const status = statusFor(row.studentId);
                      return (
                        <tr key={`${row.studentId}-${row.batchId}`}>
                          <td>
                            <span className="person">
                              <RosterAvatar name={row.name} src={row.avatar} />
                              <span>
                                <span className="person-name">{row.name}</span>
                                <span className="person-meta">{row.studentId}</span>
                              </span>
                            </span>
                          </td>
                          <td className="num">{row.attendancePct === null ? '—' : `${row.attendancePct}%`}</td>
                          <td>
                            {status ? (
                              <span className={`badge badge-${status === 'present' ? 'good' : status === 'late' ? 'warn' : 'bad'}`}>
                                {status}
                              </span>
                            ) : (
                              <span className="num-muted">not marked</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {roster.length > 0 ? <ClientPager p={rosterPages} label="students" /> : null}
          </Panel>

          <div className="inst-stack">
            <Panel title="This batch, last 7 marked days" id="inst-att-week-title">
              {week.length === 0 ? (
                <EmptyState icon={ClipboardCheck} title="Nothing marked yet" text="This batch has no register entries." />
              ) : (
                <div className="table-scroll">
                  <table className="table-data table-compact">
                    <caption className="visually-hidden">Recent days</caption>
                    <thead>
                      <tr>
                        <th scope="col">Day</th>
                        <th scope="col" className="text-end">
                          Present
                        </th>
                        <th scope="col" className="text-end">
                          Absent
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {week.map((day) => (
                        <tr key={day.date}>
                          <th scope="row">{day.date}</th>
                          <td className="num">{day.present + day.late}</td>
                          <td className="num">{day.absent}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <Panel title="Needs a call home" id="inst-att-follow-title" sub="Three or more absences this term">
              {followUp.length === 0 ? (
                <EmptyState icon={ClipboardCheck} title="Nobody flagged" text="No student in this batch has three absences." />
              ) : (
                <ul className="inst-stack" style={{ gap: 8 }}>
                  {followUp.map((row) => (
                    <li key={row.studentId} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span className="person-name">{row.studentId}</span>
                      <span className="inst-count">{row.absences} absences</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Batches marked" id="inst-att-coverage-title" sub="Did every batch get a register?">
              <ul className="inst-stack" style={{ gap: 8 }}>
                {batches.map((batch) => {
                  const scoped = classroom.records.filter(
                    (record) => String(record.batchId) === String(batch.id) && record.classDate === date,
                  );
                  return (
                    <li key={batch.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span>{batchNames.get(String(batch.id))}</span>
                      {scoped.length ? (
                        <span className="badge badge-good">{scoped.length} marked</span>
                      ) : (
                        <span className="badge badge-soft">not marked</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
};

export default InstitutionAttendance;
