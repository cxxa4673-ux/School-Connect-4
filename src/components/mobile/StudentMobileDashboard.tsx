import React from 'react';
import {
  Bell, BookOpen, CalendarDays, CheckCircle2, Layers, MessageCircle,
  Moon, Play, Search, SlidersHorizontal, Sun, Target,
} from 'lucide-react';
import type { AppView } from '../../context/AppContext';
import type { DailyGoal, Test, UserProfile as User } from '../../types';
import { isSchoolLinked } from '../../lib/trackRules';
import { isViewAllowedForRole } from '../../lib/viewRoute';
import { DailyChallenges } from '../dashboard/DailyChallenges';
import { LearnerCampusCard } from '../dashboard/LearnerCampusCard';
import { MobileTopbar } from './MobileTopbar';
import { RoleMobilePillStrip } from './RoleMobilePillStrip';
import { MOBILE_TONES } from './MobileLayout';

/**
 * The 1-tap module rail under the topbar.
 *
 * The bottom dock only has five slots (Home · PYQs · AI · Library · Chat), so
 * every other student module used to be two taps away through the drawer. These
 * are the same `AppView` ids the desktop sidebar points at — no new destination
 * is invented here, and every id is checked against `isViewAllowedForRole`
 * before it is rendered, so the rail can never offer a screen the account
 * cannot open.
 */
const STUDENT_MODULE_RAIL: { id: AppView; label: string }[] = [
  { id: 'syllabus', label: 'Syllabus' },
  { id: 'test-series', label: 'Tests' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'mind-map-flashcards', label: 'Flashcards' },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'daily-goals', label: 'Goals' },
  { id: 'institutes', label: 'Institutes' },
  { id: 'forum', label: 'Forum' },
  { id: 'history', label: 'History' },
  { id: 'book-store', label: 'Book Store' },
];

