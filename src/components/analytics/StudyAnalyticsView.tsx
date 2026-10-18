import { ReadinessDetails, ReadinessTiles } from '../preparation/ReadinessOverview';
import { Pill, TileGroup, StatTile, analyticsCardClass } from './AnalyticsUI';
import { PrepSyncNotice } from '../preparation/PrepUI';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SubjectName } from '../../types';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import { HeatmapCalendar } from './HeatmapCalendar';
const PerformanceTrendsAnalytics = React.lazy(() => import('../dashboard/PerformanceTrendsAnalytics').then((m) => ({ default: m.PerformanceTrendsAnalytics })));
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
import {
  Activity,
  BarChart3,
  CalendarDays,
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
const inputCls = 'form-control';
const HOUR_LABELS = ['00', '03', '06', '09', '12', '15', '18', '21'];

export const StudyAnalyticsView: React.FC = () => {
  const { allSessions, focus, startFocus, pauseFocus, resumeFocus, stopFocus, logSession, deleteSession } = useStudy();
  const { testAttempts, currentUser, triggerAIQuickPrompt, currentExam } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  // The caption names the current exam — count only that exam's attempts.
  const examAttemptCount = useMemo(
    () => ownAttempts(testAttempts, currentUser.id, currentExam).length,
    [testAttempts, currentUser.id, currentExam],
  );
  // Readiness ka reporting period bhi isi page ka control hai (pehle wo
  // upar chipke hue alag panel me tha).
  const [readinessDays, setReadinessDays] = useState<number>(30);
  const [selectedDay, setSelectedDay] = useState<string | null>(dayKey());
  const [tick, setTick] = useState(0);
  const [manual, setManual] = useState({ minutes: '45', subject: 'Physics' as SubjectName | 'General', topic: '' });
  const [timerForm, setTimerForm] = useState({ minutes: 25, subject: 'Physics' as SubjectName | 'General', topic: '' });
  const [flash, setFlash] = useState<string | null>(null);
  const tickRef = useRef<number | null>(null);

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
    { label: 'Today', value: formatMinutes(todayMinutes), icon: Sun, tone: 'text-[var(--brand-ink)]', hint: 'logged on this device + finished tests' },
    { label: 'Last 7 days', value: formatMinutes(weekMinutes), icon: Activity, tone: 'text-[var(--brand-ink)]', hint: `${allSessions.filter((s) => new Date(`${s.day}T23:59:59`).getTime() >= Date.now() - 7 * 86_400_000).length} blocks` },
    { label: 'Streak', value: `${streak}d`, icon: Flame, tone: 'text-[var(--warn-ink)]', hint: streak >= 3 ? 'Momentum — protect it today' : 'Study today to start it' },
    { label: 'Consistency', value: `${patterns.consistency}%`, icon: Target, tone: 'text-[var(--brand-ink)]', hint: 'active days in the last 14' },
    { label: 'Avg / active day', value: formatMinutes(patterns.avgMinutesPerActiveDay), icon: Clock, tone: 'text-[var(--phys)]', hint: `${patterns.activeDays} day${patterns.activeDays === 1 ? '' : 's'} logged` },
    { label: 'Longest block', value: formatMinutes(patterns.longestSessionMinutes), icon: TrendingUp, tone: 'text-[var(--accent)]', hint: 'single sitting' },
  ];

  const fmtClock = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h > 0 ? `${h}:` : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const timerTargetSecs = (timerForm.minutes || focus.targetMinutes) * 60;
  const progress = Math.min(100, Math.round((elapsedSeconds / Math.max(60, timerTargetSecs)) * 100));

  return (
    <div className="space-y-5 max-w-[1400px] mx-auto pb-12">
      {/* Header — ek hi hero: exam readiness + study analytics.
          Pehle yahan upar alag blue "Exam readiness overview" panel hota tha,
          aur uske neeche ye indigo banner — do design, do page jaisa lagta tha. */}
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow flex items-center gap-2 flex-wrap">
            <Pill tone="indigo">Study Analytics</Pill>
            <Pill tone="cyan">Exam Readiness</Pill>
            <span className="font-mono" style={{ letterSpacing: 0, textTransform: 'none' }}>
              {currentExam} • {examAttemptCount} attempt{examAttemptCount === 1 ? '' : 's'} •{' '}
              {allSessions.length} time blocks
            </span>
          </p>
          <h1 className="page-title">
            {currentUser.name?.split(' ')[0] || 'You'}, here is exactly how you study
          </h1>
          <p className="lede">
            Exam readiness, heatmap calendar, time tracking and pattern analysis — sab tumhare asli sessions
            aur finished CBT attempts se. Koi predicted percentile ya rank nahi.
          </p>
        </div>

        <div className="page-head-actions">
          <button type="button" className="btn btn-primary" onClick={() => setTab('time')}>
            <Play className="ic" aria-hidden="true" /> Start focus block
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() =>
              triggerAIQuickPrompt(
                `Analyse my study pattern: ${formatMinutes(patterns.totalMinutes)} logged, ${patterns.consistency}% consistency, best hour ${
                  patterns.bestHour ? formatHour(patterns.bestHour.hour) : 'unknown'
                }, ${patterns.lateNightPct}% late-night. Tell me the two changes with the highest marks-per-hour payoff for ${currentExam}.`
              )
            }
          >
            <Sparkles className="ic" aria-hidden="true" /> Ask AI to coach me
          </button>
        </div>
      </section>

      {/* Storage/sync ki halat — readiness ka hissa pehle yahan dikhata tha, aur
          wo honesty signal rehna chahiye (device par hai ya cloud par). */}
      <PrepSyncNotice />

      {/* Stat tiles — do group, ek hi tile design:
          1) exam readiness (coverage/accuracy/tests/speed), 2) study time. */}
      <ReadinessTiles days={readinessDays} onDaysChange={setReadinessDays} showPeriod />

      <TileGroup
        id="study-time-tiles"
        icon={Clock}
        title="Study time"
        tone="text-[var(--brand-ink)]"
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
        <p className="form-success mb-0" role="status">
          {flash}
        </p>
      )}

      {/* Tabs */}
      <div className="seg seg-sm" aria-label="Analytics sections" style={{ maxWidth: '100%', overflowX: 'auto' }}>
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
            <button
              key={t.id}
              type="button"
              className="seg-btn shrink-0"
              aria-pressed={isActive}
              onClick={() => setTab(t.id)}
            >
              <Icon className="ic" aria-hidden="true" />
              {t.label}
            </button>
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
            <h2 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2 mb-4">
              <CalendarDays className="ic" aria-hidden="true" /> Study heatmap
            </h2>
            <HeatmapCalendar minutesByDay={byDay} weeks={26} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
            <p className="text-xs text-[var(--muted)] mt-3">
              A square lights up from logged minutes: focus blocks, revision rounds and finished CBT tests all
              count. Click a day to inspect it.
            </p>
          </div>

          <div className="space-y-4 min-w-0">
            <div className={card}>
              <div className="flex items-center justify-between">
                <h3 className="card-title flex items-center gap-2" style={{ fontSize: '1rem' }}>
                  <Clock className="ic" aria-hidden="true" />
                  {selectedDay ? new Date(`${selectedDay}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Select a day'}
                </h3>
                {selectedDay && <span className="text-xs font-bold text-[var(--brand-ink)]">{formatMinutes(byDay[selectedDay] || 0)}</span>}
              </div>
              <div className="mt-3 space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar">
                {dayDetail.length === 0 ? (
                  <p className="text-xs text-[var(--muted)]">Nothing logged on this day. Add a block below — better than lying to yourself with a “study plan”.</p>
                ) : (
                  dayDetail.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)]">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--ink)] truncate">{s.topic}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {s.subject} • {formatHour(s.startHour)} • {s.source.replace('-', ' ')}
                        </p>
                      </div>
                      <span className="text-xs font-mono text-[var(--brand-ink)] shrink-0">{s.minutes}m</span>
                    </div>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-[var(--line-soft)]">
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
                  value={manual.topic}
                  onChange={(e) => setManual({ ...manual, topic: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const minutes = parseInt(manual.minutes, 10);
                    if (!minutes || minutes < 1) return;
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
                  <Plus className="ic" aria-hidden="true" /> Log block
                </button>
              </div>
            </div>

            <div className={card}>
              <h3 className="card-title flex items-center gap-2" style={{ fontSize: '1rem' }}>
                <Activity className="ic" aria-hidden="true" /> Last 14 days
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
                      <div className="absolute -top-6 hidden group-hover:block group-focus:block group-focus-within:block group-active:block text-xs bg-[var(--surface-3)] border border-[var(--line)] rounded px-1.5 py-0.5 whitespace-nowrap z-10">
                        {d.minutes}m
                      </div>
                      <div
                        className={`w-full rounded-t ${d.minutes > 0 ? 'bg-[var(--brand-fill)]' : 'bg-[var(--surface-3)]'}`}
                        style={{ height: `${Math.max(3, h)}%` }}
                      />
                      <span className="text-xs text-[var(--muted)] font-mono">{d.day.slice(8)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={card}>
              <h3 className="card-title flex items-center gap-2" style={{ fontSize: '1rem' }}>
                <Coffee className="ic" aria-hidden="true" /> Where the time came from
              </h3>
              <div className="mt-3 space-y-2">
                {Object.keys(sourceTotals).length === 0 && (
                  <p className="text-xs text-[var(--muted)]">No source data yet — run a focus block or finish a test.</p>
                )}
                {Object.entries(sourceTotals)
                  .sort((a, b) => b[1] - a[1])
                  .map(([source, minutes]) => {
                    const pct = patterns.totalMinutes ? Math.round((minutes / patterns.totalMinutes) * 100) : 0;
                    return (
                      <div key={source}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-[var(--ink-2)] font-semibold capitalize">{source.replace('-', ' ')}</span>
                          <span className="text-[var(--muted)] font-mono">{formatMinutes(minutes)} • {pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--surface-3)]">
                          <div className="h-1.5 rounded-full bg-[var(--brand-fill)]" style={{ width: `${pct}%` }} />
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
            <h2 className="card-title flex items-center gap-2">
              <Clock className="ic" aria-hidden="true" /> Focus timer
            </h2>
            <p className="text-xs text-[var(--muted)] mt-1">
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
                  <p className="text-3xl font-black text-[var(--ink)] font-mono">{fmtClock(elapsedSeconds)}</p>
                  <p className="text-xs uppercase tracking-wider text-[var(--muted)] mt-1">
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
                  <div className="flex items-center gap-1 bg-[var(--surface)] border border-[var(--line)] rounded-lg px-2">
                    {[15, 25, 45, 60].map((m) => (
                      <button
                        type="button"
                        key={m}
                        className={`btn btn-sm ${timerForm.minutes === m ? 'btn-primary' : 'btn-quiet'}`}
                        aria-pressed={timerForm.minutes === m}
                        onClick={() => setTimerForm({ ...timerForm, minutes: m })}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <select className={inputCls} aria-label="Subject to time" value={timerForm.subject} onChange={(e) => setTimerForm({ ...timerForm, subject: e.target.value as SubjectName | 'General' })}>
                    {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary flex-1"
                    onClick={() => startFocus({ minutes: timerForm.minutes, topic: timerForm.topic, subject: timerForm.subject })}
                  >
                    <Play className="ic" aria-hidden="true" /> Start
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)] text-center">
                  <p className="text-xs font-bold text-[var(--ink)]">{focus.topic || 'Focus session'}</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {focus.subject} • {focus.status === 'running' ? 'running' : 'paused'}
                  </p>
                </div>
                <div className="flex gap-2">
                  {focus.status === 'running' ? (
                    <button type="button" className="btn btn-primary flex-1" onClick={pauseFocus}>
                      <Pause className="ic" aria-hidden="true" /> Pause
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary flex-1" onClick={resumeFocus}>
                      <Play className="ic" aria-hidden="true" /> Resume
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary flex-1"
                    onClick={() => {
                      const mins = stopFocus();
                      if (mins > 0) {
                        setTab('overview');
                        setFlash(`${mins} minute${mins === 1 ? '' : 's'} logged — see today's column in the heatmap.`);
                      } else {
                        setFlash('Nothing to log — the timer never started, or ran under a minute.');
                      }
                      window.setTimeout(() => setFlash(null), 4000);
                    }}
                  >
                    <Square className="ic" aria-hidden="true" /> Stop &amp; log
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-text"
                    title="Discard without logging"
                    aria-label="Discard without logging"
                    onClick={() => stopFocus({ discard: true })}
                  >
                    <Trash2 className="ic" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-[var(--line-soft)] grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Today', value: formatMinutes(todayMinutes), icon: Sun },
                { label: 'This week', value: formatMinutes(weekMinutes), icon: CalendarDays },
                { label: 'Streak', value: `${streak}d`, icon: Flame },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.label} className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)]">
                    <Icon className="w-3.5 h-3.5 text-[var(--muted)] mx-auto" />
                    <p className="text-sm font-black text-[var(--ink)] mt-1">{s.value}</p>
                    <p className="text-xs uppercase tracking-wide text-[var(--muted)]">{s.label}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center justify-between">
              <h2 className="card-title flex items-center gap-2">
                <Activity className="ic" aria-hidden="true" /> Session log ({allSessions.length})
              </h2>
              <span className="text-xs text-[var(--muted)] font-mono">newest first</span>
            </div>

            <div className="mt-3 space-y-2 max-h-[460px] overflow-y-auto custom-scrollbar pr-1">
              {allSessions.length === 0 && (
                <p className="text-xs text-[var(--muted)] p-4 rounded-xl bg-[var(--surface-2)] border border-dashed border-[var(--line)] text-center">
                  Nothing logged yet. Every CBT test you finish appears here automatically, and you can log self-study
                  from the heatmap tab.
                </p>
              )}
              {allSessions.slice(0, 60).map((s) => {
                const own = s.source !== 'cbt-test';
                return (
                  <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] hover:border-[var(--line)] transition">
                    <div className="w-9 h-9 rounded-lg bg-[var(--surface-3)] flex flex-col items-center justify-center shrink-0">
                      <span className="text-xs uppercase text-[var(--muted)] leading-none">{new Date(`${s.day}T12:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</span>
                      <span className="text-[13px] font-black text-[var(--ink)] leading-none mt-0.5">{s.day.slice(8)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--ink)] truncate">{s.topic}</p>
                      <p className="text-xs text-[var(--muted)]">
                        {s.subject} • started {formatHour(s.startHour)} • {s.source.replace('-', ' ')}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[var(--brand-ink)] shrink-0">{formatMinutes(s.minutes)}</span>
                    {own && (
                      <button
                        type="button"
                        className="btn btn-danger-text btn-sm shrink-0"
                        title="Delete this block"
                        aria-label="Delete this block"
                        onClick={() => deleteSession(s.id)}
                      >
                        <Trash2 className="ic" aria-hidden="true" />
                      </button>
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
            <h2 className="card-title flex items-center gap-2">
              <BarChart3 className="ic" aria-hidden="true" /> When you actually study
            </h2>
            <p className="text-xs text-[var(--muted)] mt-1">Rows are weekdays, columns are hours. Darker means more minutes.</p>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:hidden" aria-label="Study time by part of day">
              {mobileDayParts.map((part) => (
                <div key={part.label} className="rounded-xl bg-[var(--surface-2)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--ink-2)]">{part.label}</span>
                    <span className="text-xs text-[var(--muted)]">{part.hours}</span>
                  </div>
                  <p className="mt-2 text-lg font-black text-[var(--brand-ink)]">{formatMinutes(part.minutes)}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 hidden overflow-x-auto custom-scrollbar sm:block">
              <div className="min-w-[560px]">
                <div className="flex gap-1 mb-1 pl-12">
                  {Array.from({ length: 24 }).map((_, h) => (
                    <span key={h} className="flex-1 text-xs text-[var(--muted)] font-mono text-center">
                      {HOUR_LABELS.includes(String(h).padStart(2, '0')) ? String(h).padStart(2, '0') : ''}
                    </span>
                  ))}
                </div>
                {patterns.grid.map((row, d) => (
                  <div key={d} className="flex items-center gap-1 mb-1">
                    <span className="w-11 text-xs text-[var(--muted)] font-semibold shrink-0">{weekdayLabel(d).slice(0, 3)}</span>
                    {row.map((minutes, h) => {
                      const intensity = minutes === 0 ? 0 : Math.min(1, minutes / gridMax);
                      return (
                        <div
                          key={h}
                          title={`${weekdayLabel(d)} ${formatHour(h)} — ${minutes} min`}
                          className="flex-1 h-6 rounded-xs border border-[var(--line-soft)]"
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
                <h3 className="text-xs uppercase tracking-wide font-bold text-[var(--muted)] mb-2">Minutes by weekday</h3>
                <div className="space-y-1.5">
                  {weekdayTotals.map((m, d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-8 text-xs text-[var(--muted)] font-semibold">{weekdayLabel(d).slice(0, 3)}</span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--surface-3)] overflow-hidden">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${(m / maxWeekday) * 100}%`,
                            background:
                              m > 0 && d === (patterns.bestDay?.weekday ?? -1)
                                ? 'var(--accent-fill)'
                                : 'var(--brand-fill)',
                          }}
                        />
                      </div>
                      <span className="w-12 text-right text-xs font-mono text-[var(--muted)]">{m ? formatMinutes(m) : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xs uppercase tracking-wide font-bold text-[var(--muted)] mb-2">Minutes by hour of day</h3>
                <div className="flex items-end gap-0.5 h-24">
                  {hourTotals.map((m, h) => (
                    <div key={h} className="flex-1 flex flex-col justify-end" title={`${formatHour(h)} — ${m} min`}>
                      <div
                        className={`rounded-t ${m === 0 ? 'bg-[var(--surface-3)]' : h >= 9 && h <= 17 ? 'bg-[var(--brand-fill)]' : 'bg-[var(--warn-ink)]'}`}
                        style={{ height: `${Math.max(2, (m / maxHour) * 100)}%` }}
                      />
                    </div>
                  ))}
                </div>
                  <p className="text-xs text-[var(--muted)] mt-1">
                    green = exam hours (09:00–17:30) • amber = off-peak
                  </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={card}>
              <h2 className="card-title flex items-center gap-2">
                <Sparkles className="ic" aria-hidden="true" /> What the data says
              </h2>
              <p className="mt-2 text-sm font-bold text-[var(--ink)]">{patterns.verdict}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)]">
                  <p className="text-xs uppercase text-[var(--muted)] font-bold">Peak hour</p>
                  <p className="text-sm font-black text-[var(--ink)]">{patterns.bestHour ? formatHour(patterns.bestHour.hour) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)]">
                  <p className="text-xs uppercase text-[var(--muted)] font-bold">Peak day</p>
                  <p className="text-sm font-black text-[var(--ink)]">{patterns.bestDay ? weekdayLabel(patterns.bestDay.weekday) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)]">
                  <p className="text-xs uppercase text-[var(--muted)] font-bold flex items-center gap-1">
                    <Moon className="w-2.5 h-2.5" /> Late night
                  </p>
                  <p className={`text-sm font-black ${patterns.lateNightPct > 35 ? 'text-[var(--accent)]' : 'text-[var(--ink)]'}`}>{patterns.lateNightPct}%</p>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)]">
                  <p className="text-xs uppercase text-[var(--muted)] font-bold">Total logged</p>
                  <p className="text-sm font-black text-[var(--ink)]">{formatMinutes(patterns.totalMinutes)}</p>
                </div>
              </div>

              <ul className="mt-3 space-y-2">
                {patterns.suggestions.map((tip, i) => (
                  <li key={i} className="text-xs text-[var(--ink-2)] leading-relaxed flex gap-2">
                    <span className="mt-1.5 shrink-0" style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--brand-fill)' }} aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={card}>
              <h3 className="card-title">Subject mix</h3>
              {patterns.subjectMinutes.length === 0 ? (
                <p className="text-xs text-[var(--muted)]">Tag your sessions with a subject and this fills in.</p>
              ) : (
                <div className="space-y-2">
                  {patterns.subjectMinutes.map((s) => (
                    <div key={s.subject}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-[var(--ink-2)] font-semibold">{s.subject}</span>
                        <span className="text-[var(--muted)] font-mono">{formatMinutes(s.minutes)} • {s.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-3)]">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${s.pct}%`,
                            background:
                              s.subject === 'Physics'
                                ? 'var(--phys)'
                                : s.subject === 'Chemistry'
                                  ? 'var(--chem)'
                                  : s.subject === 'Mathematics'
                                    ? 'var(--accent-fill)'
                                    : s.subject === 'Biology'
                                      ? 'var(--sci)'
                                      : 'var(--muted)',
                          }}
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
          <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--line-soft)] text-xs text-[var(--muted)]">
            Score, accuracy, percentile and subject-wise trends from your finished attempts. The metrics above stay
            in sync because both read the same attempt records.
          </div>
          <React.Suspense fallback={<p role="status">Loading performance charts…</p>}>
            <PerformanceTrendsAnalytics />
          </React.Suspense>
        </div>
      )}
    </div>
  );
};
