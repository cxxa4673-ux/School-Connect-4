import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileSelect, MobileRowCard, MobileBadge, MOBILE_TONES, MobileBar } from '../mobile/MobileLayout';
import { Building2, Pencil, Plus, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Batch, ExamType } from '../../types';
import { hasCampusCap } from '../../lib/designations';
import { facultyRosterWithOwner } from '../../lib/faculty';
import { useClientPage } from '../../lib/useClientPage';
import { feesLine } from '../discovery/discoveryHelpers';
import { parseSeatCount } from '../../lib/validate';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { ClientPager, EmptyState, InstitutionPageHead, Panel } from './InstitutionUi';

const BATCH_NAME_MAX = 60;

const EXAM_OPTIONS: ExamType[] = [
  'Boards',
  'CBSE Class 10',
  'CBSE Class 11',
  'CBSE Class 12',
  'JEE Main',
  'JEE Advanced',
  'NEET UG',
  'WBJEE',
  'CUET UG',
];

/**
 * Batches — the unit everything else hangs off.
 *
 * A batch carries the roster, the papers and the timetable, so deleting one is
 * refused while children still sit in it: the old console said the same thing
 * in a comment, and this one says it out loud, with the count.
 */
const InstitutionBatches: React.FC<{ onOpenStudents: (batchId: string) => void }> = ({ onOpenStudents }) => {
  const { institution, currentUser, updateInstitution, logInstitutionEvent, setCurrentView } = useApp();
  const t = MOBILE_TONES.institution;
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [exam, setExam] = useState<ExamType>('Boards');
  const [standardClass, setStandardClass] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [schedule, setSchedule] = useState('');
  const [fees, setFees] = useState('');
  const [seats, setSeats] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  /** The batch being renamed (null = the table is just a table). */
  const [renaming, setRenaming] = useState<{ id: string; was: string; next: string } | null>(null);
  const [renameNote, setRenameNote] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();

  const canManage = hasCampusCap(currentUser, 'C1');
  const faculty = useMemo(() => facultyRosterWithOwner(institution, currentUser), [institution, currentUser]);
  const batches = institution.batches || [];
  const batchPages = useClientPage(batches, PAGE_SIZE.batches);
  const pagedBatches = batchPages.visible;

  const strength = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of institution.enrolledStudents || []) {
      counts.set(String(row.batchId), (counts.get(String(row.batchId)) || 0) + 1);
    }
    return counts;
  }, [institution.enrolledStudents]);

  const reset = () => {
    setName('');
    setExam('Boards');
    setStandardClass('');
    setTeacherId('');
    setSchedule('');
    setFees('');
    setSeats('');
  };

  const create = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setMessage({ ok: false, text: 'Enter a batch name first.' });
      return;
    }
    if (clean.length > BATCH_NAME_MAX) {
      setMessage({ ok: false, text: `Keep the batch name under ${BATCH_NAME_MAX} characters.` });
      return;
    }
    if (batches.some((batch) => batch.name.trim().toLowerCase() === clean.toLowerCase())) {
      setMessage({ ok: false, text: `A batch called "${clean}" already exists.` });
      return;
    }
    // A typo in the seat box used to become a 1-seat batch (`Number(x) || 1`)
    // without a word; say so instead of inventing a number.
    const totalSeats = parseSeatCount(seats);
    if (seats.trim() && totalSeats === undefined) {
      setMessage({ ok: false, text: 'Seats ek number hona chahiye (jaise 30).' });
      return;
    }
    const teacher = faculty.find((entry) => entry.id === teacherId);
    const batch: Batch = {
      id: `batch_fac_${Date.now()}`,
      institutionId: institution.id,
      name: clean,
      targetExam: exam,
      standardClass: standardClass.trim() || 'Class 12',
      teacherName: teacher?.name || '',
      teacherId: teacher?.id || '',
      studentCount: 0,
      schedule: schedule.trim() || 'Mon – Fri 09:00 AM',
      ...(fees.trim() ? { fees: fees.trim() } : {}),
      ...(totalSeats ? { totalSeats } : {}),
    };
    updateInstitution({ batches: [...batches, batch] });
    logInstitutionEvent('create_batch', institution.id, undefined, batch);
    setMessage({ ok: true, text: `"${clean}" created.` });
    reset();
    setFormOpen(false);
  };

  const assignTeacher = (batch: Batch, nextTeacherId: string) => {
    const teacher = faculty.find((entry) => entry.id === nextTeacherId);
    const next = batches.map((row) =>
      row.id === batch.id
        ? { ...row, teacherId: teacher?.id || '', teacherName: teacher?.name || '' }
        : row,
    );
    updateInstitution({ batches: next });
    logInstitutionEvent('assign_batch_faculty', batch.id, { teacherId: batch.teacherId }, { teacherId: nextTeacherId });
  };

  const removeBatch = (batch: Batch) => {
    const count = strength.get(batch.id) || 0;
    if (count > 0) {
      setMessage({
        ok: false,
        text: `"${batch.name}" still holds ${count} student${count === 1 ? '' : 's'} — move them to another batch first.`,
      });
      return;
    }
    updateInstitution({ batches: batches.filter((row) => row.id !== batch.id) });
    logInstitutionEvent('delete_batch', batch.id, batch, undefined);
    setMessage({ ok: true, text: `"${batch.name}" removed.` });
  };

  const saveRename = () => {
    if (!renaming) return;
    const clean = renaming.next.trim();
    if (!clean) {
      setRenameNote('A batch needs a name.');
      return;
    }
    if (clean.length > BATCH_NAME_MAX) {
      setRenameNote(`Keep the batch name under ${BATCH_NAME_MAX} characters.`);
      return;
    }
    if (
      batches.some(
        (batch) =>
          String(batch.id) !== renaming.id && batch.name.trim().toLowerCase() === clean.toLowerCase(),
      )
    ) {
      setRenameNote(`A batch called "${clean}" already exists.`);
      return;
    }
    const next = batches.map((batch) => (String(batch.id) === renaming.id ? { ...batch, name: clean } : batch));
    // The roster stores the batch NAME next to its id (so a student's sheet can
    // read without a second lookup). Renaming the batch therefore has to rewrite
    // those rows too — otherwise every enrolled student keeps showing the old
    // name until they are moved, and a "moved from X" message names a batch that
    // no longer exists.
    updateInstitution({
      batches: next,
      enrolledStudents: (institution.enrolledStudents || []).map((row) =>
        String(row.batchId) === renaming.id ? { ...row, batchName: clean } : row,
      ),
    });
    logInstitutionEvent('rename_batch', renaming.id, { name: renaming.was }, { name: clean });
    setMessage({ ok: true, text: `Batch renamed to "${clean}".` });
    setRenaming(null);
    setRenameNote(null);
  };

  return (<>{isMobileViewport && <MobileShell tone="institution">
      {message && <div role={message.ok?'status':'alert'} className={`sc-text-11 rounded-xl border p-2 ${message.ok?'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'}`}>{message.text}</div>}
      {renameNote && <p role="status" className="sc-text-11 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2 text-amber-700 dark:text-amber-400">{renameNote}</p>}
      {canManage && <MobileCard>
        <h1 className={`text-xs font-bold ${t.accent}`}>+ Create New Batch</h1>
        <form className="mt-2 space-y-2" onSubmit={create}>
          <div className="grid grid-cols-2 gap-2">
            <MobileInput aria-label="Batch name" placeholder="Batch name" value={name} onChange={e=>setName(e.target.value)} />
            <MobileInput aria-label="Class" placeholder="Class (e.g. 12)" value={standardClass} onChange={e=>setStandardClass(e.target.value)} />
            <MobileInput aria-label="Schedule" placeholder="Mon–Sat, 4:00 PM" value={schedule} onChange={e=>setSchedule(e.target.value)} />
            <MobileInput aria-label="Fees" placeholder="₹ 4,500 / month" value={fees} onChange={e=>setFees(e.target.value)} />
            <MobileSelect aria-label="Target exam" value={exam} onChange={e=>setExam(e.target.value as ExamType)}>{EXAM_OPTIONS.map(option=><option key={option} value={option}>{option}</option>)}</MobileSelect>
            <MobileInput aria-label="Seats" type="number" min={1} placeholder="Seats (e.g. 40)" value={seats} onChange={e=>setSeats(e.target.value)} />
            <MobileSelect aria-label="Batch teacher" className="w-full col-span-2" value={teacherId} onChange={e=>setTeacherId(e.target.value)}><option value="">Teacher (optional)</option>{faculty.map(entry=><option key={entry.id} value={entry.id}>{entry.name}{entry.subject?` · ${entry.subject}`:''}</option>)}</MobileSelect>
          </div>
          <MobileButton full type="submit">Create batch</MobileButton>
        </form>
      </MobileCard>}
      <div className="space-y-2.5">
        {pagedBatches.map(batch=>{const enrolled=strength.get(String(batch.id))||0;const editing=renaming?.id===String(batch.id);return (
          <MobileCard key={batch.id} className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold">{batch.name}</h2>
                <p className={`mt-0.5 sc-text-10 ${t.muted}`}>{[batch.standardClass, batch.targetExam, batch.schedule].filter(Boolean).join(' · ')}{batch.fees?<> · <strong className={t.text}>{batch.fees}</strong></>:null}</p>
                <p className={`sc-text-10 ${t.muted}`}>{batch.teacherName||(batch.teacherId?batch.teacherId:'No teacher yet')}</p>
              </div>
              <span className="shrink-0 rounded-lg bg-amber-500/15 px-2 py-0.5 sc-text-10 font-bold text-amber-700 dark:text-amber-400">{batch.totalSeats?`${enrolled}/${batch.totalSeats} seats`:`${enrolled} enrolled`}</span>
            </div>
            {batch.totalSeats ? <MobileBar percent={enrolled/batch.totalSeats*100} color="var(--i-mob-accent)" /> : null}
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              <MobileButton variant="ghost" className={`!px-0.5 ${t.text}`} onClick={()=>onOpenStudents(String(batch.id))}>Roster</MobileButton><MobileButton variant="ghost" className={`!px-0.5 ${t.text}`} onClick={()=>setCurrentView('institution-timetable')}>Periods</MobileButton><MobileButton variant="ghost" className={`!px-0.5 ${t.text}`} onClick={()=>setCurrentView('institution-attendance')}>Register</MobileButton>
              {canManage && <MobileButton variant="soft" className="!px-0.5" aria-expanded={editing} onClick={()=>setRenaming(editing?null:{id:String(batch.id),was:batch.name,next:batch.name})}>{editing?'Close':'✎ Edit'}</MobileButton>}
              {canManage && <MobileButton variant="danger" className="!bg-transparent !px-0.5" ariaLabel={`Delete ${batch.name}`} onClick={()=>{ if (window.confirm(`Delete the batch ${batch.name}?`)) removeBatch(batch); }}>Remove</MobileButton>}
            </div>
            {renaming && editing && <form className={`space-y-1.5 border-t pt-2 ${t.hairline}`} onSubmit={e=>{e.preventDefault();saveRename();}}>
              <div className="flex gap-1.5"><MobileInput aria-label="New batch name" value={renaming.next} onChange={e=>setRenaming({...renaming,next:e.target.value})} className="w-full min-w-0 flex-1" /><MobileButton type="submit">Save</MobileButton></div>
              <MobileSelect aria-label={`Teacher for ${batch.name}`} value={batch.teacherId||''} onChange={e=>assignTeacher(batch,e.target.value)}><option value="">No teacher</option>{faculty.map(entry=><option key={entry.id} value={entry.id}>{entry.name}</option>)}</MobileSelect>
            </form>}
          </MobileCard>);})}
        {!batches.length && <MobileCard><p className={`text-center text-xs ${t.muted}`}>No batches yet — create the first one.</p></MobileCard>}
      </div>
      <ClientPager p={batchPages} label="batches" />
    </MobileShell>}<DesktopShell className="h-full">    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Batches"
        sub={`${batches.length} batch${batches.length === 1 ? '' : 'es'} · ${(institution.enrolledStudents || []).length} enrolments`}
        actions={
          canManage ? (
            <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
              <Plus size={16} aria-hidden="true" />
              <span>New batch</span>
            </button>
          ) : null
        }
      />

      {message ? (
        <div className={`notice ${message.ok ? 'notice-ok' : 'notice-bad'}`} role="status">
          {message.text}
          <button type="button" className="link-btn" onClick={() => setMessage(null)} aria-label="Dismiss">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {batches.length === 0 ? (
        <Panel title="No batches yet" id="inst-batches-empty-title">
          <EmptyState
            icon={Building2}
            title="Create the first batch"
            text="A batch is what a roster, a paper and a timetable attach to. Start with a name and the class it runs for."
            action={
              canManage ? (
                <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
                  <Plus size={16} aria-hidden="true" />
                  <span>New batch</span>
                </button>
              ) : null
            }
          />
        </Panel>
      ) : (
        <Panel title="All batches" id="inst-batches-title" flush>
          <div className="table-scroll sc-mob-card-table">
            <table className="table-data">
              <caption className="visually-hidden">Campus batches</caption>
              <thead>
                <tr>
                  <th scope="col">Batch</th>
                  <th scope="col">Class</th>
                  <th scope="col">Exam</th>
                  <th scope="col">Faculty</th>
                  <th scope="col">Schedule</th>
                  <th scope="col" className="text-end">
                    Strength
                  </th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedBatches.map((batch) => {
                  const count = strength.get(String(batch.id)) || 0;
                  const cap = batch.totalSeats;
                  return (
                    <tr key={batch.id}>
                      <td data-label="Batch" className="sc-mob-td-primary">
                        {renaming && renaming.id === String(batch.id) ? (
                          <span className="inst-stack" style={{ gap: 6 }}>
                            <input
                              className="form-control form-control-sm"
                              aria-label={`Rename batch ${renaming.was}`}
                              value={renaming.next}
                              onChange={(event) => setRenaming({ ...renaming, next: event.target.value })}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  saveRename();
                                }
                                if (event.key === 'Escape') setRenaming(null);
                              }}
                              autoFocus
                            />
                            <span style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="btn btn-sm btn-primary" onClick={saveRename}>
                                Save
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => {
                                  setRenaming(null);
                                  setRenameNote(null);
                                }}
                              >
                                Cancel
                              </button>
                            </span>
                            {renameNote ? (
                              <span className="form-note is-bad" role="alert">
                                {renameNote}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <>
                            <span className="person-name">{batch.name}</span>
                            {batch.fees ? <span className="person-meta">{feesLine(batch.fees)}</span> : null}
                          </>
                        )}
                      </td>
                      <td data-label="Class">
                        <span className="class-tag">{batch.standardClass || '—'}</span>
                      </td>
                      <td data-label="Exam">{batch.targetExam}</td>
                      <td data-label="Faculty">
                        {canManage ? (
                          <select
                            className="form-select form-select-sm"
                            aria-label={`Faculty for ${batch.name}`}
                            value={batch.teacherId || ''}
                            onChange={(event) => assignTeacher(batch, event.target.value)}
                          >
                            <option value="">Unassigned</option>
                            {faculty.map((entry) => (
                              <option key={entry.id} value={entry.id}>
                                {entry.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          batch.teacherName || 'Unassigned'
                        )}
                      </td>
                      <td data-label="Schedule" className="person-meta">{batch.schedule || '—'}</td>
                      <td data-label="Strength" className="num">
                        {count}
                        {cap ? <span className="num-muted"> / {cap}</span> : null}
                      </td>
                      <td data-label="Actions" className="cell-actions sc-mob-td-actions">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => onOpenStudents(batch.id)}
                        >
                          <Users size={14} aria-hidden="true" />
                          <span>Roster</span>
                        </button>
                        {canManage ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            aria-label={`Edit batch ${batch.name}`}
                            onClick={() => {
                              setRenameNote(null);
                              setRenaming({ id: String(batch.id), was: batch.name, next: batch.name });
                            }}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                        ) : null}
                        {canManage ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => removeBatch(batch)}
                          >
                            Remove
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ClientPager p={batchPages} label="batches" />
        </Panel>
      )}

      {formOpen ? (
        <div className="modal fade show" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="inst-new-batch-title">
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content" onSubmit={create}>
              <div className="modal-header">
                <h2 className="modal-title" id="inst-new-batch-title">
                  New batch
                </h2>
                <button type="button" className="icon-btn" onClick={() => setFormOpen(false)} aria-label="Close">
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <div className="inst-stack" style={{ gap: 12 }}>
                  <div>
                    <label className="form-label" htmlFor="batch-name">
                      Batch name
                    </label>
                    <input
                      id="batch-name"
                      className="form-control"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Class 10 A — Morning"
                      maxLength={BATCH_NAME_MAX}
                      required
                    />
                  </div>
                  <div className="inst-split" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label className="form-label" htmlFor="batch-exam">
                        Target exam
                      </label>
                      <select
                        id="batch-exam"
                        className="form-select"
                        value={exam}
                        onChange={(event) => setExam(event.target.value as ExamType)}
                      >
                        {EXAM_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label" htmlFor="batch-class">
                        Class
                      </label>
                      <input
                        id="batch-class"
                        className="form-control"
                        value={standardClass}
                        onChange={(event) => setStandardClass(event.target.value)}
                        placeholder="Class 10"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label" htmlFor="batch-teacher">
                      Faculty
                    </label>
                    <select
                      id="batch-teacher"
                      className="form-select"
                      value={teacherId}
                      onChange={(event) => setTeacherId(event.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {faculty.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" htmlFor="batch-schedule">
                      Schedule
                    </label>
                    <input
                      id="batch-schedule"
                      className="form-control"
                      value={schedule}
                      onChange={(event) => setSchedule(event.target.value)}
                      placeholder="Mon – Fri, 9:00 AM"
                    />
                  </div>
                  <div className="inst-split" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                      <label className="form-label" htmlFor="batch-fees">
                        Fee (optional)
                      </label>
                      <input
                        id="batch-fees"
                        className="form-control"
                        value={fees}
                        onChange={(event) => setFees(event.target.value)}
                        placeholder="₹ 4,500 / month"
                      />
                    </div>
                    <div>
                      <label className="form-label" htmlFor="batch-seats">
                        Seats (optional)
                      </label>
                      <input
                        id="batch-seats"
                        className="form-control"
                        inputMode="numeric"
                        value={seats}
                        onChange={(event) => setSeats(event.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="40"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create batch
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  </DesktopShell></>);
};

export default InstitutionBatches;
