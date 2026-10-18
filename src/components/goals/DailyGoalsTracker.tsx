import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import {
  currentStreakDays,
  localDayKey,
  todaysGoals,
  todayGoalProgress,
} from '../../lib/dailyGoals';
import { dailyActivity, ownAttempts } from '../../lib/preparation';
import { DailyGoal } from '../../types';
import { HeatmapCalendar } from '../ui/HeatmapCalendar';
import { AutomaticGoals } from '../preparation/AutomaticGoals';
import {
  Flame,
  Target,
  Plus,
  Trash2,
  CalendarDays,
  Zap,
  ListChecks,
  X,
} from 'lucide-react';
import { PageLoadFade, fireGoalConfetti } from '../ui/animations';

/**
 * Daily Targets — EK page, EK design.
 *
 * Pehle is page par do alag cheezein apne-apne design me thi:
 *   1. "Automatic daily targets" — PrepUI ka plain blue panel (app khud count
 *      karta hai: checked questions + submitted tests).
 *   2. "Daily Study Goals & Streak" — amber gradient banner + apni list
 *      (tum khud tick karte ho).
 * User ko wo do page lagte the. Ab dono ek hi hero, ek hi card aur ek hi row
 * design me hain — farq sirf ye batata hai ki **kaun ginta hai** (app ya tum),
 * isliye 'auto' pill aur cyan/amber tone.
 *
 * Streak aur din ka hisaab `lib/dailyGoals` se aata hai (dashboard card bhi
 * wahi helpers use karta hai, taaki dono kabhi disagree na karein).
 */
