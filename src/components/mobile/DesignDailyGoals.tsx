/** Student "Daily Goals" block from the modular mobile design, on real goals. */
import React from 'react';
import { Trash2 } from 'lucide-react';
import type { DailyGoal } from '../../types';
import { useApp } from '../../context/AppContext';
import { localDayKey } from '../../lib/dailyGoals';
import { MobileButton, MobileCard, MobileInput, MOBILE_TONES } from './MobileLayout';

const PRESETS: { title: string; category: DailyGoal['category']; targetCount: number; unit: string }[] = [
  { title: 'Revise Formula Sheet', category: 'Formula Practice', targetCount: 1, unit: 'Sheet' },
  { title: '25 PYQs', category: 'PYQs', targetCount: 25, unit: 'Questions' },
  { title: '1 Mock Analysis', category: 'Mock Test', targetCount: 1, unit: 'Test' },
];

export function DesignDailyGoals({ goals, streak, onManage }: { goals: DailyGoal[]; streak: number; onManage: () => void }) {
  const { addDailyGoal, stepGoal, deleteDailyGoal } = useApp();
  const [title, setTitle] = React.useState('');
  const t = MOBILE_TONES.student;
  const done = goals.filter((g) => g.isDone).length;
  const pct = goals.length ? Math.round((done / goals.length) * 100) : 0;

  const add = (goal: (typeof PRESETS)[number]) =>
    addDailyGoal({ ...goal, completedCount: 0, isDone: false, date: localDayKey() });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    add({ title: title.trim(), category: 'Revision', targetCount: 1, unit: 'Task' });
    setTitle('');
  };

  return (
    <>
      <MobileCard tone="student" className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className={`sc-text-10 font-bold uppercase ${t.accent}`}>Daily Goals &amp; Targets</div>
          <div className="mt-0.5 text-lg font-extrabold">
            {done}/{goals.length} Completed ({pct}%)
          </div>
          <div className={`mt-0.5 sc-text-10 ${t.muted}`}>
            {streak > 0 ? `🔥 ${streak}-day streak` : 'Complete a goal to start a streak'}
          </div>
        </div>
        <MobileButton tone="student" onClick={onManage} className="shrink-0">
          Targets →
        </MobileButton>
      </MobileCard>

      <MobileCard tone="student" className="space-y-2.5">
        <h2 className="text-sm font-bold">My Daily Goals</h2>
        <form className="flex gap-1.5" onSubmit={submit}>
          <MobileInput
            tone="student"
            aria-label="New goal"
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add custom goal..."
            className="min-w-0 flex-1"
          />
          <MobileButton tone="student" type="submit">Add</MobileButton>
        </form>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <MobileButton key={preset.title} tone="student" variant="ghost" onClick={() => add(preset)} className="!rounded-full !px-2.5 !py-1 sc-text-10">
              + {preset.title}
            </MobileButton>
          ))}
        </div>
        {goals.length === 0 && <p className={`text-xs ${t.muted}`}>No goals set for today.</p>}
        {goals.map((g) => (
          <div key={g.id} className={`flex items-center justify-between gap-2 p-2.5 ${t.cardSoft}`}>
            <div className="min-w-0 flex-1">
              <div className={`truncate text-xs font-semibold ${g.isDone ? 'line-through opacity-60' : ''}`}>{g.title}</div>
              <div className={`sc-text-10 ${t.muted}`}>
                {g.category} · {g.completedCount}/{g.targetCount} {g.unit}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <MobileButton tone="student" variant="ghost" ariaLabel={`Decrease ${g.title}`} disabled={g.completedCount <= 0} onClick={() => stepGoal(g.id, -1)} className="!h-8 !w-8 !p-0">−</MobileButton>
              <MobileButton tone="student" ariaLabel={`Increase ${g.title}`} disabled={g.completedCount >= g.targetCount} onClick={() => stepGoal(g.id, 1)} className="!h-8 !w-8 !p-0">+</MobileButton>
              <MobileButton tone="student" variant="ghost" ariaLabel={`Delete goal ${g.title}`} onClick={() => { if (window.confirm(`Delete “${g.title}”?`)) deleteDailyGoal(g.id); }} className="!h-8 !w-8 !border-0 !p-0 text-rose-500">
                <Trash2 size={14} />
              </MobileButton>
            </div>
          </div>
        ))}
        <MobileButton tone="student" variant="ghost" full onClick={onManage}>Manage →</MobileButton>
      </MobileCard>
    </>
  );
}
