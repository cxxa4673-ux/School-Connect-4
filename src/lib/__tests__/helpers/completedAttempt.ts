import type { Question, Test, TestAttempt } from '../../../types';

/**
 * Test-only fixtures for "a student who has finished one CBT".
 *
 * These used to come from `src/data/sampleScorecard.ts`, which the app bundled
 * and rendered as a labelled preview. The app ships no data any more, so the
 * fixtures live here instead: built inside the test tree, never imported by
 * `src/` and never reachable by a user.
 *
 * The numbers are chosen so the derived insights are exact and assertable:
 * 6 questions, 5 attempted (83%), 4 correct (80% accuracy), 1080s spent
 * (3m 36s per attempted question), Physics 1/2 (50%, the review priority) and
 * Chemistry 2/2 (100%, the strongest section).
 */

const question = (over: Partial<Question> & Pick<Question, 'id' | 'subject'>): Question => ({
  chapter: 'Chapter One',
  topic: 'Topic One',
  examType: 'JEE Main',
  year: 2026,
  questionText: `Practice question ${over.id}`,
  questionType: 'single_correct',
  options: ['Option A', 'Option B', 'Option C', 'Option D'],
  correctOptionIndex: 1,
  difficulty: 'Medium',
  tags: ['practice'],
  explanation: `Worked solution for ${over.id}: apply the standard result and simplify.`,
  ...over,
});

export const makeCompletedTest = (over: Partial<Test> = {}): Test => ({
  id: 'test_completed_1',
  title: 'Unit Test 01',
  durationMinutes: 18,
  totalMarks: 24,
  targetExam: 'JEE Main',
  testType: 'Full Mock',
  subject: 'All',
  difficulty: 'Moderate',
  attemptsCount: 0,
  avgScore: 0,
  isPublic: false,
  localOnly: true,
  createdAt: '2026-09-01T00:00:00.000Z',
  questions: [
    question({ id: 'q_phy_1', subject: 'Physics' }),
    question({ id: 'q_phy_2', subject: 'Physics', chapter: 'Chapter Two', topic: 'Topic Two' }),
    question({ id: 'q_phy_3', subject: 'Physics', chapter: 'Chapter Three', topic: 'Topic Three' }),
    question({ id: 'q_chem_1', subject: 'Chemistry' }),
    question({ id: 'q_chem_2', subject: 'Chemistry' }),
    question({ id: 'q_math_1', subject: 'Mathematics' }),
  ],
  instructions: [
    'Marking scheme: +4 for a correct answer, -1 for an incorrect answer.',
    'You can navigate between questions using the palette.',
  ],
  ...over,
});

export const makeCompletedAttempt = (over: Partial<TestAttempt> = {}): TestAttempt => {
  const test = makeCompletedTest();
  return {
    id: 'attempt_completed_1',
    testId: test.id,
    testTitle: test.title,
    userId: 'real-student',
    userName: 'Real Student',
    targetExam: 'JEE Main',
    startedAt: '2026-09-01T10:00:00.000Z',
    completedAt: '2026-09-01T10:18:00.000Z',
    totalQuestions: 6,
    attemptedQuestions: 5,
    correctAnswers: 4,
    incorrectAnswers: 1,
    unattempted: 1,
    score: 15,
    maxScore: 24,
    accuracy: 80,
    percentile: null,
    timeSpentSeconds: 1080,
    subjectScores: {
      Physics: { attempted: 2, correct: 1, score: 3, total: 8 },
      Chemistry: { attempted: 2, correct: 2, score: 8, total: 8 },
      Mathematics: { attempted: 1, correct: 1, score: 4, total: 8 },
    },
    questionResponses: {
      q_phy_1: { selectedOption: 1, isMarkedForReview: false, status: 'answered', timeSpentSeconds: 140, isCorrect: true },
      q_phy_2: { selectedOption: null, isMarkedForReview: false, status: 'not_visited', timeSpentSeconds: 0 },
      q_phy_3: { selectedOption: 0, isMarkedForReview: true, status: 'answered', timeSpentSeconds: 240, isCorrect: false },
      q_chem_1: { selectedOption: 1, isMarkedForReview: false, status: 'answered', timeSpentSeconds: 65, isCorrect: true },
      q_chem_2: { selectedOption: 1, isMarkedForReview: false, status: 'answered', timeSpentSeconds: 85, isCorrect: true },
      q_math_1: { selectedOption: 1, isMarkedForReview: false, status: 'answered', timeSpentSeconds: 545, isCorrect: true },
    },
    ...over,
  } as TestAttempt;
};
