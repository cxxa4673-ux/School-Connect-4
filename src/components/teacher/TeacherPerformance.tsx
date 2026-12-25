import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePageHead, MobileColumns, MobileMiniStat, MobileInput, MobileSelect, MobileSectionTitle, MobileBar, MOBILE_TONES } from '../mobile/MobileLayout';
import {
  AlertTriangle,
  ClipboardList,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../types';
import { RemedialDesk } from '../family/RemedialPacks';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_CLASS_TARGET,
  normaliseClassTarget,
  readTeacherRecords,
  writeTeacherRecords,
} from '../../lib/teacherRecords';

/**
 * Class performance — the template's reports.html, fed only by submitted work.
 *
 * Structure follows the reference screen line for line: a `toolbar` with one
 * class select, a four-cell `stat-row`, then a two-column grid — grade
 * distribution and assessment breakdown, top of the class and needs support —
 * and a full-width dumbbell comparison. Those classes already live in
 * `teacherPortal.css`; the chart-specific pieces (`.hist-*`, `.cmp-*`) are in
 * `teacherPortalExtras.css`.
 *
 * Honesty rules:
 *   • only submitted attempts count — a student with no work is "no data",
 *     not a zero, and is left out of averages;
 *   • the target is an explicit control (the platform has no per-class target
 *     column), so every "below target" number moves with it;
 *   • "missing work" counts expected (student × assessed paper) entries that
 *     were never submitted.
 */

interface TeacherPerformanceProps {
  batches: Batch[];
  students: EnrolledStudent[];
  tests: Test[];
  attempts: TestAttempt[];
  /** The portal's own tab switch — the heatmap's remedial shortcut and the
   *  Gradebook jump use it instead of inventing navigation. */
  onOpenTab?: (tab: 'create-test' | 'gradebook') => void;
}

const pctOf = (attempt: TestAttempt): number | null => {
  if (typeof attempt.accuracy === 'number' && Number.isFinite(attempt.accuracy)) {
    return Math.round(attempt.accuracy * 10) / 10;
  }
  if (attempt.maxScore > 0) {
    return Math.round((attempt.score / attempt.maxScore) * 1000) / 10;
  }
  return null;
};

const mean = (values: number[]): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

const median = (values: number[]): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const one = (value: number): string => (Number.isFinite(value) ? value.toFixed(1) : '—');

/** The gradebook's own colour bands, so a percentage looks the same everywhere. */
const bandClass = (value: number): string => {
  if (value >= 85) return 's5';
  if (value >= 70) return 's4';
  if (value >= 55) return 's3';
  if (value >= 40) return 's2';
  return 's1';
};

const BANDS: Array<{ label: string; lo: number }> = [
  { label: 'Below 40%', lo: 0 },
  { label: '40–49%', lo: 40 },
  { label: '50–59%', lo: 50 },
  { label: '60–69%', lo: 60 },
  { label: '70–79%', lo: 70 },
  { label: '80–89%', lo: 80 },
  { label: '90+%', lo: 90 },
];

const TONE: Record<string, string> = {
  'Full Mock': 't-test',
  'Institution Assessment': 't-test',
  'Chapter Test': 't-practical',
  'Part Test': 't-practical',
  'Topic Test': 't-quiz',
  'AI Booster': 't-quiz',
  'PYQ Paper': 't-essay',
};

interface StudentRow {
  id: string;
  name: string;
  avg: number;
  recorded: number;
  /** Latest attempt vs the one before it, for the "recent work up/down" note. */
  delta: number | null;
  missing: number;
}

/** The template's people rows open with an initials avatar (av-0…av-4). */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';

const avatarTone = (id: string) => {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 5;
  return `av-${hash}`;
};

