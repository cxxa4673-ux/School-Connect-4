import type { Test, TestAttempt } from '../types';
import { INITIAL_TEST_ATTEMPTS, INITIAL_TESTS } from './mockData';

const sourceTest = INITIAL_TESTS.find((test) => test.id === 'test_jee_full_mock_1')!;
const sourceAttempt = INITIAL_TEST_ATTEMPTS[0];

/**
 * Read-only walkthrough data for a new account with no completed CBT yet.
 * It is opened only through an explicitly labelled preview and is never added
 * to `testAttempts`, so dashboards and analytics cannot mistake it for the
 * signed-in student's performance.
 */
export const SAMPLE_SCORECARD_TEST: Test = {
  ...sourceTest,
  id: 'sample_scorecard_paper',
  title: 'Sample JEE CBT Scorecard Walkthrough',
  durationMinutes: 18,
  totalMarks: sourceAttempt.maxScore,
  attemptsCount: 0,
  avgScore: 0,
  isPublic: false,
  localOnly: true,
  createdAt: '2026-09-01T00:00:00.000Z',
  instructions: [
    'Preview paper used only to demonstrate scorecard insights and solution review.',
    'This sample does not affect your history, streak, percentile or analytics.',
  ],
};

export const SAMPLE_SCORECARD_ATTEMPT: TestAttempt = {
  ...sourceAttempt,
  id: 'sample_scorecard_attempt',
  testId: SAMPLE_SCORECARD_TEST.id,
  testTitle: SAMPLE_SCORECARD_TEST.title,
  userId: 'sample_candidate',
  userName: 'Sample Candidate',
  startedAt: '2026-09-01T10:00:00.000Z',
  completedAt: '2026-09-01T10:18:00.000Z',
  timeSpentSeconds: 1080,
  percentile: null,
  isSample: true,
};
