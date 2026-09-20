import { AutomaticGoals } from '../preparation/AutomaticGoals';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { localDayKey, todaysGoals, todayGoalProgress } from '../../lib/dailyGoals';
import { DailyGoal } from '../../types';
import { HeatmapCalendar } from '../ui/HeatmapCalendar';
import { Plus, Flame, CircleCheck as CheckCircle2, Trash2 } from 'lucide-react';
// ✨ Animation: shared motion primitives (page fade, spring buttons, lift cards, stagger lists, streak pop, confetti)
import {
  PageLoadFade,
  AnimatedButton,
  StaggerList,
  StaggerItem,
  StreakCounter,
  fireGoalConfetti,
} from '../ui/animations';

export const DailyGoalsTracker: React.FC = () => {
  const { dailyGoals, toggleGoal, addDailyGoal, deleteDailyGoal, currentUser, testAttempts } = useApp();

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
      // A LOCAL day key, matching how `todaysGoals` / `todayGoalProgress` scope
      // "today". Storing the UTC day (`new Date().toISOString().split('T')[0]`)
      // rolled over hours before local midnight, so an evening goal was stamped
      // with TOMORROW's date and vanished from today's list & progress until
      // the next morning.
      date: localDayKey(),
    };
    addDailyGoal(newGoal);
    setTitle('');
    setIsAdding(false);
  };

  // Scope to today. `DailyGoal.date` was written on create but never read, so
  // this counted every goal ever made and a week-old unfinished goal dragged
  // today's percentage down forever.
  const visibleGoals = todaysGoals(dailyGoals);
  const { done: completedGoalsCount, pct: progressPct } = todayGoalProgress(dailyGoals);

  /** Consecutive days (ending today or yesterday) with a completed daily goal. */
  const currentStreakDays = (() => {
    const doneDays = new Set(
      dailyGoals.filter((g) => g.isDone && g.date).map((g) => String(g.date).slice(0, 10))
    );
    if (doneDays.size === 0) return 0;
    let streak = 0;
    const cursor = new Date();
    // Use the same LOCAL day key the goals are now stamped with — a UTC key
    // here disagreed with the (local) stored dates and could count a streak
    // day one shift late/early.
    if (!doneDays.has(localDayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (doneDays.has(localDayKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  })();

  // ✨ Animation: completing a goal fires the 100-particle confetti burst, then toggles state
  const handleToggleGoal = (goalId: string) => {
    const goal = dailyGoals.find((g) => g.id === goalId);
    if (goal && !goal.isDone) fireGoalConfetti();
    toggleGoal(goalId);
  };

  return (
    // ✨ Animation: page load — fade in + slide up (0.5s)
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <AutomaticGoals />
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Daily Target Tracker
            </span>
            <span className="text-xs text-slate-400 font-mono">Daily Disciplines</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
            <span>Daily Study Goals & Streak</span>
            <Flame className="w-6 h-6 text-amber-400 fill-amber-400" />
          </h1>
          <p className="text-xs text-slate-300">
            Set daily question targets, maintain study streaks, and build consistent exam readiness.
          </p>
        </div>

        {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>{isAdding ? 'Close Goal Creator' : 'Add New Daily Goal'}</span>
        </AnimatedButton>
      </div>

      {/* Progress Bar & Streak Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* ✨ Animation: streak card lifts on hover (spring 300) */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            {/* ✨ Animation: 🔥 flame pops (scale+spin, spring 200) when the streak changes */}
            <StreakCounter value={currentStreakDays}>
              <Flame className="w-6 h-6 fill-amber-400" />
            </StreakCounter>
          </div>
          <div>
            <span className="text-xs text-slate-400">Current Study Streak</span>
            {/* ✨ Animation: streak number spins/scales on change (spring stiffness 200) */}
            <div className="text-xl font-black text-white">
              <StreakCounter value={currentStreakDays}>
                {currentStreakDays} Day{currentStreakDays === 1 ? '' : 's'} in a Row
              </StreakCounter>
            </div>
            <span className="text-[10px] text-emerald-400 font-semibold">
              {completedGoalsCount > 0 ? `${completedGoalsCount} goal${completedGoalsCount === 1 ? '' : 's'} done today` : 'Complete a goal today'}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-4 sm:col-span-2">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Today's Goal Completion</span>
              <span className="font-mono text-emerald-400 font-bold">{completedGoalsCount} of {visibleGoals.length} Done ({progressPct}%)</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Study-consistency heatmap built from real goals + test activity */}
      <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={24} />

      {/* New Goal Creator Form */}
      {isAdding && (
        <form onSubmit={handleAddGoal} className="p-5 rounded-xl bg-slate-900 border border-slate-700 space-y-4 text-xs animate-scaleUp">
          <h2 className="text-sm font-bold text-white uppercase tracking-wide">Create Custom Daily Target</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-400 mb-1">Goal Description</label>
              <input
                type="text"
                maxLength={140}
                placeholder="e.g. Solve 25 Organic Chemistry PYQs"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Category</label>
              <select
                value={category}
                onChange={(e: any) => setCategory(e.target.value)}
                className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200"
              >
                <option value="PYQs">PYQ Practice</option>
                <option value="Mock Test">Mock Test</option>
                <option value="Revision">Revision</option>
                <option value="NCERT Reading">NCERT Reading</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 mb-1">Target Quantity</label>
              <input
                type="number"
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
                className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Unit</label>
              <input
                type="text"
                maxLength={24}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
              />
            </div>
          </div>

          {/* ✨ Animation: spring submit button (hover 1.05 / tap 0.95) */}
          <AnimatedButton
            type="submit"
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
          >
            Save Target
          </AnimatedButton>
        </form>
      )}

      {/* Goals List */}
      {/* ✨ Animation: goals stagger in one-by-one (0.1s, slide from left); completing one fires confetti */}
      <StaggerList className="space-y-3">
        {visibleGoals.map((goal) => (
          <StaggerItem
            key={goal.id}
            onClick={() => handleToggleGoal(goal.id)}
            className={`p-4 rounded-xl border flex items-center justify-between cursor-pointer transition ${
              goal.isDone
                ? 'bg-slate-900/60 border-slate-800 text-slate-500'
                : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center border transition ${
                  goal.isDone
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-600 bg-slate-800'
                }`}
              >
                {goal.isDone && <CheckCircle2 className="w-4 h-4" />}
              </div>

              <div>
                <span className={`text-sm font-semibold ${goal.isDone ? 'line-through text-slate-500' : 'text-white'}`}>
                  {goal.title}
                </span>
                <span className="block text-xs text-slate-400 font-mono mt-0.5">
                  Target: {goal.completedCount}/{goal.targetCount} {goal.unit}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                {goal.category}
              </span>
              {/* ✨ Animation: spring icon button (hover 1.05 / tap 0.95) */}
              <AnimatedButton
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteDailyGoal(goal.id);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800/80"
                title="Delete Goal"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </AnimatedButton>
            </div>
          </StaggerItem>
        ))}
      </StaggerList>
    </div>
    </PageLoadFade>
  );
};
