import React, { useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobileKpi, MobileKpiGrid, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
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
import {
  PageLoadFade,
  StaggerList,
  StaggerItem,
  StreakCounter,
  fireGoalConfetti,
} from '../ui/animations';
import { GoalCard, Pill, ProgressBar, RadialProgress, SectionHead } from './GoalUI';
import { Button } from '../ui/Button';
import { uniqueLocalId } from '../../lib/localId';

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
  const isMobileViewport = useIsMobileViewport();

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !Number.isInteger(targetCount) || targetCount < 1 || targetCount > 10000) return;
    const newGoal: DailyGoal = {
      // Two goals added in the same millisecond shared an id, and the list
      // de-dupes/keys by id — the second one replaced the first.
      id: uniqueLocalId('goal'),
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Daily Target Tracker</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{today} · {currentExam}</p>
        <MobileKpiGrid cols={2}>
          <MobileKpi tone="student" label="Today's goals" value={`${completedGoalsCount}/${visibleGoals.length}`} sub={`${goalsPct}% done`} />
          <MobileKpi tone="student" label="Streak rows" value={String(rows.length)} sub="tracked habits" />
        </MobileKpiGrid>
        <MobileButton tone="student" variant="solid" onClick={() => setIsAdding((v) => !v)}>{isAdding ? 'Close' : 'Add daily goal'}</MobileButton>
        {isAdding && (
          <MobileCard tone="student" className="space-y-2">
            <MobileInput tone="student" placeholder="Goal title (e.g. Solve 20 PYQs)" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="flex gap-2">
              <MobileInput tone="student" type="number" min={1} value={targetCount} onChange={(e) => setTargetCount(Math.max(1, Number(e.target.value) || 1))} />
              <MobileInput tone="student" placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
            </div>
            <MobileSelect tone="student" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
              {['PYQs', 'Mock Test', 'Revision', 'NCERT Reading'].map((c) => <option key={c} value={c}>{c}</option>)}
            </MobileSelect>
            <MobileButton tone="student" variant="solid" onClick={() => { if (title.trim()) { handleAddGoal({ preventDefault: () => {} } as React.FormEvent); setIsAdding(false); } }}>Save goal</MobileButton>
          </MobileCard>
        )}
        <MobileSectionTitle tone="student">Today's goals</MobileSectionTitle>
        {visibleGoals.length === 0 && <p className="sc-text-11">No goals for today yet — add your first target above.</p>}
        {visibleGoals.map((goal) => (
          <MobileRowCard key={goal.id} tone="student" title={goal.title} sub={`Target: ${goal.completedCount}/${goal.targetCount} ${goal.unit}`} right={
            <span className="flex gap-1">
              <MobileButton tone="student" variant="ghost" onClick={() => handleToggleGoal(goal.id)}>{goal.completedCount >= goal.targetCount ? 'Done' : 'Mark'}</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { deleteDailyGoal(goal.id); }}>Delete</MobileButton>
            </span>
          } />
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <PageLoadFade>
      <div className="space-y-5 max-w-6xl mx-auto pb-10" id="daily-targets-page">
        {/* ---------------------------------------------------------- HERO */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-950/50 via-slate-900 to-slate-900 p-4 sm:p-5 shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Pill tone="amber">Daily Target Tracker</Pill>
                <Pill tone="slate" className="font-mono">
                  <CalendarDays className="w-3 h-3 inline -mt-0.5 mr-1" aria-hidden="true" />
                  {today}
                </Pill>
                <Pill tone="slate">{currentExam}</Pill>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                Daily Targets &amp; Streak
                <Flame className="w-6 h-6 text-amber-400 fill-amber-400" aria-hidden="true" />
              </h1>
              <p className="text-xs text-slate-300 max-w-xl">
                Auto targets (app khud ginta hai) aur apne daily goals (tum tick karte ho) — dono ek
                jagah, ek hi progress me.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 max-w-lg">
                <HeroStat
                  icon={<Zap className="w-3.5 h-3.5" aria-hidden="true" />}
                  label="Auto targets"
                  value={autoTargets.length ? `${autoMet}/${autoTargets.length}` : 'set nahi'}
                  tone="cyan"
                />
                <HeroStat
                  icon={<ListChecks className="w-3.5 h-3.5" aria-hidden="true" />}
                  label="Mere goals"
                  value={visibleGoals.length ? `${completedGoalsCount}/${visibleGoals.length}` : 'koi nahi'}
                  tone="amber"
                />
                <HeroStat
                  icon={<Flame className="w-3.5 h-3.5" aria-hidden="true" />}
                  label="Streak"
                  value={`${streakDays} din`}
                  tone="emerald"
                  className="col-span-2 sm:col-span-1"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <RadialProgress
                pct={overallPct}
                tone={overallPct >= 100 ? 'emerald' : 'amber'}
                label={`Aaj ka overall target ${overallPct}% pura`}
              >
                <StreakCounter value={overallPct}>
                  <span className="text-lg font-black text-white leading-none">{overallPct}%</span>
                </StreakCounter>
                <span className="text-xs text-slate-400 mt-0.5">aaj</span>
              </RadialProgress>
              <div className="text-xs space-y-1">
                <p className="text-slate-300 font-semibold">
                  {totalItems === 0
                    ? 'Aaj koi target set nahi hai.'
                    : doneItems >= totalItems
                      ? 'Sab pura! Aaj ka din set hai 🔥'
                      : `${totalItems - doneItems} cheez baaki hai.`}
                </p>
                <p className="text-slate-500">
                  {doneItems} / {totalItems} target items complete
                </p>
                <div className="w-40 pt-0.5">
                  <ProgressBar value={doneItems} max={totalItems} tone={overallPct >= 100 ? 'emerald' : 'amber'} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ---------------------------------------- MERGED: auto + manual */}
        <GoalCard id="daily-targets-card">
          <SectionHead
            tone="cyan"
            icon={<Zap className="w-4 h-4" aria-hidden="true" />}
            title="Automatic targets"
            hint="Roz repeat hote hain · progress app khud bharta hai (checked questions + submitted tests)"
            right={<Pill tone="cyan">app ginta hai</Pill>}
          />
          <AutomaticGoals />

          <div className="border-t border-slate-800" />

          <SectionHead
            tone="amber"
            icon={<Target className="w-4 h-4" aria-hidden="true" />}
            title="Mere daily goals"
            hint="Jo tum khud tick karte ho — category, quantity aur unit tumhare haath me"
            right={
              <Button
                variant="primary"
                onClick={() => setIsAdding((v) => !v)}
              >
                {isAdding ? (
                  <>
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Band karo
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Naya goal
                  </>
                )}
              </Button>
            }
          />

          <ProgressBar
            value={completedGoalsCount}
            max={visibleGoals.length}
            tone="amber"
            label="Aaj ke goals"
            right={
              <span className="font-mono text-xs font-bold text-amber-300">
                {completedGoalsCount} of {visibleGoals.length} ({goalsPct}%)
              </span>
            }
          />

          {isAdding && (
            <form
              onSubmit={handleAddGoal}
              className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3 text-xs animate-scaleUp"
            >
              <h3 className="text-sm font-bold text-white uppercase tracking-wide">
                Naya daily goal
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-400 mb-1" htmlFor="goal-title">
                    Goal description
                  </label>
                  <input
                    id="goal-title"
                    type="text"
                    maxLength={140}
                    placeholder="jaise: 25 Organic Chemistry PYQ solve karo"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1" htmlFor="goal-category">
                    Category
                  </label>
                  <select
                    id="goal-category"
                    value={category}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setCategory(e.target.value as typeof category)
                    }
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
                  <label className="block text-slate-400 mb-1" htmlFor="goal-target">
                    Target quantity
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    value={targetCount}
                    onChange={(e) => setTargetCount(Number(e.target.value))}
                    className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1" htmlFor="goal-unit">
                    Unit
                  </label>
                  <input
                    id="goal-unit"
                    type="text"
                    maxLength={24}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full p-2 rounded-lg bg-slate-800 border border-slate-700 text-white"
                  />
                </div>
              </div>

              <Button variant="primary" type="submit">
                Goal save karo
              </Button>
            </form>
          )}

          {visibleGoals.length === 0 ? (
            <p className="text-xs text-slate-400 p-3 rounded-xl border border-dashed border-slate-700 bg-slate-900/40">
              Aaj koi manual goal nahi hai. `Naya goal` dabao — jaise "25 PYQ" ya "2 chapters NCERT
              reading".
            </p>
          ) : (
            <StaggerList className="space-y-2.5">
              {visibleGoals.map((goal) => (
                <StaggerItem
                  key={goal.id}
                  onClick={() => handleToggleGoal(goal.id)}
                  className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                    goal.isDone
                      ? 'bg-slate-900/60 border-slate-800 text-slate-500'
                      : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center border shrink-0 transition ${
                        goal.isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-600 bg-slate-800'
                      }`}
                      aria-hidden="true"
                    >
                      {goal.isDone && <CheckMark />}
                    </div>

                    <div className="min-w-0">
                      <span
                        className={`block text-sm font-semibold truncate ${
                          goal.isDone ? 'line-through text-slate-500' : 'text-white'
                        }`}
                        title={goal.title}
                      >
                        {goal.title}
                      </span>
                      <span className="block text-xs text-slate-400 font-mono mt-0.5">
                        Target: {goal.completedCount}/{goal.targetCount} {goal.unit}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Pill tone="slate">{goal.category}</Pill>
                    <Button
                      variant="danger"
                      size="sm"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteDailyGoal(goal.id);
                      }}
                      title="Goal delete karo"
                      aria-label={`Delete goal ${goal.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </StaggerItem>
              ))}
            </StaggerList>
          )}
        </GoalCard>

        {/* ------------------------------------------------------- heatmap */}
        <GoalCard>
          <SectionHead
            tone="emerald"
            icon={<Flame className="w-4 h-4" aria-hidden="true" />}
            title="Consistency"
            hint="Pichle 24 hafte — goals complete + tests submit hone ke hisaab se"
          />
          <HeatmapCalendar dailyGoals={dailyGoals} testAttempts={testAttempts} weeks={24} />
        </GoalCard>
      </div>
    </PageLoadFade>
    </DesktopShell>
  </>);
};

/** Hero ke chhote stat tiles — teeno ek hi shape me. */
const HeroStat: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: 'cyan' | 'amber' | 'emerald';
  className?: string;
}> = ({ icon, label, value, tone, className = '' }) => {
  const toneCls = {
    cyan: 'text-cyan-300 border-cyan-500/25 bg-cyan-500/10',
    amber: 'text-amber-300 border-amber-500/25 bg-amber-500/10',
    emerald: 'text-emerald-300 border-emerald-500/25 bg-emerald-500/10',
  }[tone];
  return (
    <div className={`rounded-xl border px-3 py-2 ${toneCls} ${className}`}>
      <span className="flex items-center gap-1 text-xs uppercase tracking-wide font-bold opacity-90">
        {icon}
        {label}
      </span>
      <span className="block text-sm font-black text-white mt-0.5">{value}</span>
    </div>
  );
};

const CheckMark: React.FC = () => (
  <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5}>
    <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
