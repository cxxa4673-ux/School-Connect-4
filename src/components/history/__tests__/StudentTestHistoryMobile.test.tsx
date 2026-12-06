/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestAttempt } from '../../../types';

/**
 * The supplied "My Tests History" phone design (student/mobile/TestsHistory.tsx)
 * must list the learner's REAL attempts, keep the desktop filter/sort model and
 * open the same scorecard. These assertions pin the three silent regressions:
 * sample data creeping in, rows that do not open a result, and the parent
 * branch listing a child's attempts as if they were the parent's.
 */
const state = vi.hoisted(() => ({
  currentUser: {
    id: 'student',
    name: 'Aarav Sharma',
    role: 'student' as 'student' | 'parent',
    standardClass: 'Class 12',
    targetExam: 'JEE Main',
  },
  setCurrentView: vi.fn(),
  viewAttemptResult: vi.fn(),
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/studyHandoff', () => ({}));

import { StudentTestHistoryMobile } from '../StudentTestHistoryMobile';

const attempt = (id: string, title: string, score: number, max: number, daysAgo: number): TestAttempt =>
  ({
    id,
    userId: 'student',
    testId: `test_bm_${id}`,
    testTitle: title,
    completedAt: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    targetExam: 'JEE Main',
    totalQuestions: 30,
    attemptedQuestions: 30,
    correctAnswers: 22,
    incorrectAnswers: 8,
    unattempted: 0,
    accuracy: 73.3,
    percentile: 91.4,
    score,
    maxScore: max,
    timeSpentSeconds: 3360,
    subjectScores: { Physics: { correct: 8, attempted: 10 } },
  }) as unknown as TestAttempt;

const baseProps = () => ({
  own: [] as TestAttempt[],
  papers: new Map(),
  query: '',
  setQuery: vi.fn(),
  category: 'All' as const,
  setCategory: vi.fn(),
  sort: 'Latest' as const,
  setSort: vi.fn(),
  page: 1,
  setPage: vi.fn(),
  filtered: [] as TestAttempt[],
});

beforeEach(() => {
  vi.clearAllMocks();
  state.currentUser = { ...state.currentUser, role: 'student' };
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes('max-width: 767px'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
});

afterEach(() => {
  cleanup();
  delete (window as unknown as { matchMedia?: unknown }).matchMedia;
});

describe('student tests history — supplied mobile design', () => {
  it('lists the learner’s own attempts with date, score and opens the real scorecard', () => {
    const own = [attempt('a1', 'JEE Full Syllabus Mock #3', 216, 300, 2), attempt('a2', 'DPS Unit Test — Electrostatics', 106, 120, 8)];
    render(<StudentTestHistoryMobile {...baseProps()} own={own} filtered={own} />);

    expect(screen.getByText('JEE Full Syllabus Mock #3')).toBeTruthy();
    expect(screen.getByText('216 / 300')).toBeTruthy();
    expect(screen.getByText('106 / 120')).toBeTruthy();
    // The mockup's summary strip reads the same rows, not sample numbers.
    expect(screen.getByText('2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Open scorecard for JEE Full Syllabus Mock #3' }));
    expect(state.viewAttemptResult).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1' }));
  });

  it('keeps the desktop filter + sort controls behind the header action', () => {
    const props = baseProps();
    render(<StudentTestHistoryMobile {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Search or filter tests' }));
    fireEvent.change(screen.getByLabelText('Search tests, subjects, topics'), { target: { value: 'electro' } });
    expect(props.setQuery).toHaveBeenCalledWith('electro');

    fireEvent.click(screen.getByRole('button', { name: 'Highest Score' }));
    expect(props.setSort).toHaveBeenCalledWith('Highest Score');
    expect(props.setPage).toHaveBeenCalledWith(1);
  });

  it('shows honest empty states and never fabricates a scorecard', () => {
    render(<StudentTestHistoryMobile {...baseProps()} />);
    expect(screen.getByText('No tests yet')).toBeTruthy();
    expect(screen.getByText('Explore Tests')).toBeTruthy();
    // Opening the clearly-labelled sample is allowed, but only on request.
    expect(state.viewAttemptResult).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open Sample Scorecard' }));
    expect(state.viewAttemptResult).toHaveBeenCalledTimes(1);
  });

  it('points a parent at Parent Mirror instead of listing a child’s attempts', () => {
    state.currentUser = { ...state.currentUser, role: 'parent' };
    const own = [attempt('a1', 'JEE Full Syllabus Mock #3', 216, 300, 2)];
    render(<StudentTestHistoryMobile {...baseProps()} own={own} filtered={own} />);

    expect(screen.queryByText('JEE Full Syllabus Mock #3')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: "View Child's Scorecards" }));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-mirror');
  });
});
