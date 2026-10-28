/**
 * Study-activity heatmap data.
 *
 * Builds a GitHub-style contribution calendar from the user's REAL activity:
 * completed daily goals AND finished CBT test attempts (by date). Each day gets
 * an intensity level (0–4) derived from how much was done that day, so the
 * calendar reflects actual consistency instead of a hardcoded pattern.
 *
 * Dates are normalised to LOCAL calendar days (YYYY-MM-DD) using the local
 * timezone — never UTC — so a goal completed at 11pm local time stays on the
 * correct day.
 */

import type { DailyGoal, TestAttempt } from '../types';

/** Local calendar-day key, e.g. "2026-09-04" (NOT UTC — matches what the user sees). */
export function localDayKey(d: Date | string | number): string {
  const date = new Date(d);
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * A bare `YYYY-MM-DD` is a calendar date, not an instant.
 *
 * `new Date('2026-10-27')` is parsed as **UTC midnight**, so feeding a goal's
 * date through `localDayKey()` filed it on the 26th for any device west of
 * Greenwich — a completed goal lit up yesterday's square and broke the streak.
 * Timestamps (attempts) still go through the local-day conversion, because
 * those really are instants.
 */
export function dayKeyOf(value: string | Date | number | null | undefined): string {
  if (value instanceof Date) return localDayKey(value);
  const raw = String(value ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return localDayKey(raw);
}

export interface DayActivity {
  /** Local YYYY-MM-DD key. */
  key: string;
  date: Date;
  /** Number of completed daily goals on this day. */
  goals: number;
  /** Number of CBT tests completed on this day. */
  tests: number;
  /** Raw activity "points": goals + tests weighted a little higher. */
  points: number;
  /** 0 (none) → 4 (most intense), used for the heatmap colour. */
  level: 0 | 1 | 2 | 3 | 4;
  /** True for the current calendar day. */
  isToday: boolean;
  /** True for days in the future (rendered blank / disabled). */
  isFuture: boolean;
}

export interface ActivitySummary {
  /** Ordered map of dayKey -> activity for the window (oldest → newest). */
  days: DayActivity[];
  /** Total active (level > 0) days in the window. */
  activeDays: number;
  /** Total goals completed in the window. */
  totalGoals: number;
  /** Total tests taken in the window. */
  totalTests: number;
  /** Longest run of consecutive active days. */
  longestStreak: number;
  /** Current run of consecutive active days ending today/yesterday. */
  currentStreak: number;
  /** Average active days per week (0–7). */
  consistency: number;
}

/** Map a raw point total to a 0–4 intensity bucket. */
function levelForPoints(points: number): 0 | 1 | 2 | 3 | 4 {
  if (points <= 0) return 0;
  if (points < 2) return 1;
  if (points < 4) return 2;
  if (points < 7) return 3;
  return 4;
}

/**
 * Build the activity model for the last `weeks` weeks (default 20 ≈ 5 months,
 * GitHub-style). Always returns full weeks (Sunday–Saturday) so the grid lines
 * up into neat columns.
 */
export function buildActivitySummary(
  dailyGoals: DailyGoal[],
  testAttempts: TestAttempt[],
  weeks = 20
): ActivitySummary {
  // Points per day from real data.
  const pointsByDay = new Map<string, { goals: number; tests: number; points: number }>();
  // Counts and weights are separate numbers: a finished test is ONE test worth
  // 3 points. Adding the weight to the counter made the heatmap tooltip say
  // "3 tests" after a single paper (and `totalTests` triple the real count).
  const bump = (key: string, goals: number, tests: number, points: number) => {
    if (!key) return;
    const cur = pointsByDay.get(key) || { goals: 0, tests: 0, points: 0 };
    cur.goals += goals;
    cur.tests += tests;
    cur.points += points;
    pointsByDay.set(key, cur);
  };

  for (const g of dailyGoals) {
    if (!g.isDone || !g.date) continue;
    bump(dayKeyOf(g.date), 1, 0, 1);
  }
  for (const att of testAttempts) {
    const when = att.completedAt || att.startedAt;
    if (!when) continue;
    // A finished test is a strong activity signal (weight 3, counted once).
    bump(dayKeyOf(when), 0, 1, 3);
  }

  // Window: start on the Sunday `weeks` weeks before the end of this week.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setDate(end.getDate() + (6 - end.getDay())); // Saturday of this week
  const start = new Date(end);
  start.setDate(start.getDate() - (weeks * 7 - 1)); // Sunday `weeks` weeks back

  const todayKey = localDayKey(today);
  const days: DayActivity[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    const key = localDayKey(cursor);
    const data = pointsByDay.get(key);
    const points = data?.points ?? 0;
    days.push({
      key,
      date: new Date(cursor),
      goals: data?.goals ?? 0,
      tests: data?.tests ?? 0,
      points,
      level: levelForPoints(points),
      isToday: key === todayKey,
      isFuture: cursor > today,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  // Streaks over the computed days (only real, non-future days count).
  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    if (d.isFuture) break;
    if (d.level > 0) {
      run += 1;
      longestStreak = Math.max(longestStreak, run);
    } else {
      run = 0;
    }
  }

  // Current streak: walk back from today (or yesterday if today not active yet).
  let currentStreak = 0;
  const pastDays = days.filter((d) => !d.isFuture);
  let idx = pastDays.length - 1;
  if (idx >= 0 && pastDays[idx].level === 0) idx -= 1; // allow "not started today"
  while (idx >= 0 && pastDays[idx].level > 0) {
    currentStreak += 1;
    idx -= 1;
  }

  const realDays = pastDays;
  const activeDays = realDays.filter((d) => d.level > 0).length;
  const totalGoals = realDays.reduce((s, d) => s + d.goals, 0);
  const totalTests = realDays.reduce((s, d) => s + d.tests, 0);
  const totalWeeks = Math.max(1, Math.round(realDays.length / 7));
  const consistency = Math.round((activeDays / (totalWeeks * 7)) * 100) / 100 * 7;

  return {
    days,
    activeDays,
    totalGoals,
    totalTests,
    longestStreak,
    currentStreak,
    consistency: Math.round(consistency * 10) / 10,
  };
}

/** Group the flat day list into columns of 7 (Sun→Sat) for calendar rendering. */
export function chunkWeeks(days: DayActivity[]): DayActivity[][] {
  const weeks: DayActivity[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}
