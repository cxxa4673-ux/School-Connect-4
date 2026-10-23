/**
 * @vitest-environment jsdom
 *
 * The STUDENT-facing catalogue must obey the classroom audience rule.
 *
 * Bug this pins: `TestSeriesListDesk` applied `lib/testAudience`, but the
 * student list (`TestSeriesList`, the one a student/parent actually sees) only
 * filtered by institution + class + exam. A paper a teacher targeted at 12B
 * therefore appeared for 12A, a draft appeared before it was published, and
 * "Start CBT Test" worked on them — `startCBTTest` checks status and the
 * attempt cap but never class/batch targeting.
 */
import React from 'react';
import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Institution, Test, TestAttempt } from '../../types';
import { TestSeriesList } from '../../components/test-engine/TestSeriesList';

const attempt = (testId: string): TestAttempt =>
  ({ id: `att-${testId}`, testId, testTitle: 'x', userId: 'stu-1', userName: 'Vidya' }) as TestAttempt;

const paper = (over: Partial<Test>): Test =>
  ({
    id: 'test',
    title: 'Paper',
    durationMinutes: 60,
    totalMarks: 100,
    targetExam: 'JEE Main',
    testType: 'Chapter Test',
    questions: [],
    instructions: [],
    institutionId: 'inst-1',
    authorId: 'teacher-1',
    status: 'published',
    attemptsCount: 0,
    avgScore: 0,
    difficulty: 'Moderate',
    ...over,
  }) as Test;

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'stu-1',
    name: 'Vidya Student',
    email: 'vidya@example.com',
    role: 'student',
    accountType: 'institution',
    institutionId: 'inst-1',
    schoolConnectId: 'SC-STU-12345678',
    standardClass: 'Class 11',
    enrolledBatches: ['b-12a'],
    targetExam: 'JEE Main',
  },
  currentExam: 'JEE Main',
  tests: [] as Test[],
  testAttempts: [] as TestAttempt[],
  institution: { id: 'inst-1', name: 'Sunrise Public School' } as Institution,
  startCBTTest: vi.fn(),
  setCurrentView: vi.fn(),
  testPaperNotice: null as string | null,
  clearTestPaperNotice: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({ useApp: () => state }));

afterEach(() => {
  cleanup();
  state.tests = [];
  state.testAttempts = [];
  state.startCBTTest.mockClear();
});

describe('TestSeriesList — the student catalogue uses the classroom gate', () => {
  it('shows own-batch papers and hides other-batch, draft, other-class and other-school papers', () => {
    state.tests = [
      paper({ id: 'mine', title: 'Own Batch Chapter Test', batchIds: ['b-12a'] }),
      paper({ id: 'other-batch', title: 'Hidden Other Batch Test', batchIds: ['b-12b'] }),
      paper({ id: 'draft', title: 'Hidden Draft Test', status: 'draft' }),
      paper({ id: 'other-class', title: 'Hidden Class 12 Test', standardClass: 'Class 12' }),
      paper({ id: 'other-school', title: 'Hidden Other School Test', institutionId: 'inst-2' }),
    ];
    render(<TestSeriesList />);

    expect(screen.queryByText('Own Batch Chapter Test')).not.toBeNull();
    expect(screen.queryByText('Hidden Other Batch Test')).toBeNull();
    expect(screen.queryByText('Hidden Draft Test')).toBeNull();
    expect(screen.queryByText('Hidden Class 12 Test')).toBeNull();
    expect(screen.queryByText('Hidden Other School Test')).toBeNull();
  });

  it('does not offer a Start button on a capped paper and says why', () => {
    state.tests = [
      paper({ id: 'capped', title: 'Once Only Test', maxAttempts: 1, batchIds: ['b-12a'] }),
    ];
    state.testAttempts = [attempt('capped')];
    render(<TestSeriesList />);

    expect(screen.queryByText('Once Only Test')).not.toBeNull();
    expect(screen.queryByText('All attempts used')).not.toBeNull();
    expect(screen.queryByText('Start CBT Test')).toBeNull();
  });

  it('still offers Start on an open paper', () => {
    state.tests = [paper({ id: 'open', title: 'Open Practice Test', maxAttempts: 2, batchIds: ['b-12a'] })];
    render(<TestSeriesList />);

    expect(screen.queryByText('Start CBT Test')).not.toBeNull();
    expect(screen.queryByText('Attempt 1 of 2')).not.toBeNull();
  });

  it('the desk and the student list share ONE gate implementation', () => {
    for (const file of [
      'src/components/test-engine/TestSeriesList.tsx',
      'src/components/test-engine/TestSeriesListDesk.tsx',
      'src/components/dashboard/StudentDashboard.tsx',
    ]) {
      const source = readFileSync(file, 'utf8');
      expect(source, `${file} must build the shared audience gate`).toContain(
        'createTestAudienceGate',
      );
    }
  });
});
