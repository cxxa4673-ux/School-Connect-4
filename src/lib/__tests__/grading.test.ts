import { describe, expect, it } from 'vitest';
import {
  applyGrades,
  gradingSummary,
  maxMarksFor,
  paperNeedsGrading,
  pendingCount,
  pendingGrades,
  suggestMarks,
  type PendingGrade,
} from '../grading';
import { evaluateObjectiveAnswer, responseIsAnswered } from '../multiCorrect';
import type { Question, QuestionResponse, TestAttempt } from '../../types';

const subjective = (over: Partial<Question> = {}): Question =>
  ({
    id: 'q-sub',
    subject: 'Physics',
    chapter: 'Ray Optics',
    topic: 'Refraction',
    examType: 'JEE Main',
    year: 2025,
    questionText: 'Explain the shift produced by a glass slab.',
    questionType: 'subjective',
    options: [],
    correctOptionIndex: 0,
    explanation: '',
    difficulty: 'Medium',
    tags: [],
    modelAnswer:
      'The emergent ray is parallel to the incident ray and the shift equals t(1 - 1/mu), where t is the thickness and mu the refractive index.',
    subjectiveMarks: 5,
    ...over,
  }) as Question;

const response = (over: Partial<QuestionResponse> = {}): QuestionResponse => ({
  isMarkedForReview: false,
  status: 'answered',
  timeSpentSeconds: 60,
  questionSnapshot: subjective(),
  textAnswer:
    'The ray comes out parallel to the incident ray. The shift is t times (1 minus 1 over mu), thickness divided by refractive index.',
  gradingStatus: 'pending',
  awarded: 0,
  ...over,
});

const attempt = (over: Partial<TestAttempt> = {}): TestAttempt =>
  ({
    id: 'a-1',
    testId: 't-1',
    testTitle: 'Ray Optics Test',
    userId: 'stu-1',
    userName: 'Aarav',
    targetExam: 'JEE Main',
    startedAt: '2026-10-20T10:00:00Z',
    completedAt: '2026-10-20T11:00:00Z',
    totalQuestions: 1,
    attemptedQuestions: 1,
    correctAnswers: 0,
    incorrectAnswers: 0,
    unattempted: 0,
    score: 0,
    maxScore: 5,
    accuracy: 0,
    percentile: null,
    timeSpentSeconds: 3600,
    subjectScores: {},
    questionResponses: { 'q-sub': response() },
    gradingStatus: 'pending',
    ...over,
  }) as TestAttempt;

describe('marking a written answer', () => {
  it('is never auto-scored — it is pending, not wrong', () => {
    const verdict = evaluateObjectiveAnswer(subjective(), response(), { full: 4, negative: 1 });
    expect(verdict.outcome).toBe('pending');
    expect(verdict.awarded).toBe(0);
  });

  it('counts as answered so the student cannot be accused of skipping it', () => {
    expect(responseIsAnswered(response())).toBe(true);
    expect(responseIsAnswered({ textAnswer: '   ' })).toBe(false);
  });
});

describe('the suggestion', () => {
  it('pre-fills a mark for an answer that covers the model answer', () => {
    const suggestion = suggestMarks(subjective(), response().textAnswer as string, 5);
    expect(suggestion.marks).toBeGreaterThan(0);
    expect(suggestion.maxMarks).toBe(5);
    expect(suggestion.reason).toMatch(/key ideas/);
  });

  it('gives zero for a blank answer, with no warning needed', () => {
    const suggestion = suggestMarks(subjective(), '', 5);
    expect(suggestion.marks).toBe(0);
    expect(suggestion.lowConfidence).toBe(false);
  });

  it('flags low confidence when there is no model answer to compare against', () => {
    const suggestion = suggestMarks(subjective({ modelAnswer: '' }), 'Something long enough to read properly.', 5);
    expect(suggestion.lowConfidence).toBe(true);
    expect(suggestion.reason).toMatch(/No model answer/);
  });

  it('never suggests more than the question is worth', () => {
    const suggestion = suggestMarks(
      subjective({ subjectiveMarks: 2 }),
      'The emergent ray is parallel to the incident ray and the shift equals t(1 - 1/mu) where t is thickness and mu the refractive index, so the shift is t times one minus one over mu.',
      10,
    );
    expect(suggestion.marks).toBeLessThanOrEqual(2);
  });

  it('falls back to the paper default when the question sets no marks', () => {
    expect(maxMarksFor({}, 4)).toBe(4);
    expect(maxMarksFor({ subjectiveMarks: 8 }, 4)).toBe(8);
    expect(maxMarksFor({}, 0)).toBe(5);
  });
});

