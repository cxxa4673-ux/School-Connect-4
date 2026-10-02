/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestAttempt } from '../../../types';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'parent-1',
    name: 'Pooja Parent',
    email: 'parent@example.com',
    role: 'parent',
    linkedChildIds: [] as string[],
    sentChildRequests: [] as any[],
  } as any,
  sendChildLinkRequest: vi.fn(),
  cancelChildLinkRequest: vi.fn(),
  unlinkChild: vi.fn(),
  refreshLinkStatus: vi.fn(),
  testAttempts: [] as TestAttempt[],
  studentSyllabusRecords: [] as any[],
  childMirror: {} as Record<string, any>,
  viewAttemptResult: vi.fn(),
  setCurrentView: vi.fn(),
  openDirectChat: vi.fn(),
  childDisplayName: 'Aarav Student',
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'local' }));
vi.mock('../../../services/aiService', () => ({ getProgressReport: vi.fn() }));
vi.mock('../../settings/NotificationSettings', () => ({ NotificationSettings: () => null }));

import { getProgressReport } from '../../../services/aiService';
import { ParentDashboard } from '../ParentDashboard';

const parent = () => ({
  id: 'parent-1',
  name: 'Pooja Parent',
  email: 'parent@example.com',
  role: 'parent',
  linkedChildIds: [],
  sentChildRequests: [],
});

const attempt: TestAttempt = {
  id: 'attempt-ray-1',
  testId: 'test-ray-1',
  testTitle: 'Ray Optics Mock',
  userId: 'student-1',
  userName: 'Aarav Student',
  userSchoolConnectId: 'SC-STU-2048',
  targetExam: 'JEE Main',
  startedAt: '2026-09-30T10:00:00.000Z',
  completedAt: '2026-09-30T11:00:00.000Z',
  totalQuestions: 10,
  attemptedQuestions: 9,
  correctAnswers: 8,
  incorrectAnswers: 1,
  unattempted: 1,
  score: 32,
  maxScore: 40,
  accuracy: 85,
  percentile: 91,
  timeSpentSeconds: 3600,
  subjectScores: {},
  questionResponses: {},
  aiAnalysis: { weakTopics: ['Lens maker formula'] } as any,
};

const syllabus = [
  {
    id: 'chapter-ray',
    subject: 'Physics',
    name: 'Ray Optics',
    standardClass: 'Class 12',
    weightagePercent: 10,
    topics: [
      { id: 'topic-1', name: 'Refraction', completed: true },
      { id: 'topic-2', name: 'Lenses', completed: false },
    ],
  },
];

const mount = (initialTab?: 'overview' | 'reports' | 'link' | 'tests') =>
  render(<ParentDashboard initialTab={initialTab} />);

const linkChild = () => {
  state.currentUser = { ...parent(), linkedChildIds: ['SC-STU-2048'] };
  state.childMirror = {
    'SC-STU-2048': { testAttempts: [attempt], syllabus },
  };
  state.childDisplayName = 'Aarav Student';
};

beforeEach(() => {
  state.currentUser = parent();
  state.sendChildLinkRequest.mockReset().mockResolvedValue({ ok: true, message: 'Link request sent — waiting for the student to accept.' });
  state.cancelChildLinkRequest.mockReset().mockResolvedValue({ ok: true, message: 'Request cancelled.' });
  state.unlinkChild.mockReset().mockResolvedValue({ ok: true, message: 'Child unlinked.' });
  state.refreshLinkStatus.mockReset().mockResolvedValue({ ok: true, message: 'Links refreshed.' });
  state.testAttempts = [];
  state.studentSyllabusRecords = [];
  state.childMirror = {};
  state.viewAttemptResult.mockReset();
  state.setCurrentView.mockReset();
  state.openDirectChat.mockReset().mockResolvedValue({ ok: true, message: 'Chat opened.' });
  state.childDisplayName = 'Aarav Student';
  vi.mocked(getProgressReport).mockReset().mockResolvedValue({
    reportTitle: 'Aarav progress report',
    generatedDate: '2 Oct 2026',
    executiveSummary: 'Aarav is progressing steadily.',
    attendanceAndEffort: '',
    keyStrengths: ['Strong accuracy'],
    areasNeedingSupport: ['Lens maker formula'],
    parentActionableAdvice: 'Review one weak topic together this week.',
    institutionRating: '',
    source: 'local',
  });
});

afterEach(cleanup);

describe('Parent dashboard', () => {
  it('opens as a clear dashboard with honest empty states and all four sections', () => {
    mount();

    expect(screen.getByRole('heading', { name: /Your child’s learning hub/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Child Live Overview' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Link your child to get started' })).toBeTruthy();
    expect(screen.getByLabelText('Child’s School-Connect ID')).toBeTruthy();
    for (const label of ['Open Overview', 'Open AI reports', 'Open Scorecards', 'Open Link child']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    expect(screen.queryByText(/Study Attendance/)).toBeNull();
  });

  it('parent section navigation updates the route instead of leaving the sidebar behind', () => {
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Open AI reports' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-reports');
    fireEvent.click(screen.getByRole('button', { name: 'Open Link child' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-link');
    fireEvent.click(screen.getByRole('button', { name: 'Open Scorecards' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-tests');
  });

  it('sends a real child-link request and shows the returned status', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('Child’s School-Connect ID'), {
      target: { value: 'SC-STU-2048' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send link request' }));

    await waitFor(() => expect(state.sendChildLinkRequest).toHaveBeenCalledWith('SC-STU-2048'));
    expect((await screen.findByRole('status')).textContent).toMatch(/waiting for the student to accept/i);
  });

  it('uses the linked child’s own data and opens a scorecard from the responsive list', async () => {
    linkChild();
    mount();

    expect(await screen.findByRole('heading', { name: 'Aarav Student’s learning overview' })).toBeTruthy();
    expect(screen.getAllByText('85%').length).toBeGreaterThan(0);
    expect(screen.getByText('1 of 2 topics complete')).toBeTruthy();

    const openResultButtons = screen.getAllByRole('button', { name: 'Open full result for Ray Optics Mock' });
    fireEvent.click(openResultButtons[0]);
    expect(state.viewAttemptResult).toHaveBeenCalledWith(attempt);
  });

  it('opens Chat and reports a real failure instead of silently doing nothing', async () => {
    linkChild();
    state.openDirectChat.mockResolvedValue({ ok: false, message: 'Chat could not be opened.' });
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Chat with child' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Chat could not be opened.');
    expect(state.openDirectChat).toHaveBeenCalledWith('SC-STU-2048', 'Aarav Student');
  });

  it('generates the report from the active child’s data and navigates to the result', async () => {
    linkChild();
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Generate AI report' }));
    expect(await screen.findByRole('heading', { name: 'Aarav progress report' })).toBeTruthy();
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-reports');
    expect(getProgressReport).toHaveBeenCalledWith('Aarav Student', [attempt], syllabus, 'parent');
  });
});
