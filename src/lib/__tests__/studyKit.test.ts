import { describe, expect, it } from 'vitest';
import {
  analyzeStudyPatterns,
  buildHeatmapDays,
  dayKey,
  levelFor,
  minutesByDay,
  resetCardSchedule,
  scheduleCard,
  sortThreads,
  studyQueue,
  isDue,
  learnerAiContext,
} from '../studyKit';
import { edgePath, layoutRadialTree, nodeSize, ringRadius } from '../mindMapLayout';
import type { Flashcard, ForumThread, MindMapNode, StudySession } from '../../types';

const DAY = 86_400_000;

const card = (over: Partial<Flashcard> = {}): Flashcard => ({
  id: 'c1',
  userId: 'u1',
  subject: 'Physics',
  deck: 'Optics',
  front: 'Q',
  back: 'A',
  ease: 2.5,
  intervalDays: 0,
  repetitions: 0,
  lapses: 0,
  mastered: false,
  createdAt: new Date().toISOString(),
  dueAt: new Date().toISOString(),
  ...over,
} as Flashcard);

describe('scheduleCard (spaced repetition)', () => {
  const now = new Date('2026-03-01T10:00:00.000Z');

  it('drops a forgotten card back to a ten-minute retest and counts a lapse', () => {
    const next = scheduleCard(card({ repetitions: 4, intervalDays: 9, ease: 2.6 }), 'again', now);
    expect(next.lapses).toBe(1);
    expect(next.repetitions).toBe(0);
    expect(next.intervalDays).toBe(0);
    expect(new Date(next.dueAt).getTime() - now.getTime()).toBe(10 * 60_000);
  });

  it('uses 1 day then 3 days for a first "Good" before multiplying by ease', () => {
    const first = scheduleCard(card(), 'good', now);
    expect(first.intervalDays).toBe(1);
    const second = scheduleCard(first, 'good', now);
    expect(second.intervalDays).toBe(3);
    const third = scheduleCard(second, 'good', now);
    expect(third.intervalDays).toBe(8); // round(3 * 2.5)
    expect(new Date(third.dueAt).getTime() - now.getTime()).toBeGreaterThan(7 * DAY);
  });

  it('Easy grows the gap and lifts ease; Hard does the opposite and respects the floor', () => {
    const base = card({ repetitions: 2, intervalDays: 4 });
    const easy = scheduleCard(base, 'easy', now);
    const hard = scheduleCard(base, 'hard', now);
    expect(easy.intervalDays).toBeGreaterThan(base.intervalDays);
    expect(easy.ease).toBeGreaterThan(base.ease);
    expect(hard.intervalDays).toBe(Math.round(base.intervalDays * 1.2));
    expect(hard.ease).toBeLessThan(base.ease);
    expect(scheduleCard(card({ ease: 1.05 }), 'hard', now).ease).toBeGreaterThanOrEqual(1.3);
  });

  it('graduates a card that reaches a week-long gap', () => {
    const next = scheduleCard(card({ repetitions: 2, intervalDays: 6 }), 'easy', now);
    expect(next.intervalDays).toBeGreaterThanOrEqual(7);
    expect(next.mastered).toBe(true);
  });
});

describe('due queue', () => {
  it('treats a missing dueAt as due, and hands brand-new cards before reviews', () => {
    const now = new Date('2026-03-01T10:00:00.000Z');
    const overdue = card({ id: 'old', dueAt: new Date(now.getTime() - 5 * DAY).toISOString() });
    const fresh = card({ id: 'none', dueAt: null });
    const later = card({ id: 'later', dueAt: new Date(now.getTime() + 2 * DAY).toISOString() });
    expect(isDue(overdue, now)).toBe(true);
    expect(isDue(later, now)).toBe(false);
    expect(isDue(fresh, now)).toBe(true);
    // studyQueue orders (newest-first, then soonest due); the caller filters to due.
    expect(studyQueue([later, overdue, fresh], now).map((c) => c.id)).toEqual(['none', 'old', 'later']);
  });

  it('never treats a mastered card as due, even with a past dueAt', () => {
    const now = new Date('2026-03-01T10:00:00.000Z');
    const mastered = card({
      id: 'done',
      mastered: true,
      dueAt: new Date(now.getTime() - DAY).toISOString(),
    });
    expect(isDue(mastered, now)).toBe(false);
    expect(studyQueue([mastered], now)).toEqual([]);
  });

  it('clears review history on reset and starts the fresh queue tomorrow, not immediately', () => {
    const now = new Date('2026-03-01T10:00:00.000Z');
    const reset = resetCardSchedule(
      card({ repetitions: 8, intervalDays: 30, ease: 2.1, lapses: 3, mastered: true, lastReviewedAt: now.toISOString() }),
      now
    );
    expect(reset).toMatchObject({ repetitions: 0, intervalDays: 0, ease: 2.5, lapses: 0, mastered: false });
    expect(reset.lastReviewedAt).toBeUndefined();
    expect(new Date(reset.dueAt!).getTime() - now.getTime()).toBe(DAY);
    expect(isDue(reset, now)).toBe(false);
    expect(isDue(reset, new Date(now.getTime() + DAY))).toBe(true);
  });
});

