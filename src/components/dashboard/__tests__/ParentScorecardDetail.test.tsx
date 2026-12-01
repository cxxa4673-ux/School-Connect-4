/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TestAttempt } from '../../../types';
import { ParentScorecardDetail } from '../ParentScorecardDetail';

const attempt: TestAttempt = {
  id: 'a', testId: 't', testTitle: 'Physics Paper', userId: 'child', userName: 'Asha', targetExam: 'JEE Main',
  startedAt: '2026-01-01T10:00:00Z', completedAt: '2026-01-01T11:00:00Z', totalQuestions: 10,
  attemptedQuestions: 7, correctAnswers: 5, incorrectAnswers: 2, unattempted: 3,
  score: 12, maxScore: 40, accuracy: 71, percentile: null, timeSpentSeconds: 3600,
  subjectScores: { Physics: { attempted: 7, correct: 5, score: 12, total: 40 } }, questionResponses: {},
};
const setup = (row: TestAttempt) => {
  const pdf = vi.fn(), share = vi.fn(), dashboard = vi.fn();
  render(<ParentScorecardDetail attempt={row} onPdf={pdf} onShare={share} onDashboard={dashboard} />);
  return { pdf, share, dashboard };
};
afterEach(cleanup);

describe('parent scorecard detail', () => {
  it('renders the selected attempt, measured values, and wired actions', () => {
    const actions = setup(attempt);
    expect(screen.getByRole('heading', { name: 'Physics Paper — Scorecard' })).toBeTruthy();
    expect(screen.getByText(/Attempted by Asha/)).toBeTruthy();
    const metrics = within(screen.getByRole('region', { name: 'Scorecard metrics' }));
    expect(metrics.getByText('12 / 40')).toBeTruthy();
    expect(metrics.getByText('Not available')).toBeTruthy();
    expect(metrics.getByText('71%')).toBeTruthy();
    expect(metrics.getByText('1h')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: /Physics score/ }).getAttribute('aria-valuenow')).toBe('30');
    for (const label of ['5 Correct', '2 Incorrect', '3 Unattempted']) expect(screen.getByText(label)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Download Scorecard PDF/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to Dashboard' }));
    expect(actions.pdf).toHaveBeenCalledOnce(); expect(actions.share).toHaveBeenCalledOnce(); expect(actions.dashboard).toHaveBeenCalledOnce();
  });

  it('does not invent subject accuracy, percentile or a chart for missing/inconsistent records', () => {
    setup({ ...attempt, totalQuestions: 10, correctAnswers: 0, incorrectAnswers: 0, unattempted: 0, attemptedQuestions: 0, accuracy: 0, subjectScores: { Physics: { attempted: 0, correct: 0, score: 0, total: 0 } } });
    expect(screen.getByText('Not measured yet')).toBeTruthy();
    expect(screen.getByText(/Accuracy unavailable/)).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText(/Question breakdown is unavailable or incomplete/)).toBeTruthy();
    expect(screen.queryByText('10 Questions')).toBeNull();
  });

  it('renders an empty subject state rather than fictitious subjects', () => {
    setup({ ...attempt, subjectScores: {} });
    expect(screen.getByText('No subject breakdown was recorded for this attempt.')).toBeTruthy();
    expect(screen.queryByText('Chemistry')).toBeNull();
  });
});
