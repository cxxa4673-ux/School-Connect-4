/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../data/sampleScorecard';
import type { TestAttempt } from '../../types';

const state = vi.hoisted(() => ({
  currentAttempt: null as TestAttempt | null,
  testAttempts: [] as TestAttempt[],
  tests: [] as any[],
  startCBTTest: vi.fn(),
  setCurrentView: vi.fn(),
  viewAttemptResult: vi.fn(),
  triggerAIQuickPrompt: vi.fn(),
  openChatWithTeacher: vi.fn(async () => ({ ok: false, message: 'No teacher linked' })),
  openDirectChat: vi.fn(async () => ({ ok: false, message: 'No peer linked' })),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    ...state,
    currentUser: {
      id: 'real-student',
      name: 'Real Student',
      email: 'student@example.test',
      role: 'student',
      accountType: 'independent',
      schoolConnectId: 'SC-STU-9000',
      avatar: '',
      createdAt: '2026-09-01T00:00:00.000Z',
    },
  }),
}));
vi.mock('../../utils/whatsappShare', () => ({ shareToWhatsApp: vi.fn() }));
vi.mock('../../utils/pdfExport', () => ({ exportTestResults: vi.fn() }));

import { TestHistoryView } from '../../components/history/TestHistoryView';
import { TestResultView } from '../../components/test-engine/TestResultView';

beforeEach(() => {
  state.currentAttempt = null;
  state.testAttempts = [];
  state.tests = [];
  vi.clearAllMocks();
});

afterEach(cleanup);

describe('history and scorecard fallback flow', () => {
  it('offers an honest sample from empty history without inserting a fake attempt', () => {
    render(<TestHistoryView />);
    expect(screen.getByText('No completed tests yet')).toBeTruthy();
    expect(screen.getByText(/Labelled sample — not your result/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Open Sample Scorecard/i }));
    expect(state.viewAttemptResult).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'sample_scorecard_attempt', isSample: true })
    );
    expect(state.testAttempts).toHaveLength(0);
  });

  it('keeps the empty state honest when storage only contains a sample or another user’s attempt', () => {
    state.testAttempts = [
      { ...SAMPLE_SCORECARD_ATTEMPT },
      { ...SAMPLE_SCORECARD_ATTEMPT, id: 'another-user-attempt', userId: 'another-user', isSample: false },
    ];
    render(<TestHistoryView />);

    expect(screen.getByText('No completed tests yet')).toBeTruthy();
    expect(screen.queryByLabelText('Exam')).toBeNull();
  });

  it('shows summary insights, detailed solutions, and launches real targeted practice', () => {
    state.currentAttempt = SAMPLE_SCORECARD_ATTEMPT;
    render(<TestResultView />);

    expect(screen.getByText(/Sample scorecard walkthrough — not your result/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Completed-Test Analytics Summary' })).toBeTruthy();
    expect(screen.getByText(/Physics is the first review priority at 50% accuracy/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Start Targeted Practice/i })[0]);
    expect(state.startCBTTest).toHaveBeenCalledWith(
      expect.objectContaining({ localOnly: true, sourceAttemptId: SAMPLE_SCORECARD_ATTEMPT.id })
    );

    fireEvent.click(screen.getAllByRole('button', { name: /View Step-by-Step Solution/i })[0]);
    expect(screen.getByText('Step-by-step Solution:')).toBeTruthy();
    expect(screen.queryByText(/No written solution is available/i)).toBeNull();
  });
});
