import React from 'react';
import { csvCell } from '../../lib/csv';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePageHead, MobileInput, MobileSelect, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import { ChevronDown, Download, GraduationCap } from 'lucide-react';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../types';
import { teacherInitials } from './TeacherPortalShell';

/**
 * Gradebook — the template's marks grid, fed only by real submitted attempts.
 *
 * The screen follows `gradebook.html` line for line: a `toolbar` of controls,
 * a five-cell `gb-summary` strip, the `gb-frame > gb-scroll > gb-table` grid
 * (sticky student column, typed column headers, colour-scaled cells, sticky
 * average) and the `gb-under` legend. Those classes already live in
 * `teacherPortal.css`; before this rewrite the JSX rendered a Bootstrap
 * `.table` instead, which is why the page never looked like the reference.
 *
 * Honesty rules kept from the previous version:
 *   • a cell exists only when that student actually submitted that test —
 *     a missing attempt is a dash, never a zero;
 *   • every average is the mean of the marks shown in that row/column;
 *   • nothing is hand-entered, so the grid is readonly (`is-readonly`).
 */

interface TeacherGradebookProps {
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  attempts: TestAttempt[];
}

interface Cell {
  percent: number | null;
  attempt: TestAttempt | null;
}

type Tone = 'test' | 'practical' | 'quiz' | 'essay';
type Band = 's1' | 's2' | 's3' | 's4' | 's5' | 'sx';

/** The template's four header tones, keyed by the test types we actually have. */
const COLUMN_TONE: Record<string, Tone> = {
  'Full Mock': 'test',
  'Institution Assessment': 'test',
  'Chapter Test': 'practical',
  'Part Test': 'practical',
  'Topic Test': 'quiz',
  'AI Booster': 'quiz',
  'PYQ Paper': 'essay',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "4 Sep", the way the template labels a column. */
const dayLabel = (iso: string | null): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
};

const pct = (attempt: TestAttempt): number | null => {
  if (typeof attempt.accuracy === 'number' && Number.isFinite(attempt.accuracy)) {
    return Math.round(attempt.accuracy);
  }
  if (attempt.maxScore > 0) {
    return Math.round((attempt.score / attempt.maxScore) * 100);
  }
  return null;
};

/** The template's five colour bands, plus the neutral "not submitted" cell. */
const band = (percent: number | null): Band => {
  if (percent === null) return 'sx';
  if (percent >= 85) return 's5';
  if (percent >= 70) return 's4';
  if (percent >= 55) return 's3';
  if (percent >= 40) return 's2';
  return 's1';
};

// Shared formula-safe cell; null renders as an empty cell.
const csvCellOf = (value: string | number | null) => csvCell(value === null ? '' : value);

interface Column {
  id: string;
  title: string;
  testType: Test['testType'];
  tone: Tone;
  meta: string;
  maxScore: number | null;
  /** studentId → that student's submitted attempt on this test. */
  attempts: Map<string, TestAttempt>;
}

