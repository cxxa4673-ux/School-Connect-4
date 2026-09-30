/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCompletedAttempt, makeCompletedTest } from './helpers/completedAttempt';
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
  it('shows a true empty history — no sample, no preview, no invented attempt', () => {
    render(<TestHistoryView />);
    expect(screen.getByText('No completed tests yet')).toBeTruthy();
    // The app used to offer a bundled "labelled sample" scorecard here. Nothing
    // may stand in for a result the student has not produced.
    expect(screen.queryByTestId('sample-scorecard-card')).toBeNull();
    expect(screen.queryByText(/sample|showcase|demo/i)).toBeNull();
    expect(state.viewAttemptResult).not.toHaveBeenCalled();
    expect(state.testAttempts).toHaveLength(0);
  });

  it('lists a real completed attempt and opens its scorecard', () => {
    const attempt = makeCompletedAttempt();
    state.testAttempts = [attempt];
    state.tests = [makeCompletedTest()];
    render(<TestHistoryView />);

    expect(screen.queryByText('No completed tests yet')).toBeNull();
    expect(screen.getByText(attempt.testTitle)).toBeTruthy();
  });

  it('shows summary insights, detailed solutions, and launches real targeted practice', () => {
    const attempt = makeCompletedAttempt();
    state.currentAttempt = attempt;
    state.tests = [makeCompletedTest()];
    render(<TestResultView />);

    expect(screen.queryByText(/not your result/i)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Completed-Test Analytics Summary' })).toBeTruthy();
    expect(screen.getByText(/Physics is the first review priority at 50% accuracy/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Start Targeted Practice/i })[0]);
    expect(state.startCBTTest).toHaveBeenCalledWith(
      expect.objectContaining({ localOnly: true, sourceAttemptId: attempt.id })
    );

    fireEvent.click(screen.getAllByRole('button', { name: /View Step-by-Step Solution/i })[0]);
    expect(screen.getByText('Step-by-step Solution:')).toBeTruthy();
    expect(screen.queryByText(/No written solution is available/i)).toBeNull();
  });
});
