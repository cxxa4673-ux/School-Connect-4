import type { DailyGoal } from '../types';

/**
 * Local-date key (YYYY-MM-DD) for a Date.
 *
 * Deliberately local, not UTC: `toISOString().slice(0, 10)` rolls over at the
 * UTC midnight, so an Indian user's "today" goals would vanish for 5.5 hours
 * every evening.
 */
export function localDayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** The day key a goal was created for, normalised to YYYY-MM-DD. */
export function goalDayKey(goal: DailyGoal): string {
  return String(goal.date || '').slice(0, 10);
}

/**
 * Goals belonging to today.
 *
 * `DailyGoal.date` was always written but never read, so the tracker counted
 * every goal ever created — a week-old "Solve 20 PYQs" still sat in today's
 * progress bar as unfinished. A goal with no date is treated as today's rather
 * than dropped, so nothing the user created disappears.
 */
export function todaysGoals(goals: DailyGoal[], today = localDayKey()): DailyGoal[] {
  if (!Array.isArray(goals)) return [];
  return goals.filter((g) => !g.date || goalDayKey(g) === today);
}

/**
 * Consecutive days (ending today or yesterday) with at least one completed
 * goal. Shared by the dashboard card and the app-shell reminder scheduler
 * (FIX 2026-09-19/N-11) so the two can never disagree.
 */
export function currentStreakDays(goals: DailyGoal[]): number {
  const list = Array.isArray(goals) ? goals : [];
  const doneDays = new Set(list.filter((g) => g.isDone && g.date).map((g) => goalDayKey(g)));
  if (doneDays.size === 0) return 0;
  let streak = 0;
  const cursor = new Date();
  // Local day keys (goals are stamped local); a UTC key skewed the streak in
  // the evening when the UTC date had already rolled past local midnight.
  if (!doneDays.has(localDayKey(cursor))) cursor.setDate(cursor.getDate() - 1); // allow "not started today"
  while (doneDays.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Completed / total for today, as a 0-100 percentage that is never NaN. */
export function todayGoalProgress(goals: DailyGoal[], today = localDayKey()): {
  done: number;
  total: number;
  pct: number;
} {
  const list = todaysGoals(goals, today);
  const done = list.filter((g) => g.isDone).length;
  return {
    done,
    total: list.length,
    pct: list.length > 0 ? Math.round((done / list.length) * 100) : 0,
  };
}

/** One tap on a goal's +/−: fives for a long count, ones for a short one. */
export function goalStepSize(target: number): number {
  return target >= 20 ? 5 : 1;
}

/** `delta` added to a goal, clamped to 0…target. `isDone` always follows the count. */
export function stepGoal(goal: DailyGoal, delta: number): DailyGoal {
  const target = Math.max(1, goal.targetCount);
  const completedCount = Math.min(target, Math.max(0, goal.completedCount + delta));
  return { ...goal, completedCount, isDone: completedCount >= target };
}