const TeacherPerformance: React.FC<TeacherPerformanceProps> = ({
  batches,
  students,
  tests,
  attempts,
  onOpenTab,
}) => {
  const { currentUser } = useApp();
  const [batchId, setBatchId] = React.useState('');
  /* The dashboard's chart line and this page must agree on one number: both
     read the teacher's saved preference. This screen used to start at a
     hard-coded 50 while the desk drew its target at 70, so the same teacher
     saw two different targets in the same session. */
  const [target, setTargetState] = React.useState<number>(
    () => readTeacherRecords(currentUser.id).settings?.classTarget ?? DEFAULT_CLASS_TARGET,
  );
  const setTarget = (next: number) => {
    const value = normaliseClassTarget(next);
    setTargetState(value);
    const records = readTeacherRecords(currentUser.id);
    writeTeacherRecords(currentUser.id, { ...records, settings: { classTarget: value } });
  };
  const [showHistTable, setShowHistTable] = React.useState(false);
  const [showCmpTable, setShowCmpTable] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();

  const batch = batches.find((item) => item.id === batchId) || batches[0];
  const roster = React.useMemo(
    () => (batch ? students.filter((student) => student.batchId === batch.id) : []),
    [batch, students],
  );
  const rosterIds = React.useMemo(
    () => new Set(roster.map((student) => student.studentId)),
    [roster],
  );

  /** Attempts by this roster, grouped per student, newest first. */
  const byStudent = React.useMemo(() => {
    const map = new Map<string, TestAttempt[]>();
    for (const attempt of attempts) {
      const studentId = attempt.userSchoolConnectId;
      if (!studentId || !rosterIds.has(studentId)) continue;
      const list = map.get(studentId) || [];
      list.push(attempt);
      map.set(studentId, list);
    }
    map.forEach((list) =>
      list.sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || ''))),
    );
    return map;
  }, [attempts, rosterIds]);

  /** Papers this class actually sat — the only ones with a score to talk about. */
  const assessedTests = React.useMemo(() => {
    const attempted = new Set<string>();
    byStudent.forEach((list) => list.forEach((attempt) => attempted.add(attempt.testId)));
    return tests.filter((test) => attempted.has(test.id));
  }, [byStudent, tests]);

  const rows = React.useMemo<StudentRow[]>(() => {
    return roster
      .map((student) => {
        const list = byStudent.get(student.studentId) || [];
        const marks = list.map(pctOf).filter((value): value is number => value !== null);
        const latest = marks[0];
        const previous = marks[1];
        const sat = new Set(list.map((attempt) => attempt.testId));
        return {
          id: student.studentId,
          name: student.studentName,
          avg: marks.length ? Math.round(mean(marks) * 10) / 10 : 0,
          recorded: marks.length,
          delta:
            marks.length > 1 && Number.isFinite(latest) && Number.isFinite(previous)
              ? Math.round((latest - previous) * 10) / 10
              : null,
          missing: assessedTests.filter((test) => !sat.has(test.id)).length,
        };
      })
      .filter((row) => row.recorded > 0)
      .sort((a, b) => b.avg - a.avg);
  }, [roster, byStudent, assessedTests]);

  const averages = rows.map((row) => row.avg);
  const hasMarks = rows.length > 0;
  const classAverage = mean(averages);
  const classMedian = median(averages);
  const atOrAbove = rows.filter((row) => row.avg >= target).length;
  // One entry per (student, paper), not per attempt. Counting attempts filled
  // two cells for a student who re-sat the same paper, so the class total
  // under-reported the papers nobody sat (and could claim nothing was missing
  // while a whole paper was untouched).
  const submittedPairs = Array.from(byStudent.values()).reduce(
    (sum, list) => sum + new Set(list.map((attempt) => attempt.testId)).size,
    0,
  );
  const missingWork = Math.max(0, roster.length * assessedTests.length - submittedPairs);

  const histogram = React.useMemo(
    () =>
      BANDS.map((band, index) => {
        const next = BANDS[index + 1]?.lo ?? Infinity;
        return {
          ...band,
          count: averages.filter((avg) => avg >= band.lo && avg < next).length,
        };
      }),
    [averages],
  );
  const histTop = Math.max(1, ...histogram.map((band) => band.count));

  const breakdown = React.useMemo(
    () =>
      assessedTests
        .map((test) => {
          const marks: number[] = [];
          byStudent.forEach((list) => {
            const attempt = list.find((item) => item.testId === test.id);
            const value = attempt ? pctOf(attempt) : null;
            if (value !== null) marks.push(value);
          });
          return { test, avg: marks.length ? Math.round(mean(marks) * 10) / 10 : 0, sat: marks.length };
        })
        .filter((row) => row.sat > 0),
    [assessedTests, byStudent],
  );

  const support = rows
    .filter(
      (row) =>
        row.avg <= target - 10 || row.missing >= 2 || (row.delta !== null && row.delta <= -5),
    )
    .sort((a, b) => a.avg - b.avg)
    .slice(0, 5);

  /**
   * TOPIC WEAKNESS HEATMAP — where the class actually loses marks, topic by
   * topic.
   *
   * The design's performance tab carries a "Topic Weakness Heatmap" with a
   * bar per topic and a "+ Remedial CBT" shortcut; this page had the student
   * averages but no topic view. Every submitted response already carries its
   * topic (`questionSnapshot.topic` on the response, `incorrectDetails.topic`
   * as the fallback), so the class's topic accuracy is arithmetic over the
   * roster's own attempts — nothing is invented and a topic the class never
   * answered simply does not appear.
   */
  const topicRows = React.useMemo(() => {
    const tally = new Map<string, { attempted: number; correct: number; wrong: number }>();
    const bump = (label: string, correct: boolean) => {
      const key = label.trim();
      if (!key) return;
      const row = tally.get(key) || { attempted: 0, correct: 0, wrong: 0 };
      row.attempted += 1;
      if (correct) row.correct += 1;
      else row.wrong += 1;
      tally.set(key, row);
    };
    byStudent.forEach((list) => {
      list.forEach((attempt) => {
        Object.values(attempt.questionResponses || {}).forEach((response) => {
          const label = response.questionSnapshot?.topic || response.topic || response.questionSnapshot?.chapter || response.chapter || '';
          if (!label) return;
          if (response.status === 'not_visited' || response.status === 'not_answered') return;
          bump(label, response.isCorrect === true);
        });
        (attempt.incorrectDetails || []).forEach((detail) => {
          const label = detail.topic || detail.chapter || '';
          // incorrectDetails summarises responses already counted above; it
          // only adds a topic the response map did not name.
          if (label && !tally.has(label)) bump(label, false);
        });
      });
    });
    return [...tally.entries()]
      .map(([label, row]) => ({
        label,
        pct: row.attempted ? Math.round((row.correct / row.attempted) * 100) : 0,
        wrong: row.wrong,
        attempted: row.attempted,
      }))
      .filter((row) => row.attempted >= 2)
      .sort((a, b) => a.pct - b.pct || b.wrong - a.wrong)
      .slice(0, 8);
  }, [byStudent]);

  /** Accuracy → the design's heat colours: rose under 55, amber under 70. */
  const heatTone = (pct: number) =>
    pct < 55 ? 'bg-rose-500' : pct < 70 ? 'bg-amber-400' : pct < 85 ? 'bg-sky-400' : 'bg-emerald-500';

  const remedialRef = React.useRef<HTMLDivElement | null>(null);
  const { setCurrentView } = useApp();
  const exportCsv = () => {
    const lines = [['Student', 'Average %', 'Papers marked', 'Missing', 'Delta']];
    rows.forEach((row) => lines.push([row.name, String(row.avg), String(row.recorded), String(row.missing), row.delta === null ? '' : String(row.delta)]));
    const csv = lines.map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `class-performance-${batch?.name || 'class'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  /** Cross-class dumbbell: each batch's earlier half vs its recent half. */
  const comparison = React.useMemo(() => {
    return batches
      .map((item) => {
        const ids = new Set(
          students
            .filter((student) => student.batchId === item.id)
            .map((student) => student.studentId),
        );
        const marks: Array<{ at: number; value: number }> = [];
        attempts.forEach((attempt) => {
          if (!attempt.userSchoolConnectId || !ids.has(attempt.userSchoolConnectId)) return;
          const value = pctOf(attempt);
          if (value === null) return;
          marks.push({ at: Date.parse(String(attempt.completedAt || '')) || 0, value });
        });
        if (!marks.length) return null;
        marks.sort((a, b) => a.at - b.at);
        const half = Math.ceil(marks.length / 2);
        const earlier = mean(marks.slice(0, half).map((mark) => mark.value));
        const recent = mean(marks.slice(half).map((mark) => mark.value));
        return {
          id: item.id,
          label: item.name,
          earlier: marks.length > 1 ? Math.round(earlier * 10) / 10 : null,
          recent: Math.round(recent * 10) / 10,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);
  }, [batches, students, attempts]);

  /** 40–100 keeps the desk's marks readable without an axis that starts at 0. */
  const place = (value: number) => `${Math.max(0, Math.min(100, ((value - 40) / 60) * 100))}%`;

  if (!batches.length) {
    return (
      <section className="card-desk">
        <p className="empty-note">
          No batch is assigned to you yet. Performance appears as soon as a class is on your
          roster.
        </p>
      </section>
    );
  }

  const remedial = (
    <RemedialDesk
      key={batch?.id}
      students={roster}
      support={support}
      attempts={attempts}
      subjects={Array.from(new Set([...(currentUser.subjects || []), currentUser.subject || '', ...tests.map((test) => String(test.subject || ''))])).filter((item) => item && item !== 'All')}
    />
  );

  return (<>{isMobileViewport && <MobileShell tone="teacher">
      <MobilePageHead tone="teacher" eyebrow="Analytics &amp; mastery" title="Class Performance" action={<MobileSelect aria-label="Select batch" value={batch?.id||''} onChange={e=>setBatchId(e.target.value)} className="!w-28">{batches.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</MobileSelect>} />
      <div className="flex items-center gap-1.5">
        <MobileButton tone="teacher" variant="ghost" className="!px-2.5 !h-7 !sc-text-11" ariaLabel="Export class performance CSV" onClick={exportCsv}>CSV ↗</MobileButton>
        <MobileButton tone="teacher" variant="ghost" className="!px-2.5 !h-7 !sc-text-11" ariaLabel="Open gradebook" onClick={()=>onOpenTab?.('gradebook')}>Gradebook →</MobileButton>
        <MobileButton tone="teacher" variant="ghost" className="!px-2.5 !h-7 !sc-text-11" ariaLabel="Print report" onClick={()=>window.print()}>Print ↗</MobileButton>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <MobileMiniStat tone="teacher" label="Median" value={hasMarks?`${Math.round(classMedian)}%`:'—'} valueClass={MOBILE_TONES.teacher.accent} />
        <MobileMiniStat tone="teacher" label="On Target" value={hasMarks?`${Math.round((atOrAbove/rows.length)*100)}%`:'—'} valueClass="text-emerald-600 dark:text-emerald-400" />
        <MobileMiniStat tone="teacher" label="Top Score" value={hasMarks?`${Math.round(rows[0].avg)}%`:'—'} />
        <MobileMiniStat tone="teacher" label="At-Risk" value={support.length} valueClass="text-rose-600 dark:text-rose-400" />
      </div>
      <MobileCard tone="teacher" className="space-y-3">
        <MobileSectionTitle tone="teacher" action={<span className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{rows.length} of {roster.length} students</span>}>Grade Distribution</MobileSectionTitle>
        <MobileColumns tone="teacher" label={histogram.map(band=>`${band.label}: ${band.count}`).join(', ')} items={histogram.map((band,index)=>({id:band.label,label:band.label.replace('Below ','<'),value:band.count,percent:(band.count/histTop)*100,color:['bg-rose-500','bg-rose-400','bg-orange-500','bg-amber-400','bg-sky-400','bg-emerald-400','bg-emerald-500'][index]}))} />
      </MobileCard>
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<span className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>Class avg {hasMarks?`${Math.round(classAverage*10)/10}%`:'—'}</span>}>Assessment Breakdown</MobileSectionTitle>
        {breakdown.length?breakdown.map(({test,avg,sat})=><div key={test.id} className={`space-y-1.5 p-2.5 ${MOBILE_TONES.teacher.cardSoft}`}><div className="flex items-center justify-between gap-2"><div className="min-w-0"><div className="truncate text-xs font-bold">{test.title}</div><div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{sat} attempt{sat===1?'':'s'}</div></div><span className={`shrink-0 text-xs font-bold ${MOBILE_TONES.teacher.accent}`}>{avg}%</span></div><MobileBar percent={avg} /></div>):<p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>No submitted test from this batch yet.</p>}
      </MobileCard>
      <MobileCard tone="teacher" className="space-y-2.5">
        <MobileSectionTitle tone="teacher" action={<MobileButton tone="teacher" variant="ghost" className="!px-1.5 !h-6 !sc-text-10" onClick={()=>onOpenTab?.('create-test')}>+ Remedial CBT</MobileButton>}>Topic Weakness Heatmap</MobileSectionTitle>
        {topicRows.length?topicRows.map(row=><div key={row.label} className="space-y-1"><div className="flex items-center justify-between gap-2"><span className="truncate text-xs font-semibold">{row.label}</span><span className={`shrink-0 sc-text-10 font-bold ${MOBILE_TONES.teacher.muted}`}>{row.pct}% · {row.wrong} wrong</span></div><MobileBar percent={row.pct} /></div>):<p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>Topics appear here once this batch submits marked papers.</p>}
      </MobileCard>
      <MobileCard tone="teacher" className="flex items-center justify-between gap-2">
        <div><h2 className="text-xs font-bold">Class Target</h2><p className={`sc-text-11 ${MOBILE_TONES.teacher.muted}`}>{missingWork} paper{missingWork===1?'':'s'} not yet submitted</p></div>
        <div className="flex items-center gap-1.5"><MobileInput aria-label="Target percentage" type="number" min={1} max={100} value={target} onChange={e=>setTarget(Number(e.target.value))} className="!w-16" /><span className="text-xs">%</span></div>
      </MobileCard>
      {hasMarks && <MobileCard tone="teacher" className="space-y-2">
        <h2 className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Top of the Class</h2>
        {rows.slice(0,3).map((row,index)=><div key={row.id} className={`flex items-center justify-between gap-2 px-2.5 py-2 ${MOBILE_TONES.teacher.cardSoft}`}><span className="truncate text-xs font-bold">#{index+1} {row.name}</span><span className="shrink-0 text-xs font-bold text-emerald-600 dark:text-emerald-400">{row.avg}%{row.delta!==null&&row.delta>0?' ↗':''}</span></div>)}
      </MobileCard>}
      {support.length>0 && <MobileCard tone="teacher" className="space-y-2">
        <h2 className="text-xs font-bold text-rose-600 dark:text-rose-400">Needs Support</h2>
        {support.map(row=><div key={row.id} className={`space-y-1.5 px-2.5 py-2 ${MOBILE_TONES.teacher.cardSoft}`}><div className="flex items-center justify-between gap-2"><div className="min-w-0"><div className="truncate text-xs font-bold">{row.name}</div><div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{row.missing} missing{row.delta!==null?` · ${row.delta>0?'+':''}${row.delta} pts`:''}</div></div><span className="shrink-0 text-xs font-bold text-rose-600 dark:text-rose-400">{row.avg}%</span></div><div className="flex gap-1.5"><MobileButton tone="teacher" variant="solid" className="!h-7 !px-2.5 !sc-text-11" onClick={()=>remedialRef.current?.scrollIntoView({behavior:'smooth',block:'start'})}>Assign Pack</MobileButton><MobileButton tone="teacher" variant="ghost" className="!h-7 !px-2.5 !sc-text-11" onClick={()=>setCurrentView('chat')}>Chat</MobileButton></div></div>)}
      </MobileCard>}
      {rows.length>3 && <MobileCard tone="teacher" className="space-y-2"><h2 className="text-xs font-bold">All Students</h2>{rows.slice(3).map(row=><div key={row.id} className="flex items-center justify-between gap-2 sc-text-11"><span className="truncate">{row.name} <span className={MOBILE_TONES.teacher.muted}>· {row.recorded} recorded · {row.missing} missing</span></span><b>{row.avg}%</b></div>)}</MobileCard>}
      <div ref={remedialRef}>{remedial}</div>
    </MobileShell>}<DesktopShell className="h-full"><div className="gb-stack">
      <div className="toolbar">
        <div className="toolbar-field">
          <label htmlFor="report-class">Class</label>
          <select
            id="report-class"
            className="form-select form-select-sm"
            value={batch?.id || ''}
            onChange={(event) => setBatchId(event.target.value)}
          >
            {batches.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.standardClass ? ` · ${item.standardClass}` : ''}
              </option>
            ))}
          </select>
        </div>
        <span className="toolbar-actions">
          <button type="button" className="link-btn" onClick={exportCsv}>CSV ↗</button>
          <button type="button" className="link-btn" onClick={() => onOpenTab?.('gradebook')}>Gradebook →</button>
        </span>
        <p className="toolbar-note">
          {batch?.standardClass || 'Class'} · {roster.length} student
          {roster.length === 1 ? '' : 's'} ·{' '}
          <label className="target-field">
            target
            <input
              type="number"
              min={1}
              max={100}
              value={target}
              onChange={(event) => setTarget(Number(event.target.value))}
              aria-label="Target percentage"
            />
            %
          </label>
        </p>
      </div>

      <section className="stat-row" aria-label="Class summary">
        <div className="stat">
          <p className="stat-label">
            <TrendingUp className="ic" aria-hidden="true" />
            Class average
          </p>
          <p className="stat-value">
            {hasMarks ? one(classAverage) : '—'}
            <small>%</small>
          </p>
          <p className="stat-note">
            {hasMarks
              ? `${classAverage >= target ? '+' : ''}${one(classAverage - target)} pts vs ${target}% target`
              : 'No marked work yet'}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Target className="ic" aria-hidden="true" />
            Median student
          </p>
          <p className="stat-value">
            {hasMarks ? one(classMedian) : '—'}
            <small>%</small>
          </p>
          <p className="stat-note">
            {hasMarks ? 'Half the marked class is above this' : 'No marked work yet'}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <Users className="ic" aria-hidden="true" />
            At or above target
          </p>
          {/* Denominator is the marked roster, not the whole class: an
              unmarked student has no average, so counting them as "below
              target" would invent a verdict nobody has data for. */}
          <p className="stat-value">
            {atOrAbove}
            <small> of {rows.length} marked</small>
          </p>
          <p className="stat-note">
            {rows.length
              ? `${Math.round((atOrAbove / rows.length) * 100)}% of marked work`
              : 'No marked work yet'}
          </p>
        </div>
        <div className="stat">
          <p className="stat-label">
            <AlertTriangle className="ic" aria-hidden="true" />
            Missing work
          </p>
          <p className="stat-value">{missingWork}</p>
          <p className="stat-note">Entries not yet submitted</p>
        </div>
      </section>

      <div className="row g-4">
        <div className="col-xl-7">
          <section className="card-desk h-100" aria-labelledby="hist-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Student averages</p>
                <h2 id="hist-title" className="card-title">
                  Grade distribution
                </h2>
              </div>
              <button
                type="button"
                className="link-btn"
                aria-expanded={showHistTable}
                onClick={() => setShowHistTable((open) => !open)}
              >
                {showHistTable ? 'Hide table' : 'Show table'}
              </button>
            </header>
            <figure className="chart">
              <ul className="chart-legend">
                <li>
                  <span className="sw sw-ok" aria-hidden="true" />
                  50% and above
                </li>
                <li>
                  <span className="sw sw-low" aria-hidden="true" />
                  Below 50%, needs support
                </li>
              </ul>
              {rows.length ? (
                <div className="hist-plot">
                  {histogram.map((band) => (
                    <div className="hist-col" key={band.label}>
                      <span className="hist-val">{band.count}</span>
                      <span
                        className={`hist-bar${band.lo < 50 ? ' is-low' : ''}`}
                        style={{
                          height: `${band.count ? Math.max(6, (band.count / histTop) * 100) : 2}%`,
                        }}
                      />
                      <span className="hist-tick">{band.label.replace('%', '')}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty-note">No submitted paper yet — the distribution appears here.</p>
              )}
              <figcaption className="chart-caption">
                Number of students in each band of term average.
              </figcaption>
              <div className={`overflow-x-auto chart-table-wrap${showHistTable ? ' is-shown' : ''}`}>
                <table className="chart-table">
                  <caption className="visually-hidden">Students per average band</caption>
                  <thead>
                    <tr>
                      <th scope="col">Average band</th>
                      <th scope="col">Students</th>
                    </tr>
                  </thead>
                  <tbody>
                    {histogram.map((band) => (
                      <tr key={band.label}>
                        <th scope="row">{band.label}</th>
                        <td>{band.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </figure>
          </section>
        </div>

        <div className="col-xl-5">
          <section className="card-desk h-100" aria-labelledby="br-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">
                  Mean score per task
                  {breakdown.length ? ` · ${breakdown.length} papers` : ''}
                </p>
                <h2 id="br-title" className="card-title">
                  Assessment breakdown
                </h2>
              </div>
            </header>
            {breakdown.length ? (
              /* Focusable so a keyboard can scroll the list without tabbing
                 through every row; the card itself stays one fixed height. */
              <ul className="br-list" tabIndex={0} aria-label="Assessment breakdown">
                {breakdown.map((row) => (
                  <li className="br-item" key={row.test.id}>
                    <span className="br-title">
                      <span className={`gb-type ${TONE[row.test.testType] || 't-test'}`}>
                        {row.test.testType.replace(' Test', '').replace('Institution ', '')}
                      </span>
                      {row.test.title}
                    </span>
                    <span className="br-val">{one(row.avg)}%</span>
                    <span className="br-bar">
                      <span style={{ width: `${Math.max(0, Math.min(100, row.avg))}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">
                Nothing marked yet. A paper appears here once a student submits it.
              </p>
            )}
          </section>
        </div>

        <div className="col-12">
          <section className="card-desk" aria-labelledby="heat-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Where marks are lost · weakest first</p>
                <h2 id="heat-title" className="card-title">
                  Topic weakness heatmap
                </h2>
              </div>
              <button type="button" className="link-btn" onClick={() => onOpenTab?.('create-test')}>+ Remedial CBT</button>
            </header>
            {topicRows.length ? (
              <ul className="heat-list">
                {topicRows.map((row) => (
                  <li className="heat-row" key={row.label}>
                    <span className="heat-label">{row.label}</span>
                    <span className="heat-track">
                      <span className={`heat-fill ${heatTone(row.pct)}`} style={{ width: `${Math.max(4, row.pct)}%` }} />
                    </span>
                    <span className="heat-val">{row.pct}%</span>
                    <span className="heat-wrong">{row.wrong} wrong</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">Topics appear here once this batch submits marked papers.</p>
            )}
          </section>
        </div>

        <div className="col-lg-6">
          <section className="card-desk h-100" aria-labelledby="top-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">Highest term averages</p>
                <h2 id="top-title" className="card-title">
                  Top of the class
                </h2>
              </div>
            </header>
            {rows.length ? (
              <ol className="people">
                {rows.slice(0, 5).map((row) => (
                  <li className="person" key={row.id}>
                    <span className={`avatar ${avatarTone(row.id)}`} aria-hidden="true">
                      {initials(row.name)}
                    </span>
                    <span className="person-main">
                      <span className="person-name">{row.name}</span>
                      <span className="person-note">
                        {row.delta === null ? (
                          `${row.recorded} paper${row.recorded === 1 ? '' : 's'} marked`
                        ) : (
                          <>
                            {/* reports.html puts an arrow before this line; the
                                classes for it were in the sheet but unused. */}
                            {row.delta >= 0 ? (
                              <TrendingUp className="ic ic-up" aria-hidden="true" />
                            ) : (
                              <TrendingDown className="ic ic-down" aria-hidden="true" />
                            )}
                            Recent work {row.delta >= 0 ? 'up' : 'down'} {Math.abs(row.delta)} pts
                          </>
                        )}
                      </span>
                    </span>
                    <span className={`person-avg ${bandClass(row.avg)}`}>{one(row.avg)}%</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="empty-note">No marked work yet.</p>
            )}
          </section>
        </div>

        <div className="col-lg-6">
          <section className="card-desk h-100" aria-labelledby="risk-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">
                  10+ pts below target, 2+ missing, or falling
                </p>
                <h2 id="risk-title" className="card-title">
                  Needs support
                </h2>
              </div>
            </header>
            {support.length ? (
              <ul className="people">
                {support.map((row) => (
                  <li className="person" key={row.id}>
                    <span className={`avatar ${avatarTone(row.id)}`} aria-hidden="true">
                      {initials(row.name)}
                    </span>
                    <span className="person-main">
                      <span className="person-name">{row.name}</span>
                      <span className="person-tags">
                        {row.avg <= target - 10 && (
                          <span className="tag-risk">
                            {Math.round(target - row.avg)} pts below target
                          </span>
                        )}
                        {row.missing >= 2 && <span className="tag-risk">{row.missing} missing</span>}
                        {row.delta !== null && row.delta <= -5 && (
                          <span className="tag-risk">down {Math.abs(row.delta)} pts</span>
                        )}
                      </span>
                    </span>
                    <span className={`person-avg ${bandClass(row.avg)}`}>{one(row.avg)}%</span>
                    <span className="person-actions">
                      <button type="button" className="btn-mini" onClick={() => remedialRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Assign Pack</button>
                      <button type="button" className="btn-mini" onClick={() => setCurrentView('chat')}>Chat</button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-note">No student meets the support criteria.</p>
            )}
          </section>
        </div>

        {!isMobileViewport && <div className="col-12" ref={remedialRef}>{remedial}</div>}

        <div className="col-12">
          <section className="card-desk" aria-labelledby="cmp-title">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">All classes · earlier work to recent work</p>
                <h2 id="cmp-title" className="card-title">
                  Comparison across classes
                </h2>
              </div>
              <button
                type="button"
                className="link-btn"
                aria-expanded={showCmpTable}
                onClick={() => setShowCmpTable((open) => !open)}
              >
                {showCmpTable ? 'Hide table' : 'Show table'}
              </button>
            </header>
            <figure className="chart">
              <ul className="chart-legend">
                <li>
                  <span className="sw-dot sw-dot-hollow" aria-hidden="true" />
                  Earlier marks
                </li>
                <li>
                  <span className="sw-dot" aria-hidden="true" />
                  Recent marks
                </li>
                <li>
                  <span className="sw-tick" aria-hidden="true" />
                  Target
                </li>
              </ul>
              {comparison.length ? (
                <ul className="cmp-list">
                  {comparison.map((row) => (
                    <li
                      className={`cmp-row${row.id === batch?.id ? ' is-current' : ''}`}
                      key={row.id}
                    >
                      <span className="cmp-label">{row.label}</span>
                      <span className="cmp-track">
                        <span className="cmp-target" style={{ left: place(target) }} />
                        {row.earlier !== null && (
                          <span
                            className="cmp-line"
                            style={{
                              left: place(Math.min(row.earlier, row.recent)),
                              width: `${Math.abs(
                                ((row.recent - row.earlier) / 60) * 100,
                              )}%`,
                            }}
                          />
                        )}
                        {row.earlier !== null && (
                          <span
                            className="cmp-dot is-prev"
                            style={{ left: place(row.earlier) }}
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className="cmp-dot is-now"
                          style={{ left: place(row.recent) }}
                          aria-hidden="true"
                        />
                        <span className="cmp-val" style={{ left: place(row.recent) }}>
                          {one(row.recent)}%
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty-note">No class has marked work yet.</p>
              )}
              <figcaption className="chart-caption">
                Mean student average per class, earlier half of its marked work against the recent
                half.
              </figcaption>
              <div className={`overflow-x-auto chart-table-wrap${showCmpTable ? ' is-shown' : ''}`}>
                <table className="chart-table">
                  <caption className="visually-hidden">Class averages, earlier and recent</caption>
                  <thead>
                    <tr>
                      <th scope="col">Class</th>
                      <th scope="col">Earlier</th>
                      <th scope="col">Recent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.map((row) => (
                      <tr key={row.id}>
                        <th scope="row">{row.label}</th>
                        <td>{row.earlier === null ? '—' : `${one(row.earlier)}%`}</td>
                        <td>{`${one(row.recent)}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </figure>
          </section>
        </div>
      </div>

      <p className="gb-note">
        <ClipboardList className="ic" aria-hidden="true" />
        Figures are read from submitted attempts in the gradebook — nothing here is typed in by
        hand.
      </p>
    </div></DesktopShell></>);
};

export default TeacherPerformance;
