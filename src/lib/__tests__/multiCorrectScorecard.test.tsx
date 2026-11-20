/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question, QuestionResponse, Test, TestAttempt } from '../../types';

const state = vi.hoisted(() => ({
  currentAttempt: null as TestAttempt | null,
  testAttempts: [] as TestAttempt[],
  tests: [] as Test[],
  startCBTTest: vi.fn(),
  setCurrentView: vi.fn(),
  viewAttemptResult: vi.fn(),
  triggerAIQuickPrompt: vi.fn(),
  openChatWithTeacher: vi.fn(async () => ({ ok: false })),
  openDirectChat: vi.fn(async () => ({ ok: false })),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    ...state,
    currentUser: { id: 'student-1', name: 'Student', role: 'student' },
  }),
}));
vi.mock('../../services/platformContentService', () => ({
  fetchOptionStats: vi.fn(async () => ({ ok: false })),
}));
vi.mock('../../utils/whatsappShare', () => ({ shareToWhatsApp: vi.fn() }));
vi.mock('../../utils/pdfExport', () => ({ exportTestResults: vi.fn() }));

import { TestResultView } from '../../components/test-engine/TestResultView';

const multiQ: Question = {
  id: 'wbjee-pyq-2021-phys-0161',
  subject: 'Physics',
  chapter: 'Laws of Motion',
  topic: 'Friction',
  examType: 'WBJEE',
  year: 2021,
  shiftOrSet: 'WBJEE 2021',
  questionText: 'Which of the following statements are true?',
  questionType: 'multi_correct',
  options: ['one', 'two', 'three', 'four'],
  correctOptionIndex: 0,
  correctOptionIndices: [0, 2],
  explanation: 'Free-body diagram reasoning.',
  difficulty: 'Medium',
  tags: [],
};

const singleQ: Question = {
  ...multiQ,
  id: 'wbjee-pyq-2021-phys-0001',
  questionText: 'A single-answer question.',
  questionType: 'single_correct',
  correctOptionIndices: undefined,
  correctOptionIndex: 1,
};

/** 3 of 4 questions answered: one Cat III partial, one Cat III wrong, one single wrong. */
function buildAttempt(): TestAttempt {
  const responses: Record<string, QuestionResponse> = {
    [multiQ.id]: {
      selectedOptions: [0], // ticked only A of the A+C key → partial credit
      isCorrect: false, partial: true, awarded: 1,
      questionSnapshot: multiQ,
    } as QuestionResponse,
    [singleQ.id]: {
      selectedOption: 0, isCorrect: false,
      correctOptionIndex: 1,
      questionSnapshot: singleQ,
    } as QuestionResponse,
    'unattempted-multi': {
      // Category III with nothing ticked is unattempted (never wrong/negative).
      isCorrect: false,
      questionSnapshot: { ...multiQ, id: 'unattempted-multi', questionText: 'Left blank.' },
    } as QuestionResponse,
  };
  return {
    id: 'attempt-1', testId: 'wbjee-2021-pyq', testTitle: 'WBJEE 2021 – Official PYQ',
    userId: 'student-1', userName: 'Student',
    startedAt: '2026-01-01T10:00:00.000Z', completedAt: '2026-01-01T12:00:00.000Z',
    totalQuestions: 4, attemptedQuestions: 2, correctAnswers: 0, incorrectAnswers: 2,
    unattempted: 1, score: 1, maxScore: 8, accuracy: 0, percentile: 50,
    timeSpentSeconds: 7200, subjectScores: { Physics: { attempted: 2, correct: 0, score: 1, total: 8 } },
    questionResponses: responses,
    incorrectDetails: [], isSample: false,
  } as unknown as TestAttempt;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.testAttempts = [];
  state.tests = [{
    id: 'wbjee-2021-pyq', title: 'WBJEE 2021 – Official PYQ', questions: [],
    marksPerQuestion: 2, negativeMarks: 0.5, totalMarks: 8,
  } as unknown as Test];
  state.currentAttempt = buildAttempt();
});

afterEach(cleanup);

describe('TestResultView — WBJEE Category III rows', () => {
  it('labels a correct subset as Partial with the marks it earned', () => {
    render(<TestResultView />);
    expect(screen.getAllByText(/Partial/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\(\+1\)/).length).toBeGreaterThan(0);
  });

  it('names both the ticked set and the full key, and marks the missed option', () => {
    render(<TestResultView />);
    // The attempted row and the left-blank row both name the same key.
    expect(screen.getByText('Your answer: A')).toBeTruthy();
    expect(screen.getAllByText('Correct: A, C').length).toBeGreaterThan(0);
    expect(screen.getAllByText('missed').length).toBeGreaterThan(0);
  });

  it('never shows a Category III question as negative-marked', () => {
    render(<TestResultView />);
    // The single-correct wrong row keeps its −0.5; nothing on screen says a
    // Category III mistake cost marks.
    expect(screen.queryByText(/Category III.*−/)).toBeNull();
  });

  it('reports the attempt score with the partial credit included', () => {
    render(<TestResultView />);
    // 1 awarded mark of 8 possible for the paper.
    expect(screen.getAllByText(/\/\s*8/).length).toBeGreaterThan(0);
  });

  it('shows recorded per-question marks instead of a uniform test-level scheme', () => {
    const attempt = buildAttempt();
    attempt.questionResponses[multiQ.id] = { selectedOptions: [0, 1], isCorrect: false, awarded: -2, questionSnapshot: multiQ } as QuestionResponse;
    attempt.questionResponses[singleQ.id] = { selectedOption: 1, isCorrect: true, awarded: 3, questionSnapshot: singleQ } as QuestionResponse;
    state.currentAttempt = attempt;
    render(<TestResultView />);
    expect(screen.getByText(/Incorrect \(-2\)/)).toBeTruthy();
    expect(screen.getByText(/Correct \(\+3\)/)).toBeTruthy();
  });
});
