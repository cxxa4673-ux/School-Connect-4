/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../../data/sampleScorecard';
import type { Test, TestAttempt } from '../../../types';

const state = vi.hoisted(() => ({ currentUser: { id: 'student-1', name: 'Aarav Sharma', role: 'student', standardClass: 'Class 12', avatar: '' }, tests: [] as Test[], testAttempts: [] as TestAttempt[], setCurrentView: vi.fn(), viewAttemptResult: vi.fn(), setIsProfileModalOpen: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
import { StudentTestHistory } from '../StudentTestHistory';
const attempt = (id: string, testId: string, title: string, score: number, maxScore: number, completedAt: string): TestAttempt => ({ ...SAMPLE_SCORECARD_ATTEMPT, id, testId, testTitle: title, userId: 'student-1', isSample: false, score, maxScore, accuracy: 70, completedAt, subjectScores: { Physics: { attempted: 10, correct: 7, score: 7, total: 10 } } });
beforeEach(() => { state.currentUser.role = 'student'; state.tests = [{ id: 'mock', testType: 'Full Mock' }, { id: 'school', testType: 'Institution Assessment' }] as Test[]; state.testAttempts = []; vi.clearAllMocks(); });
afterEach(cleanup);
describe('student test history', () => {
  it('keeps parent history private and links to the child mirror', () => {
    state.currentUser.role = 'parent';
    state.testAttempts = [attempt('own', 'mock', 'Parent attempt', 80, 100, '2025-06-01'), {...attempt('child', 'mock', 'Child attempt', 80, 100, '2025-06-01'), userId:'child'}];
    const {container} = render(<StudentTestHistory embedded />);
    expect(container.querySelector('.th-top .th-avatar')).toBeNull();
    expect(screen.queryByLabelText('Notifications')).toBeNull();
    expect(screen.queryByText('Child attempt')).toBeNull();
    expect(screen.queryByText('Parent attempt')).toBeNull();
    expect(screen.queryByRole('button', {name:'Open navigation'})).toBeNull();
    fireEvent.click(screen.getByRole('button', {name:"View Child's Scorecards"}));
    expect(state.setCurrentView).toHaveBeenCalledWith('parent-mirror');
  });
  it.each(['teacher', 'institution_admin'])('does not duplicate the %s shell avatar or notifications', role => {
    state.currentUser.role = role;
    const { container } = render(<StudentTestHistory embedded />);
    expect(container.querySelector('.th-top .th-avatar')).toBeNull();
    expect(screen.queryByLabelText('Notifications')).toBeNull();
    expect(screen.getByLabelText('Search tests, subjects, topics')).toBeTruthy();
  });
  it('does not offer the inaccessible test series to an institute admin', () => {
    state.currentUser.role = 'institution_admin';
    render(<StudentTestHistory embedded />);
    expect(screen.getByText('No Tests Yet')).toBeTruthy();
    expect(screen.queryByRole('button', {name:'Explore Tests'})).toBeNull();
  });

  it('shows an honest empty state and opens the labelled sample', () => {
    state.testAttempts = [{ ...SAMPLE_SCORECARD_ATTEMPT }, { ...attempt('other', 'mock', 'Other student', 50, 100, '2025-06-01'), userId: 'other' }];
    render(<StudentTestHistory />);
    expect(screen.getByText('No Tests Yet')).toBeTruthy();
    expect(screen.queryByText('Other student')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Sample Scorecard' }));
    expect(state.viewAttemptResult).toHaveBeenCalledWith(SAMPLE_SCORECARD_ATTEMPT);
  });
  it('filters, searches and sorts own attempts by score percentage and opens the chosen result', () => {
    const mock = attempt('a', 'mock', 'Full mock', 80, 100, '2025-06-01');
    const school = attempt('b', 'school', 'School test', 50, 50, '2025-06-02');
    const practice = attempt('c', 'practice_1', 'Practice paper', 5, 10, '2025-06-03');
    state.testAttempts = [mock, school, practice];
    render(<StudentTestHistory />);
    fireEvent.click(screen.getByRole('button', { name: /Highest Score/ }));
    const list = screen.getByRole('region', { name: 'Past test attempts' });
    expect(within(list).getAllByRole('article')[0].textContent).toContain('School test');
    fireEvent.click(screen.getByRole('button', { name: 'Mock Tests' }));
    expect(screen.getByText('Full mock')).toBeTruthy();
    expect(screen.queryByText('School test')).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: /Search tests/ }), { target: { value: 'physics' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open scorecard for Full mock' }));
    expect(state.viewAttemptResult).toHaveBeenCalledWith(mock);
    fireEvent.change(screen.getByRole('textbox', { name: /Search tests/ }), { target: { value: 'not found' } });
    expect(screen.getByText('No attempts match these filters.')).toBeTruthy();
  });

  it('opens the profile modal when clicking the top-bar avatar or sidebar account card', () => {
    const { container } = render(<StudentTestHistory />);
    const topAvatar = container.querySelector('.th-top .th-avatar') as HTMLElement;
    expect(topAvatar).toBeTruthy();
    fireEvent.click(topAvatar);
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);

    state.setIsProfileModalOpen.mockClear();
    const sidebarAccount = container.querySelector('.th-sidebar .th-account') as HTMLElement;
    expect(sidebarAccount).toBeTruthy();
    fireEvent.click(sidebarAccount);
    expect(state.setIsProfileModalOpen).toHaveBeenCalledWith(true);
  });
});