const session = (day: string, minutes: number, hour: number, over: Partial<StudySession> = {}): StudySession => ({
  id: `ss_${day}_${hour}_${minutes}`,
  userId: 'u1',
  day,
  startHour: hour,
  weekday: new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getDay(),
  minutes,
  subject: 'Physics',
  source: 'focus-timer',
  startedAt: `${day}T${String(hour).padStart(2, '0')}:00:00`,
  ...over,
});

describe('heatmap buckets', () => {
  it('sums sessions per day and starts the grid on a Sunday', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const key = dayKey(today);
    const byDay = minutesByDay([session(key, 60, 18), session(key, 60, 20), session('2020-01-01', 5, 9)]);
    expect(byDay[key]).toBe(120);

    const columns = buildHeatmapDays(byDay, 4, today);
    expect(columns[0][0].date.getDay()).toBe(0);
    expect(columns[0]).toHaveLength(7);
    const todayCell = columns.flat().find((c) => c.day === key)!;
    expect(todayCell.minutes).toBe(120);
    expect(todayCell.level).toBe(4); // his best day => top bucket
    expect(columns.flat().filter((c) => c.inFuture).every((c) => c.minutes === 0)).toBe(true);
  });

  it('buckets intensity on a fifth of the personal best', () => {
    expect(levelFor(0, 100)).toBe(0);
    expect(levelFor(4, 100)).toBe(1);
    expect(levelFor(100, 100)).toBe(4);
  });
});

describe('analyzeStudyPatterns', () => {
  it('reports totals, best hour, subject split and late-night share', () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d0 = dayKey(today);
    const d1 = dayKey(new Date(today.getTime() - DAY));
    const sessions = [
      session(d0, 60, 18),
      session(d0, 30, 23),
      session(d1, 45, 1, { subject: 'Chemistry' }),
    ];
    const stats = analyzeStudyPatterns(sessions, { today });

    expect(stats.totalMinutes).toBe(135);
    expect(stats.activeDays).toBe(2);
    expect(stats.avgMinutesPerActiveDay).toBe(68);
    expect(stats.longestSessionMinutes).toBe(60);
    expect(stats.grid).toHaveLength(7);
    expect(stats.grid[0]).toHaveLength(24);
    expect(stats.grid.reduce((a, row) => a + row.reduce((x, y) => x + y, 0), 0)).toBe(135);
    expect(stats.subjectMinutes[0].subject).toBe('Physics');
    expect(stats.subjectMinutes.reduce((a, s) => a + s.minutes, 0)).toBe(135);
    // 23:00 and 01:00 minutes count as late night, 18:00 does not
    expect(stats.lateNightPct).toBe(Math.round((75 / 135) * 100));
    expect(stats.perDay).toHaveLength(14);
    expect(stats.consistency).toBe(Math.round((2 / 14) * 100));
    expect(stats.verdict.length).toBeGreaterThan(10);
  });

  it('stays honest with an empty log instead of inventing a streak', () => {
    const stats = analyzeStudyPatterns([], { today: new Date() });
    expect(stats.totalMinutes).toBe(0);
    expect(stats.bestDay).toBeNull();
    expect(stats.consistency).toBe(0);
    expect(stats.suggestions[0]).toMatch(/No study time logged/i);
  });
});

describe('sortThreads', () => {
  const thread = (over: Partial<ForumThread>): ForumThread =>
    ({
      id: 't1',
      userId: 'u1',
      authorName: 'Aarav',
      authorRole: 'student',
      title: 'How do I handle sign convention in Ray Optics?',
      body: 'Confused by the mirror formula signs.',
      category: 'Doubts',
      authorAvatar: 'https://example.com/a.png',
      tags: ['optics'],
      upvotes: [],
      views: 10,
      replies: [],
      isResolved: false,
      isPinned: false,
      createdAt: '2026-03-01T10:00:00.000Z',
      ...over,
    }) as ForumThread;

  const list = [
    thread({ id: 'top', upvotes: ['a', 'b', 'c'], createdAt: '2026-01-01T10:00:00.000Z' }),
    thread({
      id: 'new',
      createdAt: '2026-03-04T10:00:00.000Z',
      replies: [{ id: 'r1', createdAt: '2026-03-04T12:00:00.000Z' } as never],
    }),
    thread({ id: 'ask', createdAt: '2026-02-01T10:00:00.000Z' }),
  ];

  it('pins stay on top in every sort', () => {
    const pinned = [...list, thread({ id: 'pin', isPinned: true, createdAt: '2025-01-01T10:00:00.000Z' })];
    (['recent', 'top', 'active', 'unanswered'] as const).forEach((mode) => {
      expect(sortThreads(pinned, mode, 'u1')[0].id).toBe('pin');
    });
  });

  it('top ranks by votes, unanswered drops anything already answered', () => {
    expect(sortThreads(list, 'top', 'u1')[0].id).toBe('top');
    expect(sortThreads(list, 'recent', 'u1')[0].id).toBe('new');
    const withResolved = [...list, thread({ id: 'answered', isResolved: true })];
    const unanswered = sortThreads(withResolved, 'unanswered', 'u1').map((t) => t.id);
    expect(unanswered).not.toContain('answered'); // resolved threads are out of the tab
    expect(unanswered).toEqual(['ask', 'top', 'new']); // fewest replies first, then newest
  });
});

