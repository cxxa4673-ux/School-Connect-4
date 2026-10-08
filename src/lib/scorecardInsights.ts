import type { Question, SubjectName, Test, TestAttempt } from '../types';
import { normalizeIndices, resolveCorrectIndices } from './multiCorrect';

export interface ScorecardInsights {
  summary: string;
  strongest: string;
  priority: string;
  pacing: string;
  attemptedRate: number;
  weakLabels: string[];
}

const subjectAccuracy = (row: { attempted: number; correct: number }): number =>
  row.attempted > 0 ? Math.round((row.correct / row.attempted) * 100) : 0;

/** Deterministic insights that remain available when an AI provider is not. */
export function deriveScorecardInsights(attempt: TestAttempt): ScorecardInsights {
  const attemptedRate = attempt.totalQuestions > 0
    ? Math.round((attempt.attemptedQuestions / attempt.totalQuestions) * 100)
    : 0;
  const rows = (Object.entries(attempt.subjectScores || {}) as Array<
    [SubjectName, { attempted: number; correct: number; score: number; total: number }]
  >).filter(([, value]) => value && value.attempted > 0);
  const ranked = [...rows].sort((a, b) => subjectAccuracy(b[1]) - subjectAccuracy(a[1]) || a[0].localeCompare(b[0]));
  const strongest = ranked[0]
    ? `${ranked[0][0]} led at ${subjectAccuracy(ranked[0][1])}% accuracy.`
    : 'Complete subject-tagged questions to identify a strongest section.';
  const priorityRow = [...rows].sort((a, b) => subjectAccuracy(a[1]) - subjectAccuracy(b[1]) || a[0].localeCompare(b[0]))[0];
  const priority = priorityRow
    ? `${priorityRow[0]} is the first review priority at ${subjectAccuracy(priorityRow[1])}% accuracy.`
    : attempt.incorrectAnswers > 0
      ? `Review the ${attempt.incorrectAnswers} incorrect answer${attempt.incorrectAnswers === 1 ? '' : 's'} first.`
      : 'No incorrect answers were recorded; reinforce speed and recall.';
  const secondsPerAttempt = attempt.attemptedQuestions > 0
    ? Math.round(attempt.timeSpentSeconds / attempt.attemptedQuestions)
    : 0;
  const pacing = secondsPerAttempt > 0
    ? `Average pace was ${Math.floor(secondsPerAttempt / 60)}m ${secondsPerAttempt % 60}s per attempted question.`
    : 'No attempted-question pace is available yet.';
  const weakLabels = Array.from(
    new Set(
      (attempt.incorrectDetails || [])
        .flatMap((item) => [item.topic, item.chapter])
        .filter((value): value is string => Boolean(value && value.trim()))
    )
  ).slice(0, 5);
  const summary = `${attempt.accuracy}% accuracy across ${attempt.attemptedQuestions} attempted question${attempt.attemptedQuestions === 1 ? '' : 's'}; ${attemptedRate}% of the paper was attempted.`;

  return { summary, strongest, priority, pacing, attemptedRate, weakLabels };
}

function withSolutionSnapshot(question: Question, attempt: TestAttempt): Question {
  const response = attempt.questionResponses?.[question.id];
  return {
    ...question,
    correctOptionIndex: response?.correctOptionIndex ?? question.correctOptionIndex,
    correctOptionIndices:
      normalizeIndices(response?.correctOptionIndices).length
        ? normalizeIndices(response?.correctOptionIndices)
        : question.correctOptionIndices,
    numericalAnswer: response?.correctNumericalAnswer ?? question.numericalAnswer,
    explanation: response?.explanation ?? question.explanation,
  };
}

function hasLocalAnswerKey(question: Question): boolean {
  if (question.questionType === 'numerical') return Number.isFinite(question.numericalAnswer);
  // multi_correct (WBJEE Category III) needs a non-empty SET, not a scalar.
  if (question.questionType === 'multi_correct') return resolveCorrectIndices(question).length > 0;
  return Number.isInteger(question.correctOptionIndex) && question.correctOptionIndex >= 0;
}

/**
 * Build an on-device drill from the questions this attempt got wrong.
 * Solution snapshots returned after submission restore keys that are stripped
 * from the pre-test Supabase payload, allowing the drill to be scored locally
 * without pretending an AI provider generated it.
 */
export function buildTargetedPracticeTest(
  attempt: TestAttempt,
  sourceTest: Test,
  now = Date.now()
): Test | null {
  const hydrated = sourceTest.questions.map((question) => withSolutionSnapshot(question, attempt));
  const mistakes = hydrated.filter((question) => attempt.questionResponses?.[question.id]?.isCorrect === false);
  const fallback = hydrated.filter(hasLocalAnswerKey);
  const questions = (mistakes.length > 0 ? mistakes : fallback).filter(hasLocalAnswerKey).slice(0, 10);
  if (questions.length === 0) return null;

  const labels = Array.from(new Set(questions.flatMap((question) => [question.topic, question.chapter]).filter(Boolean))).slice(0, 3);
  return {
    id: `test_targeted_${attempt.id}_${now.toString(36)}`,
    title: `Targeted Practice: ${labels.join(' • ') || attempt.testTitle}`,
    durationMinutes: Math.max(10, questions.length * 3),
    totalMarks: questions.length * 4,
    targetExam: attempt.targetExam,
    testType: 'Chapter Test',
    subject: questions.every((question) => question.subject === questions[0].subject) ? questions[0].subject : 'All',
    chapter: labels.join(', ') || 'Scorecard mistakes',
    questions,
    instructions: [
      `Built from ${mistakes.length > 0 ? 'incorrect answers' : 'reviewable questions'} in “${attempt.testTitle}”.`,
      'This is an on-device targeted drill and does not require an AI provider.',
      '+4 for a correct answer, -1 for an incorrect answer.',
    ],
    authorName: 'Your Scorecard',
    authorId: attempt.userId,
    difficulty: 'Moderate',
    marksPerQuestion: 4,
    negativeMarks: 1,
    attemptsCount: 0,
    avgScore: 0,
    isPublic: false,
    localOnly: true,
    sourceAttemptId: attempt.id,
    createdAt: new Date(now).toISOString(),
  };
}
