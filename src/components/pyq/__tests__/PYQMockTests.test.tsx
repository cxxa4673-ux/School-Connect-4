/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Test, TestAttempt } from '../../../types';

const app = vi.hoisted(() => ({
  currentUser: { id: 'me', role: 'student', standardClass: 'Class 12' }, currentExam: 'JEE Main', institution: null,
  tests: [] as Test[], testAttempts: [] as TestAttempt[], resumablePaper: null as any, testPaperNotice: null,
  startCBTTest: vi.fn(), viewAttemptResult: vi.fn(), resumePaper: vi.fn(), clearTestPaperNotice: vi.fn(), setCurrentView: vi.fn(),
}));
vi.mock('../../../context/AppContext', () => ({ useApp: () => app }));
vi.mock('../../preparation/StructuredSeries', () => ({ StructuredSeries: () => <div>Real collections</div> }));
import { PYQMockTests } from '../PYQMockTests';

function paper(id: string, type: Test['testType'], extra: Partial<Test> = {}): Test {
  return {id, title: `Paper ${id}`, testType: type, targetExam: 'JEE Main', durationMinutes: 180, totalMarks: 300,
    questionCount: 75, questions: [], isPublic: true, difficulty: 'Moderate', instructions: [], attemptsCount: 0, avgScore: 0, ...extra};
}
function attempt(id: string, testId: string, extra: Partial<TestAttempt> = {}): TestAttempt {
  return { id, testId, testTitle: testId, userId: 'me', userName: 'Student', targetExam: 'JEE Main', startedAt:'2026-01-01', completedAt:'2026-01-02', totalQuestions: 75, attemptedQuestions: 50, correctAnswers: 40, incorrectAnswers: 10, unattempted: 25, score: 150, maxScore: 300, accuracy: 80, percentile: null, timeSpentSeconds: 100, subjectScores:{}, questionResponses:{}, ...extra };
}
const card = (name: string) => screen.getByRole('heading', {name}).closest('article')!;
describe('PYQ mock catalogue', () => {
  beforeEach(() => { vi.clearAllMocks(); app.tests = []; app.testAttempts = []; app.resumablePaper = null; });
  afterEach(cleanup);
  it('shows real visible papers for the selected exam, filters and searches without hiding other test types', () => {
    app.tests = [paper('full','Full Mock'), paper('part','Part Test'), paper('pyq','PYQ Paper'), paper('chapter','Chapter Test'), paper('other','Full Mock',{targetExam:'NEET UG'}), paper('draft','Full Mock',{status:'draft'}), paper('empty','Full Mock',{questionCount:0})];
    render(<PYQMockTests />);
    expect(screen.getByText('Paper chapter')).toBeTruthy(); expect(screen.queryByText('Paper other')).toBeNull(); expect(screen.queryByText('Paper draft')).toBeNull(); expect(screen.queryByText('Paper empty')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Part Tests'})); expect(screen.getByText('Paper part')).toBeTruthy(); expect(screen.queryByText('Paper full')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'PYQ CBT Mode'})); expect(screen.getByText('Paper pyq')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'All Mocks'})); fireEvent.change(screen.getByLabelText('Search mock tests'),{target:{value:'CHAPTER'}}); expect(screen.getByText('Paper chapter')).toBeTruthy(); expect(screen.queryByText('Paper full')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Explore test collections'})); expect(screen.getByText('Real collections')).toBeTruthy();
  });
  it('uses only the current user’s attempts for summary, report and completed filter', () => {
    app.tests = [paper('full','Full Mock'),paper('part','Part Test')];
    const own=attempt('1','full'); app.testAttempts=[own,attempt('2','part',{userId:'other',score:299}),attempt('3','unavailable',{score:299})];
    render(<PYQMockTests />);
    expect(screen.getByText('150 / 300')).toBeTruthy(); expect(screen.getByText('80.0%')).toBeTruthy(); expect(screen.queryByText(/%ile/)).toBeNull();
    fireEvent.click(within(card('Paper full')).getByRole('button',{name:'View Report'})); expect(app.viewAttemptResult).toHaveBeenCalledWith(own);
    fireEvent.click(screen.getByRole('button',{name:'Completed'})); expect(screen.getByText('Paper full')).toBeTruthy(); expect(screen.queryByText('Paper part')).toBeNull();
    fireEvent.click(within(card('Paper full')).getByRole('button',{name:'Re-attempt'})); expect(app.startCBTTest).toHaveBeenCalledWith(app.tests[0]);
  });
  it('keeps locked, attempt-capped and resumable paper actions truthful', () => {
    app.tests=[paper('locked','Full Mock',{scheduledAt:'2099-01-01'}), paper('capped','Full Mock',{maxAttempts:1}),paper('saved','Part Test')];
    app.testAttempts=[attempt('1','capped')]; app.resumablePaper={test:app.tests[2],savedAt:'2026-01-01',secondsRemaining:100};
    render(<PYQMockTests />);
    expect(within(card('Paper locked')).getByRole('button',{name:/Locked/}).hasAttribute('disabled')).toBe(true);
    expect(within(card('Paper capped')).getByRole('button',{name:'All attempts used'}).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(card('Paper saved')).getByRole('button',{name:'Resume'})); expect(app.resumePaper).toHaveBeenCalled();
  });
  it('paginates rather than silently hiding papers and displays every recorded subject', () => {
    app.tests=Array.from({length:26},(_,i)=>paper(`${i}`,'Full Mock'));
    app.tests[0].questions=['Physics','Chemistry','Mathematics','English'].map((subject,i)=>({id:String(i),subject} as any));
    render(<PYQMockTests />); expect(within(card('Paper 0')).getByText('English 1')).toBeTruthy(); expect(screen.queryByText('Paper 25')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Next page'})); expect(screen.getByText('Paper 25')).toBeTruthy();
  });
});