describe('mindMapLayout', () => {
  const tree: MindMapNode[] = [
    { id: 'r', label: 'Ray Optics', parentId: null },
    { id: 'a', label: 'Reflection', parentId: 'r' },
    { id: 'b', label: 'Refraction', parentId: 'r' },
    { id: 'a1', label: 'Mirror formula', parentId: 'a' },
  ];

  it('centres the root and pushes children to wider rings', () => {
    const layout = layoutRadialTree(tree);
    expect(layout.nodes).toHaveLength(4);
    expect(layout.depth).toBe(2);
    expect(layout.byId.r.x).toBeCloseTo(0, 6);
    expect(layout.byId.r.y).toBeCloseTo(0, 6);
    expect(ringRadius(1)).toBeLessThan(ringRadius(2));

    const d = (id: string) => Math.hypot(layout.byId[id].x, layout.byId[id].y);
    expect(d('a')).toBeGreaterThan(d('r'));
    expect(d('a1')).toBeGreaterThan(d('a'));
  });

  it('spreads siblings apart and pushes an only child off the 3 o\'clock axis', () => {
    const layout = layoutRadialTree(tree);
    const angleDiff = Math.abs(layout.byId.a.angle - layout.byId.b.angle);
    expect(angleDiff).toBeGreaterThan(0.1);
    const single = layoutRadialTree([
      { id: 'r', label: 'R', parentId: null },
      { id: 'k', label: 'Only child', parentId: 'r' },
    ]);
    expect(single.byId.k.x).not.toBeCloseTo(0, 6);
  });

  it('re-parents orphans to the root and never duplicates a node', () => {
    const layout = layoutRadialTree([
      { id: 'r', label: 'R', parentId: null },
      { id: 'ghost', label: 'Dangling', parentId: 'does-not-exist' },
    ]);
    expect(layout.nodes).toHaveLength(2);
    expect(layout.byId.ghost.parentId).toBe('r');
  });

  it('sizes the root wider than a leaf and draws a quadratic branch', () => {
    expect(nodeSize('Ray Optics', 0).w).toBeGreaterThan(nodeSize('Lens', 1).w);
    expect(nodeSize('x'.repeat(400), 2).w).toBeLessThanOrEqual(210);
    expect(edgePath({ x: 0, y: 0 }, { x: 100, y: 50 })).toMatch(/^M 0 0 Q .* 100 50$/);
  });
});

describe('learnerAiContext', () => {
  it('reports no facts rather than made-up ones when nothing was attempted', () => {
    const ctx = learnerAiContext([]);
    expect(ctx.attemptsCount).toBe(0);
    expect(ctx.avgAccuracyPct).toBeNull();
    expect(ctx.lastScorePct).toBeNull();
    expect(ctx.weakTopics).toEqual([]);
    expect(ctx.weakSubjects).toEqual([]);
  });

  it('averages accuracy and reads the newest attempt first', () => {
    const ctx = learnerAiContext([
      { id: 'a1', accuracy: 40, createdAt: '2026-01-05T10:00:00Z', score: 100, maxScore: 300 },
      { id: 'a2', accuracy: 80, createdAt: '2026-01-06T10:00:00Z', score: 270, maxScore: 300 },
    ] as never);
    expect(ctx.attemptsCount).toBe(2);
    expect(ctx.avgAccuracyPct).toBe(60);
    expect(ctx.lastScorePct).toBe(90);
  });

  it('names the subjects with the fewest correct answers, and skips full-marks attempts', () => {
    const ctx = learnerAiContext([
      {
        id: 'a1',
        accuracy: 60,
        createdAt: '2026-01-05T10:00:00Z',
        subjectScores: {
          Physics: { attempted: 10, correct: 4 },
          Chemistry: { attempted: 10, correct: 10 },
          Mathematics: { attempted: 10, correct: 6 },
        },
        incorrectDetails: [
          { subject: 'Physics', chapter: 'Ray Optics', topic: 'Sign convention' },
          { subject: 'Physics', chapter: 'Ray Optics', topic: 'Sign convention' },
          { subject: 'Mathematics', chapter: 'Integrals', topic: 'King property' },
        ],
      },
    ] as never);
    expect(ctx.weakSubjects).toEqual(['Physics']);
    expect(ctx.weakTopics[0]).toContain('Ray Optics');
    expect(ctx.weakTopics[0]).toContain('2 wrong');
    expect(ctx.weakTopics[0]).toContain('Physics');
  });
});