export const DailyGoalsTracker: React.FC = () => {
  const { dailyGoals, toggleGoal, addDailyGoal, deleteDailyGoal, currentUser, testAttempts, currentExam } =
    useApp();
  const { rows, events } = usePreparation();

  const [title, setTitle] = useState('');
  const [targetCount, setTargetCount] = useState(20);
  const [unit, setUnit] = useState('Questions');
  const [category, setCategory] = useState<'PYQs' | 'Mock Test' | 'Revision' | 'NCERT Reading'>('PYQs');
  const [isAdding, setIsAdding] = useState(false);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !Number.isInteger(targetCount) || targetCount < 1 || targetCount > 10000) return;
    const newGoal: DailyGoal = {
      id: `goal_${Date.now()}`,
      userId: currentUser.id,
      title,
      targetCount,
      completedCount: 0,
      unit,
      category,
      isDone: false,
      // Local day key — UTC key shaam 5:30 IST ke baad "kal" ban jati thi aur
      // aaj ka goal list se gayab ho jata tha.
      date: localDayKey(),
    };
    addDailyGoal(newGoal);
    setTitle('');
    setIsAdding(false);
  };

  // Sirf aaj ke goals (purane goals aaj ka % neeche nahi kheenchte).
  const visibleGoals = todaysGoals(dailyGoals);
  const { done: completedGoalsCount, pct: goalsPct } = todayGoalProgress(dailyGoals);

  const streakDays = currentStreakDays(dailyGoals);

  // ---- Auto targets ka aaj ka hisaab (wahi maths jo AutomaticGoals dikhata hai)
  const today = localDayKey();
  const savedAuto = rows.find((r) => r.kind === 'goal' && r.data.exam === currentExam);
  const autoProgress = dailyActivity(events, ownAttempts(testAttempts, currentUser.id), today, currentExam);
  const autoTargets = [
    { key: 'questions' as const, label: 'Questions', value: autoProgress.questions, max: Number(savedAuto?.data.questions || 0) },
    { key: 'tests' as const, label: 'Tests', value: autoProgress.tests, max: Number(savedAuto?.data.tests || 0) },
  ].filter((t) => t.max > 0);
  const autoMet = autoTargets.filter((t) => t.value >= t.max).length;

  // ---- Ek hi "aaj kitna hua" — auto + manual dono milake
  const totalItems = autoTargets.length + visibleGoals.length;
  const doneItems = autoMet + completedGoalsCount;
  const overallPct = totalItems ? Math.round((doneItems / totalItems) * 100) : 0;

  const handleToggleGoal = (goalId: string) => {
    const goal = dailyGoals.find((g) => g.id === goalId);
    if (goal && !goal.isDone) fireGoalConfetti();
    toggleGoal(goalId);
  };

  return (
    <PageLoadFade>
      <div className="space-y-5 pb-10" id="daily-targets-page">
        {/* Head */}
        <div className="page-head">
          <div className="page-head-text">
            <span className="eyebrow">Daily goals</span>
            <h1>Daily Targets &amp; Streak</h1>
            <p className="lede">
              Auto targets (app khud ginta hai) aur apne daily goals (tum tick karte ho) — dono ek
              jagah, ek hi progress me.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="chip chip-quiet">
                <CalendarDays className="w-3 h-3" aria-hidden="true" />
                <span className="font-mono">{today}</span>
              </span>
              <span className="chip chip-emerald">{currentExam}</span>
            </div>
          </div>
        </div>

        {/* Aaj ka hisaab — four cells, one row, the way the desk shows it */}
        <section className="stat-row" aria-label="Today's progress">
          <div className="stat">
            <span className="stat-label">
              <Zap className="ic" aria-hidden="true" /> Auto targets
            </span>
            <span className="stat-value">
              {autoTargets.length ? `${autoMet}/${autoTargets.length}` : '—'}
            </span>
            <span className="stat-note">{autoTargets.length ? 'app ginta hai' : 'set nahi'}</span>
          </div>
          <div className="stat">
            <span className="stat-label">
              <ListChecks className="ic" aria-hidden="true" /> Mere goals
            </span>
            <span className="stat-value">
              {visibleGoals.length ? `${completedGoalsCount}/${visibleGoals.length}` : '—'}
            </span>
            <span className="stat-note">{goalsPct}% aaj pura</span>
          </div>
          <div className="stat">
            <span className="stat-label">
              <Flame className="ic" aria-hidden="true" /> Streak
            </span>
            <span className="stat-value">{streakDays} din</span>
            <span className="stat-note">roz goals complete karke badhao</span>
          </div>
          <div className="stat">
            <span className="stat-label">
              <Target className="ic" aria-hidden="true" /> Aaj ka overall
            </span>
            <span className="stat-value">{overallPct}%</span>
            <span className="stat-note">
              {totalItems === 0
                ? 'Aaj koi target set nahi hai.'
                : doneItems >= totalItems
                  ? 'Sab pura! Aaj ka din set hai 🔥'
                  : `${totalItems - doneItems} cheez baaki hai.`}
            </span>
          </div>
        </section>

        {/* One card holds both halves — the app's own count and the student's
            own ticks. Splitting them made the page read like two pages, which
            is exactly what this screen was built to stop. */}
        <section className="card-desk" id="daily-targets-card">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Aaj ka progress</p>
              <h2 className="card-title">
                {doneItems} / {totalItems} target items complete
              </h2>
            </div>
            <span className="chip chip-emerald">{overallPct}% pura</span>
          </header>

          <div
            className="stat-track mb-5"
            role="progressbar"
            aria-label={`Aaj ka overall target ${overallPct}% pura`}
            aria-valuenow={overallPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span className="stat-fill is-done" style={{ width: `${overallPct}%` }} />
          </div>

          <div className="card-desk-head">
            <div>
              <p className="card-eyebrow">App ginta hai</p>
              <h3 className="card-title">Automatic targets</h3>
              <p className="gb-note">
                Roz repeat hote hain · progress app khud bharta hai (checked questions + submitted tests)
              </p>
            </div>
          </div>
          <div className="gb-legacy">
            <AutomaticGoals />
          </div>

          <hr className="rule" />

          <div className="card-desk-head">
            <div>
              <p className="card-eyebrow">Tum tick karte ho</p>
              <h3 className="card-title">Mere daily goals</h3>
              <p className="gb-note">
                Jo tum khud tick karte ho — category, quantity aur unit tumhare haath me
              </p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setIsAdding((v) => !v)}>
              {isAdding ? (
                <>
                  <X className="w-3.5 h-3.5" aria-hidden="true" /> Band karo
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Naya goal
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="gb-note">Aaj ke goals</span>
            <span className="gb-note font-mono">
              {completedGoalsCount} of {visibleGoals.length} ({goalsPct}%)
            </span>
          </div>
          <div className="stat-track mb-4" role="progressbar" aria-valuenow={goalsPct} aria-valuemin={0} aria-valuemax={100}>
            <span className="stat-fill is-done" style={{ width: `${goalsPct}%` }} />
          </div>

          {isAdding && (
            <form onSubmit={handleAddGoal} className="card-form mb-4">
              <h3 className="card-title mb-3">Naya daily goal</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="form-label" htmlFor="goal-title">
                    Goal description
                  </label>
                  <input
                    id="goal-title"
                    type="text"
                    maxLength={140}
                    placeholder="jaise: 25 Organic Chemistry PYQ solve karo"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="form-control"
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="goal-category">
                    Category
                  </label>
                  <select
                    id="goal-category"
                    value={category}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setCategory(e.target.value as typeof category)
                    }
                    className="form-select"
                  >
                    <option value="PYQs">PYQ Practice</option>
                    <option value="Mock Test">Mock Test</option>
                    <option value="Revision">Revision</option>
                    <option value="NCERT Reading">NCERT Reading</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="form-label" htmlFor="goal-target">
                    Target quantity
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    value={targetCount}
                    onChange={(e) => setTargetCount(Number(e.target.value))}
                    className="form-control"
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="goal-unit">
                    Unit
                  </label>
                  <input
                    id="goal-unit"
                    type="text"
                    maxLength={24}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="form-actions mt-3">
                <button type="submit" className="btn btn-primary">
                  Goal save karo
                </button>
              </div>
            </form>
          )}

          {visibleGoals.length === 0 ? (
            <p className="empty-note">
              Aaj koi manual goal nahi hai. `Naya goal` dabao — jaise "25 PYQ" ya "2 chapters NCERT
              reading".
            </p>
          ) : (
            <ul className="goal-list">
              {visibleGoals.map((goal) => (
                <li key={goal.id}>
                  <div
                    className={`goal-row${goal.isDone ? ' is-done' : ''}`}
                    onClick={() => handleToggleGoal(goal.id)}
                    role="button"
                    tabIndex={0}
                    aria-pressed={goal.isDone}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleToggleGoal(goal.id);
                      }
                    }}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="gb-goal-tick" aria-hidden="true">
                        {goal.isDone && <CheckMark />}
                      </div>

                      <div className="min-w-0">
                        <span
                          className={`block text-sm font-semibold truncate${goal.isDone ? ' line-through text-muted' : ''}`}
                          title={goal.title}
                        >
                          {goal.title}
                        </span>
                        <span className="block gb-note font-mono mt-0.5">
                          Target: {goal.completedCount}/{goal.targetCount} {goal.unit}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="chip chip-quiet">{goal.category}</span>
                      <button
                        type="button"
                        className="btn btn-danger-text btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteDailyGoal(goal.id);
                        }}
                        title="Goal delete karo"
                        aria-label={`Delete goal ${goal.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Consistency */}
        <section className="card-desk">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Pichle 24 hafte</p>
              <h2 className="card-title">Consistency</h2>
              <p className="gb-note">
                Pichle 24 hafte — goals complete + tests submit hone ke hisaab se
              </p>
            </div>
          </header>
          <div className="gb-legacy">
            <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={24} />
          </div>
        </section>
      </div>
    </PageLoadFade>
  );
};

const CheckMark: React.FC = () => (
  <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5}>
    <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
