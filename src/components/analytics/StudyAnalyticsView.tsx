import { ReadinessDetails, ReadinessTiles } from '../preparation/ReadinessOverview';
import { Pill, TileGroup, StatTile, analyticsCardClass } from './AnalyticsUI';
import { PrepSyncNotice } from '../preparation/PrepUI';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobileKpi, MobileKpiGrid, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import type { Question, SubjectName } from '../../types';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { HeatmapCalendar } from './HeatmapCalendar';
import { PhoneSubjectSplit, PhoneTimeCharts } from './PhoneStudyCharts';
import { MistakeReasonSummary } from '../family/MistakeReasons';
import { safeLazy } from '../../lib/safeLazy';
// safeLazy: same deploy-safe recovery as the shell's screens — a chunk that
// 404s after a redeploy retries, then reloads once onto fresh assets instead
// of dead-ending on an error card (see lib/safeLazy.ts).
const PerformanceTrendsAnalytics = safeLazy(() => import('../dashboard/PerformanceTrendsAnalytics').then((m) => ({ default: m.PerformanceTrendsAnalytics })));
import {
  analyzeStudyPatterns,
  computeStreak,
  dayKey,
  formatHour,
  formatMinutes,
  minutesByDay,
  weekdayLabel,
} from '../../lib/studyKit';
import { ownAttempts } from '../../lib/preparation';
import { consumeAnalyticsOpen, type AnalyticsPaperFocus, type AnalyticsOpenRequest } from '../../lib/studyHandoff';
import { examMatches } from '../../lib/pyqExamMatch';
import { PYQ_SUBJECTS } from '../../lib/pyqSubjects';
import { markingFor } from '../../lib/questionTaxonomy';
import {
  formatDuration,
  formatPaperTitle,
  paperShiftBadge,
  shortPaperSubjectLabel,
  subjectScopedVerdicts,
  timeSpentSeconds,
} from '../../lib/pyqStats';
import {
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  Pause,
  Square,
  Plus,
  Trash2,
  Sparkles,
  Target,
  TrendingUp,
  Coffee,
  Moon,
  Sun,
  X,
} from 'lucide-react';

/**
 * Study Analytics — the analytics hub that was missing.
 *
 * Before this existed the app had test-score trends only: no heatmap calendar,
 * no time tracking and no study-pattern analysis anywhere. All three are derived
 * here from one honest source: `allSessions`, which is the focus timer + logged
 * blocks + every finished CBT attempt (its own duration). Nothing is faked and
 * nothing is pre-seeded, so a new account correctly shows an empty calendar.
 */

type Tab = 'overview' | 'time' | 'patterns' | 'performance';

// Card ki ek hi definition — `AnalyticsUI` se (readiness cards bhi wahi
// use karte hain, isliye dono taraf same shape rehta hai).
const card = analyticsCardClass;
const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';
const HOUR_LABELS = ['00', '03', '06', '09', '12', '15', '18', '21'];

const paperSubjectPillClass = (subject: string): string => {
  switch (subject) {
    case 'Physics':
      return 'bg-sky-950/60 border-sky-500/30 text-sky-300';
    case 'Chemistry':
      return 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300';
    case 'Mathematics':
      return 'bg-violet-950/60 border-violet-500/30 text-violet-300';
    case 'Biology':
      return 'bg-rose-950/60 border-rose-500/30 text-rose-300';
    case 'Computer Science':
      return 'bg-cyan-950/60 border-cyan-500/30 text-cyan-300';
    case 'English':
    case 'English Proficiency':
      return 'bg-amber-950/60 border-amber-500/30 text-amber-300';
    case 'Logical Reasoning':
      return 'bg-indigo-950/60 border-indigo-500/30 text-indigo-300';
    default:
      return 'bg-slate-800 border-slate-700 text-slate-300';
  }
};

