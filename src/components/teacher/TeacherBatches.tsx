import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePageHead, MobileSearch, MobileSelect, MobilePillStrip, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import { formatAppDateTime } from '../../lib/appDate';
import { ArrowRight, BarChart3, BookOpen, CalendarDays, FileText, MessageCircle } from 'lucide-react';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../types';
import { teacherSubjectTone } from './TeacherPortalShell';
import { useOptionalApp } from '../../context/AppContext';
import { readTeacherRecords } from '../../lib/teacherRecords';
import type { TeacherTab } from './TeacherPortalShell';

interface TeacherBatchesProps {
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  /** Submitted papers, so the card can state the class average it reports. */
  attempts: TestAttempt[];
  isLinkedToInstitution: boolean;
  institutionName: string;
  /**
   * Wording for the "no campus yet" panel.
   *
   * The desk owns the sentence (it knows whether the account is independent or
   * merely waiting on a batch), so it passes the copy down rather than the
   * roster component inventing its own.
   */
  independentNote: string;
  independentActionLabel: string;
  batchFilter: string;
  onClearFilter: () => void;
  onOpenChat: () => void;
  /* The template's three card actions (classes.html): Gradebook, Plans,
     Report. Each opens the real screen; none of them is a decorative label. */
  onOpenGradebook: () => void;
  onOpenPlans: () => void;
  onOpenReport: () => void;
  /** Phone cards also link straight to the other desk tabs. */
  onOpenTab?: (tab: TeacherTab) => void;
}

/**
 * A paper belongs to a batch when either side says so.
 *
 * The batch carries `assignedTests`; the paper carries `batchIds`. The demo
 * school links papers from the PAPER side (its batches are built before the
 * papers exist), and real campuses do both — reading only `assignedTests`
 * told every demo teacher "No paper assigned to this batch" while the campus
 * bank held their papers. One predicate, both directions.
 */
const paperAssigned = (batch: Batch, test: Test): boolean =>
  (Array.isArray(batch.assignedTests) && batch.assignedTests.includes(test.id)) ||
  (Array.isArray(test.batchIds) && test.batchIds.includes(batch.id));

const batchCode = (batch: Batch) => {
  const digits = (batch.standardClass || '').replace(/[^0-9]/g, '').slice(0, 2);
  const letter = (batch.name || 'B').trim().charAt(0).toUpperCase();
  return `${digits}${letter}` || batch.name.slice(0, 2).toUpperCase();
};

