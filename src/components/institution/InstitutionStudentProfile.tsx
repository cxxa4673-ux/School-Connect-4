import React, { useEffect, useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileSelect, MobileRowCard, MobileKpiGrid, MobileKpi, MOBILE_TONES } from '../mobile/MobileLayout';
import { Award, ClipboardCheck, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  attendanceByDate,
  studentAttendancePct,
  type AttendanceRecord,
} from '../../lib/institutionPortalData';
import { useClientPage } from '../../lib/useClientPage';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { ClientPager, EmptyState, Panel, RosterAvatar } from './InstitutionUi';
import { recentDays, formatAppDate } from '../../lib/appDate';
import { userFacingMessage } from '../../lib/userFacingError';
import { hasCampusCap } from '../../lib/designations';
import InstitutionStudentFees from './InstitutionStudentFees';
import { GuardianContactCard } from '../family/GuardianContacts';


/**
 * One child, as the office sees them.
 *
 * The template's student profile page has four blocks — identity, attendance,
 * guardians, fees. Three of those exist in School-Connect; fees do not (there
 * is no invoice model), so the ledger is deliberately absent rather than faked.
 * Guardian links live on the parent's own account, so this sheet says where
 * they are managed instead of inventing a name.
 */
const InstitutionStudentProfile: React.FC<{
  studentId: string;
  fallbackName?: string;
  records: AttendanceRecord[];
  onOpenTests?: (studentId: string) => void;
  onClose: () => void;
}> = ({ studentId, fallbackName, records, onOpenTests, onClose }) => {
  const { institution, currentUser, testAttempts, moveStudentToBatch, removeStudentFromInstitution } = useApp();
  const key = studentId.toUpperCase();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const isMobileViewport = useIsMobileViewport();

  const rosterRow = useMemo(
    () =>
      (institution.enrolledStudents || []).find(
        (row) => String(row.studentId || '').toUpperCase() === key,
      ),
    [institution.enrolledStudents, key],
  );
  const batch = useMemo(
    () => (institution.batches || []).find((item) => String(item.id) === String(rosterRow?.batchId || '')),
    [institution.batches, rosterRow],
  );

  const attempts = useMemo(
    () =>
      (testAttempts || [])
        .filter((attempt) => String(attempt.userSchoolConnectId || '').toUpperCase() === key)
        .sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || ''))),
    [testAttempts, key],
  );

  // One page of papers, in line with the Examinations tab: a child with two
  // terms of mocks should not push the attendance and guardian panels off the
  // screen.
  const attemptPages = useClientPage(attempts, PAGE_SIZE.results, key);
  const pagedAttempts = attemptPages.visible;

  const mine = useMemo(
    () => records.filter((record) => String(record.studentId || '').toUpperCase() === key),
    [records, key],
  );
  const pct = useMemo(() => studentAttendancePct(mine, studentId), [mine, studentId]);
  const absences = mine.filter((record) => record.status === 'absent').length;
  const lates = mine.filter((record) => record.status === 'late').length;

  const heat = useMemo(() => {
    const byDate = new Map<string, AttendanceRecord['status']>();
    for (const record of mine) byDate.set(record.classDate, record.status);
    return recentDays(28).map((iso) => ({
      iso,
      // The number under the tile is the SAME day the key names. It used to be
      // the device's local `getDate()` beside a UTC-derived key, so in IST the
      // tile labelled "22" looked up the 21st and every square was shifted.
      day: Number(iso.slice(8, 10)),
      state: byDate.get(iso) || null,
    }));
  }, [mine]);

  // Escape closes the sheet, the way a modal should.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const otherBatches = (institution.batches || []).filter(
    (item) => String(item.id) !== String(rosterRow?.batchId || ''),
  );

  const doMove = async (toBatchId: string) => {
    let result: Awaited<ReturnType<typeof moveStudentToBatch>>;
    try {
      result = await moveStudentToBatch(studentId, toBatchId);
    } catch (err) {
      // A throw left the profile with no status line and the batch selector
      // still on the new value, as if the move had happened.
      setNote({
        ok: false,
        text: userFacingMessage(
          String((err as Error)?.message || err),
          'Student ko batch me move nahi kar paye. Dobara try karein.',
        ),
      });
      return;
    }
    setNote({ ok: result.ok, text: result.message });
    setMoveTo('');
  };

  const doRemove = () => {
    const result = removeStudentFromInstitution(studentId);
    setNote({ ok: result.ok, text: result.message });
    setConfirmRemove(false);
    if (result.ok) onClose();
  };

  const name = rosterRow?.studentName || fallbackName || studentId;
  const canViewPayments = hasCampusCap(currentUser, 'C6');
  const enrolled = rosterRow?.enrolledAt ? new Date(rosterRow.enrolledAt) : null;
  const days = attendanceByDate(mine).length;
  const contact = rosterRow && hasCampusCap(currentUser, 'C2')
    ? <GuardianContactCard key={key} studentId={key} studentName={name} guardianName={rosterRow.guardianName} />
    : null;

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">{rosterRow?.studentName || fallbackName}</h1>
          <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>{studentId}{batch?` · ${batch.name}`:''}</p>
        </div>
        <MobileButton tone="institution" variant="ghost" onClick={onClose}>Close</MobileButton>
      </header>
      {note && <div role={note.ok?'status':'alert'} className={`sc-text-11 rounded-xl border p-2 ${note.ok?'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>{note.text}</div>}
      <MobileKpiGrid>
        <MobileKpi tone="institution" label="Attendance" value={pct===null?'—':`${pct}%`} sub={`${absences} absent · ${lates} late`} />
        <MobileKpi tone="institution" label="Class" value={batch?.standardClass||'—'} valueClass="!text-sm" sub={rosterRow?.guardianName?`Guardian: ${rosterRow.guardianName}`:'No guardian on file'} />
      </MobileKpiGrid>
      {contact}
      <MobileCard tone="institution">
        <div className="text-sm font-bold">Actions</div>
        <div className="mt-2 space-y-2">
          <MobileSelect aria-label="Move to batch" value={moveTo} onChange={e=>setMoveTo(e.target.value)}>
            <option value="">Move to batch…</option>
            {(institution.batches||[]).filter(b=>String(b.id)!==String(rosterRow?.batchId||'')).map(b=><option key={b.id} value={String(b.id)}>{b.name}</option>)}
          </MobileSelect>
          {moveTo && <MobileButton tone="institution" variant="solid" full onClick={()=>void doMove(moveTo)}>Move student</MobileButton>}
          <MobileButton tone="institution" variant="soft" full onClick={()=>onOpenTests?.(studentId)}>Open test results</MobileButton>
          {!confirmRemove ? <MobileButton tone="institution" variant="ghost" full onClick={()=>setConfirmRemove(true)}>Remove from campus</MobileButton>
            : <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5">
              <p className="sc-text-11 text-rose-600 dark:text-rose-400">Remove {rosterRow?.studentName || fallbackName} from the campus?</p>
              <div className="grid grid-cols-2 gap-2">
                <MobileButton tone="institution" variant="ghost" onClick={()=>setConfirmRemove(false)}>Cancel</MobileButton>
                <MobileButton tone="institution" variant="danger" onClick={doRemove}>Confirm</MobileButton>
              </div>
            </div>}
        </div>
      </MobileCard>
      <MobileCard tone="institution">
        <div className="text-sm font-bold">Recent test attempts</div>
        <div className="mt-2 space-y-2">
          {pagedAttempts.length ? pagedAttempts.map(a=>(
            <MobileRowCard key={a.id} tone="institution" title={a.testTitle||'Test'} sub={a.completedAt?new Date(a.completedAt).toLocaleDateString():''} right={<span className="sc-text-11 font-bold text-teal-600 dark:text-teal-400">{a.score}/{a.maxScore}</span>} />
          )) : <p className={`sc-text-11 text-center ${MOBILE_TONES.institution.muted}`}>No recorded attempts.</p>}
        </div>
      </MobileCard>
      {canViewPayments && isMobileViewport && (
        <InstitutionStudentFees
          studentId={studentId}
          studentName={name}
          classLevel={batch?.standardClass || ''}
          batchName={batch?.name || rosterRow?.batchName || ''}
        />
      )}
    </MobileShell>}<DesktopShell className="h-full"><div className="modal fade show sc-mob-inst-modal" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="inst-student-title">
      <div className="modal-dialog modal-lg modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header sc-mob-sheet-header">
            <div>
              <p className="eyebrow">{studentId}</p>
              <h2 className="modal-title" id="inst-student-title">
                {name}
              </h2>
              <p className="panel-sub">
                {[batch?.standardClass, batch?.name, enrolled ? `joined ${formatAppDate(enrolled)}` : '']
                  .filter(Boolean)
                  .join(' · ') || 'Not in a batch right now'}
              </p>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close student profile">
              <X aria-hidden="true" />
            </button>
          </div>

          <div className="modal-body">
            <div className="inst-stack">
              <div className="inst-split">
                <Panel title="Attendance" id="inst-student-att-title">
                  <div className="inst-toolbar" style={{ marginBottom: 12 }}>
                    <RosterAvatar name={name} size={44} />
                    <div>
                      <p className="kpi-value" style={{ margin: 0, fontSize: '1.6rem' }}>
                        {pct === null ? '—' : `${pct}%`}
                      </p>
                      <p className="panel-sub" style={{ margin: 0 }}>
                        {mine.length === 0
                          ? 'No register recorded for this student yet'
                          : `${days} marked day${days === 1 ? '' : 's'} · ${absences} absent, ${lates} late`}
                      </p>
                    </div>
                  </div>

                  {mine.length === 0 ? (
                    <EmptyState
                      icon={ClipboardCheck}
                      title="Nothing marked yet"
                      text="The register fills as faculty mark their classes. The office reads it here; it does not write it."
                    />
                  ) : (
                    <>
                      <p className="panel-sub">Last 28 days</p>
                      <div className="inst-heat" role="img" aria-label={`Attendance over the last 28 days for ${name}`}>
                        {heat.map((cell) => (
                          <span
                            key={cell.iso}
                            className="inst-heat-cell"
                            data-state={cell.state || 'unmarked'}
                            title={`${cell.iso}: ${cell.state || 'not marked'}`}
                          />
                        ))}
                      </div>
                      <ul className="viz-legend" style={{ marginTop: 10 }}>
                        <li>
                          <span className="viz-key key-line" /> present
                        </li>
                        <li>
                          <span className="viz-key key-target" /> late
                        </li>
                        <li>
                          <span className="viz-key key-bar" /> absent
                        </li>
                      </ul>
                    </>
                  )}
                </Panel>

                <div className="inst-stack">
                  <Panel title="Campus record" id="inst-student-record-title">
                    <dl className="inst-stack" style={{ gap: 10 }}>
                      <div>
                        <dt className="panel-sub">Batch</dt>
                        <dd>{batch?.name || 'Unassigned'}</dd>
                      </div>
                      <div>
                        <dt className="panel-sub">Class</dt>
                        <dd>{batch?.standardClass || '—'}</dd>
                      </div>
                      <div>
                        <dt className="panel-sub">Target exam</dt>
                        <dd>{batch?.targetExam || '—'}</dd>
                      </div>
                      <div>
                        <dt className="panel-sub">Guardian</dt>
                        <dd className="panel-sub" style={{ margin: 0 }}>
                          Linked from the parent&rsquo;s own School-Connect account.
                        </dd>
                      </div>
                    </dl>
                  </Panel>
                  {!isMobileViewport && contact}
                </div>
              </div>

              <Panel
                title="Papers taken"
                id="inst-student-papers-title"
                sub={attempts.length ? `${attempts.length} completed attempt${attempts.length === 1 ? '' : 's'}` : undefined}
              >
                {attempts.length === 0 ? (
                  <EmptyState
                    icon={Award}
                    title="No papers attempted"
                    text="A student's CBT attempts — score, accuracy and date — appear here once they sit one."
                  />
                ) : (
                  <div className="table-scroll">
                    <table className="table-data">
                      <caption className="visually-hidden">Test history for {name}</caption>
                      <thead>
                        <tr>
                          <th scope="col">Paper</th>
                          <th scope="col">Completed</th>
                          <th scope="col" className="text-end">
                            Score
                          </th>
                          <th scope="col" className="text-end">
                            Accuracy
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedAttempts.map((attempt) => (
                          <tr key={attempt.id}>
                            <td>{attempt.testTitle}</td>
                            <td>
                              {attempt.completedAt
                                ? formatAppDate(attempt.completedAt)
                                : '—'}
                            </td>
                            <td className="num">
                              {attempt.score} / {attempt.maxScore}
                            </td>
                            <td className="num">{Math.round(attempt.accuracy)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {attempts.length > 0 ? <ClientPager p={attemptPages} label="papers" /> : null}
              </Panel>

              {canViewPayments && !isMobileViewport ? (
                <InstitutionStudentFees
                  studentId={studentId}
                  studentName={name}
                  classLevel={batch?.standardClass || ''}
                  batchName={batch?.name || rosterRow?.batchName || ''}
                />
              ) : null}
            </div>
          </div>

          <div className="modal-footer sc-mob-sheet-footer">
            {note ? (
              <p
                className={`form-note ${note.ok ? 'is-ok' : 'is-bad'}`}
                style={{ margin: 0, marginRight: 'auto' }}
                role={note.ok ? 'status' : 'alert'}
              >
                {note.text}
              </p>
            ) : null}
            {otherBatches.length ? (
              <label className="visually-hidden" htmlFor="inst-move-student">
                Move {name} to another batch
              </label>
            ) : null}
            {otherBatches.length ? (
              <select
                id="inst-move-student"
                className="form-select"
                style={{ width: 'auto' }}
                aria-label={`Move ${name} to another batch`}
                value={moveTo}
                onChange={(event) => {
                  const next = event.target.value;
                  setMoveTo(next);
                  if (next) void doMove(next);
                }}
              >
                <option value="">Move to…</option>
                {otherBatches.map((item) => (
                  <option key={String(item.id)} value={String(item.id)}>
                    {item.name}
                  </option>
                ))}
              </select>
            ) : null}
            {onOpenTests ? (
              <button type="button" className="btn btn-outline-secondary" onClick={() => onOpenTests(studentId)}>
                View Tests
              </button>
            ) : null}
            <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
              Close
            </button>
            {confirmRemove ? (
              <>
                <button type="button" className="btn btn-danger" onClick={doRemove}>
                  Yes, remove {name.split(' ')[0]}
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={() => setConfirmRemove(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-outline-danger"
                onClick={() => setConfirmRemove(true)}
                aria-label={`Remove ${name} from the campus`}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>Remove from campus</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  </DesktopShell></>);
};

export default InstitutionStudentProfile;
