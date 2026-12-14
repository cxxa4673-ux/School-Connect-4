import React from 'react';
import {
  ArrowRight, Bell, BookOpen, CalendarDays, CheckCircle2,
  Flame, Menu, MessageCircle, Moon, Search, Sparkles, Sun, Target, Zap,
} from 'lucide-react';
import type { AppView } from '../../context/AppContext';
import type { DailyGoal, Test, TestAttempt, UserProfile as User } from '../../types';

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
}

export const StudentMobileDashboard: React.FC<StudentMobileDashboardProps> = ({
  currentUser, currentExam, setCurrentExam, enrollExam, enrolled, moreExams,
  canSelectExam, schoolOnly, isPyq, avatar, themeMode, toggleTheme,
  onOpenSettings, onOpenProfile, showSearch, setShowSearch, search, setSearch,
  onSearchSubmit, progress, latestAccuracy, delta, streak, days, checkedPyqs,
  upcoming, goals, toggleGoal, busy, contact, message, subjects,
  subjectProgress, reviews, heatDays, minutes, localDayKey, nav, openPyq,
}) => {
  const firstName = currentUser.name?.trim().split(/\s+/)[0] || 'Student';
  const doneGoals = goals.filter((g) => g.isDone).length;
  const hasGoals = goals.length > 0;
  const ringPct = Math.max(
    0,
    Math.min(100, hasGoals ? Math.round((doneGoals / goals.length) * 100) : Math.round(progress.percent || 0)),
  );
  const ringCircumference = 163.36;
  const ringOffset = Number((ringCircumference * (1 - ringPct / 100)).toFixed(2));

  return (
    <div data-mobile-shell-root="" className="md:hidden px-3 pb-24 space-y-3 text-slate-900 dark:text-slate-100">
      {/* 1. Sticky Compact Mobile Topbar */}
      <header className="sticky top-0 z-30 -mx-3 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-[#020617]/95">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            aria-label="Open mobile menu"
            data-open-student-drawer=""
            className="grid h-9 w-9 max-[389px]:h-8 max-[389px]:w-8 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200"
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold leading-tight">Hi, {firstName}</h1>
            <p className="truncate sc-text-10 text-slate-500 dark:text-slate-400">
              {currentUser.standardClass || 'Student'}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 max-[389px]:gap-1">
          {!schoolOnly && (
            <div className="flex h-9 max-w-[108px] max-[389px]:h-8 max-[389px]:max-w-[92px] max-[389px]:px-2 truncate items-center gap-1 overflow-hidden rounded-full border border-blue-500/35 bg-blue-500/10 px-2.5 sc-text-11 font-bold text-blue-600 dark:text-blue-400">
              <Target size={12} className="shrink-0" />
              {canSelectExam ? (
                <select
                  aria-label="Target exam"
                  value={currentExam}
                  onChange={(e) => {
                    const exam = e.target.value;
                    if (moreExams.includes(exam)) enrollExam(exam);
                    else setCurrentExam(exam);
                  }}
                  className="max-w-[82px] truncate bg-transparent outline-none"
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
                <span className="max-w-[82px] truncate">{currentExam || currentUser.targetExam || '—'}</span>
              )}
            </div>
          )}

          {isPyq && (
            <button
              type="button"
              aria-label="Search PYQs"
              onClick={() => setShowSearch(!showSearch)}
              className="grid h-9 w-9 max-[389px]:h-8 max-[389px]:w-8 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200"
            >
              <Search size={16} />
            </button>
          )}
          <button
            type="button"
            aria-label="Notification settings"
            onClick={onOpenSettings}
            className="grid h-9 w-9 max-[389px]:h-8 max-[389px]:w-8 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200"
          >
            <Bell size={16} />
          </button>
          {toggleTheme && (
            <button
              type="button"
              aria-label={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} theme`}
              onClick={toggleTheme}
              className="grid h-9 w-9 max-[389px]:h-8 max-[389px]:w-8 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-amber-500 dark:border-slate-800 dark:bg-[#0b1120] dark:text-amber-400"
            >
              {themeMode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          )}
          <button
            type="button"
            aria-label="Open profile"
            onClick={onOpenProfile}
            className="h-9 w-9 max-[389px]:h-8 max-[389px]:w-8 overflow-hidden rounded-full border border-blue-500/40 bg-blue-600/20 text-xs font-bold text-blue-500"
          >
            {avatar ? (
              <img src={avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center">{firstName.charAt(0).toUpperCase()}</span>
            )}
          </button>
        </div>
      </header>

      {showSearch && (
        <form onSubmit={onSearchSubmit} className="flex gap-2">
          <input
            aria-label="Search PYQ questions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search PYQ questions..."
            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0b1120]"
          />
          <button type="submit" className="rounded-xl bg-blue-600 px-3.5 text-xs font-bold text-white">
            Search
          </button>
        </form>
      )}

      {/* 2. Hero Welcome & Quick Start Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[radial-gradient(ellipse_at_top_right,rgba(59,130,246,0.16),#0b1120_68%)]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-0.5 sc-text-10 font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            <Sparkles size={11} /> {currentExam || currentUser.targetExam || 'Study Track'}
          </span>
          <span className="font-mono sc-text-10 text-slate-500 dark:text-slate-400">
            {currentUser.schoolConnectId || '—'}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3.5">
          <div
            className="relative h-16 w-16 shrink-0"
            role="img"
            aria-label={`${ringPct}% ${hasGoals ? 'daily goals completed' : 'syllabus completed'}`}
          >
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="currentColor"
                strokeWidth="6"
                fill="none"
                className="text-slate-200 dark:text-slate-800"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                stroke="currentColor"
                strokeWidth="6"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
                className="text-blue-600 transition-[stroke-dashoffset] duration-500 dark:text-sky-400"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-sm font-extrabold">{ringPct}%</span>
              <span className="mt-0.5 sc-text-10 text-slate-500 dark:text-slate-400">
                {hasGoals ? 'Goals' : 'Syllabus'}
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold">Ready for today’s target?</h2>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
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
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => nav(isPyq ? 'pyq' : 'study')}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white"
          >
            <Zap size={14} /> {isPyq ? 'Practice PYQs' : 'Open Study'}
          </button>
          <button
            type="button"
            onClick={() => nav('test-series')}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-[#172135]"
          >
            CBT Tests <ArrowRight size={13} />
          </button>
        </div>
      </section>

      {/* 3. Compact 2x2 KPI Grid */}
      <section aria-label="Dashboard summary" className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => nav('syllabus')}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 text-left dark:border-slate-800 dark:bg-[#0b1120]"
        >
          <div className="sc-text-10 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Syllabus
          </div>
          <div className="mt-1 text-xl font-extrabold text-blue-600 dark:text-blue-400">
            {progress.total ? `${progress.percent}%` : '—'}
          </div>
          <div className="mt-0.5 sc-text-11 text-slate-500 dark:text-slate-400">
            {progress.total ? `${progress.done}/${progress.total} topics` : 'Tap to track'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => nav('analytics')}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 text-left dark:border-slate-800 dark:bg-[#0b1120]"
        >
          <div className="sc-text-10 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Test Accuracy
          </div>
          <div className="mt-1 text-xl font-extrabold text-violet-600 dark:text-violet-400">
            {latestAccuracy !== null ? `${Math.round(latestAccuracy)}%` : '—'}
          </div>
          <div className="mt-0.5 sc-text-11 text-slate-500 dark:text-slate-400">
            {delta !== null ? `${delta > 0 ? '+' : ''}${delta}% vs last` : 'No attempts yet'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => nav('daily-goals')}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 text-left dark:border-slate-800 dark:bg-[#0b1120]"
        >
          <div className="flex items-center justify-between sc-text-10 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span>Streak</span>
            <Flame size={13} className="text-amber-500" />
          </div>
          <div className="mt-1 text-xl font-extrabold">{streak} days</div>
          <div className="mt-1.5 flex justify-between gap-1">
            {days.map((d) => (
              <span
                key={d.key}
                className={`h-2 w-2 rounded-full ${d.done ? 'bg-blue-500' : 'bg-slate-300 dark:bg-slate-700'}`}
                title={d.label}
              />
            ))}
          </div>
        </button>

        <button
          type="button"
          onClick={() => nav(isPyq ? 'pyq' : 'study')}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 text-left dark:border-slate-800 dark:bg-[#0b1120]"
        >
          <div className="sc-text-10 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isPyq ? 'Solved PYQs' : 'Practice'}
          </div>
          <div className="mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {isPyq ? checkedPyqs : '—'}
          </div>
          <div className="mt-0.5 flex items-center gap-1 sc-text-11 text-blue-600 dark:text-blue-400">
            {isPyq ? 'View PYQs' : 'Open Study'} <ArrowRight size={11} />
          </div>
        </button>
      </section>

      {/* 4. Compact Upcoming Test */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Upcoming Test
          </h2>
          <button
            type="button"
            onClick={() => nav('test-series')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400"
          >
            {upcoming ? 'Details →' : 'View Tests →'}
          </button>
        </div>
        {upcoming ? (
          <div className="mt-2">
            <div className="text-sm font-bold">{upcoming.title}</div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <CalendarDays size={13} />
              {new Date(upcoming.scheduledAt!).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {upcoming.durationMinutes} min
            </div>
          </div>
        ) : (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">No upcoming test scheduled.</p>
        )}
      </section>

      {/* 5. Compact Daily Goals */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Daily Goals ({doneGoals}/{goals.length})
          </h2>
          <button
            type="button"
            onClick={() => nav('daily-goals')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400"
          >
            Manage →
          </button>
        </div>
        {goals.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No goals set for today.</p>
        ) : (
          goals.slice(0, 3).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => toggleGoal(g.id)}
              className="flex w-full items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-left text-xs dark:bg-[#172135]"
            >
              <CheckCircle2 size={16} className={g.isDone ? 'text-emerald-500' : 'text-slate-400'} />
              <span className={`min-w-0 flex-1 truncate font-medium ${g.isDone ? 'line-through opacity-60' : ''}`}>
                {g.title}
              </span>
              <span className="sc-text-11 font-bold text-emerald-500">
                {g.completedCount}/{g.targetCount}
              </span>
            </button>
          ))
        )}
      </section>

      {/* 6. Compact Side-by-Side Chat Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        {(['parent', 'teacher'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            disabled={busy}
            onClick={() => contact(kind)}
            className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 text-left disabled:opacity-50 dark:border-slate-800 dark:bg-[#0b1120]"
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${kind === 'parent' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-violet-500/15 text-violet-400'}`}>
              <MessageCircle size={17} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-bold">
                {kind === 'parent' ? 'Parent Chat' : 'Teacher Chat'}
              </span>
              <span className="block truncate sc-text-10 text-slate-500 dark:text-slate-400">
                {kind === 'parent' ? 'Stay connected' : 'Ask doubts'}
              </span>
            </span>
          </button>
        ))}
        {message && <p role="status" className="col-span-2 text-xs text-slate-400">{message}</p>}
      </div>

      {/* 7. Subjects & Syllabus Progress */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-[#0b1120]">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {isPyq ? 'PYQ Practice' : 'Subjects'}
        </h2>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {subjects.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => (isPyq ? openPyq(sub) : nav('study'))}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-[#172135]"
            >
              <BookOpen size={13} className="text-blue-500" /> {sub}
            </button>
          ))}
        </div>
        <div className="space-y-2 pt-1">
          {subjectProgress.map(({ subject, total, percent }) => (
            <button
              key={subject}
              type="button"
              onClick={() => nav('syllabus')}
              className="block w-full text-left"
            >
              <div className="flex justify-between text-xs">
                <span className="font-medium">{subject}</span>
                <span className="text-slate-500 dark:text-slate-400">{total ? `${percent}%` : '—'}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div className="h-full rounded-full bg-blue-500" style={{ width: `${percent}%` }} />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 8. Revision & Study Heatmap */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Revision Schedule
          </h2>
          <button type="button" onClick={() => nav('revise')} className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Revise →
          </button>
        </div>
        {reviews.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No flashcards due right now.</p>
        ) : (
          reviews.slice(0, 3).map(({ card, due }) => (
            <button
              key={card.id}
              type="button"
              onClick={() => nav('revise')}
              className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-left text-xs dark:bg-[#172135]"
            >
              <span className="truncate font-medium">{card.front}</span>
              <span className="ml-2 shrink-0 sc-text-10 font-bold text-blue-500">
                {due ? 'Due' : 'Next'}
              </span>
            </button>
          ))
        )}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="mb-2 sc-text-10 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            60-Day Study Heatmap
          </div>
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