export const StudyAnalyticsView: React.FC<{ initialRequest?: AnalyticsOpenRequest | null; /** Set when the phone screen draws the tab strip itself. */ phoneTab?: Tab; phoneDays?: number }> = ({ initialRequest, phoneTab, phoneDays = 30 }) => {
  const { allSessions, focus, startFocus, pauseFocus, resumeFocus, stopFocus, logSession, deleteSession } = useStudy();
  const { questions = [], testAttempts, currentUser, triggerAIQuickPrompt, currentExam, setCurrentView, viewAttemptResult } = useApp();
  const { events, rows, startPractice } = usePreparation();
  const [pendingAnalytics] = useState(() => initialRequest === undefined ? consumeAnalyticsOpen(false) : initialRequest);
  useEffect(() => { if (initialRequest === undefined) consumeAnalyticsOpen(); }, [initialRequest]);
  const [tab, setTab] = useState<Tab>(() => phoneTab ?? pendingAnalytics?.tab ?? 'overview');
  const [focusedPaper, setFocusedPaper] = useState<AnalyticsPaperFocus | null>(
    () => pendingAnalytics?.paper ?? null,
  );
  const studentAttempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id),
    [testAttempts, currentUser.id],
  );
  // The caption names the current exam — count only that exam's attempts.
  const examAttemptCount = useMemo(
    () => ownAttempts(testAttempts, currentUser.id, currentExam).length,
    [testAttempts, currentUser.id, currentExam],
  );

  const focusedPaperStatus = useMemo(() => {
    if (!focusedPaper) return null;
    const liveMatching = questions.filter(
      (q) =>
        examMatches(q.examType, focusedPaper.exam) &&
        q.year === focusedPaper.year &&
        (q.shiftOrSet || '') === (focusedPaper.shift ?? ''),
    );
    const byId = new Map<string, { id: string; subject: SubjectName; chapter: string }>();
    for (const q of liveMatching) {
      byId.set(q.id, { id: q.id, subject: q.subject, chapter: q.chapter });
    }
    for (const stub of focusedPaper.questionStubs ?? []) {
      if (!byId.has(stub.id)) {
        byId.set(stub.id, {
          id: stub.id,
          subject: stub.subject as SubjectName,
          chapter: stub.chapter,
        });
      }
    }
    const paperRows = [...byId.values()];
    const verdicts = subjectScopedVerdicts(paperRows, events, studentAttempts, rows);
    const scheme = markingFor(focusedPaper.exam);
    const subjectOrder = new Map<string, number>(PYQ_SUBJECTS.map((s, idx) => [s, idx]));
    const perSubject = new Map<
      SubjectName,
      { subject: SubjectName; total: number; correct: number; wrong: number }
    >();

    let correct = 0;
    let wrong = 0;
    for (const q of paperRows) {
      const bucket = perSubject.get(q.subject) ?? {
        subject: q.subject,
        total: 0,
        correct: 0,
        wrong: 0,
      };
      bucket.total++;
      const v = verdicts.get(q.id);
      if (v) {
        if (v.correct) {
          correct++;
          bucket.correct++;
        } else {
          wrong++;
          bucket.wrong++;
        }
      }
      perSubject.set(q.subject, bucket);
    }

    const total = paperRows.length;
    const solved = correct + wrong;
    const left = Math.max(0, total - solved);
    const solvedPct = total ? Math.round((solved / total) * 100) : 0;
    const accuracy = solved ? Math.round((correct / solved) * 100) : null;
    const totalMarks = Math.round(total * scheme.marksPerQuestion * 100) / 100;
    const netMarks = solved
      ? Math.round((correct * scheme.marksPerQuestion - wrong * scheme.negativeMarks) * 100) / 100
      : null;
    const spent = timeSpentSeconds(
      paperRows as unknown as Question[],
      studentAttempts,
      null,
    );

    const paperIds = new Set(paperRows.map((q) => q.id));
    const matchingAttempts = studentAttempts
      .filter((a) => {
        if (a.testTitle && a.testTitle.toLowerCase().includes(focusedPaper.label.toLowerCase())) {
          return true;
        }
        return Object.keys(a.questionResponses || {}).some((qid) => paperIds.has(qid));
      })
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));

    const subjects = [...perSubject.values()]
      .sort((a, b) => (subjectOrder.get(a.subject) ?? 99) - (subjectOrder.get(b.subject) ?? 99))
      .map((s) => {
        const subSolved = s.correct + s.wrong;
        return {
          ...s,
          solved: subSolved,
          left: Math.max(0, s.total - subSolved),
          solvedPct: s.total ? Math.round((subSolved / s.total) * 100) : 0,
          accuracy: subSolved ? Math.round((s.correct / subSolved) * 100) : null,
        };
      });

    return {
      paper: focusedPaper,
      liveQuestions: liveMatching,
      total,
      correct,
      wrong,
      solved,
      left,
      solvedPct,
      accuracy,
      totalMarks,
      netMarks,
      scheme,
      spent,
      subjects,
      matchingAttempts,
      badge: paperShiftBadge(focusedPaper.label, focusedPaper.shift),
    };
  }, [focusedPaper, questions, events, studentAttempts, rows]);
  // Readiness ka reporting period bhi isi page ka control hai (pehle wo
  // upar chipke hue alag panel me tha).
  const [readinessDays, setReadinessDays] = useState<number>(30);
  const [selectedDay, setSelectedDay] = useState<string | null>(dayKey());
  const [tick, setTick] = useState(0);
  const [manual, setManual] = useState({ minutes: '45', subject: 'Physics' as SubjectName | 'General', topic: '' });
  /**
   * Why the "Log block" click did nothing.
   *
   * The handler used to `return` silently on a blank or zero minute field, so the
   * button looked dead: no row, no message, nothing to correct. And there was no
   * ceiling at all, so one fat-fingered `99999` claimed 69 days of study on a
   * single click (`max={600}` on the input is only an arrow-key hint — typed text
   * ignores it). Now the form says what it wants.
   */
  const [manualError, setManualError] = useState('');
  const [timerForm, setTimerForm] = useState({ minutes: 25, subject: 'Physics' as SubjectName | 'General', topic: '' });
  const [flash, setFlash] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const tickRef = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);

  // The timer must not re-render the whole app every second — this view's local
  // clock is enough, and the context only stores start/pause marks.
  useEffect(() => {
    if (focus.status !== 'running') {
      if (tickRef.current) window.clearInterval(tickRef.current);
      tickRef.current = null;
      return;
    }
    tickRef.current = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, [focus.status]);

  const elapsedSeconds = useMemo(() => {
    void tick;
    const base = focus.elapsedBeforePause || 0;
    return focus.status === 'running' && focus.startedAt ? base + Math.floor((Date.now() - focus.startedAt) / 1000) : base;
  }, [focus, tick]);

  const byDay = useMemo(() => minutesByDay(allSessions), [allSessions]);
  const patterns = useMemo(() => analyzeStudyPatterns(allSessions), [allSessions]);

  const todayMinutes = byDay[dayKey()] || 0;
  const streak = useMemo(() => computeStreak(allSessions), [allSessions]);

  const weekMinutes = useMemo(() => {
    const cut = Date.now() - 7 * 86_400_000;
    return allSessions.filter((s) => new Date(`${s.day}T23:59:59`).getTime() >= cut).reduce((sum, s) => sum + s.minutes, 0);
  }, [allSessions]);

  const dayDetail = useMemo(
    () => (selectedDay ? allSessions.filter((s) => s.day === selectedDay) : []),
    [allSessions, selectedDay]
  );

  const sourceTotals = useMemo(() => {
    const out: Record<string, number> = {};
    for (const s of allSessions) out[s.source] = (out[s.source] || 0) + s.minutes;
    return out;
  }, [allSessions]);

  const weekdayTotals = useMemo(() => {
    const totals = Array(7).fill(0) as number[];
    for (let d = 0; d < 7; d++) totals[d] = patterns.grid[d].reduce((a, b) => a + b, 0);
    return totals;
  }, [patterns]);

  const hourTotals = useMemo(() => {
    const totals = Array(24).fill(0) as number[];
    for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) totals[h] += patterns.grid[d][h];
    return totals;
  }, [patterns]);

  const maxHour = Math.max(1, ...hourTotals);
  const maxWeekday = Math.max(1, ...weekdayTotals);
  const gridMax = Math.max(1, ...patterns.grid.flat());
  // A 24-column heatmap is useful on a wide screen but becomes a blind
  // horizontal pan on a phone. Collapse the same data into four meaningful
  // day-parts for the mobile summary; the detailed grid remains on tablet+
  // and no information is fabricated or discarded.
  const mobileDayParts = useMemo(
    () => [
      { label: 'Morning', hours: '6–11', minutes: hourTotals.slice(6, 12).reduce((a, b) => a + b, 0) },
      { label: 'Afternoon', hours: '12–16', minutes: hourTotals.slice(12, 17).reduce((a, b) => a + b, 0) },
      { label: 'Evening', hours: '17–21', minutes: hourTotals.slice(17, 22).reduce((a, b) => a + b, 0) },
      { label: 'Night', hours: '22–5', minutes: [...hourTotals.slice(22), ...hourTotals.slice(0, 6)].reduce((a, b) => a + b, 0) },
    ],
    [hourTotals]
  );

  const statTiles = [
    { label: 'Today', value: formatMinutes(todayMinutes), icon: Sun, tone: 'text-cyan-300', hint: 'logged on this device + finished tests' },
    { label: 'Last 7 days', value: formatMinutes(weekMinutes), icon: Activity, tone: 'text-blue-300', hint: `${allSessions.filter((s) => new Date(`${s.day}T23:59:59`).getTime() >= Date.now() - 7 * 86_400_000).length} blocks` },
    { label: 'Streak', value: `${streak}d`, icon: Flame, tone: 'text-amber-300', hint: streak >= 3 ? 'Momentum — protect it today' : 'Study today to start it' },
    { label: 'Consistency', value: `${patterns.consistency}%`, icon: Target, tone: 'text-emerald-300', hint: 'active days in the last 14' },
    { label: 'Avg / active day', value: formatMinutes(patterns.avgMinutesPerActiveDay), icon: Clock, tone: 'text-purple-300', hint: `${patterns.activeDays} day${patterns.activeDays === 1 ? '' : 's'} logged` },
    { label: 'Longest block', value: formatMinutes(patterns.longestSessionMinutes), icon: TrendingUp, tone: 'text-rose-300', hint: 'single sitting' },
  ];

  const fmtClock = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h > 0 ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const timerTargetSecs = (timerForm.minutes || focus.targetMinutes) * 60;
  const progress = Math.min(100, Math.round((elapsedSeconds / Math.max(60, timerTargetSecs)) * 100));

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        {!phoneTab && <MobilePillStrip items={[{ id: 'overview', label: 'Overview', active: tab === 'overview' }, { id: 'time', label: 'Time', active: tab === 'time' }, { id: 'patterns', label: 'Patterns', active: tab === 'patterns' }, { id: 'performance', label: 'Performance', active: tab === 'performance' }]} onSelect={(id) => setTab(id as Tab)} />}
        {tab === 'overview' && (
          <>
            <MobileKpiGrid cols={2}>
              <MobileKpi tone="student" label="Study time" value={String(allSessions.reduce((n, s) => n + s.minutes, 0))} sub="minutes logged" />
              <MobileKpi tone="student" label="Sessions" value={String(allSessions.length)} sub={`${testAttempts.length} test attempts`} />
            </MobileKpiGrid>
            <MobileCard tone="student" className="flex flex-wrap gap-2">
              <MobileButton tone="student" variant="ghost" onClick={() => triggerAIQuickPrompt('Analyse my study patterns from the last 30 days and suggest one change.')}>AI study insight</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => triggerAIQuickPrompt('Based on my recent test attempts, which chapters should I revise first?')}>AI revision plan</MobileButton>
            </MobileCard>
          </>
        )}
        {tab === 'time' && (
          <>
            <PhoneTimeCharts sessions={allSessions.filter((s) => s.userId === currentUser.id)} days={phoneDays} />
            <MobileCard tone="student" className="space-y-2">
              <p className="text-sm font-bold">Focus timer</p>
              <p className="sc-text-11">{focus.subject} · {focus.status}{focus.targetMinutes ? ` · target ${focus.targetMinutes} min` : ''}</p>
              <div className="flex gap-2">
                <MobileInput tone="student" type="number" value={timerForm.minutes} onChange={(e) => setTimerForm({ ...timerForm, minutes: Math.max(1, Number(e.target.value) || 1) })} />
                <MobileInput tone="student" placeholder="Topic" value={timerForm.topic} onChange={(e) => setTimerForm({ ...timerForm, topic: e.target.value })} />
              </div>
              <div className="flex flex-wrap gap-2">
                {focus.status === 'idle' && <MobileButton tone="student" variant="solid" onClick={() => startFocus({ minutes: timerForm.minutes, topic: timerForm.topic, subject: timerForm.subject })}>Start focus</MobileButton>}
                {focus.status === 'running' && <MobileButton tone="student" variant="ghost" onClick={() => pauseFocus()}>Pause</MobileButton>}
                {focus.status === 'paused' && <MobileButton tone="student" variant="solid" onClick={() => resumeFocus()}>Resume</MobileButton>}
                {focus.status !== 'idle' && <MobileButton tone="student" variant="ghost" onClick={() => { const mins = stopFocus(); setFlash(mins ? `Logged ${mins} min` : 'Focus stopped'); }}>Stop & log</MobileButton>}
              </div>
            </MobileCard>
            <MobileCard tone="student" className="space-y-2">
              <p className="text-sm font-bold">Log a study block</p>
              <div className="flex gap-2">
                <MobileInput tone="student" type="number" value={manual.minutes} onChange={(e) => setManual({ ...manual, minutes: e.target.value })} />
                <MobileSelect tone="student" value={manual.subject} onChange={(e) => setManual({ ...manual, subject: e.target.value as typeof manual.subject })}>
                  {['General', 'Physics', 'Chemistry', 'Mathematics', 'Biology'].map((subName) => <option key={subName} value={subName}>{subName}</option>)}
                </MobileSelect>
              </div>
              <MobileInput tone="student" placeholder="Topic (optional)" value={manual.topic} onChange={(e) => setManual({ ...manual, topic: e.target.value })} />
              {manualError && <p className="sc-text-11 text-amber-500" role="alert">{manualError}</p>}
              <MobileButton tone="student" variant="solid" onClick={() => {
                const minutes = Math.floor(Number(manual.minutes));
                if (!minutes || minutes <= 0) { setManualError('Minute 1 se zyada honi chahiye.'); return; }
                if (minutes > 1440) { setManualError('Ek din me 1440 minute (24 ghante) se zyada nahi ho sakta.'); return; }
                setManualError('');
                logSession({ minutes, subject: manual.subject, topic: manual.topic || 'Self-logged study', source: 'manual', at: selectedDay ? new Date(`${selectedDay}T12:00:00`) : new Date() });
                setManual({ ...manual, topic: '' });
              }}>Log block</MobileButton>
            </MobileCard>
            <MobileSectionTitle tone="student">Recent sessions</MobileSectionTitle>
            {allSessions.slice(0, 12).map((s) => (
              <MobileRowCard key={s.id} tone="student" title={s.topic} sub={`${s.subject} · ${s.day} · ${s.source.replace('-', ' ')}`} right={
                <span className="flex items-center gap-1">
                  <MobileBadge tone="student">{s.minutes} min</MobileBadge>
                  <MobileButton tone="student" variant="ghost" onClick={() => deleteSession(s.id)}>Delete</MobileButton>
                </span>
              } />
            ))}
          </>
        )}
        {tab === 'patterns' && (
          <>
            <MistakeReasonSummary />
            <PhoneSubjectSplit sessions={allSessions.filter((s) => s.userId === currentUser.id)} days={phoneDays} />
            {allSessions.length === 0 && <p className="sc-text-11">Log study time to see your patterns here.</p>}
          </>
        )}
        {tab === 'performance' && (
          <>
            <MobileSectionTitle tone="student">Test attempts</MobileSectionTitle>
            {testAttempts.length === 0 && <p className="sc-text-11">No attempts yet — take a test to see performance.</p>}
            {testAttempts.slice(0, 12).map((attempt) => (
              <MobileRowCard key={attempt.id} tone="student" title={attempt.testTitle || 'Untitled paper'} sub={`${attempt.score}/${attempt.maxScore} · ${attempt.accuracy}% accuracy`} right={
                <MobileButton tone="student" variant="ghost" onClick={() => viewAttemptResult(attempt)}>View</MobileButton>
              } />
            ))}
          </>
        )}
        {flash && <p className="sc-text-11 text-emerald-500" role="status">{flash}</p>}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-5 max-w-[1400px] mx-auto pb-12">
      {/* Header — ek hi hero: exam readiness + study analytics.
          Pehle yahan upar alag blue "Exam readiness overview" panel hota tha,
          aur uske neeche ye indigo banner — do design, do page jaisa lagta tha. */}
      <div className="nested-hero p-5 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950/70 to-slate-900 border border-indigo-500/30 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Pill tone="indigo">Study Analytics</Pill>
            <Pill tone="cyan">Exam Readiness</Pill>
            <span className="text-xs text-slate-400 font-mono">
              {currentExam} • {examAttemptCount} attempt{examAttemptCount === 1 ? '' : 's'} •{' '}
              {allSessions.length} time blocks
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            {currentUser.name?.split(' ')[0] || 'You'}, here is exactly how you study
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            Exam readiness, heatmap calendar, time tracking and pattern analysis — sab tumhare asli sessions
            aur finished CBT attempts se. Koi predicted percentile ya rank nahi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => setTab('time')}>
            <Play className="w-4 h-4" /> Start focus block
          </Button>
          <Button
            variant="ghost"
            className="text-violet-300"
            onClick={() =>
              triggerAIQuickPrompt(
                `Analyse my study pattern: ${formatMinutes(patterns.totalMinutes)} logged, ${patterns.consistency}% consistency, best hour ${
                  patterns.bestHour ? formatHour(patterns.bestHour.hour) : 'unknown'
                }, ${patterns.lateNightPct}% late-night. Tell me the two changes with the highest marks-per-hour payoff for ${currentExam}.`
              )
            }
          >
            <Sparkles className="w-4 h-4" /> Ask AI to coach me
          </Button>
        </div>
      </div>

      {/* Storage/sync ki halat — readiness ka hissa pehle yahan dikhata tha, aur
          wo honesty signal rehna chahiye (device par hai ya cloud par). */}
      <PrepSyncNotice />

      {/* Focused PYQ shift paper status — opened via the Stats button on a PYQ shift card */}
      {focusedPaperStatus && (
        <section
          id="focused-paper-status"
          aria-label={`${focusedPaperStatus.paper.label} status`}
          className={`${card} space-y-4 border-indigo-500/40`}
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="indigo">PYQ Shift Status</Pill>
                <Pill
                  tone={
                    focusedPaperStatus.total > 0 &&
                    focusedPaperStatus.solved >= focusedPaperStatus.total
                      ? 'emerald'
                      : focusedPaperStatus.solved > 0
                        ? 'cyan'
                        : 'slate'
                  }
                >
                  {focusedPaperStatus.total > 0 &&
                  focusedPaperStatus.solved >= focusedPaperStatus.total
                    ? 'Completed'
                    : focusedPaperStatus.solved > 0
                      ? 'In Progress'
                      : 'Not Started'}
                </Pill>
                {focusedPaperStatus.badge && (
                  <Pill tone={focusedPaperStatus.badge.kind === 'morning' ? 'amber' : 'indigo'}>
                    {focusedPaperStatus.badge.text}
                  </Pill>
                )}
                <span className="text-xs text-slate-400 font-mono">
                  {focusedPaperStatus.paper.exam} · {focusedPaperStatus.paper.year}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                {formatPaperTitle(focusedPaperStatus.paper.label)}
              </h2>
              <p className="text-xs text-slate-400">
                {focusedPaperStatus.total}{' '}
                {focusedPaperStatus.total === 1 ? 'Question' : 'Questions'} ·{' '}
                {focusedPaperStatus.totalMarks} Marks ·{' '}
                {focusedPaperStatus.subjects.length}{' '}
                {focusedPaperStatus.subjects.length === 1 ? 'Subject' : 'Subjects'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {focusedPaperStatus.liveQuestions.length > 0 && (
                <Button
                  variant="primary"
                  onClick={() => {
                    try {
                      startPractice(
                        focusedPaperStatus.liveQuestions,
                        `${focusedPaperStatus.paper.year} · ${focusedPaperStatus.paper.label}`,
                      );
                    } catch {
                      setCurrentView('pyq');
                    }
                  }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Practice Paper
                </Button>
              )}
              <Button variant="secondary" onClick={() => setCurrentView('pyq')}>
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to PYQ
              </Button>
              <Button
                variant="ghost"
                aria-label="Dismiss paper status"
                title="Dismiss paper status"
                onClick={() => setFocusedPaper(null)}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Segmented progress bar + accuracy */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm text-slate-300">
                <span className="font-bold text-white">
                  {focusedPaperStatus.solved} / {focusedPaperStatus.total}
                </span>{' '}
                Solved ({focusedPaperStatus.solvedPct}%)
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  focusedPaperStatus.accuracy !== null
                    ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {focusedPaperStatus.accuracy !== null
                  ? `${focusedPaperStatus.accuracy}% Accuracy`
                  : 'Not Started'}
              </span>
            </div>

            <div
              className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex gap-0.5"
              role="progressbar"
              aria-label={`${focusedPaperStatus.paper.label} overall progress`}
              aria-valuemin={0}
              aria-valuemax={focusedPaperStatus.total}
              aria-valuenow={focusedPaperStatus.solved}
            >
              {focusedPaperStatus.correct > 0 && (
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${
                      focusedPaperStatus.total
                        ? (focusedPaperStatus.correct / focusedPaperStatus.total) * 100
                        : 0
                    }%`,
                  }}
                />
              )}
              {focusedPaperStatus.wrong > 0 && (
                <div
                  className="h-full rounded-full bg-rose-500 transition-all"
                  style={{
                    width: `${
                      focusedPaperStatus.total
                        ? (focusedPaperStatus.wrong / focusedPaperStatus.total) * 100
                        : 0
                    }%`,
                  }}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                <span>{focusedPaperStatus.correct} Correct</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
                <span>{focusedPaperStatus.wrong} Wrong</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                <span>{focusedPaperStatus.left} Left</span>
              </span>
            </div>
          </div>

          {/* 4 honest summary tiles */}
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <StatTile
              label="Questions Solved"
              value={`${focusedPaperStatus.solved} / ${focusedPaperStatus.total}`}
              icon={CheckCircle2}
              tone="text-emerald-300"
              hint={`${focusedPaperStatus.solvedPct}% of this shift covered`}
            />
            <StatTile
              label="Shift Accuracy"
              value={
                focusedPaperStatus.accuracy !== null
                  ? `${focusedPaperStatus.accuracy}%`
                  : '—'
              }
              icon={Target}
              tone="text-cyan-300"
              hint={
                focusedPaperStatus.solved > 0
                  ? `${focusedPaperStatus.correct} correct · ${focusedPaperStatus.wrong} wrong`
                  : 'Solve questions to measure accuracy'
              }
            />
            <StatTile
              label="Net Score (Latest)"
              value={
                focusedPaperStatus.netMarks !== null
                  ? `${focusedPaperStatus.netMarks} / ${focusedPaperStatus.totalMarks}`
                  : '—'
              }
              icon={Award}
              tone="text-amber-300"
              hint={`+${focusedPaperStatus.scheme.marksPerQuestion} / -${focusedPaperStatus.scheme.negativeMarks} marking`}
            />
            <StatTile
              label="Time Logged"
              value={formatDuration(focusedPaperStatus.spent)}
              icon={Clock}
              tone="text-indigo-300"
              hint={`${focusedPaperStatus.matchingAttempts.length} submitted test attempt${
                focusedPaperStatus.matchingAttempts.length === 1 ? '' : 's'
              }`}
            />
          </div>

          {/* Subject-wise breakdown */}
          {focusedPaperStatus.subjects.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs uppercase tracking-wider font-bold text-slate-400">
                Subject-wise Breakdown
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {focusedPaperStatus.subjects.map((sub) => (
                  <div
                    key={sub.subject}
                    className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${paperSubjectPillClass(
                          sub.subject,
                        )}`}
                      >
                        {shortPaperSubjectLabel(sub.subject)} · {sub.total}
                      </span>
                      <span className="text-xs font-semibold text-slate-300">
                        {sub.accuracy !== null ? `${sub.accuracy}% Acc` : 'Not started'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden flex gap-0.5">
                      {sub.correct > 0 && (
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${(sub.correct / sub.total) * 100}%` }}
                        />
                      )}
                      {sub.wrong > 0 && (
                        <div
                          className="h-full rounded-full bg-rose-500"
                          style={{ width: `${(sub.wrong / sub.total) * 100}%` }}
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>
                        {sub.solved}/{sub.total} solved
                      </span>
                      <span>
                        {sub.correct}C · {sub.wrong}W · {sub.left}L
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Submitted CBT attempts touching this shift */}
          {focusedPaperStatus.matchingAttempts.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs uppercase tracking-wider font-bold text-slate-400">
                Submitted Attempts on this Shift
              </h3>
              <div className="space-y-2">
                {focusedPaperStatus.matchingAttempts.slice(0, 3).map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{att.testTitle}</p>
                      <p className="text-xs text-slate-400">
                        {new Date(att.completedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        · Score {att.score}/{att.maxScore} · {att.accuracy}% accuracy
                      </p>
                    </div>
                    {typeof viewAttemptResult === 'function' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => viewAttemptResult(att)}
                      >
                        View Scorecard
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Stat tiles — do group, ek hi tile design:
          1) exam readiness (coverage/accuracy/tests/speed), 2) study time. */}
      <ReadinessTiles days={readinessDays} onDaysChange={setReadinessDays} showPeriod />

      <TileGroup
        id="study-time-tiles"
        icon={Clock}
        title="Study time"
        tone="text-cyan-300"
        hint="Focus timer, logged blocks aur finished tests — sab isi device par gine gaye"
        columns="grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
      >
        {statTiles.map((tile) => (
          <StatTile
            key={tile.label}
            label={tile.label}
            value={tile.value}
            icon={tile.icon}
            tone={tile.tone}
            hint={tile.hint}
          />
        ))}
      </TileGroup>

      {/* Readiness ka detail: kamzor chapters + next action (wahi cards) */}
      <ReadinessDetails days={readinessDays} />

      {flash && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-sm">
          {flash}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto custom-scrollbar">
        {(
          [
            { id: 'overview', label: 'Heatmap Calendar', icon: CalendarDays },
            { id: 'time', label: 'Time Tracking', icon: Clock },
            { id: 'patterns', label: 'Study Patterns', icon: BarChart3 },
            { id: 'performance', label: 'Performance Trends', icon: TrendingUp },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const isActive = tab === t.id;
          return (
            <Chip
              key={t.id}
              selected={isActive}
              onClick={() => setTab(t.id)}
              className="shrink-0"
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </Chip>
          );
        })}
      </div>

      {/* ---------------- OVERVIEW: HEATMAP ---------------- */}
      {tab === 'overview' && (
        // `min-w-0` on both children is load-bearing: without it a grid item
        // sizes to the heatmap's intrinsic width and the whole PAGE grows a
        // horizontal scroller instead of the grid clipping to its column.
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <div className={`${card} min-w-0`}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
              <CalendarDays className="w-4 h-4 text-emerald-400" /> Study heatmap
            </h2>
            <HeatmapCalendar minutesByDay={byDay} weeks={26} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
            <p className="text-xs text-slate-500 mt-3">
              A square lights up from logged minutes: focus blocks, revision rounds and finished CBT tests all
              count. Click a day to inspect it.
            </p>
          </div>

          <div className="space-y-4 min-w-0">
            <div className={card}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-400" />
                  {selectedDay ? new Date(`${selectedDay}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Select a day'}
                </h3>
                {selectedDay && <span className="text-xs font-bold text-emerald-300">{formatMinutes(byDay[selectedDay] || 0)}</span>}
              </div>
              <div className="mt-3 space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar">
                {dayDetail.length === 0 ? (
                  <p className="text-xs text-slate-400">Nothing logged on this day. Add a block below — better than lying to yourself with a “study plan”.</p>
                ) : (
                  dayDetail.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/60 border border-slate-800">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{s.topic}</p>
                        <p className="text-xs text-slate-500">
                          {s.subject} • {formatHour(s.startHour)} • {s.source.replace('-', ' ')}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-emerald-300 shrink-0">{s.minutes}m</span>
                    </div>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-slate-800">
                <input
                  className={`${inputCls} w-20`}
                  type="number"
                  min={1}
                  max={600}
                  aria-label="Minutes studied"
                  value={manual.minutes}
                  onChange={(e) => setManual({ ...manual, minutes: e.target.value })}
                />
                <select className={inputCls} aria-label="Subject for this study log" value={manual.subject} onChange={(e) => setManual({ ...manual, subject: e.target.value as SubjectName | 'General' })}>
                  {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  className={`${inputCls} flex-1 min-w-[120px]`}
                  placeholder="Topic (e.g. Ray Optics)"
                  aria-label="Topic for this study log"
                  value={manual.topic}
                  onChange={(e) => setManual({ ...manual, topic: e.target.value })}
                />
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => {
                    const minutes = parseInt(manual.minutes, 10);
                    if (!Number.isFinite(minutes) || minutes < 1) {
                      setManualError('Kitne minute padhe? 1 ya usse zyada likhein.');
                      return;
                    }
                    if (minutes > 1440) {
                      setManualError('Ek din me 1440 minute (24 ghante) se zyada nahi ho sakta.');
                      return;
                    }
                    setManualError('');
                    logSession({
                      minutes,
                      subject: manual.subject,
                      topic: manual.topic || 'Self-logged study',
                      source: 'manual',
                      at: selectedDay ? new Date(`${selectedDay}T12:00:00`) : new Date(),
                    });
                    setManual({ ...manual, topic: '' });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" /> Log block
                </Button>
                {manualError && (
                  <p role="alert" className="w-full text-xs text-amber-300">
                    {manualError}
                  </p>
                )}
              </div>
            </div>

            <div className={card}>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-purple-400" /> Last 14 days
              </h3>
              <div className="flex items-end gap-1.5 mt-4 h-24">
                {patterns.perDay.map((d) => {
                  const max = Math.max(1, ...patterns.perDay.map((x) => x.minutes));
                  const h = Math.round((d.minutes / max) * 100);
                  return (
                    <div
                      key={d.day}
                      tabIndex={0}
                      role="group"
                      aria-label={`${d.day}: ${d.minutes} minutes`}
                      className="flex-1 flex flex-col items-center gap-1 group relative focus:outline-none"
                    >
                      <div className="absolute -top-6 hidden group-hover:block group-focus:block group-focus-within:block group-active:block text-xs bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 whitespace-nowrap z-10">
                        {d.minutes}m
                      </div>
                      <div
                        className={`w-full rounded-t ${d.minutes > 0 ? 'bg-gradient-to-t from-indigo-600 to-cyan-400' : 'bg-slate-800'}`}
                        style={{ height: `${Math.max(3, h)}%` }}
                      />
                      <span className="text-xs text-slate-500 font-mono">{d.day.slice(8)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={card}>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Coffee className="w-4 h-4 text-amber-400" /> Where the time came from
              </h3>
              <div className="mt-3 space-y-2">
                {Object.keys(sourceTotals).length === 0 && (
                  <p className="text-xs text-slate-400">No source data yet — run a focus block or finish a test.</p>
                )}
                {Object.entries(sourceTotals)
                  .sort((a, b) => b[1] - a[1])
                  .map(([source, minutes]) => {
                    const pct = patterns.totalMinutes ? Math.round((minutes / patterns.totalMinutes) * 100) : 0;
                    return (
                      <div key={source}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-300 font-semibold capitalize">{source.replace('-', ' ')}</span>
                          <span className="text-slate-500 font-mono">{formatMinutes(minutes)} • {pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-700">
                          <div className="h-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TIME TRACKING ---------------- */}
      {tab === 'time' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className={card}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" /> Focus timer
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Run it while you study. Stopping logs the block into the heatmap — no manual bookkeeping.
            </p>

            <div className="mt-5 text-center">
              <div className="relative inline-flex items-center justify-center w-44 h-44">
                <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="var(--bg-muted, #1e293b)" strokeWidth="10" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${(progress / 100) * 326.7} 326.7`}
                  />
                </svg>
                <div>
                  <p className="text-3xl font-black text-white font-mono">{fmtClock(elapsedSeconds)}</p>
                  <p className="text-xs uppercase tracking-wider text-slate-400 mt-1">
                    target {focus.status !== 'idle' ? focus.targetMinutes : timerForm.minutes} min
                  </p>
                </div>
              </div>
            </div>

            {focus.status === 'idle' ? (
              <div className="mt-4 space-y-2">
                <input
                  className={`${inputCls} w-full`}
                  placeholder="What are you studying? (e.g. Definite Integrals — practice)"
                  value={timerForm.topic}
                  onChange={(e) => setTimerForm({ ...timerForm, topic: e.target.value })}
                />
                <div className="flex gap-2">
                  <div className="flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-lg px-2">
                    {[15, 25, 45, 60].map((m) => (
                      <Button
                        key={m}
                        size="sm"
                        variant={timerForm.minutes === m ? 'primary' : 'ghost'}
                        onClick={() => setTimerForm({ ...timerForm, minutes: m })}
                        className="px-2"
                      >
                        {m}m
                      </Button>
                    ))}
                  </div>
                  <select className={inputCls} aria-label="Subject to time" value={timerForm.subject} onChange={(e) => setTimerForm({ ...timerForm, subject: e.target.value as SubjectName | 'General' })}>
                    {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <Button
                    variant="primary"
                    fullWidth
                    className="flex-1"
                    onClick={() => startFocus({ minutes: timerForm.minutes, topic: timerForm.topic, subject: timerForm.subject })}
                  >
                    <Play className="w-4 h-4" /> Start
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                  <p className="text-xs font-bold text-white">{focus.topic || 'Focus session'}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {focus.subject} • {focus.status === 'running' ? 'running' : 'paused'}
                  </p>
                </div>
                <div className="flex gap-2">
                  {focus.status === 'running' ? (
                    <Button variant="primary" fullWidth className="flex-1" onClick={pauseFocus}>
                      <Pause className="w-4 h-4" /> Pause
                    </Button>
                  ) : (
                    <Button variant="primary" fullWidth className="flex-1" onClick={resumeFocus}>
                      <Play className="w-4 h-4" /> Resume
                    </Button>
                  )}
                  <Button
                    variant="success"
                    fullWidth
                    className="flex-1"
                    onClick={() => {
                      const mins = stopFocus();
                      if (mins > 0) {
                        setTab('overview');
                        setFlash(`${mins} minute${mins === 1 ? '' : 's'} logged — see today's column in the heatmap.`);
                      } else {
                        setFlash('Nothing to log — the timer never started, or ran under a minute.');
                      }
                      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
                      flashTimer.current = window.setTimeout(() => setFlash(null), 4000) as unknown as number;
                    }}
                  >
                    <Square className="w-4 h-4" /> Stop &amp; log
                  </Button>
                  <Button variant="danger" title="Discard without logging" aria-label="Discard without logging" onClick={() => stopFocus({ discard: true })}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Today', value: formatMinutes(todayMinutes), icon: Sun },
                { label: 'This week', value: formatMinutes(weekMinutes), icon: CalendarDays },
                { label: 'Streak', value: `${streak}d`, icon: Flame },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.label} className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <Icon className="w-3.5 h-3.5 text-slate-400 mx-auto" />
                    <p className="text-sm font-black text-white mt-1">{s.value}</p>
                    <p className="text-xs uppercase tracking-wide text-slate-500">{s.label}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" /> Session log ({allSessions.length})
              </h2>
              <span className="text-xs text-slate-500 font-mono">newest first</span>
            </div>

            <div className="mt-3 space-y-2 max-h-[460px] overflow-y-auto custom-scrollbar pr-1">
              {allSessions.length === 0 && (
                <p className="text-xs text-slate-400 p-4 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-center">
                  Nothing logged yet. Every CBT test you finish appears here automatically, and you can log self-study
                  from the heatmap tab.
                </p>
              )}
              {allSessions.slice(0, 60).map((s) => {
                const own = s.source !== 'cbt-test';
                return (
                  <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition">
                    <div className="w-9 h-9 rounded-lg bg-slate-800 flex flex-col items-center justify-center shrink-0">
                      <span className="text-xs uppercase text-slate-500 leading-none">{new Date(`${s.day}T12:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</span>
                      <span className="text-[13px] font-black text-white leading-none mt-0.5">{s.day.slice(8)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">{s.topic}</p>
                      <p className="text-xs text-slate-500">
                        {s.subject} • started {formatHour(s.startHour)} • {s.source.replace('-', ' ')}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-emerald-300 shrink-0">{formatMinutes(s.minutes)}</span>
                    {own && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0"
                        title="Delete this block"
                        aria-label="Delete this block"
                        onClick={() => deleteSession(s.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- PATTERNS ---------------- */}
      {tab === 'patterns' && (
        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <div className={`${card} min-w-0`}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-purple-400" /> When you actually study
            </h2>
            <p className="text-xs text-slate-400 mt-1">Rows are weekdays, columns are hours. Darker means more minutes.</p>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden" aria-label="Study time by part of day">
              {mobileDayParts.map((part) => (
                <div key={part.label} className="rounded-xl bg-slate-900/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-200">{part.label}</span>
                    <span className="text-xs text-slate-400">{part.hours}</span>
                  </div>
                  <p className="mt-2 text-lg font-black text-indigo-300">{formatMinutes(part.minutes)}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 hidden overflow-x-auto custom-scrollbar sm:block">
              <div className="min-w-[560px]">
                <div className="flex gap-1 mb-1 pl-12">
                  {Array.from({ length: 24 }).map((_, h) => (
                    <span key={h} className="flex-1 text-xs text-slate-500 font-mono text-center">
                      {HOUR_LABELS.includes(String(h).padStart(2, '0')) ? String(h).padStart(2, '0') : ''}
                    </span>
                  ))}
                </div>
                {patterns.grid.map((row, d) => (
                  <div key={d} className="flex items-center gap-1 mb-1">
                    <span className="w-11 text-xs text-slate-400 font-semibold shrink-0">{weekdayLabel(d).slice(0, 3)}</span>
                    {row.map((minutes, h) => {
                      const intensity = minutes === 0 ? 0 : Math.min(1, minutes / gridMax);
                      return (
                        <div
                          key={h}
                          title={`${weekdayLabel(d)} ${formatHour(h)} — ${minutes} min`}
                          className="flex-1 h-6 rounded-xs border border-slate-800/60"
                          style={{
                            background:
                              minutes === 0
                                ? 'rgba(30,41,59,0.5)'
                                : `rgba(${Math.round(99 + intensity * 40)}, ${Math.round(102 + intensity * 60)}, 241, ${0.25 + intensity * 0.7})`,
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mt-5">
              <div>
                <h3 className="text-xs uppercase tracking-wide font-bold text-slate-400 mb-2">Minutes by weekday</h3>
                <div className="space-y-1.5">
                  {weekdayTotals.map((m, d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-8 text-xs text-slate-400 font-semibold">{weekdayLabel(d).slice(0, 3)}</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-700 overflow-hidden">
                        <div
                          className={`h-2 rounded-full ${m > 0 && d === (patterns.bestDay?.weekday ?? -1) ? 'bg-emerald-400' : 'bg-gradient-to-r from-indigo-500 to-purple-500'}`}
                          style={{ width: `${(m / maxWeekday) * 100}%` }}
                        />
                      </div>
                      <span className="w-12 text-right text-xs font-mono text-slate-500">{m ? formatMinutes(m) : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-wide font-bold text-slate-400 mb-2">Minutes by hour of day</h3>
                <div className="flex items-end gap-0.5 h-24">
                  {hourTotals.map((m, h) => (
                    <div key={h} className="flex-1 flex flex-col justify-end" title={`${formatHour(h)} — ${m} min`}>
                      <div
                        className={`rounded-t ${m === 0 ? 'bg-slate-800' : h >= 9 && h <= 17 ? 'bg-emerald-400/80' : 'bg-amber-400/70'}`}
                        style={{ height: `${Math.max(2, (m / maxHour) * 100)}%` }}
                      />
                    </div>
                  ))}
                </div>
                  <p className="text-xs text-slate-500 mt-1">
                    green = exam hours (09:00–17:30) • amber = off-peak
                  </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={card}>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" /> What the data says
              </h2>
              <p className="mt-2 text-sm font-bold text-white">{patterns.verdict}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-xs uppercase text-slate-500 font-bold">Peak hour</p>
                  <p className="text-sm font-black text-white">{patterns.bestHour ? formatHour(patterns.bestHour.hour) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-xs uppercase text-slate-500 font-bold">Peak day</p>
                  <p className="text-sm font-black text-white">{patterns.bestDay ? weekdayLabel(patterns.bestDay.weekday) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-xs uppercase text-slate-500 font-bold flex items-center gap-1">
                    <Moon className="w-2.5 h-2.5" /> Late night
                  </p>
                  <p className={`text-sm font-black ${patterns.lateNightPct > 35 ? 'text-rose-300' : 'text-white'}`}>{patterns.lateNightPct}%</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-xs uppercase text-slate-500 font-bold">Total logged</p>
                  <p className="text-sm font-black text-white">{formatMinutes(patterns.totalMinutes)}</p>
                </div>
              </div>

              <ul className="mt-3 space-y-2">
                {patterns.suggestions.map((tip, i) => (
                  <li key={i} className="text-xs text-slate-300 leading-relaxed flex gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={card}>
              <h3 className="text-sm font-bold text-white mb-3">Subject mix</h3>
              {patterns.subjectMinutes.length === 0 ? (
                <p className="text-xs text-slate-400">Tag your sessions with a subject and this fills in.</p>
              ) : (
                <div className="space-y-2">
                  {patterns.subjectMinutes.map((s) => (
                    <div key={s.subject}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-200 font-semibold">{s.subject}</span>
                        <span className="text-slate-500 font-mono">{formatMinutes(s.minutes)} • {s.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-700">
                        <div
                          className={`h-2 rounded-full ${
                            s.subject === 'Physics'
                              ? 'bg-blue-500'
                              : s.subject === 'Chemistry'
                              ? 'bg-emerald-500'
                              : s.subject === 'Mathematics'
                              ? 'bg-purple-500'
                              : s.subject === 'Biology'
                              ? 'bg-rose-500'
                              : 'bg-slate-500'
                          }`}
                          style={{ width: `${s.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- PERFORMANCE ---------------- */}
      {tab === 'performance' && (
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
            Score, accuracy, percentile and subject-wise trends from your finished attempts. The metrics above stay
            in sync because both read the same attempt records.
          </div>
          <React.Suspense fallback={<p role="status">Loading performance charts…</p>}>
            <PerformanceTrendsAnalytics />
          </React.Suspense>
        </div>
      )}
    </div>
    </DesktopShell>
  </>);
};