const TeacherGradebook: React.FC<TeacherGradebookProps> = ({
  batches,
  students,
  tests,
  attempts,
}) => {
  const [batchId, setBatchId] = React.useState('');
  const [msg, setMsg] = React.useState<string | null>(null);
  /** Single dismiss timer for `msg`. */
  const msgTimer = React.useRef<number | null>(null);
  const [query, setQuery] = React.useState('');
  const [show, setShow] = React.useState<'all' | 'missing' | 'low'>('all');
  const [display, setDisplay] = React.useState<'marks' | 'pct'>('pct');
  const [colour, setColour] = React.useState(true);
  const isMobileViewport = useIsMobileViewport();
  const [sort, setSort] = React.useState<{ key: 'name' | 'avg'; dir: 'asc' | 'desc' }>({
    key: 'name',
    dir: 'asc',
  });

  const batch = batches.find((item) => item.id === batchId) || batches[0];
  const roster = React.useMemo(
    () =>
      batch
        ? students
            .filter((student) => student.batchId === batch.id)
            .sort((a, b) => a.studentName.localeCompare(b.studentName))
        : [],
    [batch, students],
  );

  /** Attempts by this roster, keyed by student id. */
  const rosterAttempts = React.useMemo(() => {
    const ids = new Set(roster.map((student) => student.studentId));
    const map = new Map<string, TestAttempt[]>();
    for (const attempt of attempts) {
      const studentId = attempt.userSchoolConnectId;
      if (!studentId || !ids.has(studentId)) continue;
      const list = map.get(studentId) || [];
      list.push(attempt);
      map.set(studentId, list);
    }
    return map;
  }, [attempts, roster]);

  /** Columns are the teacher's tests that actually received a batch attempt. */
  const columns = React.useMemo<Column[]>(() => {
    const byTest = new Map<string, Map<string, TestAttempt>>();
    rosterAttempts.forEach((list, studentId) => {
      for (const attempt of list) {
        const bucket = byTest.get(attempt.testId) || new Map<string, TestAttempt>();
        // Re-attempts: keep the LATEST paper, not the first one seen. The
        // column header already prints the newest `completedAt`, so keeping the
        // first attempt showed a student's old score under the new date (and
        // dragged the row/class average with it).
        const prev = bucket.get(studentId);
        const stamp = String(attempt.completedAt || '');
        if (!prev || stamp >= String(prev.completedAt || '')) bucket.set(studentId, attempt);
        byTest.set(attempt.testId, bucket);
      }
    });
    return tests
      .filter((test) => byTest.has(test.id))
      .map((test) => {
        const bucket = byTest.get(test.id)!;
        const rows = Array.from(bucket.values());
        const latest = rows
          .map((row) => String(row.completedAt || ''))
          .filter(Boolean)
          .sort()
          .pop();
        const maxScore =
          rows.map((row) => row.maxScore).find((value) => Number.isFinite(value) && value > 0) ||
          (Number.isFinite(test.totalMarks) && test.totalMarks > 0 ? test.totalMarks : null);
        const meta = [dayLabel(latest || null), maxScore ? `/${maxScore}` : '']
          .filter(Boolean)
          .join(' · ');
        return {
          id: test.id,
          title: test.title,
          testType: test.testType,
          tone: COLUMN_TONE[test.testType] || 'test',
          meta: meta || '—',
          maxScore,
          attempts: bucket,
        };
      });
  }, [rosterAttempts, tests]);

  const cellFor = (studentId: string, column: Column): Cell => {
    const attempt = column.attempts.get(studentId) || null;
    return { attempt, percent: attempt ? pct(attempt) : null };
  };

  const rowAverage = (studentId: string): number | null => {
    const values = columns
      .map((column) => cellFor(studentId, column).percent)
      .filter((value): value is number => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  };

  const columnAverage = (column: Column): number | null => {
    const values = roster
      .map((student) => cellFor(student.studentId, column).percent)
      .filter((value): value is number => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  };

  const classAverage = (): number | null => {
    const values = roster
      .map((student) => rowAverage(student.studentId))
      .filter((value): value is number => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  };

  /* ── Summary facts ─────────────────────────────────────────────────────── */
  const ranked = roster
    .map((student) => ({ student, average: rowAverage(student.studentId) }))
    .filter((row): row is { student: EnrolledStudent; average: number } => row.average !== null)
    .sort((a, b) => b.average - a.average);
  const highest = ranked[0] || null;
  const lowest = ranked[ranked.length - 1] || null;
  const missingEntries = roster.reduce(
    (total, student) =>
      total + columns.filter((column) => cellFor(student.studentId, column).percent === null).length,
    0,
  );

  /* ── Filtering and sorting ─────────────────────────────────────────────── */
  const missingFor = (studentId: string) =>
    columns.filter((column) => cellFor(studentId, column).percent === null).length;

  const visibleRoster = roster
    .filter((student) => {
      const needle = query.trim().toLowerCase();
      if (
        needle &&
        !student.studentName.toLowerCase().includes(needle) &&
        !student.studentId.toLowerCase().includes(needle)
      ) {
        return false;
      }
      if (show === 'missing') return missingFor(student.studentId) > 0;
      if (show === 'low') {
        const average = rowAverage(student.studentId);
        return average !== null && average < 55;
      }
      return true;
    })
    .sort((a, b) => {
      const direction = sort.dir === 'asc' ? 1 : -1;
      if (sort.key === 'name') {
        return direction * a.studentName.localeCompare(b.studentName);
      }
      const left = rowAverage(a.studentId);
      const right = rowAverage(b.studentId);
      // A student with no mark sorts last in either direction.
      if (left === null && right === null) return 0;
      if (left === null) return 1;
      if (right === null) return -1;
      return direction * (left - right);
    });

  const toggleSort = (key: 'name' | 'avg') => {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' },
    );
  };

  const sortState = (key: 'name' | 'avg') =>
    sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none';

  const cellText = (cell: Cell): string => {
    if (!cell.attempt || cell.percent === null) return '—';
    return display === 'pct' ? `${cell.percent}%` : `${cell.attempt.score}`;
  };

  const exportCsv = () => {
    if (!batch) return;
    const header = ['Student', 'School-Connect ID', ...columns.map((column) => column.title), 'Average'];
    const rows = roster.map((student) => [
      student.studentName,
      student.studentId,
      ...columns.map((column) => cellFor(student.studentId, column).percent),
      rowAverage(student.studentId),
    ]);
    const footer = [
      'Batch average',
      '',
      ...columns.map((column) => columnAverage(column)),
      classAverage(),
    ];
    const csv = [header, ...rows, footer].map((row) => row.map(csvCellOf).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gradebook-${batch.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Not synchronously: Safari starts reading the blob after the click
    // handler returns, so an immediate revoke can produce an empty file.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg(`Exported ${roster.length} student${roster.length === 1 ? '' : 's'} to CSV.`);
    if (msgTimer.current) window.clearTimeout(msgTimer.current);
    msgTimer.current = window.setTimeout(() => setMsg(null), 3500) as unknown as number;
  };

  if (batches.length === 0) {
    return (
      <section className="card-desk" aria-labelledby="gradebook-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Marks</p>
            <h2 id="gradebook-title" className="card-title">
              Gradebook
            </h2>
          </div>
        </header>
        <p className="empty-note">
          A gradebook appears once a batch is assigned to you. Marks come from the tests your
          students actually submit — nothing is entered by hand and nothing is estimated.
        </p>
      </section>
    );
  }

  if (!isMobileViewport && (roster.length === 0 || columns.length === 0)) {
    return (
      <section className="card-desk" aria-labelledby="gradebook-title">
        <header className="card-desk-head">
          <div>
            <p className="card-eyebrow">Marks</p>
            <h2 id="gradebook-title" className="card-title">
              Gradebook
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={exportCsv}
            disabled
            title="Download this gradebook as a CSV file"
          >
            <Download className="ic" aria-hidden="true" />
            Export CSV
          </button>
        </header>
        <p className="empty-note">
          {roster.length === 0
            ? 'This batch has no enrolled students yet.'
            : 'No attempt from this batch yet. As soon as a student submits one of your tests, its marks column appears here.'}
        </p>
      </section>
    );
  }

  return (<>{isMobileViewport && <MobileShell tone="teacher">
      <MobilePageHead tone="teacher" eyebrow="Marks ledger" title="Gradebook" action={<MobileButton tone="teacher" onClick={exportCsv} disabled={!roster.length || !columns.length}>Export CSV</MobileButton>} />
      {msg && <p role="status" className="sc-text-11 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">{msg}</p>}
      {batch && (
        <div className="grid grid-cols-2 gap-2">
          <MobileCard tone="teacher" className="!p-3">
            <div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Class Average</div>
            <div className="text-base font-extrabold text-[#1d5a41] dark:text-[#83c9a2]">{classAverage()===null?'—':`${classAverage()}%`}</div>
            <div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{ranked.length} of {roster.length} with marks</div>
          </MobileCard>
          <MobileCard tone="teacher" className="!p-3">
            <div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Highest / Lowest</div>
            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 truncate">{highest?`${highest.average}% · ${highest.student.studentName}`:'—'}</div>
            <div className="sc-text-10 font-semibold text-rose-500 truncate">{lowest?`Low: ${lowest.average}% · ${lowest.student.studentName}`:'—'}</div>
          </MobileCard>
          <MobileCard tone="teacher" className="!p-3 flex items-center justify-between gap-1">
            <div><div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Missing Entries</div><div className="text-sm font-bold text-amber-600 dark:text-amber-400">{missingEntries}</div></div>
            <MobileButton tone="teacher" variant="ghost" onClick={()=>setShow(show==='missing'?'all':'missing')}>{show==='missing'?'All':'Filter'}</MobileButton>
          </MobileCard>
          <MobileCard tone="teacher" className="!p-3 flex items-center justify-between gap-1">
            <div><div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Assessments</div><div className="text-sm font-bold">{columns.length} Paper{columns.length===1?'':'s'}</div></div>
            <MobileButton tone="teacher" variant={colour?'soft':'ghost'} className="shrink-0 whitespace-nowrap !px-2" onClick={()=>setColour(v=>!v)}>{colour?'Bands ON':'Bands OFF'}</MobileButton>
          </MobileCard>
        </div>
      )}
      <MobileCard tone="teacher" className="space-y-2 p-3">
        <div className="grid grid-cols-2 gap-2">
          <MobileSelect aria-label="Select batch" value={batch?.id || ''} onChange={e=>setBatchId(e.target.value)}>
            <option value="">Select a batch</option>
            {batches.map(item=><option key={item.id} value={item.id}>{item.standardClass ? `${item.name} · ${item.standardClass}` : item.name}</option>)}
          </MobileSelect>
          <MobileSelect aria-label="Show" value={show} onChange={e=>setShow(e.target.value as 'all'|'missing'|'low')}>
            <option value="all">All students</option><option value="missing">Missing attempts</option><option value="low">Low averages</option>
          </MobileSelect>
        </div>
        <MobileInput aria-label="Filter students" placeholder="Type a student name..." value={query} onChange={e=>setQuery(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex gap-1">
            <MobileButton tone="teacher" variant={display==='marks'?'solid':'ghost'} onClick={()=>setDisplay('marks')}>Marks</MobileButton>
            <MobileButton tone="teacher" variant={display==='pct'?'solid':'ghost'} onClick={()=>setDisplay('pct')}>%</MobileButton>
          </div>
          <div className="flex gap-1">
            <MobileButton tone="teacher" variant={sort.key==='name'?'soft':'ghost'} onClick={()=>toggleSort('name')}>Name {sort.key==='name'?(sort.dir==='asc'?'↑':'↓'):''}</MobileButton>
            <MobileButton tone="teacher" variant={sort.key==='avg'?'soft':'ghost'} onClick={()=>toggleSort('avg')}>Avg {sort.key==='avg'?(sort.dir==='asc'?'↑':'↓'):''}</MobileButton>
          </div>
        </div>
      </MobileCard>
      {batch ? (visibleRoster.length ? visibleRoster.map(student=>{
        const missing = missingFor(student.studentId);
        const avg = rowAverage(student.studentId);
        const cellTone = (pct: number | null) => {
          if (pct === null) return `border ${MOBILE_TONES.teacher.hairline} ${MOBILE_TONES.teacher.faint}`;
          if (!colour) return `border ${MOBILE_TONES.teacher.hairline}`;
          if (pct >= 85) return 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
          if (pct >= 70) return 'border border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300';
          if (pct >= 55) return 'border border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-300';
          return 'border border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300';
        };
        return (
          <MobileCard key={student.studentId} tone="teacher" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border sc-text-11 font-bold ${MOBILE_TONES.teacher.accentSoft}`}>{student.studentName.split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()}</span>
                <div className="min-w-0"><h2 className="truncate text-xs font-bold">{student.studentName}</h2><div className={`truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{batch?.name} · {student.studentId}</div></div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {missing>0&&<MobileBadge tone="teacher">{missing} missing</MobileBadge>}
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cellTone(avg)}`}>{avg===null?'—':`${avg}%`}</span>
              </div>
            </div>
            {columns.length>0 && <div className="grid grid-cols-4 gap-1.5">
              {columns.map(col=>{const cell=cellFor(student.studentId,col);return (
                <div key={col.id} title={col.title} className={`min-w-0 rounded-xl px-1 py-1.5 text-center ${cellTone(cell.percent)}`}>
                  <div className="truncate sc-text-10 opacity-75">{col.title}</div>
                  <div className="sc-text-11 font-bold">{cell.percent===null?'—':display==='pct'?`${Math.round(cell.percent)}%`:`${cell.attempt?.score ?? '—'}${col.maxScore ? `/${col.maxScore}` : ''}`}</div>
                </div>
              );})}
            </div>}
          </MobileCard>
        );
      }) : <MobileCard tone="teacher"><p className={`text-center text-xs ${MOBILE_TONES.teacher.muted}`}>No students match these filters.</p></MobileCard>) : <MobileCard tone="teacher"><p className={`text-center text-xs ${MOBILE_TONES.teacher.muted}`}>Select a batch to see the marks grid.</p></MobileCard>}
      {batch && !columns.length && <MobileCard tone="teacher"><p className={`text-center sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{roster.length?'No attempt from this batch yet. When a student submits one of your tests, its marks column appears here.':'This batch has no enrolled students yet.'}</p></MobileCard>}
      {columns.length>0 && <MobileCard tone="teacher" className="space-y-2"><h2 className={`sc-text-11 font-semibold uppercase tracking-wider ${MOBILE_TONES.teacher.muted}`}>Per-Assessment Class Average</h2><div className="grid grid-cols-4 gap-1.5">{columns.map(col=>{const value=columnAverage(col);return <div key={col.id} title={col.title} className={`min-w-0 px-1 py-1.5 text-center ${MOBILE_TONES.teacher.cardSoft}`}><div className={`truncate sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{col.title}</div><div className="sc-text-11 font-bold">{value===null?'—':`${value}%`}</div></div>;})}</div></MobileCard>}
    </MobileShell>}<DesktopShell className="h-full"><section aria-label="Gradebook">
      {msg && (
        <p role="status" className="form-success">
          {msg}
        </p>
      )}

      {/* Toolbar — Class · Find student · Show · Display · Colour scale */}
      <div className="toolbar gb-toolbar" role="group" aria-label="Gradebook controls">
        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="gb-class">
            Class
          </label>
          <select
            id="gb-class"
            className="form-select form-select-sm"
            value={batch?.id || ''}
            onChange={(event) => setBatchId(event.target.value)}
          >
            {batches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.standardClass ? `${item.name} · ${item.standardClass}` : item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="toolbar-field toolbar-grow">
          <label className="toolbar-label" htmlFor="gb-filter">
            Find student
          </label>
          <input
            id="gb-filter"
            type="search"
            className="form-control form-control-sm"
            placeholder="Type a name"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <div className="toolbar-field">
          <label className="toolbar-label" htmlFor="gb-show">
            Show
          </label>
          <select
            id="gb-show"
            className="form-select form-select-sm"
            value={show}
            onChange={(event) => setShow(event.target.value as 'all' | 'missing' | 'low')}
          >
            <option value="all">All students</option>
            <option value="missing">Missing work</option>
            <option value="low">Average below 55%</option>
          </select>
        </div>

        <div className="toolbar-field">
          <span className="toolbar-label" id="gb-view-label">
            Display
          </span>
          <div className="seg seg-sm" role="group" aria-labelledby="gb-view-label">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={display === 'marks'}
              onClick={() => setDisplay('marks')}
            >
              Marks
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={display === 'pct'}
              onClick={() => setDisplay('pct')}
            >
              Percent
            </button>
          </div>
        </div>

        <div className="toolbar-field toolbar-switch">
          <div className="form-check form-switch">
            <input
              className="form-check-input"
              type="checkbox"
              role="switch"
              id="gb-colour"
              checked={colour}
              onChange={(event) => setColour(event.target.checked)}
            />
            <label className="form-check-label" htmlFor="gb-colour">
              Colour scale
            </label>
          </div>
        </div>

        <div className="toolbar-field ms-auto">
          <button
            type="button"
            className="btn btn-primary"
            onClick={exportCsv}
            title="Download this gradebook as a CSV file"
          >
            <Download className="ic" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Five-cell summary, exactly the template's strip */}
      <section className="gb-summary" aria-label="Class summary">
        <div className="gb-sum">
          <p className="gb-sum-label">Class average</p>
          <p className="gb-sum-value">{classAverage() === null ? '—' : `${classAverage()}%`}</p>
        </div>
        <div className="gb-sum">
          <p className="gb-sum-label">Highest</p>
          <p className="gb-sum-value">{highest ? `${highest.average}%` : '—'}</p>
          <p className="gb-sum-note">{highest ? highest.student.studentName : 'No mark yet'}</p>
        </div>
        <div className="gb-sum">
          <p className="gb-sum-label">Lowest</p>
          <p className="gb-sum-value">{lowest ? `${lowest.average}%` : '—'}</p>
          <p className="gb-sum-note">{lowest ? lowest.student.studentName : 'No mark yet'}</p>
        </div>
        <div className="gb-sum">
          <p className="gb-sum-label">Missing entries</p>
          <p className="gb-sum-value">{missingEntries}</p>
          <p className="gb-sum-note">Shown as —</p>
        </div>
        <div className="gb-sum">
          <p className="gb-sum-label">Students with marks</p>
          <p className="gb-sum-value">{ranked.length}</p>
          <p className="gb-sum-note">of {roster.length}</p>
        </div>
      </section>

      {/* The grid */}
      <div className="gb-frame sc-mob-gb-cards">
        <div className="gb-scroll overflow-x-auto" role="region" aria-label="Gradebook grid" tabIndex={0}>
          <table className="gb-table is-readonly" aria-label={`${batch?.name} gradebook`}>
            <caption className="visually-hidden">
              {batch?.name} marks: each column is one of your tests, each cell that student&rsquo;s
              submitted accuracy. A dash means the test was not attempted.
            </caption>
            <thead>
              <tr>
                <th scope="col" className="gb-corner" aria-sort={sortState('name')}>
                  <button type="button" className="gb-sort" onClick={() => toggleSort('name')}>
                    Student <ChevronDown className="ic" aria-hidden="true" />
                  </button>
                </th>
                {columns.map((column) => (
                  <th scope="col" className="gb-col" key={column.id} title={column.title}>
                    <span className={`gb-type t-${column.tone}`}>{column.testType}</span>
                    <span className="gb-col-title">{column.title}</span>
                    <span className="gb-col-meta">{column.meta}</span>
                  </th>
                ))}
                <th scope="col" className="gb-avg-head" aria-sort={sortState('avg')}>
                  <button type="button" className="gb-sort" onClick={() => toggleSort('avg')}>
                    Average <ChevronDown className="ic" aria-hidden="true" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRoster.map((student) => {
                const average = rowAverage(student.studentId);
                const missing = missingFor(student.studentId);
                return (
                  <tr key={student.studentId}>
                    <th scope="row" data-label="Student" className="gb-student sc-mob-td-primary">
                      <span className="avatar av-0" aria-hidden="true">
                        {teacherInitials(student.studentName)}
                      </span>
                      <span className="gb-name">{student.studentName}</span>
                      {missing > 0 && (
                        <abbr
                          className="flag"
                          title={`${missing} test${missing === 1 ? '' : 's'} not attempted`}
                        >
                          {missing} missing
                        </abbr>
                      )}
                    </th>
                    {columns.map((column) => {
                      const cell = cellFor(student.studentId, column);
                      return (
                        <td
                          key={column.id}
                          data-label={column.title}
                          className={`gb-cell${colour ? ` ${band(cell.percent)}` : ''}`}
                          aria-readonly="true"
                          title={
                            cell.attempt
                              ? `${cell.attempt.score}/${cell.attempt.maxScore} · ${cell.percent}%`
                              : 'Not attempted — not counted as zero'
                          }
                        >
                          {cell.attempt ? cellText(cell) : '—'}
                        </td>
                      );
                    })}
                    <td
                      data-label="Average"
                      className={`gb-avg${colour ? ` ${band(average)}` : ''}`}
                      aria-readonly="true"
                    >
                      {average === null ? '—' : `${average}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="gb-student gb-foot-label">
                  Class average
                </th>
                {columns.map((column) => {
                  const value = columnAverage(column);
                  return (
                    <td
                      key={column.id}
                      className={`gb-foot${colour ? ` ${band(value)}` : ''}`}
                      aria-readonly="true"
                    >
                      {value === null ? '—' : `${value}%`}
                    </td>
                  );
                })}
                <td
                  className={`gb-foot gb-foot-avg${colour ? ` ${band(classAverage())}` : ''}`}
                  aria-readonly="true"
                >
                  {classAverage() === null ? '—' : `${classAverage()}%`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {visibleRoster.length === 0 && (
        <p className="empty-note">No student matches this filter.</p>
      )}

      {/* Legend + the honesty note, as the template's `gb-under` row */}
      <div className="gb-under">
        <ul className="legend" aria-label="Colour scale">
          <li>
            <span className="sw s1" aria-hidden="true" />
            Below 40%
          </li>
          <li>
            <span className="sw s2" aria-hidden="true" />
            40–54%
          </li>
          <li>
            <span className="sw s3" aria-hidden="true" />
            55–69%
          </li>
          <li>
            <span className="sw s4" aria-hidden="true" />
            70–84%
          </li>
          <li>
            <span className="sw s5" aria-hidden="true" />
            85% and above
          </li>
          <li>
            <span className="sw sx" aria-hidden="true" />
            Not attempted
          </li>
        </ul>
        <p className="gb-flags-key">
          <GraduationCap className="ic" aria-hidden="true" /> A dash means the test was not
          attempted; it never counts as a zero. Averages use submitted attempts only.
        </p>
      </div>
    </section></DesktopShell></>);
};

export default TeacherGradebook;
