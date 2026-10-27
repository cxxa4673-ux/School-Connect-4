/**
 * The ExamGoal-style scope statistics used to lie in two quiet ways.
 *
 *  1. `formatDuration(119.7)` printed "1 m 60 s" — the leftover seconds were
 *     rounded on their own, so a stopped clock appeared in the analytics card.
 *     `timeSpentSeconds()` sums per-question floats, so that input is normal.
 *  2. The daily/weekly buckets kept the CURRENT TIME OF DAY, which turned each
 *     date-labelled bucket into a rolling 24-hour window: practice done at 09:00
 *     today landed in yesterday's bucket. Anchored at midnight now.
 *
 * Plus: a row with no parseable timestamp can never be ordered, so it must be
 * skipped instead of poisoning the "latest verdict" map.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  bucketSeries,
  formatDuration,
  latestVerdicts,
  timeSpentSeconds,
} from '../pyqStats';
import type { Question, TestAttempt } from '../../types';

const question = (id: string) => ({ id }) as Question;

const attempt = (
  completedAt: string,
  responses: Record<string, unknown>,
): TestAttempt =>
  ({
    id: `a-${completedAt}`,
    testId: 't1',
    testTitle: 'T',
    userId: 'u1',
    userName: 'U',
    targetExam: 'JEE Main',
    completedAt,
    questionResponses: responses,
  }) as unknown as TestAttempt;

describe('formatDuration', () => {
  it('never prints 60 seconds', () => {
    // The old code rounded the leftover seconds on their own:
    // 119.4 → "1 m 60 s", 59.6 → "0 m 60 s".
    expect(formatDuration(119.4)).toBe('1 m 59 s');
    expect(formatDuration(59.6)).toBe('1 m 0 s');
    expect(formatDuration(3599.6)).toBe('1 h 0 m 0 s');
  });

  it('formats whole minutes and hours', () => {
    expect(formatDuration(0)).toBe('0 m 0 s');
    expect(formatDuration(90)).toBe('1 m 30 s');
    expect(formatDuration(3661)).toBe('1 h 1 m 1 s');
  });

  it('treats a nonsense value as zero rather than NaN NaN', () => {
    expect(formatDuration(Number.NaN)).toBe('0 m 0 s');
    expect(formatDuration(-5)).toBe('0 m 0 s');
  });
});

describe('bucketSeries', () => {
  it('puts this morning’s practice in TODAY, whatever the clock says', () => {
    vi.useFakeTimers();
    // 15:00 on 27 October: the old code measured today's bucket from 15:00, so
    // 09:00 fell into yesterday.
    vi.setSystemTime(new Date(2026, 9, 27, 15, 0, 0));
    const morning = new Date(2026, 9, 27, 9, 0, 0).toISOString();
    const series = bucketSeries(
      [question('q1')],
      [{ questionId: 'q1', correct: true, at: morning } as never],
      [],
      'daily',
      null,
    );
    const today = series[series.length - 1];
    expect(today.label).toBe('27/10');
    expect(today.count).toBe(1);
    expect(series.slice(0, -1).every((day) => day.count === 0)).toBe(true);
    vi.useRealTimers();
  });

  it('does not count anything recorded before a reset', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 27, 15, 0, 0));
    const before = new Date(2026, 9, 27, 8, 0, 0).toISOString();
    const after = new Date(2026, 9, 27, 12, 0, 0).toISOString();
    const series = bucketSeries(
      [question('q1')],
      [
        { questionId: 'q1', correct: true, at: before } as never,
        { questionId: 'q1', correct: false, at: after } as never,
      ],
      [],
      'daily',
      new Date(2026, 9, 27, 10, 0, 0).toISOString(),
    );
    expect(series[series.length - 1].count).toBe(1);
    vi.useRealTimers();
  });

  it('counts a whole attempt once per answered question', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 27, 15, 0, 0));
    const paper = [question('q1'), question('q2')];
    const series = bucketSeries(
      paper,
      [],
      [
        attempt(new Date(2026, 9, 27, 11, 0, 0).toISOString(), {
          q1: { selectedOption: 1, isCorrect: true },
          q2: { selectedOption: 0, isCorrect: false },
        }),
      ],
      'daily',
      null,
    );
    expect(series[series.length - 1].count).toBe(2);
    vi.useRealTimers();
  });
});

describe('rows without a timestamp', () => {
  it('are skipped instead of pinning the latest verdict forever', () => {
    const undated = { ...attempt('', { q1: { selectedOption: 1, isCorrect: false } }) };
    delete (undated as { completedAt?: string }).completedAt;
    const later = attempt(new Date(Date.now() - 60_000).toISOString(), {
      q1: { selectedOption: 2, isCorrect: true },
    });
    const verdicts = latestVerdicts(
      [question('q1')],
      [],
      [undated as TestAttempt, later],
      null,
    );
    expect(verdicts.get('q1')?.correct).toBe(true);
  });

  it('contribute no time to the scope', () => {
    const undated = { ...attempt('', { q1: { selectedOption: 1, timeSpentSeconds: 600 } }) };
    delete (undated as { completedAt?: string }).completedAt;
    expect(
      timeSpentSeconds([question('q1')], [undated as TestAttempt], null),
    ).toBe(0);
  });
});
