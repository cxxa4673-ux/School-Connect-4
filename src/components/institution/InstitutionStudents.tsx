import React, { useEffect, useMemo, useState } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { getRoleFromId, isValidIdFormat } from '../../lib/validate';
import { Search, UserPlus, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  buildRoster,
  filterRoster,
  paginate,
  rosterToCsv,
  sortRoster,
  type RosterRow,
  type RosterSortKey,
} from '../../lib/institutionPortalData';
import {
  CsvButton,
  downloadCsv,
  EmptyState,
  InstitutionPageHead,
  Meter,
  Pager,
  Panel,
  RosterAvatar,
  StatusPill,
} from './InstitutionUi';
import { useCampusClassroom } from './useCampusClassroom';
import InstitutionStudentProfile from './InstitutionStudentProfile';
import { InstitutionSeatControlPanel } from './InstitutionSeatControlPanel';
import { dateInAppZone } from '../../lib/appDate';
import { PAGE_SIZE } from '../../lib/pageSizes';

/**
 * The campus directory.
 *
 * Everything on this screen is the template's own furniture — search, a batch
 * filter, sortable columns, a pager and a CSV button — pointed at the real
 * roster. `initialQuery` is what the topbar search handed over, so `/` then a
 * name lands here already filtered.
 */
const InstitutionStudents: React.FC<{
  initialQuery?: string;
  openStudentId?: string | null;
  onOpenStudent: (studentId: string | null) => void;
  /** Pre-select a batch when the office arrives from that batch's row. */
  initialBatchId?: string;
  /** Jump to the papers tab narrowed to one child. */
  onOpenTests?: (studentId: string) => void;
}> = ({ initialQuery = '', openStudentId = null, onOpenStudent, initialBatchId = '', onOpenTests }) => {
  const { institution, currentUser, testAttempts, addStudentToInstitution } = useApp();
  const classroom = useCampusClassroom();
  const batches = institution.batches || [];
  const [query, setQuery] = useState(initialQuery);
  const [batchId, setBatchId] = useState(initialBatchId);
  const [classLevel, setClassLevel] = useState('');
  const [sortKey, setSortKey] = useState<RosterSortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [enrolOpen, setEnrolOpen] = useState(false);
  // Escape closes the enrol sheet.
  useEscapeClose(enrolOpen, () => setEnrolOpen(false));
  const [enrolId, setEnrolId] = useState('');
  const [enrolBatch, setEnrolBatch] = useState(() => initialBatchId || String(batches[0]?.id || ''));
  const [enrolBusy, setEnrolBusy] = useState(false);
  const [enrolNote, setEnrolNote] = useState<{ ok: boolean; text: string } | null>(null);

  // The topbar search is the same box this screen filters by; when it hands over
  // a new value the table follows it instead of keeping the old query.
  useEffect(() => {
    setQuery(initialQuery);
    setPage(1);
  }, [initialQuery]);

  useEffect(() => {
    if (!initialBatchId) return;
    setBatchId(initialBatchId);
    setEnrolBatch(initialBatchId);
    setPage(1);
  }, [initialBatchId]);

  const roster = useMemo(
    () => buildRoster(institution.enrolledStudents, institution.batches, [], classroom.records),
    [institution.enrolledStudents, institution.batches, classroom.records],
  );

  const classes = useMemo(
    () => [...new Set(batches.map((batch) => String(batch.standardClass || '')).filter(Boolean))].sort(),
    [batches],
  );

  const filtered = useMemo(
    () => filterRoster(roster, { query, batchId, classLevel }),
    [roster, query, batchId, classLevel],
  );
  const sorted = useMemo(() => sortRoster(filtered, sortKey, sortDir), [filtered, sortKey, sortDir]);
  const pageRows = useMemo(() => paginate(sorted, page, PAGE_SIZE.roster), [sorted, page]);

  /**
   * THE GRADE STRIP, exactly like the template's Students screen.
   *
   * One tile per class with its head count and today's attendance, and a click
   * that filters the table. The office's first question on this screen is
   * "which year group am I looking at", and a `<select>` three rows down is a
   * worse answer than six numbers it can read without touching anything.
   */
  const today = dateInAppZone();
  const gradeTiles = useMemo(() => {
    const todayRows = new Map<string, 'present' | 'absent' | 'late'>();
    for (const record of classroom.records) {
      if (record.classDate !== today) continue;
      todayRows.set(String(record.studentId).toUpperCase(), record.status);
    }
    const byGrade = new Map<string, { count: number; marked: number; present: number }>();
    for (const row of roster) {
      const grade = row.classLevel || 'Unassigned';
      const bucket = byGrade.get(grade) || { count: 0, marked: 0, present: 0 };
      bucket.count += 1;
      const status = todayRows.get(row.studentId.toUpperCase());
      if (status) {
        bucket.marked += 1;
        if (status !== 'absent') bucket.present += 1;
      }
      byGrade.set(grade, bucket);
    }
    return [...byGrade.entries()]
      .map(([grade, bucket]) => ({
        grade,
        ...bucket,
        pct: bucket.marked ? Math.round((bucket.present / bucket.marked) * 100) : null,
      }))
      .sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true }));
  }, [roster, classroom.records, today]);

  /** Today's register for the status column — the same row the strip reads. */
  const todayStatus = useMemo(() => {
    const map = new Map<string, 'present' | 'absent' | 'late'>();
    for (const record of classroom.records) {
      if (record.classDate !== today) continue;
      map.set(String(record.studentId).toUpperCase(), record.status);
    }
    return map;
  }, [classroom.records, today]);

  const attemptCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const attempt of testAttempts || []) {
      const key = String(attempt.userSchoolConnectId || '').toUpperCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [testAttempts]);

  const toggleSort = (key: RosterSortKey) => {
    if (sortKey === key) {
      setSortDir((value) => (value === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir(key === 'attendance' ? 'desc' : 'asc');
  };

  const sortMark = (key: RosterSortKey) => (sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '');

  const student = openStudentId
    ? roster.find((row) => row.studentId.toUpperCase() === openStudentId.toUpperCase()) ||
      ({ studentId: openStudentId, name: openStudentId } as RosterRow)
    : null;

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Students"
        sub={`${roster.length} on the roster across ${batches.length} batch${batches.length === 1 ? '' : 'es'}.`}
        actions={
          <>
            <CsvButton
              onClick={() => downloadCsv(`roster-${dateInAppZone()}.csv`, rosterToCsv(sorted))}
              disabled={sorted.length === 0}
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEnrolNote(null);
                setEnrolOpen(true);
              }}
            >
              <UserPlus size={16} aria-hidden="true" />
              <span>Enrol a student</span>
            </button>
          </>
        }
      />

      <InstitutionSeatControlPanel />

      {gradeTiles.length > 1 ? (
        <section className="grade-strip" aria-label="Students by class">
          {gradeTiles.map((tile) => (
            <button
              key={tile.grade}
              type="button"
              className={`grade-tile${classLevel === tile.grade ? ' is-active' : ''}`}
              aria-pressed={classLevel === tile.grade}
              onClick={() => {
                setClassLevel((current) => (current === tile.grade ? '' : tile.grade));
                setPage(1);
              }}
            >
              <span className="grade-tile-label">{tile.grade}</span>
              <span className="grade-tile-value">{tile.count}</span>
              <span className="grade-tile-meta">
                {tile.pct === null ? 'No register today' : `${tile.pct}% in today`}
              </span>
            </button>
          ))}
        </section>
      ) : null}

      <Panel title="Students" id="inst-roster-title" sub="Search by name, School-Connect ID or batch. Filters narrow the roster; the footer pages through it.">
        <div className="filter-bar filter-bar-inv" role="group" aria-label="Roster filters">
          <div className="filter-field filter-search">
            <label className="visually-hidden" htmlFor="roster-search">
              Search students
            </label>
            <input
              id="roster-search"
              type="search"
              className="form-control"
              placeholder="Name, ID or guardian"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="roster-batch">
              Batch
            </label>
            <select
              id="roster-batch"
              className="form-select"
              aria-label="Filter roster by batch"
              value={batchId}
              onChange={(event) => {
                setBatchId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All batches</option>
              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.name}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-field">
            <label className="form-label" htmlFor="roster-class">
              Class
            </label>
            <select
              id="roster-class"
              className="form-select"
              value={classLevel}
              onChange={(event) => {
                setClassLevel(event.target.value);
                setPage(1);
              }}
              disabled={classes.length === 0}
            >
              <option value="">All classes</option>
              {classes.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>
          <p className="inst-count" aria-live="polite">
            {sorted.length} match{sorted.length === 1 ? '' : 'es'}
          </p>
          {query || batchId || classLevel ? (
            <button
              type="button"
              className="btn btn-clear"
              onClick={() => {
                setQuery('');
                setBatchId('');
                setClassLevel('');
                setPage(1);
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>

        {roster.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Nobody on the roster yet"
            text={
              currentUser?.institutionId
                ? 'Students appear here once they are enrolled into a batch. Join requests arrive under School office → Join requests.'
                : 'This account is not linked to a campus yet, so there is no roster to show.'
            }
          />
        ) : sorted.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No student matches"
            text="Try a shorter search, or clear the batch and class filters."
          />
        ) : (
          <>
            <div className="table-scroll">
              <table className="table-data">
                <caption className="visually-hidden">Campus roster</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => toggleSort('name')}>
                        Student{sortMark('name')}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => toggleSort('class')}>
                        Class{sortMark('class')}
                      </button>
                    </th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => toggleSort('batch')}>
                        Batch{sortMark('batch')}
                      </button>
                    </th>
                    <th scope="col">Primary guardian</th>
                    <th scope="col">
                      <button type="button" className="th-sort" onClick={() => toggleSort('attendance')}>
                        Attendance{sortMark('attendance')}
                      </button>
                    </th>
                    <th scope="col" className="text-end">
                      Papers
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.rows.map((row) => (
                    <tr key={`${row.studentId}-${row.batchId}`}>
                      <td>
                        <button
                          type="button"
                          className="inst-row-link person"
                          onClick={() => onOpenStudent(row.studentId)}
                        >
                          <RosterAvatar name={row.name} src={row.avatar} />
                          <span>
                            <span className="person-name">{row.name}</span>
                            <span className="person-meta">{row.studentId}</span>
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className="class-tag">{row.classLevel || '—'}</span>
                      </td>
                      <td>{row.batchName}</td>
                      <td>
                        <span className="cell-sub">{row.guardian || '—'}</span>
                      </td>
                      <td>
                        <Meter value={row.attendancePct} />
                      </td>
                      <td className="num">{attemptCount.get(row.studentId.toUpperCase()) || 0}</td>
                      <td>
                        {(() => {
                          const status = todayStatus.get(row.studentId.toUpperCase());
                          if (status === 'present') return <StatusPill tone="success">Present</StatusPill>;
                          if (status === 'late') return <StatusPill tone="warning">Late</StatusPill>;
                          if (status === 'absent') return <StatusPill tone="danger">Absent</StatusPill>;
                          return <StatusPill tone="neutral">Active</StatusPill>;
                        })()}
                      </td>
                      <td className="cell-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => onOpenStudent(row.studentId)}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              page={pageRows.page}
              pages={pageRows.pages}
              total={pageRows.total}
              from={pageRows.from}
              to={pageRows.to}
              onPage={setPage}
              label="students"
            />
          </>
        )}
      </Panel>

      {enrolOpen ? (
        <div className="modal fade show" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="inst-enrol-title">
          <div className="modal-dialog modal-dialog-centered">
            <form
              className="modal-content"
              onSubmit={async (event) => {
                event.preventDefault();
                const studentId = enrolId.trim().toUpperCase();
                if (!studentId) {
                  setEnrolNote({ ok: false, text: 'Enter the student’s School-Connect ID.' });
                  return;
                }
                // Same shape the server and every other linking path enforce:
                // 4, 6 or 8 digits. `[A-Z0-9]+` accepted "SC-STU-ABCD", sent an
                // invite that could never be delivered, and said it was sent.
                if (!isValidIdFormat(studentId) || getRoleFromId(studentId) !== 'STU') {
                  setEnrolNote({
                    ok: false,
                    text: 'A student ID looks like SC-STU-4821 (or SC-STU-12345678). Check the digits and try again.',
                  });
                  return;
                }
                if (!enrolBatch) {
                  setEnrolNote({ ok: false, text: 'Create a batch first — every enrolment sits in one.' });
                  return;
                }
                setEnrolBusy(true);
                try {
                  const result = await addStudentToInstitution(studentId, enrolBatch);
                  setEnrolNote({ ok: result.ok, text: result.message });
                  if (result.ok) setEnrolId('');
                } catch (err) {
                  // A throw froze the modal: "Sending…" forever, no message.
                  setEnrolNote({
                    ok: false,
                    text: userFacingMessage(String((err as Error)?.message || err), 'Invite bheja nahi ja saka. Dobara try karein.'),
                  });
                } finally {
                  setEnrolBusy(false);
                }
              }}
            >
              <div className="modal-header">
                <h2 className="modal-title" id="inst-enrol-title">
                  Enrol a student
                </h2>
                <button type="button" className="icon-btn" onClick={() => setEnrolOpen(false)} aria-label="Close">
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <div className="inst-stack" style={{ gap: 12 }}>
                  <div>
                    <label className="form-label" htmlFor="enrol-student">
                      School-Connect ID
                    </label>
                    <input
                      id="enrol-student"
                      className="form-control"
                      placeholder="SC-STU-4821"
                      autoComplete="off"
                      value={enrolId}
                      onChange={(event) => setEnrolId(event.target.value)}
                      disabled={enrolBusy}
                    />
                    <p className="panel-sub" style={{ marginTop: 6 }}>
                      The student receives a request in their own account and joins once they accept — an
                      enrolment cannot be forced on someone.
                    </p>
                  </div>
                  <div>
                    <label className="form-label" htmlFor="enrol-batch">
                      Enrol into batch
                    </label>
                    <select
                      id="enrol-batch"
                      className="form-select"
                      value={enrolBatch}
                      onChange={(event) => setEnrolBatch(event.target.value)}
                      disabled={enrolBusy || batches.length === 0}
                    >
                      {batches.length === 0 ? <option value="">No batch yet</option> : null}
                      {batches.map((batch) => (
                        <option key={batch.id} value={batch.id}>
                          {batch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {enrolNote ? (
                    <p className={enrolNote.ok ? 'form-note is-ok' : 'form-note is-bad'} role="status">
                      {enrolNote.text}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setEnrolOpen(false)}>
                  Close
                </button>
                <button type="submit" className="btn btn-primary" disabled={enrolBusy}>
                  {enrolBusy ? 'Sending…' : 'Send invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {student && openStudentId ? (
        <InstitutionStudentProfile
          studentId={student.studentId}
          fallbackName={student.name}
          records={classroom.records}
          onOpenTests={onOpenTests}
          onClose={() => onOpenStudent(null)}
        />
      ) : null}
    </div>
  );
};

export default InstitutionStudents;
