import { describe, expect, it } from 'vitest';
import type { Question, QuestionResponse } from '../../types';
import {
  evaluateMultiCorrect,
  evaluateObjectiveAnswer,
  isMultiCorrectQuestion,
  multiCorrectMarks,
  normalizeIndices,
  optionLetters,
  resolveCorrectIndices,
  resolveSelectedIndices,
  responseIsAnswered,
} from '../multiCorrect';

const multi = (over: Partial<Question> = {}): Question =>
  ({
    id: 'q-multi',
    subject: 'Physics',
    chapter: 'Laws of Motion',
    topic: '',
    examType: 'WBJEE',
    year: 2021,
    shiftOrSet: 'WBJEE 2021',
    questionText: 'Which of the following are correct?',
    questionType: 'multi_correct',
    options: ['one', 'two', 'three', 'four'],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 2],
    explanation: 'because',
    difficulty: 'Medium',
    tags: [],
    ...over,
  } as Question);

describe('multiCorrect — normalisation', () => {
  it('accepts a number, an array, jsonb strings and junk', () => {
    expect(normalizeIndices(2)).toEqual([2]);
    expect(normalizeIndices([2, 0])).toEqual([0, 2]);
    expect(normalizeIndices(['2', '0'])).toEqual([0, 2]);
    expect(normalizeIndices([1, 1, 1])).toEqual([1]);
    expect(normalizeIndices([-1, 1.5, 'x', null, 3])).toEqual([3]);
    expect(normalizeIndices(undefined)).toEqual([]);
  });

  it('reads a question key from the array, falling back to the legacy scalar', () => {
    expect(resolveCorrectIndices(multi())).toEqual([0, 2]);
    // Pre-migration row: array column absent, scalar still present.
    expect(resolveCorrectIndices(multi({ correctOptionIndices: undefined }))).toEqual([0]);
    // Not a multi question: the scalar is the whole key.
    expect(resolveCorrectIndices({ questionType: 'single_correct', correctOptionIndex: 3 } as Question)).toEqual([3]);
    expect(optionLetters([0, 2, 3])).toBe('A, C, D');
  });

  it('reads a stored response from selectedOptions or the legacy selectedOption', () => {
    expect(resolveSelectedIndices({ selectedOptions: [2, 0] })).toEqual([0, 2]);
    expect(resolveSelectedIndices({ selectedOption: 1 })).toEqual([1]);
    expect(resolveSelectedIndices(null)).toEqual([]);
    expect(responseIsAnswered({ selectedOptions: [1] })).toBe(true);
    expect(responseIsAnswered({ selectedOptions: [] })).toBe(false);
    expect(responseIsAnswered({ selectedOption: 0 })).toBe(true);
    expect(responseIsAnswered({})).toBe(false);
  });

  it('isMultiCorrectQuestion is safe on stubs', () => {
    expect(isMultiCorrectQuestion(multi())).toBe(true);
    expect(isMultiCorrectQuestion({ questionType: 'single_correct' })).toBe(false);
    expect(isMultiCorrectQuestion(null)).toBe(false);
    expect(isMultiCorrectQuestion(undefined)).toBe(false);
  });
});

