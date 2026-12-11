/**
 * Study Timer / Pomodoro widget.
 *
 * - 25 min study + 5 min break (15 min long break every 4 pomodoros) — all
 *   customisable and persisted to localStorage.
 * - Circular SVG progress ring.
 * - Background-accurate: stores an end timestamp, so the countdown stays right
 *   even when the tab is inactive (setInterval throttles in background).
 * - On completion: WebAudio chime + browser Notification (if permitted) +
 *   document.title shows the remaining time.
 * - Session stats: today's pomodoros & focus minutes, and a 7-day bar chart —
 *   persisted per local day in localStorage (Supabase optional).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileBadge, MobileKpi, MobileKpiGrid, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { Play, Pause, RotateCcw, Settings as SettingsIcon, X, Bell, Flame } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { notificationService } from '../../services/notificationService';
import {
  POMODORO_STATS_KEY,
  readAccountScoped,
  writeAccountScoped,
} from '../../lib/accountScopedStorage';
import { useOptionalApp } from '../../context/AppContext';

type Mode = 'study' | 'break' | 'long';

interface TimerSettings {
  study: number; // minutes
  break: number;
  long: number;
  longInterval: number; // pomodoros before a long break
}

interface DayStat {
  pomodoros: number;
  minutes: number;
  /**
   * Hour-of-day (0-23, local) at which the FIRST session of that day was
   * recorded. `dailyChallenges` needs it for the "Early Bird" challenge: the
   * old check was `minutes > 0 && new Date().getHours() < 9`, i.e. it asked
   * what time it is NOW, so a student who focused at 7 AM lost the credit the
   * moment they opened the dashboard after 9 AM.
   */
  firstHour?: number;
}

const DEFAULT_SETTINGS: TimerSettings = { study: 25, break: 5, long: 15, longInterval: 4 };
const SETTINGS_KEY = 'sc_pomodoro_settings';
const STATS_KEY = POMODORO_STATS_KEY;
const NOTIFY_DISMISS_KEY = 'sc_pomodoro_notify_dismissed';

const dayKey = (d = new Date()): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback;

function loadSettings(): TimerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      // Stored values are untrusted (user-editable, older shapes) — every
      // field is re-validated so a corrupt entry can never NaN the timer.
      const p = JSON.parse(raw) as Partial<TimerSettings>;
      return {
        study: num(p.study, DEFAULT_SETTINGS.study),
        break: num(p.break, DEFAULT_SETTINGS.break),
        long: num(p.long, DEFAULT_SETTINGS.long),
        longInterval: num(p.longInterval, DEFAULT_SETTINGS.longInterval),
      };
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_SETTINGS;
}

function loadStats(userId?: string): Record<string, DayStat> {
  try {
    // Per account. These minutes feed the daily-challenge XP, so on a shared
    // device they used to hand the next user somebody else's focus credit.
    const raw = readAccountScoped(STATS_KEY, userId);
    if (raw) {
      const p = JSON.parse(raw) as Record<string, Partial<DayStat>>;
      if (p && typeof p === 'object') {
        const clean: Record<string, DayStat> = {};
        for (const [k, v] of Object.entries(p)) {
          if (!v || typeof v !== 'object') continue;
          const hour = v.firstHour;
          clean[k] = {
            pomodoros: Math.max(0, Math.floor(num(v.pomodoros, 0))),
            minutes: Math.max(0, Math.floor(num(v.minutes, 0))),
            ...(typeof hour === 'number' && Number.isFinite(hour) && hour >= 0 && hour <= 23
              ? { firstHour: Math.floor(hour) }
              : {}),
          };
        }
        return clean;
      }
    }
  } catch {
    /* ignore */
  }
  return {};
}

/** Pleasant WebAudio chime (no asset needed). */
function playChime(): void {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'sine';
      const t = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  } catch {
    /* audio not available — silent */
  }
}

