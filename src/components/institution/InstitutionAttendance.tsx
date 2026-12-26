import React, { useMemo, useState } from 'react';
import { saveCsv, toCsv } from '../../lib/csv';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileSelect, MobileRowCard, MobileKpiGrid, MobileKpi, MOBILE_TONES, MobileColumns, MobileInput } from '../mobile/MobileLayout';
import { ClipboardCheck, Eye, Users } from 'lucide-react';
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

const DAY_LABEL = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dayLabel = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return `${DAY_LABEL[date.getDay()]} ${date.getDate()} ${date.toLocaleString('en-GB', { month: 'short' })}`;
};

/**
 * The register, read by the office.
 *
 * Read-only on purpose. The teacher who takes the class is the one who marks
 * it — an office that can silently change a child's attendance is a different
 * product, and a worse one. This screen answers the questions the office
 * actually has: who was in today, who keeps missing, and did every batch get
 * marked at all.
 *
 * It is laid out as the Registrar pack's Attendance screen: four coloured count
 * tiles over the register, then one row per child with the template's
 * Present / Absent / Late segmented control. The control is DISABLED rather
 * than absent — the office reads the same marks the teacher set, and hiding
 * them made the screen look like a different product from the template the
 * user asked to match.
 */
const InstitutionAttendance: React.FC = () => {
  const { institution, setCurrentView } = useApp();
  const classroom = useCampusClassroom();
  const batches = institution.batches || [];

  const [batchId, setBatchId] = useState(() => String(batches[0]?.id || ''));
  const [date, setDate] = useState(todayIso());
  const isMobileViewport = useIsMobileViewport();
  const t = MOBILE_TONES.institution;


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

  const unmarked = Math.max(0, roster.length - summary.total);
  const weekPeak = Math.max(1, ...week.map((day) => day.present + day.late + day.absent));

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <MobileCard className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <MobileSelect aria-label="Select batch" className="w-full font-bold" value={batchId} onChange={e=>setBatchId(e.target.value)}>{batches.map(batch=><option key={batch.id} value={String(batch.id)}>{batch.name}</option>)}</MobileSelect>
          <MobileInput type="date" aria-label="Attendance date" value={date} onChange={e=>setDate(e.target.value)} />
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {([['Present', summary.present, 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'],['Absent', summary.absent, 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'],['Late', summary.late, 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400']] as [string,number,string][]).map(([label,value,look])=>(
            <div key={label} className={`rounded-xl border py-1.5 ${look}`}><div className="text-xs font-bold">{value}{label==='Present'&&summary.total?` (${Math.round(value/summary.total*100)}%)`:''}</div><div className={`sc-text-10 ${t.muted}`}>{label}</div></div>
          ))}
        </div>
        <div className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${t.accentSoft}`}>
          <p className="sc-text-11"><strong>View-Only Register</strong> <span className={t.muted}>· Attendance is marked by batch faculty{unmarked?` · ${unmarked} unmarked`:''}</span></p>
          <MobileButton variant="ghost" className="shrink-0" disabled={!roster.length} onClick={()=>saveCsv(`register-${date}.csv`, toCsv(['Date','Batch','Student','School-Connect ID','Status'], roster.map(row=>[date, activeBatch?.name||'', row.name, row.studentId, statusFor(row.studentId)||'Not marked'])))}>CSV ↗</MobileButton>
        </div>
        <div className={`p-2.5 ${t.cardSoft}`}>
          <div className={`mb-2 flex justify-between sc-text-10 font-bold ${t.muted}`}><span className="uppercase">7-day batch attendance trend</span>{week.length>0&&<span className="text-emerald-700 dark:text-emerald-400">Avg {Math.round(week.reduce((sum,day)=>sum+(day.present+day.late),0)/Math.max(1,week.reduce((sum,day)=>sum+day.present+day.late+day.absent,0))*100)}%</span>}</div>
          {week.length ? <MobileColumns label="Attendance on recent register days" items={[...week].reverse().map(day=>{const total=day.present+day.late+day.absent;const pct=total?Math.round((day.present+day.late)/total*100):null;return {id:day.date,label:dayLabel(day.date).split(' ').slice(0,2).join(' '),value:pct===null?'—':`${pct}%`,percent:pct,color:'bg-[#0e5e61] dark:bg-[#5cc2ba]'};})} /> : <p className={`sc-text-11 ${t.muted}`}>This batch has no register entries.</p>}
        </div>
      </MobileCard>
      {followUp.length>0 && <MobileCard className="space-y-1.5"><h2 className="text-xs font-bold">Needs follow-up</h2>{followUp.slice(0,5).map(row=><p key={row.studentId} className="flex justify-between gap-2 sc-text-11"><span className="truncate">{roster.find(item=>item.studentId.toUpperCase()===row.studentId.toUpperCase())?.name||row.studentId}</span><strong className="shrink-0 text-rose-600 dark:text-rose-400">{row.absences} absences</strong></p>)}</MobileCard>}
      <div className="space-y-2">
        {pagedRoster.map(student=>{const status=statusFor(student.studentId);return (
          <MobileCard key={student.studentId} className="flex items-center justify-between gap-2 !p-3">
            <div className="min-w-0"><h2 className="truncate text-xs font-bold">{student.name||student.studentId}</h2><p className={`font-mono sc-text-10 ${t.muted}`}>{student.studentId}</p></div>
            <span className={`shrink-0 rounded-lg px-2.5 py-1 sc-text-11 font-bold ${status==='present'?'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400':status==='absent'?'bg-rose-500/15 text-rose-700 dark:text-rose-400':status==='late'?'bg-amber-500/15 text-amber-700 dark:text-amber-400':t.muted}`}>{status==='present'?'Present':status==='absent'?'Absent':status==='late'?'Late':'—'}</span>
          </MobileCard>);})}
        {!roster.length && <MobileCard><p className={`text-center text-xs ${t.muted}`}>No students in this batch.</p></MobileCard>}
      </div>
      <ClientPager p={rosterPages} label="students" />
    </MobileShell>}<DesktopShell className="h-full">
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · Academics"
        title="Attendance"
        sub="What the faculty recorded, read back to the office. The register itself is written by the teacher who took the class."
      />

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
        <div className="inst-split" style={{ alignItems: 'start' }}>
          <Panel
            title={`Register · ${activeBatch?.name || 'Batch'} · ${dayLabel(date)}`}
            id="inst-att-register-title"
            sub={
              summary.total
                ? `${summary.present} present, ${summary.late} late, ${summary.absent} absent of ${summary.total} marked`
                : 'No register for this day'
            }
            flush
            tools={
              <span className="roll-hint">
                <Eye size={16} aria-hidden="true" />
                Read-only
              </span>
            }
          >
            <div className="roll-controls">
              <div className="filter-field">
                <label className="form-label" htmlFor="att-batch">
                  Class
                </label>
                <select
                  id="att-batch"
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
              <div className="filter-field">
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
            </div>

            <div className="roll-summary">
              <ul className="roll-counts">
                <li className="is-p">
                  <span className="rc-label">Present</span>
                  <span className="rc-value">{summary.present}</span>
                </li>
                <li className="is-l">
                  <span className="rc-label">Late</span>
                  <span className="rc-value">{summary.late}</span>
                </li>
                <li className="is-a">
                  <span className="rc-label">Absent</span>
                  <span className="rc-value">{summary.absent}</span>
                </li>
                <li>
                  <span className="rc-label">Unmarked</span>
                  <span className="rc-value">{unmarked}</span>
                </li>
              </ul>
              <p className="roll-rate">
                {summary.total ? (
                  <>
                    <strong>{Math.round(((summary.present + summary.late) / summary.total) * 100)}%</strong> of this
                    class was in school · late arrivals counted as present
                  </>
                ) : (
                  <>This class has not been marked for {dayLabel(date)}.</>
                )}
              </p>
            </div>

            {classroom.loading ? (
              <div style={{ padding: 16 }}>
                <LoadingRows rows={5} />
              </div>
            ) : roster.length === 0 ? (
              <div style={{ padding: 16 }}>
                <EmptyState
                  icon={ClipboardCheck}
                  title="No students in this batch"
                  text="Enrol students into the batch and their names appear here on the day the faculty marks them."
                />
              </div>
            ) : (
              <ul className="roll-list">
                {pagedRoster.map((row, index) => {
                  const status = statusFor(row.studentId);
                  const key = row.studentId.toUpperCase();
                  return (
                    <li
                      key={`${row.studentId}-${row.batchId}`}
                      className={`roll-row${status ? ` is-${status[0].toUpperCase()}` : ' is-unmarked'}`}
                    >
                      <span className="roll-no">{rosterPages.page * rosterPages.pageSize + index + 1}</span>
                      <span className="person">
                        <RosterAvatar name={row.name} src={row.avatar} />
                        <span>
                          <span className="person-name">{row.name}</span>
                          <span className="person-meta">
                            {row.studentId} · {row.attendancePct === null ? 'no record' : `${row.attendancePct}% term`}
                          </span>
                        </span>
                      </span>
                      <fieldset className="seg-att" disabled aria-label={`${row.name}: attendance on ${dayLabel(date)}`}>
                        {(
                          [
                            ['present', 'P', 'Present'],
                            ['absent', 'A', 'Absent'],
                            ['late', 'L', 'Late'],
                          ] as const
                        ).map(([value, code, label]) => (
                          <React.Fragment key={value}>
                            <input
                              className="seg-input"
                              type="radio"
                              id={`att-${key}-${code}`}
                              name={`att-${key}`}
                              checked={status === value}
                              readOnly
                            />
                            <label className={`seg-opt seg-${code}`} htmlFor={`att-${key}-${code}`}>
                              {label}
                            </label>
                          </React.Fragment>
                        ))}
                      </fieldset>
                    </li>
                  );
                })}
              </ul>
            )}
            {roster.length > 0 ? <ClientPager p={rosterPages} label="students" /> : null}
          </Panel>

          <div className="inst-stack">
            <Panel title="This class" id="inst-att-class-title">
              <ul className="detail-list" style={{ padding: 0 }}>
                <li>
                  <span className="cell-sub">Homeroom teacher</span>
                  <strong>{activeBatch?.teacherName || 'Unassigned'}</strong>
                </li>
                <li>
                  <span className="cell-sub">Batch</span>
                  <strong>{activeBatch?.name || '—'}</strong>
                </li>
                <li>
                  <span className="cell-sub">On roll</span>
                  <strong>{roster.length} students</strong>
                </li>
                <li>
                  <span className="cell-sub">Schedule</span>
                  <strong>{activeBatch?.schedule || '—'}</strong>
                </li>
              </ul>
            </Panel>

            <Panel title="This week" id="inst-att-week-title" sub="Share of the class in school each day">
              {week.length === 0 ? (
                <EmptyState icon={ClipboardCheck} title="Nothing marked yet" text="This batch has no register entries." />
              ) : (
                <ul className="week-bars">
                  {[...week].reverse().map((day) => {
                    const total = day.present + day.late + day.absent;
                    const share = total ? Math.round(((day.present + day.late) / total) * 100) : 0;
                    return (
                      <li key={day.date} className={day.date === date ? 'is-current' : undefined}>
                        <span className="wk-value">{total ? `${share}%` : '—'}</span>
                        <span className="wk-bar">
                          <span style={{ height: `${Math.max(4, Math.round((total / weekPeak) * 100))}%` }} />
                        </span>
                        <span className="wk-day">{DAY_LABEL[new Date(`${day.date}T00:00:00`).getDay()]}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel title="Needs follow-up" id="inst-att-follow-title" sub="Three or more absences this term">
              {followUp.length === 0 ? (
                <EmptyState icon={ClipboardCheck} title="Nobody flagged" text="No student in this batch has three absences." />
              ) : (
                <ul className="follow-list">
                  {followUp.map((row) => {
                    const student = roster.find((entry) => entry.studentId.toUpperCase() === row.studentId.toUpperCase());
                    return (
                      <li key={row.studentId}>
                        <span className="person">
                          <RosterAvatar name={student?.name || row.studentId} src={student?.avatar} size={28} />
                          <span>
                            <span className="person-name">{student?.name || row.studentId}</span>
                            <span className="person-meta">{row.absences} absences this term</span>
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel title="Batches marked" id="inst-att-coverage-title" sub="Did every batch get a register?">
              <ul className="stack" style={{ display: 'grid', gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
                {batches.map((batch) => {
                  const scoped = classroom.records.filter(
                    (record) => String(record.batchId) === String(batch.id) && record.classDate === date,
                  );
                  return (
                    <li key={batch.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <span>{batchNames.get(String(batch.id))}</span>
                      {scoped.length ? (
                        <span className="status status-success">{scoped.length} marked</span>
                      ) : (
                        <span className="status status-neutral">not marked</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>

            <p className="cell-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={14} aria-hidden="true" />
              The register is written by the teacher who took the class.
            </p>
          </div>
        </div>
      )}
    </div>
  </DesktopShell></>);
};

export default InstitutionAttendance;