describe('the queue', () => {
  it('lists one row per pending written answer', () => {
    const rows = pendingGrades([attempt()]);
    expect(rows).toHaveLength(1);
    expect(rows[0].studentName).toBe('Aarav');
    expect(rows[0].answer).toMatch(/parallel/);
    expect(pendingCount([attempt()])).toBe(1);
  });

  it('skips an objective question and an already-graded answer', () => {
    const graded = attempt({
      questionResponses: { 'q-sub': response({ gradingStatus: 'graded', gradedMarks: 4 }) },
    });
    expect(pendingGrades([graded])).toHaveLength(0);
  });

  it('counts what is left in the whole class', () => {
    const summary = gradingSummary([
      attempt(),
      attempt({
        id: 'a-2',
        questionResponses: { 'q-sub': response({ gradingStatus: 'graded', gradedMarks: 3 }) },
      }),
    ]);
    expect(summary).toEqual({ total: 2, pending: 1, graded: 1 });
  });
});

describe('confirming marks', () => {
  it('writes the teacher’s number, recomputes the score, and closes the attempt', () => {
    const graded = applyGrades(attempt(), { 'q-sub': 4 }, 'teacher-1', 5, '2026-10-20T12:00:00Z');
    const entry = graded.questionResponses['q-sub'];
    expect(entry.gradingStatus).toBe('graded');
    expect(entry.gradedMarks).toBe(4);
    expect(entry.awarded).toBe(4);
    expect(entry.gradedBy).toBe('teacher-1');
    expect(graded.score).toBe(4);
    expect(graded.gradingStatus).toBe('graded');
  });

  it('clamps to the question maximum and snaps to a half mark', () => {
    const graded = applyGrades(attempt(), { 'q-sub': 99 }, 'teacher-1', 5);
    expect(graded.questionResponses['q-sub'].gradedMarks).toBe(5);

    const half = applyGrades(attempt(), { 'q-sub': 3.26 }, 'teacher-1', 5);
    expect(half.questionResponses['q-sub'].gradedMarks).toBe(3.5);
  });

  it('treats a negative mark as zero (no negative marking on written work)', () => {
    const graded = applyGrades(attempt(), { 'q-sub': -4 }, 'teacher-1', 5);
    expect(graded.questionResponses['q-sub'].gradedMarks).toBe(0);
  });

  it('stays pending while another answer in the paper is unmarked', () => {
    const paper = attempt({
      questionResponses: {
        'q-sub': response({ questionSnapshot: subjective({ id: 'q-sub' }) }),
        'q-two': response({ questionSnapshot: subjective({ id: 'q-two' }) }),
      },
    });
    const graded = applyGrades(paper, { 'q-sub': 4 }, 'teacher-1', 5);
    expect(graded.gradingStatus).toBe('pending');
    expect(pendingCount([graded])).toBe(1);
  });

  it('is idempotent: grading twice lands on the same total', () => {
    const once = applyGrades(attempt(), { 'q-sub': 3 }, 'teacher-1', 5);
    const twice = applyGrades(once, { 'q-sub': 3 }, 'teacher-2', 5);
    expect(twice.score).toBe(once.score);
  });
});

describe('does a paper need the queue?', () => {
  it('only when it contains a written question', () => {
    expect(paperNeedsGrading([subjective()])).toBe(true);
    expect(paperNeedsGrading([subjective({ questionType: 'single_correct' })])).toBe(false);
    expect(paperNeedsGrading(undefined)).toBe(false);
  });
});
