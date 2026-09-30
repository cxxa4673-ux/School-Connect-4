import { describe, expect, it } from 'vitest';
import { makeCompletedAttempt, makeCompletedTest } from './helpers/completedAttempt';

const ATTEMPT = makeCompletedAttempt();
const PAPER = makeCompletedTest();
import { buildTargetedPracticeTest, deriveScorecardInsights } from '../scorecardInsights';

describe('provider-independent scorecard insights', () => {
  it('derives an analytics summary from the stored attempt', () => {
    const insights = deriveScorecardInsights(ATTEMPT);
    expect(insights.summary).toMatch(/80% accuracy.*5 attempted/i);
    expect(insights.strongest).toMatch(/Chemistry.*100%/i);
    expect(insights.priority).toMatch(/Physics.*50%/i);
    expect(insights.pacing).toMatch(/3m 36s per attempted question/i);
  });

  it('builds a launchable local drill from incorrect questions', () => {
    const drill = buildTargetedPracticeTest(
      ATTEMPT,
      PAPER,
      Date.parse('2026-09-18T12:00:00.000Z')
    );
    expect(drill).not.toBeNull();
    expect(drill?.localOnly).toBe(true);
    expect(drill?.sourceAttemptId).toBe(ATTEMPT.id);
    expect(drill?.questions.length).toBeGreaterThan(0);
    expect(drill?.questions.every((question) => question.correctOptionIndex >= 0)).toBe(true);
    expect(drill?.instructions.join(' ')).toMatch(/does not require an AI provider/i);
  });
});
