import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePageHead, MobileMiniStat, MobileSearch, MobileInput, MobileSelect, MobileTextArea, MobileField, MobilePillStrip, MobileBar, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import { userFacingMessage } from '../../lib/userFacingError';
import { ClipboardList, Paperclip, Plus, Save, Trash2, X } from 'lucide-react';
import type { Batch, EnrolledStudent } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  assignmentTypeClass,
  assignmentTypeOf,
  ASSIGNMENT_TYPES,
  newId,
  readTeacherRecords,
  rubricTotal,
  todayKey,
  writeTeacherRecords,
  type Assignment,
  type AssignmentCriterion,
  type AssignmentStatus,
  type AssignmentType,
} from '../../lib/teacherRecords';
import { teacherInitials } from './TeacherPortalShell';
import { TeacherPager } from './TeacherPager';
import { useClientPage } from '../../lib/useClientPage';
import { dateInAppZoneFromIso, formatAppDate } from '../../lib/appDate';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { authorizedFetch } from '../../services/serverAuth';
import {
  createAssignmentOnServer,
  deleteAssignmentOnServer,
  fetchClassroom,
  isOfflineOnly,
  saveAssignmentMark,
  toLocalAssignments,
} from '../../services/teacherClassroomService';

interface TeacherAssignmentsProps {
  batches: Batch[];
  students: EnrolledStudent[];
}

const blankCriterion = (index: number): AssignmentCriterion => ({
  id: newId('crit'),
  label: `Criterion ${index}`,
  maxMarks: 5,
});

/** The template's starting rubric: four named criteria, 30 points in total. */
const starterRubric = (): AssignmentCriterion[] =>
  [
    ['Hypothesis and variables', 6],
    ['Method and risk assessment', 8],
    ['Results table and graph', 10],
    ['Conclusion and evaluation', 6],
  ].map(([label, maxMarks]) => ({
    id: newId('crit'),
    label: String(label),
    maxMarks: Number(maxMarks),
  }));