export interface StudentMobileDashboardProps {
  currentUser: User;
  currentExam: string;
  setCurrentExam: (exam: any) => void;
  enrollExam: (exam: any) => void;
  enrolled: string[];
  moreExams: string[];
  canSelectExam: boolean;
  schoolOnly: boolean;
  isPyq: boolean;
  avatar: string | null;
  themeMode: 'dark' | 'light';
  toggleTheme?: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  showSearch: boolean;
  setShowSearch: (v: boolean) => void;
  search: string;
  setSearch: (v: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  progress: { percent: number; done: number; total: number };
  latestAccuracy: number | null;
  delta: number | null;
  streak: number;
  days: { key: string; label: string; done: boolean }[];
  checkedPyqs: number;
  upcoming?: Test;
  goals: DailyGoal[];
  toggleGoal: (id: string) => void;
  busy: boolean;
  contact: (kind: 'parent' | 'teacher') => void;
  message: string;
  subjects: string[];
  subjectProgress: { subject: string; total: number; percent: number }[];
  reviews: { card: { id: string; front: string; dueAt?: string | null }; due: boolean }[];
  heatDays: Date[];
  minutes: Map<string, number>;
  localDayKey: (d: Date) => string;
  nav: (view: AppView) => void;
  openPyq: (subject?: string) => void;
  /** The view the router is on, so the module rail can mark itself. */
  currentView?: AppView;
  /** A paper the learner left mid-way (real saved attempt), if any. */
  resume?: { title: string; secondsRemaining: number | null } | null;
  onResume?: () => void;
}

/** Subject accents — same palette as the desktop dashboard. */
const SUBJECT_COLOR: Record<string, string> = {
  Physics: '#38BDF8',
  Chemistry: '#a855f7',
  Mathematics: '#00c9dc',
  Biology: '#34D399',
  Science: '#38BDF8',
};
const subjectColor = (s: string) => SUBJECT_COLOR[s] || '#38BDF8';

const clock = (secs: number) => {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${h ? `${String(h).padStart(2, '0')}:` : ''}${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
};

const ICON_BTN =
  'grid h-9 w-9 max-[389px]:h-8 max-[389px]:w-8 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200';

/** Subject progress as a tappable point/area graph (real per-subject topic %). */
const SubjectGraph: React.FC<{
  points: { subject: string; total: number; percent: number; done?: number }[];
  active: string;
  onSelect: (s: string) => void;
  dark: boolean;
}> = ({ points, active, onSelect, dark }) => {
  // Explicit colours, not slate utilities: the app's light-theme remap inverts
  // slate-900/200 (fill-slate-900 renders white in Day mode).
  const grid = dark ? '#334155' : '#cbd5e1';
  const axis = dark ? '#94a3b8' : '#64748b';
  const strong = dark ? '#f1f5f9' : '#0f172a';
  const halo = dark ? '#0b1120' : '#ffffff';
  const w = Math.max(310, points.length * 84);
  const h = 152;
  const padL = 34;
  const padR = 24;
  const topY = 24;
  const botY = 114;
  const stepX = points.length > 1 ? (w - padL - padR) / (points.length - 1) : 0;
  const coords = points.map((p, i) => ({
    ...p,
    x: points.length === 1 ? w / 2 : padL + i * stepX,
    y: botY - ((botY - topY) * p.percent) / 100,
  }));
  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = coords.length ? `${coords[0].x.toFixed(1)},${botY} ${line} ${coords[coords.length - 1].x.toFixed(1)},${botY}` : '';
  return (
    <div className="no-scrollbar overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} style={{ minWidth: w }} className="h-[152px] w-full select-none" role="img" aria-label="Subject progress graph">
        <defs>
          <linearGradient id="m-subj-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 50, 100].map((g) => {
          const gy = botY - ((botY - topY) * g) / 100;
          return (
            <g key={g}>
              <line x1={padL - 8} y1={gy} x2={w - 10} y2={gy} stroke={grid} strokeDasharray="3 3" strokeWidth="1" />
              <text x={padL - 12} y={gy + 3} textAnchor="end" fill={axis} fontSize="9" fontFamily="JetBrains Mono, monospace">{g}%</text>
            </g>
          );
        })}
        {coords.length > 1 && <polygon points={area} fill="url(#m-subj-area)" />}
        {coords.length > 1 && <polyline points={line} fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
        {coords.map((c) => {
          const sel = c.subject === active;
          const color = subjectColor(c.subject);
          const short = c.subject.length > 10 ? `${c.subject.slice(0, 9)}…` : c.subject;
          return (
            <g key={c.subject} onClick={() => onSelect(c.subject)} style={{ cursor: 'pointer' }} role="button" aria-label={`${c.subject} ${c.total ? `${c.percent}%` : 'no topics'}`}>
              <line x1={c.x} y1={c.y} x2={c.x} y2={botY} stroke={color} strokeOpacity="0.35" strokeDasharray="2 2" strokeWidth="1.2" />
              <circle cx={c.x} cy={c.y} r={sel ? 9 : 6} fill={color} fillOpacity="0.2" />
              <circle cx={c.x} cy={c.y} r={sel ? 5 : 4} fill={color} stroke={halo} strokeWidth="2" />
              <text x={c.x} y={Math.max(12, c.y - 10)} textAnchor="middle" fill={color} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">{c.total ? `${c.percent}%` : '—'}</text>
              <text x={c.x} y={botY + 18} textAnchor="middle"  fill={sel ? strong : axis} fontSize="10" fontWeight={sel ? 600 : 400}>{short}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const StudentMobileDashboard: React.FC<StudentMobileDashboardProps> = ({
  currentUser, currentExam, setCurrentExam, enrollExam, enrolled, moreExams,
  canSelectExam, schoolOnly, isPyq, themeMode, toggleTheme,
  onOpenSettings, showSearch, setShowSearch, search, setSearch,
  onSearchSubmit, progress, latestAccuracy, delta, streak, days, checkedPyqs,
  upcoming, goals, toggleGoal, busy, contact, message, subjects,
  subjectProgress, reviews, heatDays, minutes, localDayKey, nav, openPyq,
  resume, onResume, currentView,
}) => {
  const t = MOBILE_TONES.student;
  const doneGoals = goals.filter((g) => g.isDone).length;
  const hasGoals = goals.length > 0;
  const ringPct = Math.max(
    0,
    Math.min(100, hasGoals ? Math.round((doneGoals / goals.length) * 100) : Math.round(progress.percent || 0)),
  );
  const ringCircumference = 163.36;
  const ringOffset = Number((ringCircumference * (1 - ringPct / 100)).toFixed(2));
  const dueCards = reviews.filter((r) => r.due).length;

  const graphPoints = subjectProgress.length
    ? subjectProgress
    : subjects.map((subject) => ({ subject, total: 0, percent: 0 }));
  const [picked, setPicked] = React.useState<string | null>(null);
  const activeSubject =
    picked && graphPoints.some((p) => p.subject === picked) ? picked : graphPoints[0]?.subject ?? '';
  const activeInfo = graphPoints.find((p) => p.subject === activeSubject);

  const examBadge = schoolOnly
    ? null
    : (
      <div className={`flex h-6 max-w-[112px] shrink-0 items-center gap-1 overflow-hidden rounded-full border px-2 sc-text-10 font-medium ${t.accentSoft}`}>
        <Target size={11} className="shrink-0" />
        {canSelectExam ? (
          <select
            aria-label="Target exam"
            value={currentExam}
            onChange={(e) => {
              const exam = e.target.value;
              if (moreExams.includes(exam)) enrollExam(exam);
              else setCurrentExam(exam);
            }}
            className="max-w-[84px] truncate bg-transparent outline-none"
          >
            <optgroup label="Your exams">
              {enrolled.filter(Boolean).map((ex) => (
                <option key={ex} value={ex} className="bg-slate-900 text-slate-100">{ex}</option>
              ))}
            </optgroup>
            {moreExams.length > 0 && (
              <optgroup label="Add exam">
                {moreExams.map((ex) => (
                  <option key={ex} value={ex} className="bg-slate-900 text-slate-100">{ex}</option>
                ))}
              </optgroup>
            )}
          </select>
        ) : (
          <span className="max-w-[84px] truncate">{currentExam || currentUser.targetExam || '—'}</span>
        )}
      </div>
    );

  return (
    <div data-mobile-shell-root="" data-mobile-tone="student" className={`sc-mobile-reference-shell md:hidden px-3 pb-24 space-y-3.5 ${t.text}`}>
      {/* 1. App bar — shared with every student screen */}
      <MobileTopbar
        title="Dashboard"
        badge={examBadge}
        actions={
          <>
            <button type="button" aria-label="Notification settings" onClick={onOpenSettings} className={ICON_BTN}>
              <Bell size={16} />
            </button>
            {toggleTheme && (
              <button
                type="button"
                aria-label={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
                onClick={toggleTheme}
                className={`${ICON_BTN} text-amber-500 dark:text-amber-400`}
              >
                {themeMode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}
          </>
        }
      />

      {/* 1b. 1-tap module rail — every screen the dock does not have a slot for */}
      <RoleMobilePillStrip
        role="student"
        label="Student modules"
        sticky
        tabs={STUDENT_MODULE_RAIL.filter((m) => isViewAllowedForRole(m.id, currentUser.role))}
        activeTab={String(currentView || 'dashboard')}
        onSelect={(id) => nav(id as AppView)}
      />

      {/* 2. Streak & readiness */}
      <section className={`${t.card} p-4`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <div
              className="relative h-16 w-16 shrink-0"
              role="img"
              aria-label={`${ringPct}% ${hasGoals ? 'daily goals completed' : 'syllabus completed'}`}
            >
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="26" stroke={themeMode === 'dark' ? '#1e293b' : '#e2e8f0'} strokeWidth="6" fill="none" />
                <circle
                  cx="32" cy="32" r="26" stroke={themeMode === 'dark' ? '#38bdf8' : '#2563eb'} strokeWidth="6" fill="none"
                  strokeDasharray={ringCircumference} strokeDashoffset={ringOffset} strokeLinecap="round"
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-sm font-bold">{ringPct}%</div>
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold">
                {streak} Day Streak {streak > 0 ? '🔥' : ''}
              </div>
              <p className={`mt-0.5 text-xs ${t.muted}`}>
                {doneGoals}/{goals.length} Daily Goals · {progress.total ? `${progress.percent}% Syllabus` : 'Start tracking'}
              </p>
              <div className="mt-2 flex items-center gap-1" aria-label={`${streak} day study streak`}>
                {days.slice(-7).map((d) => (
                  <span
                    key={d.key}
                    title={d.label}
                    className={`flex h-5 w-5 items-center justify-center rounded-md border sc-text-10 font-semibold ${
                      d.done
                        ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700/80 dark:bg-[#172135] dark:text-slate-400'
                    }`}
                  >
                    {(d.label || '').slice(0, 1).toUpperCase()}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => nav('analytics')}
            className={`shrink-0 rounded-xl border px-2.5 py-2 sc-text-11 font-medium ${t.cardSoft} ${t.accent}`}
          >
            Analytics →
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => nav('history')} className={`flex items-center gap-2.5 p-2.5 text-left ${t.cardSoft}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-500/15 text-sky-500 dark:text-sky-400"><Target size={16} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">
                {latestAccuracy !== null ? `${Math.round(latestAccuracy)}%` : '—'}
                {delta !== null && (
                  <span className={`ml-1 sc-text-10 ${delta >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    {delta > 0 ? '+' : ''}{delta}%
                  </span>
                )}
              </span>
              <span className={`block sc-text-11 ${t.muted}`}>{latestAccuracy !== null ? 'Mock Accuracy' : 'No attempts yet'}</span>
            </span>
          </button>
          <button type="button" onClick={() => nav('revise')} className={`flex items-center gap-2.5 p-2.5 text-left ${t.cardSoft}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-indigo-500 dark:text-indigo-400"><Layers size={16} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">{dueCards} Due</span>
              <span className={`block sc-text-11 ${t.muted}`}>Flashcards</span>
            </span>
          </button>
          <button type="button" onClick={() => nav('syllabus')} className={`flex items-center gap-2.5 p-2.5 text-left ${t.cardSoft}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-500 dark:text-blue-400"><BookOpen size={16} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">{progress.total ? `${progress.percent}%` : '—'}</span>
              <span className={`block sc-text-11 ${t.muted}`}>{progress.total ? `${progress.done}/${progress.total} topics` : 'Syllabus · tap to track'}</span>
            </span>
          </button>
          <button type="button" onClick={() => nav(isPyq ? 'pyq' : 'study')} className={`flex items-center gap-2.5 p-2.5 text-left ${t.cardSoft}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-500/15 text-emerald-500 dark:text-emerald-400"><CheckCircle2 size={16} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">{isPyq ? checkedPyqs : '—'}</span>
              <span className={`block sc-text-11 ${t.muted}`}>{isPyq ? 'Solved PYQs' : 'Open Study'}</span>
            </span>
          </button>
        </div>
      </section>

      {/* 3. Subject progress graph */}
      <section className={`${t.card} p-3.5`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Subject Progress{currentExam && !schoolOnly ? ` (${currentExam})` : ''}</h2>
            <p className={`sc-text-10 ${t.muted}`}>Tap any point · {graphPoints.length} subject{graphPoints.length === 1 ? '' : 's'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {isPyq && (
              <button
                type="button"
                aria-label="Search PYQs"
                onClick={() => setShowSearch(!showSearch)}
                className={`grid h-7 w-7 place-items-center rounded-lg border ${t.hairline} ${t.cardSoft} ${t.accent}`}
              >
                <Search size={14} />
              </button>
            )}
            <button type="button" onClick={() => nav('syllabus')} className={`text-xs font-medium ${t.accent}`}>
              Update →
            </button>
          </div>
        </div>
        {showSearch && isPyq && (
          <form onSubmit={onSearchSubmit} className="mb-2 flex gap-2">
            <input
              aria-label="Search PYQ questions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PYQ questions..."
              className={`min-w-0 flex-1 px-3 py-2 text-xs ${t.field}`}
            />
            <button type="submit" className="rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white">
              Search
            </button>
          </form>
        )}
        {graphPoints.length > 0 ? (
          <>
            <SubjectGraph points={graphPoints} active={activeSubject} onSelect={setPicked} dark={themeMode === 'dark'} />
            {activeInfo && (
              <div className={`mt-1.5 flex items-center justify-between px-3 py-2 text-xs ${t.cardSoft}`}>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: subjectColor(activeInfo.subject) }} />
                  <span className="truncate font-semibold">{activeInfo.subject}</span>
                  <span className={t.muted}>
                    · {activeInfo.total ? `${Math.round((activeInfo.percent / 100) * activeInfo.total)}/${activeInfo.total} topics` : 'no topics yet'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => (isPyq ? openPyq(activeInfo.subject) : nav('study'))}
                  className={`shrink-0 sc-text-11 font-medium ${t.accent}`}
                >
                  {isPyq ? 'Practice PYQs →' : 'Open Study →'}
                </button>
              </div>
            )}
          </>
        ) : (
          <p className={`text-xs ${t.muted}`}>No subjects to show yet.</p>
        )}
      </section>

      {/* 4. Campus card — real attendance / timetable / homework (school learners) */}
      {isSchoolLinked(currentUser) && <LearnerCampusCard />}

      {/* 5. Daily challenges — real activity-driven XP */}
      <DailyChallenges />

      {/* 6. Resume + quick actions */}
      {resume && onResume && (
        <button
          type="button"
          onClick={onResume}
          className={`flex w-full items-center gap-2.5 p-3 text-left ${t.card}`}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/20 text-indigo-500 dark:text-indigo-400"><Play size={16} /></span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">Resume Paper · {resume.title}</span>
            <span className={`block truncate font-mono sc-text-10 ${t.muted}`}>
              {resume.secondsRemaining != null ? `${clock(resume.secondsRemaining)} left` : 'Saved attempt'}
            </span>
          </span>
        </button>
      )}
      <section className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => (isPyq ? openPyq() : nav('study'))} className={`flex items-center gap-2.5 p-3 text-left ${t.card} border-sky-500/30`}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-500/20 text-sky-500 dark:text-sky-400"><SlidersHorizontal size={16} /></span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">{isPyq ? 'Custom Test Builder' : 'Open Study'}</span>
            <span className={`block truncate sc-text-10 ${t.muted}`}>{isPyq ? 'Chapter-wise drill' : 'Chapters & notes'}</span>
          </span>
        </button>
        <button type="button" onClick={() => nav('test-series')} className={`flex items-center gap-2.5 p-3 text-left ${t.card}`}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/20 text-indigo-500 dark:text-indigo-400"><Play size={16} /></span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold">CBT Tests</span>
            <span className={`block truncate sc-text-10 ${t.muted}`}>Mocks & chapter tests</span>
          </span>
        </button>
      </section>

      {/* 7. Upcoming test */}
      <section className={`${t.card} p-3.5`}>
        <div className="flex items-center justify-between">
          <h2 className={`text-xs font-bold uppercase tracking-wider ${t.muted}`}>Upcoming Test</h2>
          <button type="button" onClick={() => nav('test-series')} className={`text-xs font-semibold ${t.accent}`}>
            {upcoming ? 'Details →' : 'View Tests →'}
          </button>
        </div>
        {upcoming ? (
          <div className="mt-2">
            <div className="text-sm font-bold">{upcoming.title}</div>
            <div className={`mt-1 flex items-center gap-2 text-xs ${t.muted}`}>
              <CalendarDays size={13} />
              {new Date(upcoming.scheduledAt!).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {upcoming.durationMinutes} min
            </div>
          </div>
        ) : (
          <p className={`mt-1.5 text-xs ${t.muted}`}>No upcoming test scheduled.</p>
        )}
      </section>

      {/* 8. Daily goals */}
      <section className={`${t.card} space-y-2 p-3.5`}>
        <div className="flex items-center justify-between">
          <h2 className={`text-xs font-bold uppercase tracking-wider ${t.muted}`}>
            Daily Goals ({doneGoals}/{goals.length})
          </h2>
          <button type="button" onClick={() => nav('daily-goals')} className={`text-xs font-semibold ${t.accent}`}>
            Manage →
          </button>
        </div>
        {goals.length === 0 ? (
          <p className={`text-xs ${t.muted}`}>No goals set for today.</p>
        ) : (
          goals.slice(0, 3).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => toggleGoal(g.id)}
              className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs ${t.cardSoft}`}
            >
              <CheckCircle2 size={16} className={g.isDone ? 'text-emerald-500' : 'text-slate-400'} />
              <span className={`min-w-0 flex-1 truncate font-medium ${g.isDone ? 'line-through opacity-60' : ''}`}>{g.title}</span>
              <span className="sc-text-11 font-bold text-emerald-500">{g.completedCount}/{g.targetCount}</span>
            </button>
          ))
        )}
      </section>

      {/* 9. Parent / teacher chat */}
      <div className="grid grid-cols-2 gap-2.5">
        {(['parent', 'teacher'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            disabled={busy}
            onClick={() => contact(kind)}
            className={`flex items-center gap-2.5 p-3 text-left disabled:opacity-50 ${t.card}`}
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${kind === 'parent' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-violet-500/15 text-violet-400'}`}>
              <MessageCircle size={17} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-bold">{kind === 'parent' ? 'Parent Chat' : 'Teacher Chat'}</span>
              <span className={`block truncate sc-text-10 ${t.muted}`}>{kind === 'parent' ? 'Stay connected' : 'Ask doubts'}</span>
            </span>
          </button>
        ))}
        {message && <p role="status" className="col-span-2 text-xs text-slate-400">{message}</p>}
      </div>

      {/* 10. Revision schedule + heatmap */}
      <section className={`${t.card} space-y-2.5 p-3.5`}>
        <div className="flex items-center justify-between">
          <h2 className={`text-xs font-bold uppercase tracking-wider ${t.muted}`}>Revision Schedule</h2>
          <button type="button" onClick={() => nav('revise')} className={`text-xs font-semibold ${t.accent}`}>
            Revise →
          </button>
        </div>
        {reviews.length === 0 ? (
          <p className={`text-xs ${t.muted}`}>No flashcards due right now.</p>
        ) : (
          reviews.slice(0, 3).map(({ card, due }) => (
            <button
              key={card.id}
              type="button"
              onClick={() => nav('revise')}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs ${t.cardSoft}`}
            >
              <span className="truncate font-medium">{card.front}</span>
              <span className="ml-2 shrink-0 sc-text-10 font-bold text-blue-500">{due ? 'Due' : 'Next'}</span>
            </button>
          ))
        )}
        <div className={`border-t pt-2 ${t.hairline}`}>
          <div className={`mb-2 sc-text-10 font-bold uppercase tracking-wider ${t.muted}`}>60-Day Study Heatmap</div>
          <div className="grid grid-cols-12 gap-1">
            {heatDays.map((day) => {
              const key = localDayKey(day);
              const val = minutes.get(key) || 0;
              const cls = val >= 120 ? 'bg-blue-600' : val >= 45 ? 'bg-blue-500/70' : val > 0 ? 'bg-sky-400/70' : 'bg-slate-200 dark:bg-slate-800';
              return <i key={key} className={`aspect-square rounded-[3px] ${cls}`} title={`${key}: ${val}m`} />;
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
