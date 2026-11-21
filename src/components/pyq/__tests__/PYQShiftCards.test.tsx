/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PreparationProvider } from '../../../context/PreparationContext';
import type { Question, SubjectName, TestAttempt, UserProfile } from '../../../types';

const study = vi.hoisted(() => ({
  allSessions: [] as any[],
  focus: {
    status: 'idle',
    startedAt: null,
    elapsedBeforePause: 0,
    targetMinutes: 45,
    subject: 'Physics',
    topic: '',
  },
  startFocus: vi.fn(),
  pauseFocus: vi.fn(),
  resumeFocus: vi.fn(),
  stopFocus: vi.fn(),
  logSession: vi.fn(),
  deleteSession: vi.fn(),
}));

const app = vi.hoisted(() => ({
  currentUser: {
    id: 'student-1',
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    role: 'student',
    targetExam: 'JEE Main',
  } as UserProfile,
  currentExam: 'JEE Main',
  questions: [] as Question[],
  syllabus: [] as any[],
  testAttempts: [] as TestAttempt[],
  tests: [] as any[],
  bookmarks: [] as any[],
  createTest: vi.fn(),
  startCBTTest: vi.fn(),
  setCurrentView: vi.fn(),
  viewAttemptResult: vi.fn(),
  triggerAIQuickPrompt: vi.fn(),
  hydrateQuestions: vi.fn(async (qs: Question[]) => qs),
  questionBankStatus: 'ready' as const,
}));

vi.mock('../../../context/StudyContext', () => ({ useStudy: () => study }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => app }));
vi.mock('../../../lib/config', () => ({
  getStorageMode: () => 'local',
  serverDataPlaneAvailable: () => false,
}));
vi.mock('../../../services/preparationStore', async (original) => ({
  ...(await original<typeof import('../../../services/preparationStore')>()),
  fetchPreparation: vi.fn(async () => []),
  savePreparation: vi.fn(async () => ({ ok: true })),
}));

import { PYQExplorer } from '../PYQExplorer';
import { StudyAnalyticsView } from '../../analytics/StudyAnalyticsView';

function buildShiftPaper(shiftOrSet: string): Question[] {
  const subjects: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics'];
  const out: Question[] = [];
  for (const subject of subjects) {
    for (let i = 1; i <= 25; i++) {
      out.push({
        id: `${shiftOrSet.replace(/\s+/g, '_')}_${subject}_${i}`,
        subject,
        chapter: `${subject} Chapter 1`,
        topic: `${subject} Topic`,
        examType: 'JEE Main',
        year: 2026,
        shiftOrSet,
        questionText: `${subject} question ${i}`,
        questionType: 'single_correct',
        options: ['A', 'B', 'C', 'D'],
        correctOptionIndex: 0,
        explanation: 'Solution',
        difficulty: 'Medium',
        tags: [],
      });
    }
  }
  return out;
}

