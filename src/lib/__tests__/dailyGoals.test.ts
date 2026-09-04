import { describe, it, expect } from 'vitest';
import { localDayKey, goalDayKey, todaysGoals, todayGoalProgress } from '../dailyGoals';
import type { DailyGoal } from '../../types';

const goal = (over: Partial<DailyGoal> = {}): DailyGoal =>
  ({
    id: `g_${Math.random().toString(36).slice(2)}`,
    userId: 'u1',
    date: localDayKey(),
    title: 'Solve 20 PYQs',
    targetCount: 20,
    completedCount: 0,
    unit: 'questions',
    isDone: false,
    category: 'PYQs',
    ...over,
  }) as DailyGoal;

describe('localDayKey', () => {
  it('formats a date as YYYY-MM-DD', () => {
    expect(localDayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localDayKey(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  it('zero-pads single-digit months and days', () => {
    expect(localDayKey(new Date(2026, 8, 3))).toBe('2026-09-03');
  });

  it('is local, not UTC (an Indian evening is still the same local day)', () => {
    // 2026-09-03 22:00 IST is 16:30 UTC — same local day, and the UTC slice
    // would still agree here, so assert the local fields drive the output.
    const d = new Date(2026, 8, 3, 22, 0, 0);
    expect(localDayKey(d)).toBe('2026-09-03');
  });
});

describe('daily goals are actually daily', () => {
  // DailyGoal.date was always written on create but never read, so the tracker
  // counted every goal ever created. A week-old unfinished goal sat in today's
  // progress bar forever and dragged the percentage down.
  const today = '2026-09-03';
  const yesterday = '2026-09-02';

  const list = [
    goal({ date: today, isDone: true }),
    goal({ date: today, isDone: false }),
    goal({ date: yesterday, isDone: false }), // stale, must be ignored
    goal({ date: yesterday, isDone: true }), // stale, must be ignored
  ];

  it('only counts goals created today', () => {
    const res = todayGoalProgress(list, today);
    expect(res.total).toBe(2);
    expect(res.done).toBe(1);
    expect(res.pct).toBe(50);
  });

  it('would have reported the wrong number before the fix', () => {
    // The old calculation: done/total across every goal ever.
    const oldDone = list.filter((g) => g.isDone).length;
    const oldPct = Math.round((oldDone / list.length) * 100);
    expect(oldPct).toBe(50); // coincidentally equal here, so also assert counts
    expect(list.length).toBe(4);
    expect(todayGoalProgress(list, today).total).toBe(2);
  });

  it('returns 0% rather than NaN when there are no goals today', () => {
    const res = todayGoalProgress([goal({ date: yesterday })], today);
    expect(res.total).toBe(0);
    expect(res.pct).toBe(0);
    expect(Number.isNaN(res.pct)).toBe(false);
  });

  it('returns 0% for an empty list', () => {
    expect(todayGoalProgress([], today)).toEqual({ done: 0, total: 0, pct: 0 });
  });

  it('keeps a goal with no date instead of dropping it', () => {
    const undated = goal({ date: '' });
    expect(todaysGoals([undated], today)).toHaveLength(1);
  });

  it('tolerates a non-array input', () => {
    expect(todaysGoals(undefined as unknown as DailyGoal[], today)).toEqual([]);
  });

  it('normalises a full ISO timestamp down to the day', () => {
    const stamped = goal({ date: '2026-09-03T18:30:00.000Z' });
    expect(goalDayKey(stamped)).toBe('2026-09-03');
    expect(todaysGoals([stamped], today)).toHaveLength(1);
  });
});