const TeacherBatches: React.FC<TeacherBatchesProps> = ({
  batches,
  students,
  tests,
  attempts,
  isLinkedToInstitution,
  institutionName,
  independentNote,
  independentActionLabel,
  batchFilter,
  onClearFilter,
  onOpenChat,
  onOpenGradebook,
  onOpenPlans,
  onOpenReport,
  onOpenTab,
}) => {
  const currentUser = useOptionalApp()?.currentUser;
  /**
   * ATT % AND "NOW:" — the two facts the design's batch line always shows.
   *
   * Both already live in the teacher's own records: the attendance log
   * (`records.attendance[batchId]`) and the lesson planner
   * (`records.plans`, today's entry first). The roster card computed
   * averages but never said how the class was attending or what it is on this
   * week, so the line read "15 students · Avg 65%" where the design reads
   * "15 students · Avg 65% · Att 93% · Now: Ray Optics". Pure reads of data
   * this teacher already saved — no fetch, nothing invented.
   */
  const records = React.useMemo(
    () => (currentUser?.id ? readTeacherRecords(currentUser.id) : null),
    [currentUser?.id],
  );
  const todayIso = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  })();
  const attendancePct = React.useCallback(
    (batchId: string): number | null => {
      const log = records?.attendance?.[batchId] || {};
      const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
      let marked = 0;
      let attended = 0;
      for (const [day, statuses] of Object.entries(log)) {
        if (day < cutoff) continue;
        for (const status of Object.values(statuses || {})) {
          marked += 1;
          if (status === 'present' || status === 'late') attended += 1;
        }
      }
      return marked ? Math.round((attended / marked) * 100) : null;
    },
    [records],
  );
  const nowTopic = React.useCallback(
    (batchId: string): string => {
      const plans = (records?.plans || []).filter((plan) => plan.batchId === batchId);
      if (!plans.length) return '';
      const todays = plans.find((plan) => plan.date === todayIso);
      if (todays) return todays.title;
      const taught = plans
        .filter((plan) => plan.status === 'taught')
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      return taught?.title || plans.sort((a, b) => b.date.localeCompare(a.date))[0]?.title || '';
    },
    [records, todayIso],
  );

  const [examFilter, setExamFilter] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [sort, setSort] = React.useState<'order' | 'size' | 'name'>('order');
  const isMobileViewport = useIsMobileViewport();
  const [openRoster, setOpenRoster] = React.useState('');

  const examOptions = Array.from(new Set(batches.map((batch) => batch.targetExam)));
  const visible = batches
    .filter((batch) => (batchFilter ? batch.id === batchFilter : true))
    .filter((batch) => (examFilter === 'all' ? true : batch.targetExam === examFilter))
    .filter((batch) => (query.trim() ? batch.name.toLowerCase().includes(query.trim().toLowerCase()) : true))
    .sort((a, b) => {
      if (sort === 'size') return (b.studentCount || 0) - (a.studentCount || 0);
      if (sort === 'name') return a.name.localeCompare(b.name);
      return 0;
    });

  /** Percentage a submitted paper scored, or null when it carries no marks. */
  const paperPercent = (attempt: TestAttempt): number | null => {
    if (typeof attempt.accuracy === 'number' && Number.isFinite(attempt.accuracy)) {
      return attempt.accuracy;
    }
    if (attempt.maxScore > 0) return (attempt.score / attempt.maxScore) * 100;
    return null;
  };

  /**
   * The template draws a sparkline of assessment averages beside the class
   * average (classes.html). It is real here too: one point per paper that has
   * marked attempts from this batch's roster, oldest first.
   *
   * The slot is ALWAYS drawn, because a missing graph read as a missing
   * feature: with two or more papers it is the solid line, with one paper it is
   * the same line dashed with the single reading marked by the end dot, and with
   * no papers it is a dashed empty baseline whose label says exactly that. No
   * percentage is invented in either of the last two states.
   */
  const sparkFor = (attemptPercents: Map<string, number[]>) => {
    const series = Array.from(attemptPercents.entries())
      .map(([testId, values]) => {
        const test = tests.find((candidate) => candidate.id === testId);
        const value =
          Math.round((values.reduce((sum, item) => sum + item, 0) / values.length) * 10) / 10;
        return {
          value,
          when: String(test?.scheduledAt || test?.createdAt || ''),
        };
      })
      .filter((point) => Number.isFinite(point.value))
      .sort((a, b) => a.when.localeCompare(b.when));
    if (series.length === 0) {
      return {
        d: 'M4 17 L116 17',
        lastX: null as number | null,
        lastY: null as number | null,
        partial: true,
        label: 'Abhi koi marked paper nahi — averages aate hi line ban jayegi.',
      };
    }
    const values = series.map((point) => point.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const x = (index: number) =>
      series.length === 1 ? 116 : 4 + (index * 112) / (series.length - 1);
    const y = (value: number) =>
      max === min ? 17 : Math.round((6 + ((max - value) / (max - min)) * 22) * 10) / 10;
    const points = series.map((point, index) => `${x(index)} ${y(point.value)}`);
    const partial = series.length < 2;
    return {
      d: partial ? `M4 ${y(values[0])} L116 ${y(values[0])}` : `M${points[0]} L${points.slice(1).join(' L')}`,
      lastX: x(series.length - 1),
      lastY: y(values[values.length - 1]),
      partial,
      label: partial
        ? `Ek hi paper marked hua hai: ${values[0]}%. Line doosre paper ke baad banegi.`
        : `Assessment averages this term: ${series.map((point) => `${point.value}%`).join(', ')}`,
    };
  };

  const nextTestFor = (batch: Batch) =>
    tests
      .filter(
        (test) =>
          Array.isArray(batch.assignedTests) && batch.assignedTests.includes(test.id),
      )
      .sort((a, b) => String(a.scheduledAt || '').localeCompare(String(b.scheduledAt || '')))[0];

  const subjectChip = (exam?: string) => `chip chip-${teacherSubjectTone(exam)}`;

  /* Papers due in the next seven days, grouped per batch. Counted from the
     batch's own assignedTests list, so a batch with nothing assigned is a zero,
     not a guess. */
  const weekHorizon = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const weekPapers = visible.reduce(
    (acc, batch) => {
      const count = tests.filter(
        (test) =>
          paperAssigned(batch, test) &&
          test.scheduledAt &&
          new Date(test.scheduledAt).getTime() >= Date.now() &&
          new Date(test.scheduledAt).getTime() <= weekHorizon,
      ).length;
      if (count > 0) {
        acc.rows.push({ id: batch.id, name: batch.name, exam: batch.targetExam, batch, count });
        acc.total += count;
      }
      return acc;
    },
    { total: 0, rows: [] as Array<{ id: string; name: string; exam?: string; batch: Batch; count: number }> },
  );

  return (<>{isMobileViewport && <MobileShell tone="teacher">
      <MobilePageHead tone="teacher" title="My Batches" sub={`${tests.length} paper${tests.length===1?'':'s'} across ${batches.length} batch${batches.length===1?'':'es'}${isLinkedToInstitution && institutionName ? ` · ${institutionName}` : ''}`} action={<MobileButton tone="teacher" onClick={()=>onOpenTab?onOpenTab('create-test'):onOpenGradebook()}>{onOpenTab?'+ New CBT':'Gradebook'}</MobileButton>} />
      <MobileSearch aria-label="Search batches or students" placeholder="Search a batch" value={query} onChange={e=>setQuery(e.target.value)} action={
        <MobileSelect aria-label="Sort batches" value={sort} onChange={e=>setSort(e.target.value as 'order'|'size'|'name')} className="w-auto">
          <option value="order">Default</option><option value="size">Largest</option><option value="name">A–Z</option>
        </MobileSelect>} />
      {examOptions.length > 1 && <MobilePillStrip items={[{id:'all',label:`All ${batches.length}`,active:examFilter==='all'},...examOptions.map(exam=>({id:exam||'none',label:`${exam} ${batches.filter(b=>b.targetExam===exam).length}`,active:examFilter===exam}))]} onSelect={id=>setExamFilter(id==='all'?'all':id==='none'?'':id)} />}
      {batchFilter && <MobileButton tone="teacher" variant="ghost" full onClick={onClearFilter}>Clear batch filter</MobileButton>}
      {!batches.length && independentNote && <MobileCard tone="teacher" className="space-y-2"><p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{independentNote}</p>{independentActionLabel && <MobileButton tone="teacher" variant="soft" onClick={onOpenChat}>{independentActionLabel}</MobileButton>}</MobileCard>}
      {visible.map(batch=>{
        const batchRoster = students.filter(student=>student.batchId===batch.id);
        const ids = new Set(batchRoster.map(student=>student.studentId));
        const scores = attempts.filter(attempt=>attempt.userSchoolConnectId && ids.has(attempt.userSchoolConnectId)).map(paperPercent).filter((value): value is number => value!==null);
        const papers = tests.filter(test=>paperAssigned(batch, test));
        const open = openRoster===batch.id;
        return (
          <MobileCard key={batch.id} tone="teacher" className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 id={`batch-${batch.id}`} className="text-sm font-bold">{batch.name}</h2>
                <p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{batchRoster.length} student{batchRoster.length===1?'':'s'} · Avg {scores.length?`${Math.round(scores.reduce((sum,value)=>sum+value,0)/scores.length)}%`:'—'} · {(()=>{const att=attendancePct(batch.id);return att===null?'Att —':`Att ${att}%`;})()} · {[batch.standardClass, batch.targetExam].filter(Boolean).join(' ')}</p>
                {nowTopic(batch.id) && <p className={`sc-text-10 font-semibold ${MOBILE_TONES.teacher.accent}`}>Now: {nowTopic(batch.id)}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <MobileBadge tone="teacher">{batchCode(batch)}</MobileBadge>
                <MobileButton tone="teacher" variant="ghost" aria-expanded={open} onClick={()=>setOpenRoster(open?'':batch.id)}>Roster {open?'▲':'▼'}</MobileButton>
              </div>
            </div>
            <div className={`grid gap-1.5 border-t pt-2.5 ${onOpenTab?'grid-cols-5':'grid-cols-3'} ${MOBILE_TONES.teacher.hairline}`}>
              {([['Grades',()=>onOpenGradebook()],...(onOpenTab?[['Register',()=>onOpenTab('attendance')],['Work',()=>onOpenTab('assignments')]]:[]),['Plans',()=>onOpenPlans()],['Report',()=>onOpenReport()]] as Array<[string,()=>void]>).map(([label,run])=><MobileButton key={label} tone="teacher" variant="ghost" className="!px-0.5" ariaLabel={`${label==='Grades'?'Gradebook':label}: ${batch.name}`} onClick={run}>{label}</MobileButton>)}
            </div>
            {open && <div className="space-y-1.5">{batchRoster.length?batchRoster.map(student=><div key={student.studentId} className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${MOBILE_TONES.teacher.cardSoft}`}><span className="truncate text-xs font-semibold">{student.studentName}</span><span className={`shrink-0 font-mono sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{student.studentId}</span></div>):<p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>No student is enrolled in this batch yet.</p>}</div>}
            <div className="space-y-1.5">
              <p className={`sc-text-10 font-semibold ${MOBILE_TONES.teacher.muted}`}>Assigned CBT Papers:</p>
              {papers.length?<div className="flex flex-wrap gap-1.5">{papers.map(test=><span key={test.id} className={`max-w-full truncate rounded-lg border px-2 py-1 sc-text-10 font-semibold ${MOBILE_TONES.teacher.accentSoft}`}>✓ {test.title}</span>)}</div>:<p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>No paper assigned to this batch.</p>}
            </div>
          </MobileCard>
        );
      })}
      {batches.length>0 && !visible.length && <MobileCard tone="teacher"><p className={`text-center text-xs ${MOBILE_TONES.teacher.muted}`}>No batches match these filters.</p></MobileCard>}
    </MobileShell>}<DesktopShell className="h-full"><div className="mt-0">
      <div className="toolbar" role="group" aria-label="Filter and sort batches">
        <div className="seg" role="group" aria-label="Exam">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={examFilter === 'all'}
            onClick={() => setExamFilter('all')}
          >
            All <span>{batches.length}</span>
          </button>
          {examOptions.map((exam) => (
            <button
              key={exam}
              type="button"
              className="seg-btn"
              aria-pressed={examFilter === exam}
              onClick={() => setExamFilter(exam)}
            >
              {exam}
              <span>{batches.filter((batch) => batch.targetExam === exam).length}</span>
            </button>
          ))}
        </div>
        <div className="toolbar-field toolbar-grow">
          <label className="visually-hidden" htmlFor="batch-search">
            Search batches or students
          </label>
          <input
            id="batch-search"
            type="search"
            className="form-control form-control-sm"
            placeholder="Search a batch"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="toolbar-field">
          <label htmlFor="batch-sort">Sort by</label>
          <select
            id="batch-sort"
            className="form-select form-select-sm"
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
          >
            <option value="order">Default order</option>
            <option value="name">Batch name</option>
            <option value="size">Batch size</option>
          </select>
        </div>
        <p className="toolbar-status visually-hidden" aria-live="polite">
          {visible.length} of {batches.length} batches shown
        </p>
        {batchFilter && (
          <p className="toolbar-note">
            Filtering {batches.find((batch) => batch.id === batchFilter)?.name || 'one batch'} ·{' '}
            <button type="button" className="link-btn" onClick={onClearFilter}>
              Show all batches
            </button>
          </p>
        )}
      </div>

      {!isLinkedToInstitution ? (
        <div className="card-desk">
          <p className="card-eyebrow">Independent (no institution)</p>
          <p className="empty-note">{independentNote}</p>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" onClick={onOpenChat}>
              <MessageCircle className="ic" aria-hidden="true" />
              {independentActionLabel}
            </button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="card-desk">
          <p className="empty-note">
            {batches.length === 0
              ? `${institutionName || 'Your campus'} has not assigned a batch yet. They appear here as soon as an admin adds you.`
              : 'No batch matches this filter.'}
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={onOpenChat}>
              Message a student or parent
            </button>
          </div>
        </div>
      ) : (
        <ul className="class-grid">
          {visible.map((batch) => {
            const batchRoster = students.filter((student) => student.batchId === batch.id);
            const nextTest = nextTestFor(batch);
            const assigned = tests.filter((test) => paperAssigned(batch, test)).length;
            const rosterIds = new Set(batchRoster.map((student) => student.studentId));
            const batchAttempts = attempts.filter(
              (attempt) =>
                attempt.userSchoolConnectId && rosterIds.has(attempt.userSchoolConnectId),
            );
            const marks = batchAttempts
              .map(paperPercent)
              .filter((value): value is number => value !== null);
            const perTest = new Map<string, number[]>();
            batchAttempts.forEach((attempt) => {
              const value = paperPercent(attempt);
              if (value === null) return;
              const bucket = perTest.get(attempt.testId) || [];
              bucket.push(value);
              perTest.set(attempt.testId, bucket);
            });
            const spark = sparkFor(perTest);
            const classAverage = marks.length
              ? Math.round((marks.reduce((sum, value) => sum + value, 0) / marks.length) * 10) / 10
              : null;
            /* classes.html prints "−1.3 pts vs target" in a small coloured line
               under the average. The platform has no per-batch target column, so
               the same slot carries the one delta we really have: this paper's
               class average against the previous one. */
            const seriesValues = Array.from(perTest.entries())
              .map(([testId, values]) => {
                const test = tests.find((candidate) => candidate.id === testId);
                return {
                  value: Math.round((values.reduce((sum, item) => sum + item, 0) / values.length) * 10) / 10,
                  when: String(test?.scheduledAt || test?.createdAt || ''),
                };
              })
              .sort((a, b) => a.when.localeCompare(b.when));
            const trend =
              seriesValues.length >= 2
                ? Math.round(
                    (seriesValues[seriesValues.length - 1].value -
                      seriesValues[seriesValues.length - 2].value) *
                      10,
                  ) / 10
                : null;
            return (
              <li className="class-col" key={batch.id}>
                <article className="class-card" aria-labelledby={`batch-${batch.id}`}>
                  <div className={`class-cover cover-${teacherSubjectTone(batch.targetExam)}`}>
                    <span className="class-code" aria-hidden="true">
                      {batchCode(batch)}
                    </span>
                    <span className="class-stage">{batch.targetExam}</span>
                    <svg
                      className="cover-art"
                      viewBox="0 0 200 120"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <g fill="none" stroke="currentColor" strokeWidth="1.2">
                        <circle cx="160" cy="58" r="34" />
                        <circle cx="160" cy="58" r="22" opacity=".7" />
                        <ellipse cx="160" cy="58" rx="46" ry="14" transform="rotate(-25 160 58)" />
                        <ellipse cx="160" cy="58" rx="46" ry="14" transform="rotate(35 160 58)" opacity=".7" />
                      </g>
                      <circle cx="160" cy="58" r="4" fill="currentColor" />
                    </svg>
                  </div>
                  <div className="class-body">
                    <h2 className="class-title" id={`batch-${batch.id}`}>
                      {/* classes.html links the class name to its gradebook.
                          Here the link switches the desk to the Gradebook tab. */}
                      <button type="button" className="class-title-link" onClick={onOpenGradebook}>
                        {batch.name}
                      </button>
                    </h2>
                    <p className="class-course">
                      {batch.standardClass} · {batch.targetExam}
                      {batch.schedule ? ` · ${batch.schedule}` : ''}
                    </p>
                    <dl className="class-facts">
                      <div>
                        <dt>Students</dt>
                        <dd>{batch.studentCount || batchRoster.length}</dd>
                      </div>
                      <div>
                        <dt>Verified</dt>
                        <dd>{batchRoster.length || '—'}</dd>
                      </div>
                      <div>
                        <dt>Papers</dt>
                        <dd>{assigned || '—'}</dd>
                      </div>
                      <div>
                        <dt>Att %</dt>
                        <dd>{attendancePct(batch.id) === null ? '—' : `${attendancePct(batch.id)}%`}</dd>
                      </div>
                    </dl>
                    {nowTopic(batch.id) && (
                      <p className="class-course">
                        <strong>Now:</strong> {nowTopic(batch.id)}
                      </p>
                    )}
                    <div className="class-avg">
                      <div>
                        <p className="class-avg-label">Class average</p>
                        <p className="class-avg-value">
                          {classAverage === null ? '—' : classAverage}
                          {classAverage !== null && <small>%</small>}
                        </p>
                        <p
                          className={`class-avg-diff ${
                            trend === null ? '' : trend >= 0 ? 'is-up' : 'is-down'
                          }`}
                        >
                          {classAverage === null
                            ? 'No marked paper yet'
                            : trend !== null
                              ? `${trend >= 0 ? '+' : '−'}${Math.abs(trend)} pts vs last paper`
                              : `from ${marks.length} marked paper${marks.length === 1 ? '' : 's'}`}
                        </p>
                      </div>
                      <svg
                        className={`spark${spark.partial ? ' is-partial' : ''}`}
                        viewBox="0 0 120 34"
                        width="120"
                        height="34"
                        role="img"
                        aria-label={spark.label}
                      >
                        <path
                          d={spark.d}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray={spark.partial ? '3 5' : undefined}
                        />
                        {spark.lastX !== null && spark.lastY !== null && (
                          <circle cx={spark.lastX} cy={spark.lastY} r={4} />
                        )}
                      </svg>
                    </div>
                    <p className="class-next">
                      <CalendarDays className="ic" aria-hidden="true" />
                      <span>
                        <span className="class-next-when">
                          {/* A scheduled paper with an unreadable date used to
                              print "Invalid Date" here; show the batch's own
                              slot copy instead. */}
                          {nextTest && nextTest.scheduledAt
                            ? formatAppDateTime(nextTest.scheduledAt, batch.schedule || 'No fixed slot published')
                            : batch.schedule || 'No fixed slot published'}
                        </span>
                        <span className="class-next-topic">
                          {nextTest ? nextTest.title : 'No paper scheduled yet'}
                        </span>
                      </span>
                    </p>
                  </div>
                  {/* The template's own three actions (classes.html). The
                      roster table that used to sit below this grid was an
                      invention — nobody asked for a second student list, and
                      every row of it is already in the Gradebook. */}
                  <div className="class-actions">
                    <button type="button" className="class-action" onClick={onOpenGradebook}>
                      <BookOpen className="ic" aria-hidden="true" />
                      Gradebook
                    </button>
                    <button type="button" className="class-action" onClick={onOpenPlans}>
                      <FileText className="ic" aria-hidden="true" />
                      Plans
                    </button>
                    <button type="button" className="class-action" onClick={onOpenReport}>
                      <BarChart3 className="ic" aria-hidden="true" />
                      Report
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
          {/* classes.html closes the class grid with a "week at a glance" tile.
              The desk has no timetable, so this one counts the papers the
              batches actually have coming up in the next seven days. */}
          <li className="class-col class-col-note">
            <section className="glance-card" aria-labelledby="glance-title">
              <p className="card-eyebrow">Next 7 days</p>
              <h2 className="card-title" id="glance-title">
                {weekPapers.total === 0
                  ? 'Is hafte koi paper due nahi'
                  : `${weekPapers.total} paper${weekPapers.total === 1 ? '' : 's'} across ${
                      weekPapers.rows.length
                    } batch${weekPapers.rows.length === 1 ? '' : 'es'}`}
              </h2>
              <p className="glance-lede">
                Assigned papers due in the next seven days, per batch. A batch with nothing
                scheduled is simply left out.
              </p>
              {weekPapers.rows.length === 0 ? null : (
                <ul className="glance-list">
                  {weekPapers.rows.map((row) => (
                    <li key={row.id}>
                      <span className="glance-name">
                        <span className={subjectChip(row.exam)}>{batchCode(row.batch)}</span>
                        {row.name}
                      </span>
                      <span className="glance-bar" aria-hidden="true">
                        {Array.from({ length: Math.min(row.count, 5) }).map((_, index) => (
                          <span key={index} />
                        ))}
                      </span>
                      <span className="glance-num">
                        {row.count}
                        <span className="visually-hidden">
                          {' '}
                          paper{row.count === 1 ? '' : 's'}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="link-more" onClick={onOpenPlans}>
                Assignments kholo <ArrowRight className="ic" aria-hidden="true" />
              </button>
            </section>
          </li>
        </ul>
      )}
    </div></DesktopShell></>);
};

export default TeacherBatches;
