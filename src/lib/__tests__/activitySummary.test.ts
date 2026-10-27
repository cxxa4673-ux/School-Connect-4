/**
 * The heatmap counts what happened, not how strongly it counts.
 *
 * `buildActivitySummary` bumps a finished test as `bump(key, 0, 3)`, i.e. weight
 * 3 went into BOTH the points total and the test counter. One paper therefore
 * read "3 tests" in the day tooltip (`HeatmapCalendar`), and `totalTests` was
 * three times the truth. Weight belongs to the colour, not the count.
 */
import { describe, expect, it } from 'vitest';
import { buildActivitySummary, localDayKey } from '../activity';
import type { DailyGoal, TestAttempt } from '../../types';

const today = new Date();
const at = (dayOffset: number, hour = 12) => {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  return d;
};

const attempt = (when: Date): TestAttempt =>
  ({
    id: `a-${when.toISOString()}`,
    testId: 't1',
    testTitle: 'T',
    userId: 'u1',
    userName: 'U',
    targetExam: 'JEE Main',
    completedAt: when.toISOString(),
    startedAt: when.toISOString(),
    score: 100,
  }) as unknown as TestAttempt;

const goal = (when: Date): DailyGoal =>
  ({ id: 'g1', date: when.toISOString(), isDone: true, title: 'Read' }) as unknown as DailyGoal;

describe('buildActivitySummary', () => {
  it('counts one finished test once, while still weighting it 3 points', () => {
    const summary = buildActivitySummary([], [attempt(today)], 4);
    expect(summary.totalTests).toBe(1);
    const day = summary.days.find((d) => d.key === localDayKey(today));
    expect(day?.tests).toBe(1);
    expect(day?.points).toBe(3);
    // 3 points is intensity 2 (2..3), not the maximum bucket.
    expect(day?.level).toBe(2);
  });

  it('counts goals separately from tests', () => {
    const summary = buildActivitySummary([goal(today), goal(today)], [attempt(today)], 4);
    const day = summary.days.find((d) => d.key === localDayKey(today));
    expect(day?.goals).toBe(2);
    expect(day?.tests).toBe(1);
    expect(day?.points).toBe(5);
    expect(summary.totalGoals).toBe(2);
    expect(summary.totalTests).toBe(1);
  });

  it('never includes a day in the future in the totals', () => {
    const summary = buildActivitySummary(
      [goal(at(+1))],
      [attempt(at(+1))],
      4,
    );
    expect(summary.totalGoals).toBe(0);
    expect(summary.totalTests).toBe(0);
  });

  it('keeps the streak logic on real days', () => {
    const summary = buildActivitySummary(
      [goal(at(0)), goal(at(-2))],
      [attempt(at(-1))],
      4,
    );
    expect(summary.currentStreak).toBe(3);
    expect(summary.longestStreak).toBeGreaterThanOrEqual(3);
  });
});
