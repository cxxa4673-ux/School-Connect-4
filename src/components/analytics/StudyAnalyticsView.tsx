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
const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg shadow-blue-600/30 active:scale-95 disabled:opacity-50 transition';
const btnDanger =
  // Same vertical metric as btnPrimary (py-2.5) so the Pause / Stop / Discard
  // row is one even height — the discard button used to sit visibly shorter.
  'inline-flex items-center justify-center gap-2 bg-rose-600/90 hover:bg-rose-500 text-white rounded-xl px-3 py-2.5 text-xs font-bold active:scale-95 transition';

const HOUR_LABELS = ['00', '03', '06', '09', '12', '15', '18', '21'];

export const StudyAnalyticsView: React.FC = () => {
  const { allSessions, focus, startFocus, pauseFocus, resumeFocus, stopFocus, logSession, deleteSession } = useStudy();
  const { testAttempts, currentUser, triggerAIQuickPrompt, currentExam } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  return (
    <div className="space-y-5 max-w-[1400px] mx-auto pb-12">
      {/* Header — ek hi hero: exam readiness + study analytics.
          Pehle yahan upar alag blue "Exam readiness overview" panel hota tha,
          aur uske neeche ye indigo banner — do design, do page jaisa lagta tha. */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950/70 to-slate-900 border border-indigo-500/30 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Pill tone="indigo">Study Analytics</Pill>
            <Pill tone="cyan">Exam Readiness</Pill>
            <span className="text-[11px] text-slate-400 font-mono">
              {currentExam} • {testAttempts.length} attempt{testAttempts.length === 1 ? '' : 's'} •{' '}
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
          <button className={btnPrimary} onClick={() => setTab('time')}>
            <Play className="w-4 h-4" /> Start focus block
          </button>
          <button
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-100 text-xs font-bold transition"
            onClick={() =>
              triggerAIQuickPrompt(
                `Analyse my study pattern: ${formatMinutes(patterns.totalMinutes)} logged, ${patterns.consistency}% consistency, best hour ${
                  patterns.bestHour ? formatHour(patterns.bestHour.hour) : 'unknown'
                }, ${patterns.lateNightPct}% late-night. Tell me the two changes with the highest marks-per-hour payoff for ${currentExam}.`
              )
            }
          >
            <Sparkles className="w-4 h-4" /> Ask AI to coach me
          </button>
        </div>
      </div>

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
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 font-semibold ${
                isActive ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ---------------- OVERVIEW: HEATMAP ---------------- */}
      {tab === 'overview' && (
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <div className={card}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
              <CalendarDays className="w-4 h-4 text-emerald-400" /> Study heatmap
            </h2>
            <HeatmapCalendar minutesByDay={byDay} weeks={26} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
            <p className="text-[11px] text-slate-500 mt-3">
              A square lights up from logged minutes: focus blocks, revision rounds and finished CBT tests all
              count. Click a day to inspect it.
            </p>
          </div>

          <div className="space-y-4">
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
                  <p className="text-[11px] text-slate-400">Nothing logged on this day. Add a block below — better than lying to yourself with a “study plan”.</p>
                ) : (
                  dayDetail.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/60 border border-slate-800">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">{s.topic}</p>
                        <p className="text-[10px] text-slate-500">
                          {s.subject} • {formatHour(s.startHour)} • {s.source.replace('-', ' ')}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-emerald-300 shrink-0">{s.minutes}m</span>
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
                  value={manual.topic}
                  onChange={(e) => setManual({ ...manual, topic: e.target.value })}
                />
                <button
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg px-3 py-2 text-xs font-bold"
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
                  <Plus className="w-3.5 h-3.5" /> Log block
                </button>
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
                    <div key={d.day} className="flex-1 flex flex-col items-center gap-1 group relative">
                      <div className="absolute -top-6 hidden group-hover:block text-[9px] bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 whitespace-nowrap">
                        {d.minutes}m
                      </div>
                      <div
                        className={`w-full rounded-t ${d.minutes > 0 ? 'bg-gradient-to-t from-indigo-600 to-cyan-400' : 'bg-slate-800'}`}
                        style={{ height: `${Math.max(3, h)}%` }}
                      />
                      <span className="text-[8px] text-slate-500 font-mono">{d.day.slice(8)}</span>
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
                  <p className="text-[11px] text-slate-400">No source data yet — run a focus block or finish a test.</p>
                )}
                {Object.entries(sourceTotals)
                  .sort((a, b) => b[1] - a[1])
                  .map(([source, minutes]) => {
                    const pct = patterns.totalMinutes ? Math.round((minutes / patterns.totalMinutes) * 100) : 0;
                    return (
                      <div key={source}>
                        <div className="flex justify-between text-[11px] mb-1">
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
            <p className="text-[11px] text-slate-400 mt-1">
              Run it while you study. Stopping logs the block into the heatmap — no manual bookkeeping.
            </p>

            <div className="mt-5 text-center">
              <div className="relative inline-flex items-center justify-center w-44 h-44">
                <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#1e293b" strokeWidth="10" />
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
                  <p className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">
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
                      <button
                        key={m}
                        onClick={() => setTimerForm({ ...timerForm, minutes: m })}
                        className={`px-2 py-1.5 text-[11px] font-bold rounded ${
                          timerForm.minutes === m ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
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
                    className={`${btnPrimary} flex-1`}
                    onClick={() => startFocus({ minutes: timerForm.minutes, topic: timerForm.topic, subject: timerForm.subject })}
                  >
                    <Play className="w-4 h-4" /> Start
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                  <p className="text-xs font-bold text-white">{focus.topic || 'Focus session'}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {focus.subject} • {focus.status === 'running' ? 'running' : 'paused'}
                  </p>
                </div>
                <div className="flex gap-2">
                  {focus.status === 'running' ? (
                    <button className={`${btnPrimary} flex-1`} onClick={pauseFocus}>
                      <Pause className="w-4 h-4" /> Pause
                    </button>
                  ) : (
                    <button className={`${btnPrimary} flex-1`} onClick={resumeFocus}>
                      <Play className="w-4 h-4" /> Resume
                    </button>
                  )}
                  <button
                    className="inline-flex items-center gap-2 flex-1 justify-center bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold active:scale-95 transition"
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
                    <Square className="w-4 h-4" /> Stop &amp; log
                  </button>
                  <button className={btnDanger} title="Discard without logging" onClick={() => stopFocus({ discard: true })}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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
                    <p className="text-[9px] uppercase tracking-wide text-slate-500">{s.label}</p>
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
              <span className="text-[10px] text-slate-500 font-mono">newest first</span>
            </div>

            <div className="mt-3 space-y-2 max-h-[460px] overflow-y-auto custom-scrollbar pr-1">
              {allSessions.length === 0 && (
                <p className="text-[11px] text-slate-400 p-4 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-center">
                  Nothing logged yet. Every CBT test you finish appears here automatically, and you can log self-study
                  from the heatmap tab.
                </p>
              )}
              {allSessions.slice(0, 60).map((s) => {
                const own = s.source !== 'cbt-test';
                return (
                  <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition">
                    <div className="w-9 h-9 rounded-lg bg-slate-800 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[9px] uppercase text-slate-500 leading-none">{new Date(`${s.day}T12:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</span>
                      <span className="text-[13px] font-black text-white leading-none mt-0.5">{s.day.slice(8)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-white truncate">{s.topic}</p>
                      <p className="text-[10px] text-slate-500">
                        {s.subject} • started {formatHour(s.startHour)} • {s.source.replace('-', ' ')}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-emerald-300 shrink-0">{formatMinutes(s.minutes)}</span>
                    {own && (
                      <button
                        className="text-slate-500 hover:text-rose-400 transition shrink-0"
                        title="Delete this block"
                        onClick={() => deleteSession(s.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
          <div className={card}>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-purple-400" /> When you actually study
            </h2>
            <p className="text-[11px] text-slate-400 mt-1">Rows are weekdays, columns are hours. Darker means more minutes.</p>

            <div className="mt-4 overflow-x-auto custom-scrollbar">
              <div className="min-w-[560px]">
                <div className="flex gap-1 mb-1 pl-12">
                  {Array.from({ length: 24 }).map((_, h) => (
                    <span key={h} className="flex-1 text-[8px] text-slate-500 font-mono text-center">
                      {HOUR_LABELS.includes(String(h).padStart(2, '0')) ? String(h).padStart(2, '0') : ''}
                    </span>
                  ))}
                </div>
                {patterns.grid.map((row, d) => (
                  <div key={d} className="flex items-center gap-1 mb-1">
                    <span className="w-11 text-[9px] text-slate-400 font-semibold shrink-0">{weekdayLabel(d).slice(0, 3)}</span>
                    {row.map((minutes, h) => {
                      const intensity = minutes === 0 ? 0 : Math.min(1, minutes / gridMax);
                      return (
                        <div
                          key={h}
                          title={`${weekdayLabel(d)} ${formatHour(h)} — ${minutes} min`}
                          className="flex-1 h-6 rounded-[4px] border border-slate-800/60"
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
                <h3 className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-2">Minutes by weekday</h3>
                <div className="space-y-1.5">
                  {weekdayTotals.map((m, d) => (
                    <div key={d} className="flex items-center gap-2">
                      <span className="w-8 text-[10px] text-slate-400 font-semibold">{weekdayLabel(d).slice(0, 3)}</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-700 overflow-hidden">
                        <div
                          className={`h-2 rounded-full ${m > 0 && d === (patterns.bestDay?.weekday ?? -1) ? 'bg-emerald-400' : 'bg-gradient-to-r from-indigo-500 to-purple-500'}`}
                          style={{ width: `${(m / maxWeekday) * 100}%` }}
                        />
                      </div>
                      <span className="w-12 text-right text-[10px] font-mono text-slate-500">{m ? formatMinutes(m) : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-[11px] uppercase tracking-wide font-bold text-slate-400 mb-2">Minutes by hour of day</h3>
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
                  <p className="text-[9px] text-slate-500 mt-1">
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
                  <p className="text-[9px] uppercase text-slate-500 font-bold">Peak hour</p>
                  <p className="text-sm font-black text-white">{patterns.bestHour ? formatHour(patterns.bestHour.hour) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-[9px] uppercase text-slate-500 font-bold">Peak day</p>
                  <p className="text-sm font-black text-white">{patterns.bestDay ? weekdayLabel(patterns.bestDay.weekday) : '—'}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-[9px] uppercase text-slate-500 font-bold flex items-center gap-1">
                    <Moon className="w-2.5 h-2.5" /> Late night
                  </p>
                  <p className={`text-sm font-black ${patterns.lateNightPct > 35 ? 'text-rose-300' : 'text-white'}`}>{patterns.lateNightPct}%</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <p className="text-[9px] uppercase text-slate-500 font-bold">Total logged</p>
                  <p className="text-sm font-black text-white">{formatMinutes(patterns.totalMinutes)}</p>
                </div>
              </div>

              <ul className="mt-3 space-y-2">
                {patterns.suggestions.map((tip, i) => (
                  <li key={i} className="text-[11px] text-slate-300 leading-relaxed flex gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={card}>
              <h3 className="text-sm font-bold text-white mb-3">Subject mix</h3>
              {patterns.subjectMinutes.length === 0 ? (
                <p className="text-[11px] text-slate-400">Tag your sessions with a subject and this fills in.</p>
              ) : (
                <div className="space-y-2">
                  {patterns.subjectMinutes.map((s) => (
                    <div key={s.subject}>
                      <div className="flex justify-between text-[11px] mb-1">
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
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400">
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