/** "Set Tue 22 Sep" — the list's own date wording. */
const dayLabel = (iso: string): string => {
  if (!iso) return '—';
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

const TeacherAssignments: React.FC<TeacherAssignmentsProps> = ({ batches, students }) => {
  const { currentUser } = useApp();
  const [records, setRecords] = React.useState(() => readTeacherRecords(currentUser.id));
  const [selectedId, setSelectedId] = React.useState('');

  const [title, setTitle] = React.useState('');
  const [batchId, setBatchId] = React.useState(batches[0]?.id || '');
  const [type, setType] = React.useState<AssignmentType>('Homework');
  const [setOn, setSetOn] = React.useState(todayKey());
  const [dueDate, setDueDate] = React.useState('');
  const [instructions, setInstructions] = React.useState('');
  const [criteria, setCriteria] = React.useState<AssignmentCriterion[]>(starterRubric);
  const [msg, setMsg] = React.useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [storage, setStorage] = React.useState<'checking' | 'account' | 'local'>('checking');
  const isMobileViewport = useIsMobileViewport();
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [phoneBatch, setPhoneBatch] = React.useState('');
  const [confirmDel, setConfirmDel] = React.useState('');
  /**
   * What each student handed in, keyed `${assignmentId}:${studentId}`.
   *
   * A mark says the teacher looked at the work; this says there IS work, with
   * the note and the file the student attached. Both live in the same server
   * read, so the marking sheet cannot claim "submitted" with nothing behind it.
   */
  const [submissions, setSubmissions] = React.useState<
    Record<string, { note: string; fileName: string; filePath: string; submittedAt: string }>
  >({});
  const profile = React.useMemo(
    () => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role, schoolConnectId: currentUser.schoolConnectId }),
    [currentUser.id, currentUser.email, currentUser.role, currentUser.schoolConnectId],
  );

  /**
   * One timer per panel.
   *
   * The old `flash` armed a fresh timeout for every message, so a message that
   * replaced another was cleared by the EARLIER timer — the teacher/office saw a
   * confirmation blink away in a few hundred milliseconds.
   */
  const flashTimer = React.useRef<number | null>(null);
  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    setMsg({ text, kind });
    flashTimer.current = window.setTimeout(() => setMsg(null), 4000) as unknown as number;
  };

  /**
   * Open a student's attachment. The stored value is an object PATH, not a
   * URL — the signed link is minted per read (and re-checks access), because a
   * B2 presign is dead after seven days.
   */
  const openSubmissionFile = async (filePath: string) => {
    try {
      const res = await authorizedFetch(`/api/storage/link?path=${encodeURIComponent(filePath)}`, {
        method: 'GET',
      }, { profile });
      const body = (await res.json().catch(() => null)) as { ok?: boolean; url?: string; message?: string } | null;
      if (res.ok && body?.url) {
        window.open(body.url, '_blank', 'noopener,noreferrer');
        return;
      }
      flash(body?.message || 'That file could not be opened.', 'err');
    } catch {
      flash('That file could not be opened. Check the connection.', 'err');
    }
  };

  React.useEffect(() => {
    let active = true;
    (async () => {
      const result = await fetchClassroom(profile);
      if (!active) return;
      if (!result.ok || !result.data) {
        setStorage('local');
        return;
      }
      const handedIn: typeof submissions = {};
      for (const row of result.data.submissions || []) {
        handedIn[`${row.assignment_id}:${row.student_id}`] = {
          note: row.note || '',
          fileName: row.file_name || '',
          filePath: row.file_path || '',
          submittedAt: row.submitted_at || '',
        };
      }
      setSubmissions(handedIn);
      const shared = toLocalAssignments(result.data);
      const sharedIds = new Set(shared.map((item) => item.id));

      // Local-only assignments created while the server was unreachable are
      // pushed now, in order. A rejected one stays local and says so.
      const pending = records.assignments.filter((item) => item.pendingSync);
      const synced: Assignment[] = [];
      for (const item of pending) {
        const pushed = await createAssignmentOnServer(
          {
            batchId: item.batchId,
            title: item.title,
            subject: item.subject,
            instructions: item.instructions,
            dueDate: item.dueDate,
            criteria: item.criteria,
          },
          profile,
        );
        if (pushed.ok && pushed.data?.assignment) {
          const server = pushed.data.assignment;
          synced.push({
            ...item,
            id: server.id,
            createdAt: server.created_at || item.createdAt,
            pendingSync: false,
          });
          sharedIds.add(server.id);
        } else {
          synced.push(item);
        }
      }

      const merged = [
        ...shared,
        ...synced.filter((item) => !sharedIds.has(item.id)),
        // Anything else local that is not pending was already on the server.
        ...records.assignments.filter((item) => !item.pendingSync && !sharedIds.has(item.id) && !synced.some((row) => row.id === item.id)),
      ];
      const next = { ...records, assignments: merged };
      setRecords(next);
      writeTeacherRecords(currentUser.id, next);
      setStorage('account');
    })();
    return () => {
      active = false;
    };
    // Runs once per signed-in account; later writes update the same store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  const selected = records.assignments.find((item) => item.id === selectedId) || null;
  const selectedBatch = selected ? batches.find((item) => item.id === selected.batchId) : null;
  const selectedRoster = selected
    ? students
        .filter((student) => student.batchId === selected.batchId)
        .sort((a, b) => a.studentName.localeCompare(b.studentName))
    : [];

  /** How many of the selected batch's students have actually handed work in. */
  const selectedHanded = selected
    ? selectedRoster.filter((student) => submissions[`${selected.id}:${student.studentId}`]).length
    : 0;

  const persist = (assignments: Assignment[]) => {
    const next = { ...records, assignments };
    setRecords(next);
    writeTeacherRecords(currentUser.id, next);
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return flash('Give the assignment a title first.', 'err');
    if (!batchId) return flash('Pick the batch this assignment is for.', 'err');
    if (!dueDate) return flash('Pick a due date.', 'err');
    // The template refuses a due date before the day the work is set; a task
    // that is due before it exists can never be handed in on time.
    if (setOn && dueDate < setOn) {
      return flash('The due date cannot be before the set date.', 'err');
    }
    const cleanCriteria = criteria
      .filter((criterion) => criterion.label.trim() && Number(criterion.maxMarks) > 0)
      .map((criterion) => ({ ...criterion, label: criterion.label.trim(), maxMarks: Number(criterion.maxMarks) }));
    if (!cleanCriteria.length) return flash('Add at least one rubric criterion with marks.', 'err');

    const assignment: Assignment = {
      id: newId('asg'),
      batchId,
      title: title.trim(),
      subject: currentUser.subject || '',
      type,
      setOn,
      instructions: instructions.trim(),
      dueDate,
      criteria: cleanCriteria,
      records: {},
      createdAt: new Date().toISOString(),
    };
    const local: Assignment = { ...assignment, pendingSync: true };
    persist([local, ...records.assignments]);
    setSelectedId(local.id);
    setIsFormOpen(false);
    setTitle('');
    setInstructions('');
    setDueDate('');
    setSetOn(todayKey());
    setCriteria(starterRubric());
    flash('Assignment created. Saving…');

    const pushed = await createAssignmentOnServer(
      {
        batchId: local.batchId,
        title: local.title,
        subject: local.subject,
        type: local.type,
        setOn: local.setOn,
        instructions: local.instructions,
        dueDate: local.dueDate,
        criteria: local.criteria,
      },
      profile,
    );
    if (pushed.ok && pushed.data?.assignment) {
      const server = pushed.data.assignment;
      const next = {
        ...records,
        assignments: [
          {
            ...local,
            id: server.id,
            createdAt: server.created_at || local.createdAt,
            pendingSync: false,
          },
          ...records.assignments,
        ],
      };
      setRecords(next);
      writeTeacherRecords(currentUser.id, next);
      setSelectedId(server.id);
      setStorage('account');
      flash('Assignment created and saved to your account.');
    } else if (isOfflineOnly(pushed.code)) {
      setStorage('local');
      flash('Saved on this device. It syncs the next time the server is reachable.');
    } else {
      flash(pushed.message || 'The server rejected this assignment; your local copy is safe.', 'err');
    }
  };

  const updateRecord = async (
    assignment: Assignment,
    studentId: string,
    patch: Partial<{ status: AssignmentStatus; marks: number | null; feedback: string }>,
  ) => {
    const total = rubricTotal(assignment.criteria);
    const current = assignment.records[studentId] || { status: 'pending' as const, marks: null, feedback: '' };
    const merged = { ...current, ...patch };
    if (merged.marks !== null && merged.marks !== undefined) {
      // Clamp only a real number. An empty marks box stays `null` so the saved
      // row reads "graded, mark not recorded" instead of a bare 0 (and so a
      // rubric with no criteria cannot quietly turn every mark into 0).
      const numeric = Number(merged.marks);
      merged.marks = Number.isFinite(numeric)
        ? Math.max(0, total > 0 ? Math.min(total, numeric) : numeric)
        : null;
    }
    const next = {
      ...records,
      assignments: records.assignments.map((item) =>
        item.id === assignment.id
          ? { ...item, records: { ...item.records, [studentId]: merged } }
          : item,
      ),
    };
    setRecords(next);
    writeTeacherRecords(currentUser.id, next);

    if (assignment.pendingSync) return; // pushed with the assignment itself
    let result: Awaited<ReturnType<typeof saveAssignmentMark>>;
    try {
      result = await saveAssignmentMark(
        assignment.id,
        {
          studentId,
          status: merged.status,
          marks: merged.marks ?? null,
          feedback: merged.feedback,
        },
        profile,
      );
    } catch (err) {
      // The mark is already in the on-device copy; a throw here used to be an
      // unhandled rejection with no word to the teacher.
      setStorage('local');
      flash(
        `Mark is device par save hai, server par nahi: ${userFacingMessage(String((err as Error)?.message || err), 'next sync par koshish hogi.')}`,
        'err',
      );
      return;
    }
    if (result.ok) {
      setStorage('account');
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
    } else {
      flash(result.message || 'That mark was not accepted by the server.', 'err');
    }
  };

  /**
   * Return every submitted sheet that already carries a mark. The records are
   * merged in one go: `updateRecord` reads this render's copy, so calling it in
   * a loop would keep only the last student.
   */
  const returnAll = async (assignment: Assignment, studentIds: string[]) => {
    const nextRecords = { ...assignment.records };
    studentIds.forEach((id) => { nextRecords[id] = { ...nextRecords[id], status: 'graded' }; });
    persist(records.assignments.map((item) => (item.id === assignment.id ? { ...item, records: nextRecords } : item)));
    if (assignment.pendingSync) return flash(`${studentIds.length} returned on this device.`);
    const results = await Promise.all(
      studentIds.map((studentId) =>
        saveAssignmentMark(
          assignment.id,
          { studentId, status: 'graded', marks: nextRecords[studentId].marks ?? null, feedback: nextRecords[studentId].feedback },
          profile,
        ).catch(() => null),
      ),
    );
    const failed = results.filter((result) => !result?.ok).length;
    flash(
      failed ? `${studentIds.length - failed} returned. ${failed} saved on this device only.` : `${studentIds.length} returned to students.`,
      failed ? 'err' : 'ok',
    );
  };

  const remove = async (assignment: Assignment) => {
    persist(records.assignments.filter((item) => item.id !== assignment.id));
    if (selectedId === assignment.id) setSelectedId('');
    if (assignment.pendingSync) {
      flash('Local-only assignment deleted.');
      return;
    }
    let result: Awaited<ReturnType<typeof deleteAssignmentOnServer>>;
    try {
      result = await deleteAssignmentOnServer(assignment.id, profile);
    } catch (err) {
      setStorage('local');
      flash(
        `Device se delete ho gaya, server se nahi: ${userFacingMessage(String((err as Error)?.message || err), 'next sync par koshish hogi.')}`,
        'err',
      );
      return;
    }
    if (result.ok) {
      setStorage('account');
      flash('Assignment deleted from your account.');
    } else if (isOfflineOnly(result.code)) {
      setStorage('local');
      flash('Deleted on this device; the server copy is removed on the next sync.');
    } else {
      flash(result.message || 'The server did not delete that assignment.', 'err');
    }
  };

  if (batches.length === 0) {
    return (
      <section className="card-desk" aria-labelledby="assignments-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Coursework</p>
            <h2 id="assignments-title" className="card-title">
              Assignments
            </h2>
          </div>
        </header>
        <p className="empty-note">
          Assignments are tied to a batch. Once a batch is assigned to you, coursework can be set here.
        </p>
      </section>
    );
  }

  // ---- Derived rows ------------------------------------------------------
  // The template's row carries a status, two progress meters and a chip. Every
  // number below is counted from the marking sheet that is already saved —
  // nothing is typed in, nothing is assumed.
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'open' | 'marking' | 'returned'>('all');
  const [search, setSearch] = React.useState('');

  const rows = records.assignments.map((assignment) => {
    const batch = batches.find((item) => item.id === assignment.batchId);
    const roster = students.filter((student) => student.batchId === assignment.batchId);
    const handed = roster.filter((student) => assignment.records[student.studentId]?.status !== 'pending' && assignment.records[student.studentId]);
    const graded = roster.filter((student) => assignment.records[student.studentId]?.status === 'graded');
    const status: 'open' | 'marking' | 'returned' =
      roster.length > 0 && graded.length === roster.length
        ? 'returned'
        : handed.length > graded.length
          ? 'marking'
          : 'open';
    return {
      assignment,
      batchLabel: batch?.name || 'Batch removed',
      roster: roster.length,
      handed: handed.length,
      graded: graded.length,
      marks: rubricTotal(assignment.criteria),
      status,
    };
  });

  const counts = {
    all: rows.length,
    open: rows.filter((row) => row.status === 'open').length,
    marking: rows.filter((row) => row.status === 'marking').length,
    returned: rows.filter((row) => row.status === 'returned').length,
  };

  const q = search.trim().toLowerCase();
  const visibleRows = rows.filter((row) => {
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (!q) return true;
    return `${row.assignment.title} ${row.batchLabel} ${assignmentTypeOf(row.assignment)}`
      .toLowerCase()
      .includes(q);
  });

  // A term of assignments is a long stack of marking sheets; page it rather
  // than letting the column run past the form beside it.
  const assignPages = useClientPage(visibleRows, PAGE_SIZE.assignments, `${statusFilter}|${q}`);
  const pagedRows = assignPages.visible;

  const STATUS_PILL: Record<'open' | 'marking' | 'returned', { cls: string; label: string }> = {
    open: { cls: 'pill pill-open', label: 'Open' },
    marking: { cls: 'pill pill-marking', label: 'To mark' },
    returned: { cls: 'pill pill-returned', label: 'Returned' },
  };

  const formId = 'new-assignment';

  return (<>{isMobileViewport && <MobileShell tone="teacher">
      <MobilePageHead tone="teacher" eyebrow="Set work &amp; rubrics" title="Assignments" action={<MobileButton tone="teacher" aria-expanded={isFormOpen} onClick={()=>setIsFormOpen(!isFormOpen)}>{isFormOpen?'Close form':'+ New Assignment'}</MobileButton>} />
      <div className="grid grid-cols-3 gap-2">
        <MobileMiniStat tone="teacher" label="Open" value={counts.open} valueClass={MOBILE_TONES.teacher.accent} />
        <MobileMiniStat tone="teacher" label="To Mark" value={counts.marking} valueClass="text-amber-600 dark:text-amber-400" />
        <MobileMiniStat tone="teacher" label="Returned" value={counts.returned} valueClass="text-emerald-600 dark:text-emerald-400" />
      </div>
      {msg && <p role="status" className={`sc-text-11 rounded-xl border p-2 ${msg.kind==='ok'?'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>{msg.text}</p>}
      {isFormOpen && <MobileCard tone="teacher">
        <h2 className="text-xs font-bold">New Assignment</h2>
        <form className="mt-2.5 space-y-2" onSubmit={create} noValidate>
          <MobileInput aria-label="Title" placeholder="Title (e.g. Kinematics problem set)" maxLength={140} value={title} onChange={e=>setTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <MobileSelect aria-label="Batch" value={batchId} onChange={e=>setBatchId(e.target.value)}>{batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</MobileSelect>
            <MobileSelect aria-label="Type" value={type} onChange={e=>setType(e.target.value as AssignmentType)}>{ASSIGNMENT_TYPES.map(item=><option key={item} value={item}>{item}</option>)}</MobileSelect>
            <MobileField label="Set on"><MobileInput type="date" value={setOn} onChange={e=>setSetOn(e.target.value)} /></MobileField>
            <MobileField label="Due date"><MobileInput type="date" min={setOn||todayKey()} value={dueDate} onChange={e=>setDueDate(e.target.value)} /></MobileField>
          </div>
          <MobileTextArea aria-label="Instructions" placeholder="Instructions for students (optional)" rows={2} maxLength={1500} value={instructions} onChange={e=>setInstructions(e.target.value)} />
          <div className="space-y-1.5">
            <div className="flex items-center justify-between"><span className={`sc-text-11 font-semibold ${MOBILE_TONES.teacher.muted}`}>Rubric · {rubricTotal(criteria)} marks</span><MobileButton tone="teacher" variant="ghost" onClick={()=>setCriteria([...criteria,blankCriterion(criteria.length+1)])}>+ Criterion</MobileButton></div>
            {criteria.map((criterion,index)=><div key={criterion.id} className="flex items-center gap-1.5">
              <MobileInput aria-label={`Criterion ${index+1}`} className="min-w-0 flex-1" value={criterion.label} onChange={e=>setCriteria(criteria.map(item=>item.id===criterion.id?{...item,label:e.target.value}:item))} />
              <MobileInput aria-label={`Marks for criterion ${index+1}`} type="number" min={1} className="!w-14 shrink-0" value={criterion.maxMarks} onChange={e=>setCriteria(criteria.map(item=>item.id===criterion.id?{...item,maxMarks:Number(e.target.value)}:item))} />
              <MobileButton tone="teacher" variant="danger" className="shrink-0 !px-2" ariaLabel={`Remove criterion ${index+1}`} disabled={criteria.length===1} onClick={()=>setCriteria(criteria.filter(item=>item.id!==criterion.id))}>×</MobileButton>
            </div>)}
          </div>
          <MobileButton tone="teacher" full type="submit">Create Assignment</MobileButton>
        </form>
      </MobileCard>}
      <div className="flex items-center gap-2">
        <MobilePillStrip className="min-w-0 flex-1" items={([['all','All'],['open','Open'],['marking','To mark'],['returned','Returned']] as const).map(([id,label])=>({id,label,active:statusFilter===id}))} onSelect={id=>setStatusFilter(id as typeof statusFilter)} />
        <MobileSelect aria-label="Filter by batch" value={phoneBatch} onChange={e=>setPhoneBatch(e.target.value)} className="!w-28 shrink-0"><option value="">All Batches</option>{batches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</MobileSelect>
      </div>
      {records.assignments.length>4 && <MobileSearch aria-label="Search assignments" placeholder="Search assignments" value={search} onChange={e=>setSearch(e.target.value)} />}
      {visibleRows.filter(row=>!phoneBatch||row.assignment.batchId===phoneBatch).map(({assignment,batchLabel,roster:rosterCount,handed,marks,status})=>{
        const open = selectedId===assignment.id;
        const roster = students.filter(student=>student.batchId===assignment.batchId);
        const submitted = roster.filter(student=>assignment.records?.[student.studentId]?.status==='submitted' && assignment.records[student.studentId].marks!==null);
        return (
          <MobileCard key={assignment.id} tone="teacher" className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><h2 className="text-sm font-bold">{assignment.title}</h2><p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{batchLabel} · {assignmentTypeOf(assignment)} · Due {assignment.dueDate?dayLabel(assignment.dueDate):'—'} · Max {marks} marks</p></div>
              <span className={`shrink-0 rounded-lg px-2 py-0.5 sc-text-10 font-semibold ${status==='returned'?'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400':'bg-amber-500/20 text-amber-700 dark:text-amber-300'}`}>{STATUS_PILL[status].label}</span>
            </div>
            <div className="space-y-1"><div className="flex items-center justify-between sc-text-10"><span className={MOBILE_TONES.teacher.muted}>Submissions</span><span className="font-bold">{handed}/{rosterCount}{rosterCount?` (${Math.round((handed/rosterCount)*100)}%)`:''}</span></div><MobileBar percent={rosterCount?(handed/rosterCount)*100:0} /></div>
            <div className="flex gap-1.5">
              <MobileButton tone="teacher" variant="ghost" className="flex-1" aria-expanded={open} onClick={()=>setSelectedId(open?'':assignment.id)}>{open?'Close Sheet ▲':`Grade Submissions (${handed}) ▼`}</MobileButton>
              <MobileButton tone="teacher" className="flex-1" disabled={!submitted.length} title={submitted.length?undefined:'Enter marks for a submitted student first'} onClick={()=>void returnAll(assignment,submitted.map(student=>student.studentId))}>Return All{submitted.length?` (${submitted.length})`:''}</MobileButton>
              <MobileButton tone="teacher" variant="danger" className="shrink-0" ariaLabel={confirmDel===assignment.id?`Confirm delete ${assignment.title}`:`Delete ${assignment.title}`} onClick={()=>{if(confirmDel===assignment.id){setConfirmDel('');void remove(assignment);}else setConfirmDel(assignment.id);}}>{confirmDel===assignment.id?'Sure?':'Del'}</MobileButton>
            </div>
            {open && <div className={`space-y-2 border-t pt-2.5 ${MOBILE_TONES.teacher.hairline}`}>
              {assignment.instructions && <p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{assignment.instructions}</p>}
              {roster.length ? roster.map(student=>{
                const record = assignment.records?.[student.studentId] || { status:'pending' as const, marks:null, feedback:'' };
                const work = submissions[`${assignment.id}:${student.studentId}`];
                return (
                  <div key={student.studentId} className={`space-y-1.5 p-2.5 ${MOBILE_TONES.teacher.cardSoft}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold">{student.studentName}</span>
                      <span className={`sc-text-10 shrink-0 font-semibold ${record.status==='graded'?'text-emerald-600 dark:text-emerald-400':record.status==='submitted'?'text-amber-700 dark:text-amber-300':MOBILE_TONES.teacher.muted}`}>{record.status==='graded'?'Graded':record.status==='submitted'?'Submitted':'Pending'}</span>
                    </div>
                    {work && <div className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{work.note && <p>{work.note}</p>}{work.filePath && <MobileTap onClick={()=>void openSubmissionFile(work.filePath)} className={`font-semibold ${MOBILE_TONES.teacher.accent}`}>{work.fileName || 'Open file'} →</MobileTap>}</div>}
                    <div className="flex items-center gap-1.5">
                      <MobileInput key={`${student.studentId}:${record.marks ?? ''}`} aria-label={`Marks for ${student.studentName}`} placeholder={`/${marks}`} type="number" defaultValue={record.marks ?? ''} onBlur={e=>{const value=e.target.value===''?null:Number(e.target.value);if(value!==record.marks)void updateRecord(assignment, student.studentId, { marks:value });}} className="!w-20" />
                      <MobileButton tone="teacher" variant={record.status==='graded'?'solid':'soft'} onClick={()=>void updateRecord(assignment, student.studentId, { status:'graded' })}>Grade</MobileButton>
                      <MobileButton tone="teacher" variant="ghost" onClick={()=>void updateRecord(assignment, student.studentId, { status:'submitted' })}>Submitted</MobileButton>
                    </div>
                    <MobileInput aria-label={`Feedback for ${student.studentName}`} placeholder="Feedback" defaultValue={record.feedback} onBlur={e=>{if(e.target.value!==record.feedback)void updateRecord(assignment, student.studentId, { feedback: e.target.value });}} />
                  </div>
                );
              }) : <p className={`sc-text-11 text-center ${MOBILE_TONES.teacher.muted}`}>No students in this batch.</p>}
            </div>}
          </MobileCard>
        );
      })}
      {!visibleRows.some(row=>!phoneBatch||row.assignment.batchId===phoneBatch) && <MobileCard tone="teacher"><p className={`text-center sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{records.assignments.length?'No assignments match this filter.':'No assignment yet. Tap “+ New Assignment” to set the first one.'}</p></MobileCard>}
    </MobileShell>}<DesktopShell className="h-full"><div className="row g-4 align-items-start">
      <div className="col-xl-7">
        <section className="card-desk" aria-labelledby="assignments-title">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">All classes</p>
              <h2 id="assignments-title" className="card-title">
                Set work
              </h2>
            </div>
          </header>

          {/* Toolbar — the template's segmented status filter plus a search.
              Counts are the real rows, so an empty filter cannot claim work. */}
          <div className="toolbar toolbar-inset">
            <div className="seg seg-sm" role="group" aria-label="Filter by status">
              {(
                [
                  ['all', 'All', counts.all],
                  ['open', 'Open', counts.open],
                  ['marking', 'To mark', counts.marking],
                  ['returned', 'Returned', counts.returned],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  className="seg-btn"
                  aria-pressed={statusFilter === id}
                  onClick={() => setStatusFilter(id)}
                >
                  {label} <span className="gb-tab-count">{count}</span>
                </button>
              ))}
            </div>
            <div className="toolbar-field toolbar-grow">
              <label className="visually-hidden" htmlFor="assign-search">
                Search assignments
              </label>
              <input
                id="assign-search"
                type="search"
                className="form-control form-control-sm"
                placeholder="Search by class, title or type"
                autoComplete="off"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {records.assignments.length === 0 ? (
            <p className="empty-note">
              No assignment yet. Create one on the right; it appears here with its marking sheet.
            </p>
          ) : visibleRows.length === 0 ? (
            <p className="empty-note">No assignments match. Try another filter.</p>
          ) : (
            <ul className="assign-list">
              {pagedRows.map(({ assignment, batchLabel, roster, handed, graded, marks, status }) => (
                <li key={assignment.id} className="assign-item">
                  <div className="assign-main">
                    <p className="assign-kicker">
                      <span className="chip chip-chem">
                        <span className="chip-dot" aria-hidden="true" />
                        {batchLabel}
                      </span>
                      <span className={`gb-type ${assignmentTypeClass(assignmentTypeOf(assignment))}`}>
                        {assignmentTypeOf(assignment)}
                      </span>
                    </p>
                    <h3 className="assign-title">
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => setSelectedId(selectedId === assignment.id ? '' : assignment.id)}
                        aria-expanded={selectedId === assignment.id}
                      >
                        {assignment.title}
                      </button>
                    </h3>
                    <p className="assign-meta">
                      {/* createdAt is an instant: slicing it takes the UTC day, so an assignment
                          set at 03:00 IST showed "Set" the previous day. */}
                      <span>Set {dayLabel(assignment.setOn || dateInAppZoneFromIso(assignment.createdAt))}</span>
                      <span>Due {assignment.dueDate ? dayLabel(assignment.dueDate) : '—'}</span>
                      <span>{marks} marks</span>
                      <span>
                        {assignment.criteria.length} criteri{assignment.criteria.length === 1 ? 'on' : 'a'}
                      </span>
                    </p>
                  </div>

                  <div className="assign-progress">
                    <p>
                      <span>Handed in</span>
                      <strong>
                        {handed}/{roster}
                      </strong>
                    </p>
                    <div
                      className="meter"
                      role="img"
                      aria-label={`${handed} of ${roster} handed in`}
                    >
                      <span style={{ width: `${roster ? Math.round((handed / roster) * 100) : 0}%` }} />
                    </div>
                    <p>
                      <span>Marked</span>
                      <strong>
                        {graded}/{handed}
                      </strong>
                    </p>
                    <div
                      className="meter meter-accent"
                      role="img"
                      aria-label={`${graded} of ${handed} marked`}
                    >
                      <span style={{ width: `${handed ? Math.round((graded / handed) * 100) : 0}%` }} />
                    </div>
                  </div>

                  <span className={STATUS_PILL[status].cls}>{STATUS_PILL[status].label}</span>
                </li>
              ))}
            </ul>
          )}
          {visibleRows.length > 0 ? <TeacherPager p={assignPages} label="assignments" /> : null}
        </section>
      </div>

      <div className="col-xl-5">
        <section className="card-desk card-form" id={formId} aria-labelledby="new-assignment-title">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">New task</p>
              <h2 id="new-assignment-title" className="card-title">
                Create assignment
              </h2>
            </div>
          </header>

          {msg && (
            <p role={msg.kind === 'err' ? 'alert' : 'status'} className={`gb-bank-msg${msg.kind === 'err' ? ' is-red' : ''}`}>
              {msg.text}
            </p>
          )}

          <form className="desk-form" onSubmit={create} noValidate>
            <div className="mb-3">
              <label className="form-label" htmlFor="asg-title">
                Title
              </label>
              <input
                id="asg-title"
                className="form-control"
                value={title}
                maxLength={140}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Kinematics problem set"
              />
            </div>

            <div className="row g-3 mb-3">
              <div className="col-sm-7">
                <label className="form-label" htmlFor="asg-batch">
                  Class
                </label>
                <select
                  id="asg-batch"
                  className="form-select"
                  value={batchId}
                  onChange={(event) => setBatchId(event.target.value)}
                >
                  {batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-sm-5">
                <label className="form-label" htmlFor="asg-type">
                  Type
                </label>
                <select
                  id="asg-type"
                  className="form-select"
                  value={type}
                  onChange={(event) => setType(event.target.value as AssignmentType)}
                >
                  {ASSIGNMENT_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="row g-3 mb-3">
              <div className="col-sm-6">
                <label className="form-label" htmlFor="asg-set">
                  Set on
                </label>
                <input
                  id="asg-set"
                  type="date"
                  className="form-control"
                  value={setOn}
                  onChange={(event) => setSetOn(event.target.value)}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label" htmlFor="asg-due">
                  Due
                </label>
                <input
                  id="asg-due"
                  type="date"
                  className="form-control"
                  min={setOn || todayKey()}
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label" htmlFor="asg-instructions">
                Instructions for students <span className="optional">optional</span>
              </label>
              <textarea
                id="asg-instructions"
                className="form-control"
                rows={3}
                maxLength={1500}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="What to hand in, word limits, safety notes"
              />
            </div>

            <fieldset className="rubric">
              <legend className="rubric-legend">
                Rubric{' '}
                <span className="rubric-total" aria-live="polite">
                  <strong>{rubricTotal(criteria)}</strong> points in total
                </span>
              </legend>
              <div className="rubric-bar" aria-hidden="true">
                {criteria.map((criterion) => (
                  <span
                    key={criterion.id}
                    style={{ flexGrow: Math.max(0, Number(criterion.maxMarks) || 0) }}
                  />
                ))}
              </div>
              <ol className="rubric-list">
                {criteria.map((criterion, index) => (
                  <li className="rubric-row" key={criterion.id}>
                    <span className="rubric-num" aria-hidden="true">
                      {index + 1}
                    </span>
                    <div className="rubric-field rubric-name">
                      <label className="visually-hidden" htmlFor={`crit-name-${criterion.id}`}>
                        Criterion {index + 1}
                      </label>
                      <input
                        id={`crit-name-${criterion.id}`}
                        className="form-control"
                        value={criterion.label}
                        maxLength={80}
                        onChange={(event) =>
                          setCriteria((prev) =>
                            prev.map((item) =>
                              item.id === criterion.id ? { ...item, label: event.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="rubric-field rubric-points">
                      <label className="visually-hidden" htmlFor={`crit-pts-${criterion.id}`}>
                        Criterion {index + 1} maximum marks
                      </label>
                      <input
                        id={`crit-pts-${criterion.id}`}
                        className="form-control"
                        type="number"
                        min={0}
                        max={100}
                        inputMode="numeric"
                        value={criterion.maxMarks}
                        onChange={(event) =>
                          setCriteria((prev) =>
                            prev.map((item) =>
                              item.id === criterion.id
                                ? { ...item, maxMarks: Number(event.target.value) }
                                : item,
                            ),
                          )
                        }
                      />
                      <span className="rubric-unit" aria-hidden="true">
                        pts
                      </span>
                    </div>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm rubric-remove"
                      aria-label={`Remove criterion ${index + 1}`}
                      onClick={() =>
                        setCriteria((prev) =>
                          prev.length === 1 ? prev : prev.filter((item) => item.id !== criterion.id),
                        )
                      }
                      disabled={criteria.length === 1}
                    >
                      <Trash2 className="ic" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => setCriteria((prev) => [...prev, blankCriterion(prev.length + 1)])}
              >
                <Plus className="ic" aria-hidden="true" />
                Add criterion
              </button>
            </fieldset>

            <div className="form-check mt-3">
              <input className="form-check-input" type="checkbox" id="asg-show-rubric" defaultChecked />
              <label className="form-check-label" htmlFor="asg-show-rubric">
                Show the rubric to students with the task
              </label>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setTitle('');
                  setDueDate('');
                  setInstructions('');
                }}
              >
                <X className="ic" aria-hidden="true" />
                Clear
              </button>
              <button type="submit" className="btn btn-primary">
                <ClipboardList className="ic" aria-hidden="true" />
                Create assignment
              </button>
            </div>
          </form>
        </section>
      </div>

      {selected && (
        <div className="col-12">
          <section className="card-desk" aria-labelledby="asg-mark-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">{selectedBatch?.name || 'Batch'} · marking sheet</p>
                <h2 id="asg-mark-title" className="card-title">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-danger-text"
                onClick={() => remove(selected)}
                title="Delete this assignment"
              >
                <Trash2 className="ic" aria-hidden="true" />
                Delete
              </button>
            </header>

            {selected.instructions && <p className="gb-bank-lede">{selected.instructions}</p>}

            <ul className="gb-rubric-facts">
              {selected.criteria.map((criterion) => (
                <li key={criterion.id}>
                  <span>{criterion.label}</span>
                  <span>{criterion.maxMarks}</span>
                </li>
              ))}
            </ul>

            {/* Handed-in count, from the submission rows — not from the marking
                sheet. A teacher who has not marked anything still needs to see
                who has already turned the work in. */}
            <p className="gb-submission-summary">
              <Paperclip className="ic" aria-hidden="true" />
              {selectedHanded} of {selectedRoster.length} student
              {selectedRoster.length === 1 ? '' : 's'} submitted
              {selectedHanded === 0 ? ' — nothing handed in yet' : ''}
            </p>

            <div className="table-responsive overflow-x-auto">
              <table className="table gb-grade-table align-middle">
                <caption className="visually-hidden">
                  Marking sheet: status, marks and feedback for every student on the batch
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Work</th>
                    <th scope="col">Status</th>
                    <th scope="col">Marks</th>
                    <th scope="col">Feedback</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRoster.map((student) => {
                    const row = selected.records[student.studentId] || {
                      status: 'pending' as const,
                      marks: null,
                      feedback: '',
                    };
                    return (
                      <tr key={student.studentId}>
                        <th scope="row" className="gb-grade-student">
                          <span className="avatar av-0" aria-hidden="true">
                            {teacherInitials(student.studentName)}
                          </span>
                          <span className="gb-grade-name">{student.studentName}</span>
                        </th>
                        <td>
                          {(() => {
                            const handed = submissions[`${selected.id}:${student.studentId}`];
                            if (!handed) return <span className="muted">—</span>;
                            return (
                              <span className="gb-submission">
                                {handed.filePath ? (
                                  <button
                                    type="button"
                                    className="btn btn-quiet btn-sm"
                                    onClick={() => void openSubmissionFile(handed.filePath)}
                                  >
                                    <Paperclip className="ic" aria-hidden="true" />
                                    {handed.fileName || 'File'}
                                  </button>
                                ) : (
                                  <span className="chip chip-quiet">Note only</span>
                                )}
                                <span className="cell-sub">
                                  {handed.submittedAt ? formatAppDate(handed.submittedAt, '') : ''}
                                  {handed.note ? `${handed.submittedAt ? ' · ' : ''}${handed.note}` : ''}
                                </span>
                              </span>
                            );
                          })()}
                        </td>
                        <td>
                          <select
                            className="form-select form-select-sm"
                            value={row.status}
                            aria-label={`${student.studentName} submission status`}
                            onChange={(event) =>
                              updateRecord(selected, student.studentId, {
                                status: event.target.value as AssignmentStatus,
                                // Switching to Graded used to write a 0 immediately —
                                // the student saw "0/5" (or 0/0 on a paper with no
                                // rubric) before the teacher had typed anything, and
                                // that 0 was pushed to their account. An empty box
                                // stays empty until a mark is entered.
                                marks: event.target.value === 'graded' ? row.marks ?? null : null,
                              })
                            }
                          >
                            <option value="pending">Not submitted</option>
                            <option value="submitted">Submitted</option>
                            <option value="graded">Graded</option>
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            className="form-control form-control-sm gb-rubric-marks"
                            min={0}
                            max={rubricTotal(selected.criteria)}
                            value={row.marks ?? ''}
                            aria-label={`${student.studentName} marks`}
                            disabled={row.status !== 'graded'}
                            onChange={(event) =>
                              updateRecord(selected, student.studentId, {
                                marks: event.target.value === '' ? null : Number(event.target.value),
                              })
                            }
                          />
                        </td>
                        <td>
                          <input
                            className="form-control form-control-sm"
                            value={row.feedback}
                            maxLength={240}
                            aria-label={`${student.studentName} feedback`}
                            placeholder="Optional"
                            onChange={(event) =>
                              updateRecord(selected, student.studentId, { feedback: event.target.value })
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedRoster.length === 0 && (
              <p className="empty-note">This batch has no enrolled students, so there is nothing to mark.</p>
            )}

            <p className="card-foot-note">
              <Save className="ic" aria-hidden="true" />
              Every change saves immediately and is pushed to your account. Marks are capped at the
              rubric total ({rubricTotal(selected.criteria)}).
            </p>
          </section>
        </div>
      )}
    </div></DesktopShell></>);
};

export default TeacherAssignments;