export const StudyTimer: React.FC = () => {
  // `useOptionalApp` (not `useApp`): the widget is also rendered in isolation
  // by tests and by the signed-out preview, where there is no provider.
  const app = useOptionalApp();
  const userId = app?.currentUser?.id;
  const [settings, setSettings] = useState<TimerSettings>(loadSettings);
  const [stats, setStats] = useState<Record<string, DayStat>>(() => loadStats(userId));
  const [mode, setMode] = useState<Mode>('study');
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(DEFAULT_SETTINGS.study * 60);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const endAtRef = useRef<number | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const totalFor = useCallback(
    (m: Mode) => (m === 'study' ? settings.study : m === 'break' ? settings.break : settings.long) * 60,
    [settings]
  );

  // Persist settings & stats
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);
  useEffect(() => {
    writeAccountScoped(STATS_KEY, userId, JSON.stringify(stats));
  }, [stats, userId]);

  // Account switch on the same device (sign out → sign in): reload the new
  // user's own stats instead of keeping the previous one's on screen.
  const loadedFor = useRef<string | undefined>(userId);
  useEffect(() => {
    if (loadedFor.current === userId) return;
    loadedFor.current = userId;
    setStats(loadStats(userId));
  }, [userId]);

  // Reset remaining when settings change and not running
  useEffect(() => {
    if (!running) setRemaining(totalFor(mode));
  }, [settings.study, settings.break, settings.long]);

  const recordStudy = useCallback((minutes: number) => {
    const key = dayKey();
    setStats((prev) => {
      const cur = prev[key] || { pomodoros: 0, minutes: 0 };
      // Keep the FIRST hour of the day — that is what "studied before 9 AM"
      // means, and a later session must not overwrite it.
      const firstHour = cur.firstHour ?? new Date().getHours();
      return {
        ...prev,
        [key]: { pomodoros: cur.pomodoros + 1, minutes: cur.minutes + minutes, firstHour },
      };
    });
  }, []);

  const notify = useCallback((title: string, body: string) => {
    playChime();
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    } catch {
      /* ignore */
  }
  }, []);

  const completeSession = useCallback(() => {
    setRunning(false);
    endAtRef.current = null;
    if (mode === 'study') {
      recordStudy(settings.study);
      const nextCount = completedPomodoros + 1;
      setCompletedPomodoros(nextCount);
      const isLong = nextCount % settings.longInterval === 0;
      const nextMode: Mode = isLong ? 'long' : 'break';
      setMode(nextMode);
      setRemaining(totalFor(nextMode));
      notificationService.notifyTimerDone();
      notify('⏰ Study session complete!', isLong ? 'Great work — take a 15 min long break.' : 'Take a 5 min break. You earned it!');
    } else {
      setMode('study');
      setRemaining(totalFor('study'));
      notify('☕ Break over', 'Ready for another focused session?');
    }
  }, [mode, settings, completedPomodoros, recordStudy, totalFor, notify]);

  // Tick loop — background-accurate via endAt timestamp
  useEffect(() => {
    if (!running) {
      // Pausing must drop the stale deadline: when the user resumes we must
      // re-anchor `endAt` to the CURRENT remaining time, not keep ticking down
      // to the pre-pause deadline (which would shorten the session by the pause
      // length — or complete it instantly if the pause outlasted the timer).
      endAtRef.current = null;
      if (tickRef.current) clearInterval(tickRef.current);
      return;
    }
    if (endAtRef.current == null) endAtRef.current = Date.now() + remaining * 1000;
    tickRef.current = setInterval(() => {
      // completeSession() / pause / reset null the deadline; once that happens
      // (state update in flight) stop — otherwise `null - now` reads as a huge
      // negative, `left` snaps to 0 and completeSession() fires AGAIN (double
      // pomodoro count + skipped break).
      if (endAtRef.current == null) {
        if (tickRef.current) clearInterval(tickRef.current);
        tickRef.current = null;
        return;
      }
      const left = Math.max(0, Math.round((endAtRef.current! - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        if (tickRef.current) clearInterval(tickRef.current);
        tickRef.current = null;
        completeSession();
      }
    }, 250);
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [running]);

  // Tab title shows remaining time while running
  useEffect(() => {
    const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
    const ss = String(remaining % 60).padStart(2, '0');
    if (running) document.title = `${mm}:${ss} · ${mode === 'study' ? 'Study' : 'Break'} — School-Connect`;
    else document.title = 'School-Connect | CBT & AI Academic Ecosystem';
    return () => {
      document.title = 'School-Connect | CBT & AI Academic Ecosystem';
    };
  }, [remaining, running, mode]);

  const handleStartPause = () => {
    if (!running && 'Notification' in window && Notification.permission === 'default') {
      // Ask once, gently.
      Notification.requestPermission().catch(() => undefined);
    }
    setRunning((r) => !r);
  };

  const handleReset = () => {
    setRunning(false);
    endAtRef.current = null;
    setRemaining(totalFor(mode));
  };

  const switchMode = (m: Mode) => {
    setRunning(false);
    endAtRef.current = null;
    setMode(m);
    setRemaining(totalFor(m));
  };

  // --- Derived display values ---
  const total = totalFor(mode);
  const progress = total > 0 ? 1 - remaining / total : 0;
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const R = 52;
  const CIRC = 2 * Math.PI * R;

  const todayStat = stats[dayKey()] || { pomodoros: 0, minutes: 0 };
  const week = useMemo(() => {
    const arr: { label: string; minutes: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const s = stats[dayKey(d)];
      arr.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
        minutes: s?.minutes || 0,
      });
    }
    return arr;
  }, [stats]);
  const maxWeek = Math.max(10, ...week.map((w) => w.minutes));

  const modeColor = mode === 'study' ? '#38bdf8' : '#34d399';

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <div className="flex items-center justify-between gap-2">
          <MobileSectionTitle tone="student">Focus Timer</MobileSectionTitle>
          <MobileButton tone="student" variant="ghost" onClick={() => setShowSettings(true)}>Settings</MobileButton>
        </div>
        <MobilePillStrip items={[{ id: 'study', label: 'Focus', active: mode === 'study' }, { id: 'break', label: 'Break', active: mode === 'break' }, { id: 'long', label: 'Long', active: mode === 'long' }]} onSelect={(id) => switchMode(id as Mode)} />
        <MobileCard tone="student" className="text-center">
          <p className="text-4xl font-black tabular-nums">{mm}:{ss}</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="mt-3 flex justify-center gap-2">
            <MobileButton tone="student" variant="solid" onClick={handleStartPause}>{running ? 'Pause' : 'Start'}</MobileButton>
            <MobileButton tone="student" variant="ghost" onClick={handleReset}>Reset</MobileButton>
          </div>
          <p className={`mt-2 sc-text-10 ${MOBILE_TONES.student.muted}`}>{completedPomodoros} pomodoros done</p>
        </MobileCard>
        <MobileKpiGrid cols={2}>
          <MobileKpi tone="student" label="Today" value={String(todayStat.pomodoros)} sub={`${todayStat.minutes} min`} />
          <MobileKpi tone="student" label="This week" value={String(week.reduce((n, w) => n + w.minutes, 0))} sub="minutes" />
        </MobileKpiGrid>
        {showSettings && (
          <MobileCard tone="student" className="space-y-2">
            <p className="text-sm font-bold">Timer settings</p>
            {([['study', 'Focus minutes'], ['break', 'Break minutes'], ['long', 'Long break minutes'], ['longInterval', 'Longs after N pomodoros']] as [keyof TimerSettings, string][]).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-2">
                <span className="sc-text-11">{label}</span>
                <input type="number" min={1} value={settings[key]} onChange={(e) => setSettings((st) => ({ ...st, [key]: Math.max(1, Number(e.target.value) || 1) }))} className="w-20 rounded-lg border border-slate-200 bg-transparent px-2 py-1 sc-text-11 dark:border-slate-700" />
              </label>
            ))}
            <MobileButton tone="student" variant="solid" onClick={() => setShowSettings(false)}>Done</MobileButton>
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Flame className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-bold text-white tracking-tight">Focus Timer</h3>
        </div>
        <Button
          variant="ghost"
          onClick={() => setShowSettings(true)}
          title="Timer settings"
          aria-label="Timer settings"
        >
          <SettingsIcon className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-1 p-0.5 mb-4 bg-slate-950/60 rounded-lg border border-slate-800 text-xs font-semibold">
        {([['study', 'Focus'], ['break', 'Break'], ['long', 'Long']] as [Mode, string][]).map(([m, label]) => (
          <Chip
            key={m}
            selected={mode === m}
            onClick={() => switchMode(m)}
            className="flex-1"
          >
            {label}
          </Chip>
        ))}
      </div>

      {/* Circular progress */}
      <div className="flex items-center justify-center mb-4">
        <div className="relative w-40 h-40">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
            <circle cx="60" cy="60" r={R} fill="none" stroke="#1e293b" strokeWidth="9" />
            <motion.circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={modeColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - progress)}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-black font-mono text-white tabular-nums">
              {mm}:{ss}
            </span>
            <span className="text-xs text-slate-400 mt-1">
              {mode === 'study' ? 'stay focused' : 'recharge'}
            </span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 mb-4">
        {/* The mode colour stays on the progress ring, where it reads as the
            timer's state; the control itself is the shared primary button. */}
        <Button
          variant="primary"
          onClick={handleStartPause}
          aria-label={running ? 'Pause timer' : 'Start timer'}
        >
          {running ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4 fill-white" aria-hidden="true" />}
          {running ? 'Pause' : 'Start'}
        </Button>
        <Button
          variant="secondary"
          onClick={handleReset}
          aria-label="Reset timer"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Session stats */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-800 text-center">
          <div className="text-lg font-black text-cyan-300 leading-none">{todayStat.pomodoros}</div>
          <div className="text-xs text-slate-400 mt-1">sessions today</div>
        </div>
        <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-800 text-center">
          <div className="text-lg font-black text-emerald-300 leading-none">{todayStat.minutes}<span className="text-xs">m</span></div>
          <div className="text-xs text-slate-400 mt-1">focus minutes</div>
        </div>
      </div>

      {/* Weekly bar chart */}
      <div className="flex items-end justify-between gap-1.5 h-16 px-1">
        {week.map((w, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(4, (w.minutes / maxWeek) * 100)}%` }}
              transition={{ type: 'spring', stiffness: 200, damping: 24 }}
              className={`w-full rounded-t ${w.minutes > 0 ? 'bg-cyan-500/80' : 'bg-slate-800'}`}
              title={`${w.minutes} min`}
            />
            <span className="text-xs text-slate-500">{w.label}</span>
          </div>
        ))}
      </div>

      {/* Settings modal */}
      {showSettings && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowSettings(false)}>
          <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-white">Timer Settings</h4>
              <Button variant="ghost" onClick={() => setShowSettings(false)}  aria-label="Close settings">
                <X className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
            {([
              ['study', 'Focus duration (min)'],
              ['break', 'Short break (min)'],
              ['long', 'Long break (min)'],
              ['longInterval', 'Pomodoros / long break'],
            ] as [keyof TimerSettings, string][]).map(([key, label]) => (
              <label key={key} className="block mb-3 text-xs text-slate-300">
                {label}
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={settings[key]}
                  onChange={(e) => setSettings((s) => ({ ...s, [key]: Math.max(1, Number(e.target.value) || 1) }))}
                  className="mt-1 w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                />
              </label>
            ))}
            <Button
              variant="primary"
              fullWidth
              className="mt-2"
              onClick={() => {
                if ('Notification' in window && Notification.permission === 'default') {
                  Notification.requestPermission().catch(() => undefined);
                  try { localStorage.setItem(NOTIFY_DISMISS_KEY, '1'); } catch { /* ignore */ }
                }
                setShowSettings(false);
              }}
            >
              <Bell className="w-3.5 h-3.5" aria-hidden="true" /> Save &amp; enable alerts
            </Button>
          </div>
        </div>
      )}
    </div>
  );
    </DesktopShell>
  </>);
};
