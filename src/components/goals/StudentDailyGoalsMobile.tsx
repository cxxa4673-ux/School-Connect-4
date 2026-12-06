import { Button } from '../ui/Button';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Check, ClipboardCheck, Flame, HelpCircle, Pencil, Plus, Save, Target, Trash2,
  X, Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { PrepSyncNotice } from '../preparation/PrepUI';
import { currentStreakDays, localDayKey, todaysGoals } from '../../lib/dailyGoals';
import { dailyActivity, ownAttempts } from '../../lib/preparation';
import { isSchoolOnly } from '../../lib/trackRules';
import type { DailyGoal } from '../../types';
import './StudentDailyGoalsMobile.css';

/**
 * Daily Goals — the supplied phone design (student/mobile/DailyGoals.tsx).
 *
 * The mockup's three blocks map onto the page's existing state one-for-one:
 *
 *   "Current Streak / Best run"      → currentStreakDays + bestGoalStreak
 *   "Today Completion 60% (3/5)"     → today's goals + configured auto targets
 *   "Auto-Tracked Prep Targets"      → preparation rows (questions / tests)
 *   "Custom Personal Checklist"      → dailyGoals with toggleGoal + delete
 *   "+ Add Target"                   → the same addDailyGoal form, as a sheet
 *
 * All of that already exists in `StudentDailyGoals`; this file only re-lays it
 * out for a phone and keeps every handler (`addDailyGoal`, `toggleGoal`,
 * `deleteDailyGoal`, `put('goal', …)`) identical, so the desktop screen and the
 * phone screen write to the same rows.
 */

function bestGoalStreak(goals: DailyGoal[]) {
  const days = [...new Set(
    goals
      .filter((goal) => goal.isDone && /^\d{4}-\d{2}-\d{2}/.test(goal.date || '') && goal.date.slice(0, 10) <= localDayKey())
      .map((goal) => goal.date.slice(0, 10)),
  )].sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const day of days) {
    const stamp = Date.parse(`${day}T00:00:00Z`);
    if (!Number.isFinite(stamp)) continue;
    run = prev !== null && stamp - prev === 86400000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = stamp;
  }
  return best;
}

const targetPercent = (value: number, max: number) =>
  max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;

const displayDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export function StudentDailyGoalsMobile() {
  const {
    currentUser, currentExam, dailyGoals, testAttempts, addDailyGoal, toggleGoal,
    deleteDailyGoal,
  } = useApp();
  const { rows, events, put } = usePreparation();
  const [day, setDay] = useState(localDayKey);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [quantity, setQuantity] = useState(20);
  const [unit, setUnit] = useState('Questions');
  const [category, setCategory] = useState<DailyGoal['category']>('PYQs');
  const [questions, setQuestions] = useState(30);
  const [tests, setTests] = useState(1);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setDay(localDayKey()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!adding) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAdding(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [adding]);

  const ownGoals = useMemo(() => dailyGoals.filter((goal) => goal.userId === currentUser.id), [dailyGoals, currentUser.id]);
  const goals = todaysGoals(ownGoals, day);
  const done = goals.filter((goal) => goal.isDone).length;
  const manualPct = goals.length ? Math.round((done / goals.length) * 100) : 0;

  const attempts = useMemo(() => ownAttempts(testAttempts, currentUser.id), [testAttempts, currentUser.id]);
  const saved = rows.find((row) => row.kind === 'goal' && row.data.exam === currentExam);
  useEffect(() => {
    setQuestions(Number(saved?.data.questions ?? 30));
    setTests(Number(saved?.data.tests ?? 1));
    setNotice('');
  }, [saved?.updatedAt, currentExam]);

  const progress = dailyActivity(events, attempts, day, currentExam);
  const auto = [
    { key: 'questions' as const, label: 'Daily Questions', value: progress.questions, max: Number(saved?.data.questions) || 0, icon: HelpCircle },
    { key: 'tests' as const, label: 'Submitted Tests', value: progress.tests, max: Number(saved?.data.tests) || 0, icon: ClipboardCheck },
  ];
  const configured = auto.filter((item) => item.max > 0);
  const autoDone = configured.filter((item) => item.value >= item.max).length;
  const total = goals.length + configured.length;
  const completed = done + autoDone;
  const pct = total ? Math.round((completed / total) * 100) : 0;
  const streak = currentStreakDays(ownGoals);
  const best = bestGoalStreak(ownGoals);

  const addGoal = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000 || !unit.trim()) return;
    addDailyGoal({ title: title.trim(), targetCount: quantity, completedCount: 0, unit: unit.trim(), category, isDone: false, date: localDayKey() });
    setTitle('');
    setAdding(false);
  };
  const saveTargets = (event: React.FormEvent) => {
    event.preventDefault();
    if (!Number.isInteger(questions) || questions < 1 || questions > 1000 || !Number.isInteger(tests) || tests < 1 || tests > 20) {
      setNotice('Enter 1–1000 questions and 1–20 tests.');
      return;
    }
    put('goal', currentExam, { exam: currentExam, questions, tests });
    setNotice('Automatic targets saved.');
    setEditing(false);
  };

  return (
    <StudentNavigationPortal title="Daily Goals" active="daily-goals">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <p className="smp-note">{displayDate(day)}{!isSchoolOnly(currentUser) ? ` · ${currentExam}` : ''}</p>

          {/* Streak + today's completion — the mockup's two-up stat cards. */}
          <div className="grid grid-cols-2 gap-3">
            <div className="smp-card smp-card--pad">
              <p className="smp-eyebrow flex items-center gap-1 text-smp-amber">
                <Flame size={13} className="fill-current" aria-hidden="true" />
                <span>Current streak</span>
              </p>
              <p className="mt-1 text-2xl font-extrabold leading-none text-smp-ink">
                {streak} {streak === 1 ? 'Day' : 'Days'}
              </p>
              <p className="mt-1 text-xs text-smp-ink3">Best run: {best} {best === 1 ? 'day' : 'days'}</p>
            </div>
            <div className="smp-card smp-card--pad">
              <p className="smp-eyebrow text-smp-brand">Today completion</p>
              <p className="mt-1 text-2xl font-extrabold leading-none text-smp-ink">
                {pct}% <span className="text-xs font-bold text-smp-ink3">({completed}/{total || 0})</span>
              </p>
              <span
                className="smp-track mt-2"
                role="img"
                aria-label={`${pct}% of today's targets completed`}
              >
                <i style={{ width: `${pct}%`, background: 'var(--smp-emerald)' }} />
              </span>
            </div>
          </div>

          {/* Auto-tracked targets, exactly the preparation rows. */}
          <section className="smp-card smp-card--pad" aria-label="Automatic targets">
            <div className="smp-card-head">
              <h2>Auto-Tracked Targets</h2>
              <span className="smp-pill smp-pill--brand">Live sync</span>
            </div>
            <div className="mt-2.5 space-y-2.5">
              {auto.map(({ key, label, value, max, icon: Icon }) => (
                <div key={key}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-smp-ink2">
                      <Icon size={14} aria-hidden="true" />
                      {label}
                    </span>
                    <span className={`font-bold ${key === 'questions' ? 'text-smp-brand' : 'text-smp-emerald'}`}>
                      {value} <span className="font-medium text-smp-ink3">/ {max || 'Not set'}</span>
                    </span>
                  </div>
                  <span className="smp-track mt-1">
                    <i
                      style={{
                        width: `${targetPercent(value, max)}%`,
                        background: key === 'questions' ? 'var(--smp-brand)' : 'var(--smp-emerald)',
                      }}
                    />
                  </span>
                </div>
              ))}
            </div>
            {configured.length === 0 && <p className="mt-2 smp-note">Not configured — set a daily question and test target below.</p>}

            {editing ? (
              <form className="mt-3 grid gap-2" onSubmit={saveTargets}>
                <div className="grid grid-cols-2 gap-2">
                  <label className="smp-field">
                    <span>Questions / day</span>
                    <input
                      className="smp-input"
                      type="number"
                      min={1}
                      max={1000}
                      required
                      value={questions}
                      onChange={(event) => setQuestions(Number(event.target.value))}
                    />
                  </label>
                  <label className="smp-field">
                    <span>Tests / day</span>
                    <input
                      className="smp-input"
                      type="number"
                      min={1}
                      max={20}
                      required
                      value={tests}
                      onChange={(event) => setTests(Number(event.target.value))}
                    />
                  </label>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" className="smp-btn smp-btn--primary" fullWidth>
                    <Save size={15} aria-hidden="true" /> Save targets
                  </Button>
                  <Button type="button" variant="ghost" className="smp-btn smp-btn--ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <Button
                type="button"
                variant="secondary"
                className="smp-btn smp-btn--outline smp-btn--block mt-3"
                onClick={() => setEditing(true)}
              >
                <Pencil size={14} aria-hidden="true" /> Edit targets
              </Button>
            )}
            {notice && (
              <p role="status" className="mt-2 smp-note text-smp-brand">{notice}</p>
            )}
            <p className="mt-2 smp-note">Unique checked questions and submitted tests are counted automatically.</p>
            <div className="mt-2"><PrepSyncNotice /></div>
          </section>

          {/* Personal checklist — the mockup's tick list. */}
          <section className="smp-card smp-card--pad" aria-label="My daily goals">
            <div className="smp-card-head">
              <h2>Personal Checklist</h2>
              <span className="smp-pill smp-pill--muted">{done}/{goals.length} done</span>
            </div>
            <div className="mt-1 divide-y divide-[color:var(--smp-line-soft)]">
              {goals.length ? goals.map((goal) => (
                <div key={goal.id} className="flex items-center gap-2 py-1">
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-w-0 flex-1 items-start gap-2.5 !px-0 !py-2 text-left"
                    aria-label={`${goal.isDone ? 'Mark incomplete' : 'Mark complete'}: ${goal.title}`}
                    aria-pressed={goal.isDone}
                    onClick={() => toggleGoal(goal.id)}
                  >
                    <span className="smp-check mt-0.5" data-checked={goal.isDone}>
                      {goal.isDone && <Check size={12} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-xs ${goal.isDone ? 'text-smp-ink3 line-through' : 'font-medium text-smp-ink'}`}>
                        {goal.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-smp-ink3">
                        {goal.completedCount}/{goal.targetCount} {goal.unit} · {goal.category}
                      </span>
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="text-smp-ink4"
                    aria-label={`Delete goal ${goal.title}`}
                    onClick={() => {
                      if (window.confirm(`Delete “${goal.title}”?`)) deleteDailyGoal(goal.id);
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </Button>
                </div>
              )) : <p className="smp-empty mt-2">No personal goals for today. Add one to get started.</p>}
            </div>
          </section>

          {!goals.length && (
            <p className="smp-note flex items-start gap-1.5">
              <Target size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              Goals you add stay tied to today, so yesterday&apos;s list never quietly carries over.
            </p>
          )}
          <p className="smp-note flex items-start gap-1.5">
            <Zap size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            {configured.length
              ? `${autoDone} of ${configured.length} automatic targets are complete.`
              : 'Add a question and test target to have practice counted for you.'}
          </p>
        </div>
      </div>

      {/* The one primary action, pinned where a thumb reaches it. */}
      <div className="smp-actionbar">
        <Button type="button" variant="primary" className="smp-btn smp-btn--primary" onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden="true" /> Add Target
        </Button>
      </div>

      {/* Add-goal bottom sheet (design: "+ Add Target"). Same fields and
          validation as the desktop dialog. */}
      {adding && (
        <div className="smp-sheet" role="dialog" aria-modal="true" aria-labelledby="dg-mobile-title">
          <Button
            type="button"
            variant="ghost"
            className="smp-sheet__scrim"
            aria-label="Close add goal"
            onClick={() => setAdding(false)}
          />
          <form className="smp-sheet__panel" onSubmit={addGoal}>
            <span className="smp-sheet__grip" aria-hidden="true" />
            <div className="smp-sheet__head">
              <div>
                <h2 id="dg-mobile-title">New Goal</h2>
                <p>Add one target for today.</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="smp-sheet__close"
                aria-label="Close add goal"
                onClick={() => setAdding(false)}
              >
                <X size={18} aria-hidden="true" />
              </Button>
            </div>
            <div className="smp-sheet__body grid gap-3">
              <label className="smp-field">
                <span>Goal description</span>
                <input
                  className="smp-input"
                  autoFocus
                  required
                  maxLength={140}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Solve 25 practice questions"
                />
              </label>
              <label className="smp-field">
                <span>Category</span>
                <select className="smp-select" value={category} onChange={(event) => setCategory(event.target.value as DailyGoal['category'])}>
                  <option value="PYQs">PYQs</option>
                  <option value="Revision">Revision</option>
                  <option value="Mock Test">Mock Test</option>
                  <option value="NCERT Reading">NCERT Reading</option>
                  <option value="Formula Practice">Formula Practice</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="smp-field">
                  <span>Target quantity</span>
                  <input
                    className="smp-input"
                    type="number"
                    min={1}
                    max={10000}
                    required
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                  />
                </label>
                <label className="smp-field">
                  <span>Unit</span>
                  <input className="smp-input" required maxLength={24} value={unit} onChange={(event) => setUnit(event.target.value)} />
                </label>
              </div>
            </div>
            <div className="smp-sheet__foot">
              <Button type="button" variant="ghost" className="smp-btn smp-btn--outline" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" className="smp-btn smp-btn--primary">
                Save Goal
              </Button>
            </div>
          </form>
        </div>
      )}
    </StudentNavigationPortal>
  );
}

export default StudentDailyGoalsMobile;