describe('multiCorrect — WBJEE Category III verdict', () => {
  it('grades full / partial / wrong / unattempted', () => {
    expect(evaluateMultiCorrect([0, 2], [0, 2])).toBe('correct');
    expect(evaluateMultiCorrect([0], [0, 2])).toBe('partial');
    expect(evaluateMultiCorrect([0, 1], [0, 2])).toBe('wrong');
    expect(evaluateMultiCorrect([], [0, 2])).toBe('unattempted');
  });

  it('never awards negative marks and uses the WBJEE partial formula', () => {
    // full = 2 marks (WBJEE Cat III); partial = 2 × ticked/total.
    expect(multiCorrectMarks([0, 2], [0, 2], 2)).toEqual({ outcome: 'correct', awarded: 2 });
    expect(multiCorrectMarks([0], [0, 2], 2)).toEqual({ outcome: 'partial', awarded: 1 });
    expect(multiCorrectMarks([0, 1, 2], [0, 2], 2).awarded).toBe(0);
    expect(multiCorrectMarks([0, 1], [0, 2], 2)).toEqual({ outcome: 'wrong', awarded: 0 });
    expect(multiCorrectMarks([], [0, 2], 2)).toEqual({ outcome: 'unattempted', awarded: 0 });
  });

  it('rounds a 3-option partial to 2 decimals', () => {
    expect(multiCorrectMarks([0], [0, 1, 2], 2).awarded).toBe(0.67);
    expect(multiCorrectMarks([0, 1], [0, 1, 2], 2).awarded).toBe(1.33);
  });
});

describe('evaluateObjectiveAnswer — one scorer for every question type', () => {
  it('multi_correct ignores the negative scheme (WBJEE has no Cat III negative)', () => {
    const wrong = evaluateObjectiveAnswer(multi(), { selectedOptions: [1] }, { full: 2, negative: 0.5 });
    expect(wrong).toEqual({ outcome: 'wrong', awarded: 0 });
    const partial = evaluateObjectiveAnswer(multi(), { selectedOptions: [0] }, { full: 2, negative: 0.5 });
    expect(partial).toEqual({ outcome: 'partial', awarded: 1 });
    const full = evaluateObjectiveAnswer(multi(), { selectedOptions: [2, 0] }, { full: 2, negative: 0.5 });
    expect(full).toEqual({ outcome: 'correct', awarded: 2 });
  });

  it('single_correct and numerical keep the paper scheme, including the deduction', () => {
    const single = multi({ questionType: 'single_correct', correctOptionIndices: undefined, correctOptionIndex: 1 });
    expect(evaluateObjectiveAnswer(single, { selectedOption: 1 }, { full: 4, negative: 1 })).toEqual({ outcome: 'correct', awarded: 4 });
    expect(evaluateObjectiveAnswer(single, { selectedOption: 0 }, { full: 4, negative: 1 })).toEqual({ outcome: 'wrong', awarded: -1 });
    expect(evaluateObjectiveAnswer(single, { selectedOption: 1 }, { full: 4, negative: 0 })).toEqual({ outcome: 'correct', awarded: 4 });

    const num = multi({ questionType: 'numerical', options: [], numericalAnswer: 5, numericalTolerance: 0.1 });
    expect(evaluateObjectiveAnswer(num, { numericalAnswer: 5.05 }, { full: 4, negative: 1 })).toEqual({ outcome: 'correct', awarded: 4 });
    expect(evaluateObjectiveAnswer(num, { numericalAnswer: 5.2 }, { full: 4, negative: 1 })).toEqual({ outcome: 'wrong', awarded: -1 });
    expect(evaluateObjectiveAnswer(num, {}, { full: 4, negative: 1 })).toEqual({ outcome: 'unattempted', awarded: 0 });
  });

  it('a multi question with a single-option key still grades as a set', () => {
    const singleKey = multi({ correctOptionIndex: 1, correctOptionIndices: [1] });
    expect(evaluateObjectiveAnswer(singleKey, { selectedOptions: [1] }, { full: 2, negative: 0.5 }).outcome).toBe('correct');
    expect(evaluateObjectiveAnswer(singleKey, { selectedOptions: [1, 2] }, { full: 2, negative: 0.5 }).outcome).toBe('wrong');
  });

  it('a missing key can never score as correct', () => {
    const noKey = multi({ correctOptionIndex: -1, correctOptionIndices: [] });
    expect(evaluateObjectiveAnswer(noKey, { selectedOptions: [0] }, { full: 2, negative: 0 })).toEqual({ outcome: 'wrong', awarded: 0 });
  });
});
