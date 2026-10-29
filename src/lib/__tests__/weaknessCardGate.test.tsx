/** @vitest-environment jsdom */
/**
 * The "Pro-Active AI Weakness Alert" card on the student dashboard.
 *
 * It used to render for anybody with at least one attempt — including a student
 * who had just scored 10/10 on their latest test, who was told "You missed
 * questions in a few topics on your latest test" under a badge reading
 * "Spaced Repetition Due". A perfect paper has no weakness to diagnose, and a
 * card that always claims a miss is a card the student learns to ignore.
 *
 * The gate must be derived from the latest attempt's own numbers, and the copy
 * must not name a subject when no subject is known.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const source = readFileSync(
  path.resolve(__dirname, '../../components/dashboard/StudentDashboard.tsx'),
  'utf8',
);

describe('student dashboard — weakness alert only when the latest test had a miss', () => {
  it('derives the gate from correctAnswers < totalQuestions', () => {
    expect(source).toMatch(/latestAttempt\.correctAnswers\s*<\s*latestAttempt\.totalQuestions/);
    expect(source).toMatch(/const showWeaknessCard = testAttempts\.length > 0 && latestHadMiss;/);
    // The old unconditional gate must be gone.
    expect(source).not.toMatch(/const showWeaknessCard = testAttempts\.length > 0;/);
  });

  it('does not invent a subject name when subjectScores are missing', () => {
    // "…in a few topics" read as a diagnosis. Without a known subject the copy
    // now simply states that the latest attempt had misses.
    expect(source).not.toMatch(/weakSubject \|\| 'a few topics'/);
    expect(source).toMatch(/You missed questions on your latest \{latestAttemptLabel\}/);
  });

  it('keeps the weak-topic actions wired to a real subject or a generic fallback', () => {
    // The AI prompt still resolves to "my weakest topics" when unknown, so the
    // button never sends the tutor an empty question.
    expect(source).toMatch(/weakSubject \|\| 'my weakest topics'/);
    expect(source).toContain("requestRevisionOpen({ tab: 'weak' })");
  });
});