describe('PYQ shift practice cards & Analytics status handoff', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    app.questions = [
      ...buildShiftPaper('2026 Apr 02 Shift 1'),
      ...buildShiftPaper('2026 Apr 02 Shift 2'),
    ];
    app.testAttempts = [];
  });

  afterEach(cleanup);

  it('renders subject pills, marks, live solve progress, Practice + Stats, and no Mock Test button on shift cards', () => {
    const shift1Questions = app.questions.filter(
      (q) => q.shiftOrSet === '2026 Apr 02 Shift 1',
    );
    const responses: Record<string, any> = {};
    // 39 correct + 9 wrong = 48 solved out of 75 (64%), 81% accuracy
    shift1Questions.slice(0, 39).forEach((q) => {
      responses[q.id] = { selectedOption: 0, isCorrect: true, timeSpentSeconds: 40 };
    });
    shift1Questions.slice(39, 48).forEach((q) => {
      responses[q.id] = { selectedOption: 1, isCorrect: false, timeSpentSeconds: 35 };
    });

    app.testAttempts = [
      {
        id: 'att-shift-1',
        testId: 'practice-shift-1',
        testTitle: '2026 · 2026 Apr 02 Shift 1',
        userId: 'student-1',
        userName: 'Aarav Sharma',
        targetExam: 'JEE Main',
        startedAt: '2026-11-20T09:00:00.000Z',
        completedAt: '2026-11-20T10:30:00.000Z',
        totalQuestions: 75,
        attemptedQuestions: 48,
        correctAnswers: 39,
        incorrectAnswers: 9,
        unattempted: 27,
        score: 147,
        maxScore: 300,
        accuracy: 81,
        percentile: null,
        timeSpentSeconds: 1875,
        subjectScores: {},
        questionResponses: responses,
      },
    ];

    render(
      <PreparationProvider>
        <PYQExplorer />
      </PreparationProvider>,
    );

    const papersSection = screen.getByLabelText('Papers by year');
    expect(within(papersSection).getByText('2026 Apr 02 · Shift 1')).toBeTruthy();
    expect(within(papersSection).getByText('Morning Shift')).toBeTruthy();
    expect(within(papersSection).getByText('2026 Apr 02 · Shift 2')).toBeTruthy();
    expect(within(papersSection).getByText('Evening Shift')).toBeTruthy();

    expect(
      within(papersSection).getAllByText('75 Questions · 300 Marks · 3 Subjects').length,
    ).toBe(2);
    expect(within(papersSection).getAllByText('Physics · 25').length).toBe(2);
    expect(within(papersSection).getAllByText('Chemistry · 25').length).toBe(2);
    expect(within(papersSection).getAllByText('Maths · 25').length).toBe(2);

    // Live solve status for Shift 1
    expect(within(papersSection).getByText('48 / 75')).toBeTruthy();
    expect(within(papersSection).getByText(/Solved \(64%\)/)).toBeTruthy();
    expect(within(papersSection).getByText('81% Accuracy')).toBeTruthy();
    expect(within(papersSection).getByText('39 Correct')).toBeTruthy();
    expect(within(papersSection).getByText('9 Wrong')).toBeTruthy();
    expect(within(papersSection).getByText('27 Left')).toBeTruthy();

    // Unattempted Shift 2 clean state
    expect(within(papersSection).getByText('0 / 75')).toBeTruthy();
    expect(within(papersSection).getByText('Not Started')).toBeTruthy();

    // Practice + Stats buttons exist, and no Mock Test button exists on shift cards
    expect(within(papersSection).getAllByRole('button', { name: /Practice/i }).length).toBe(2);
    expect(within(papersSection).getAllByRole('button', { name: /stats/i }).length).toBe(2);
    expect(within(papersSection).queryByRole('button', { name: /Mock Test/i })).toBeNull();
  });

  it('clicking Stats navigates to Analytics and opens that exact shift paper status', () => {
    const shift1Questions = app.questions.filter(
      (q) => q.shiftOrSet === '2026 Apr 02 Shift 1',
    );
    const responses: Record<string, any> = {};
    shift1Questions.slice(0, 39).forEach((q) => {
      responses[q.id] = { selectedOption: 0, isCorrect: true, timeSpentSeconds: 30 };
    });
    shift1Questions.slice(39, 48).forEach((q) => {
      responses[q.id] = { selectedOption: 1, isCorrect: false, timeSpentSeconds: 30 };
    });

    app.testAttempts = [
      {
        id: 'att-shift-1',
        testId: 'practice-shift-1',
        testTitle: '2026 · 2026 Apr 02 Shift 1',
        userId: 'student-1',
        userName: 'Aarav Sharma',
        targetExam: 'JEE Main',
        startedAt: '2026-11-20T09:00:00.000Z',
        completedAt: '2026-11-20T10:30:00.000Z',
        totalQuestions: 75,
        attemptedQuestions: 48,
        correctAnswers: 39,
        incorrectAnswers: 9,
        unattempted: 27,
        score: 147,
        maxScore: 300,
        accuracy: 81,
        percentile: null,
        timeSpentSeconds: 1440,
        subjectScores: {},
        questionResponses: responses,
      },
    ];

    const { unmount } = render(
      <PreparationProvider>
        <PYQExplorer />
      </PreparationProvider>,
    );

    const shift1StatsBtn = screen.getByRole('button', {
      name: '2026 Apr 02 Shift 1 stats',
    });
    fireEvent.click(shift1StatsBtn);

    expect(app.setCurrentView).toHaveBeenCalledWith('analytics');
    unmount();

    // Now render StudyAnalyticsView just as App.tsx does when currentView === 'analytics'
    render(
      <PreparationProvider>
        <StudyAnalyticsView />
      </PreparationProvider>,
    );

    const statusPanel = document.getElementById('focused-paper-status')!;
    expect(statusPanel).toBeTruthy();
    expect(within(statusPanel).getByText('PYQ Shift Status')).toBeTruthy();
    expect(within(statusPanel).getByText('In Progress')).toBeTruthy();
    expect(within(statusPanel).getByText('Morning Shift')).toBeTruthy();
    expect(within(statusPanel).getByText('2026 Apr 02 · Shift 1')).toBeTruthy();
    expect(within(statusPanel).getByText('81% Accuracy')).toBeTruthy();
    expect(within(statusPanel).getByText('147 / 300')).toBeTruthy();
    expect(within(statusPanel).getByText('Physics · 25')).toBeTruthy();
    expect(within(statusPanel).getByText('Chemistry · 25')).toBeTruthy();
    expect(within(statusPanel).getByText('Maths · 25')).toBeTruthy();
    expect(within(statusPanel).getByText('View Scorecard')).toBeTruthy();
  });
});
