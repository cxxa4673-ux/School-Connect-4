/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listPlatformQuestions: vi.fn(),
  publishPlatformTest: vi.fn(),
  fetchQuestionFacets: vi.fn(),
}));

vi.mock('../../../services/platformContentService', () => ({
  listPlatformQuestions: (...args: unknown[]) => mocks.listPlatformQuestions(...args),
  publishPlatformTest: (...args: unknown[]) => mocks.publishPlatformTest(...args),
  fetchQuestionFacets: (...args: unknown[]) => mocks.fetchQuestionFacets(...args),
}));
vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'admin-1', email: 'owner@example.test', role: 'student' } }),
}));

import { AdminTestComposerPanel } from '../AdminTestComposerPanel';

const profile = { id: 'admin-1', email: 'owner@example.test', role: 'student' };
const question = {
  id: 'question-1',
  questionText: 'What is two plus two?',
  examType: 'JEE Main',
  subject: 'Mathematics',
  chapter: 'Arithmetic',
  topic: 'Addition',
  year: 2025,
  difficulty: 'Easy',
  correctOptionIndex: 3,
  authorId: 'admin-1',
};

const openPanel = async () => {
  render(<AdminTestComposerPanel />);
  await screen.findByRole('button', { name: /What is two plus two/ });
};

beforeEach(() => {
  mocks.listPlatformQuestions.mockReset().mockResolvedValue({
    ok: true,
    data: { questions: [question], total: 1, mineTotal: 1 },
  });
  mocks.fetchQuestionFacets.mockReset().mockResolvedValue({
    ok: true,
    data: {
      combos: [{ exam: 'JEE Main', subject: 'Mathematics', chapter: 'Arithmetic', topic: 'Addition', year: 2025, difficulty: 'Easy', n: 1 }],
      platformExams: ['JEE Main'],
      truncated: false,
    },
  });
  mocks.publishPlatformTest.mockReset().mockResolvedValue({ ok: true, message: 'Test publish ho gaya!' });
});
afterEach(cleanup);

describe('Admin official test composer actions', () => {
  it('loads real bank rows and lets admins review and remove a selected question', async () => {
    await openPanel();
    expect(mocks.listPlatformQuestions).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 25, offset: 0, withCount: true, mineOf: 'admin-1' }),
      profile,
    );

    fireEvent.click(screen.getByRole('button', { name: /What is two plus two/ }));
    fireEvent.click(screen.getByRole('button', { name: /1 selected/ }));
    expect(screen.getByRole('button', { name: 'Remove question 1 from the test' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove question 1 from the test' }));
    expect(screen.getByRole('button', { name: /0 selected/ })).toBeTruthy();
  });

  it('blocks publication until a title and at least one real bank question are selected', async () => {
    await openPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Publish karein' }));
    expect(screen.getByText('Test ka title do.')).toBeTruthy();
    expect(mocks.publishPlatformTest).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText(/Test title/), { target: { value: 'Verified mock paper' } });
    fireEvent.click(screen.getByRole('button', { name: 'Publish karein' }));
    expect(screen.getByText('Bank se kam se kam 1 question chuno.')).toBeTruthy();
    expect(mocks.publishPlatformTest).not.toHaveBeenCalled();
  });

  it('publishes the selected question with the chosen paper metadata and marking scheme', async () => {
    await openPanel();
    fireEvent.change(screen.getByPlaceholderText(/Test title/), { target: { value: 'Verified mock paper' } });
    fireEvent.click(screen.getByRole('button', { name: /What is two plus two/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish karein' }));

    await waitFor(() => expect(mocks.publishPlatformTest).toHaveBeenCalledWith({
      title: 'Verified mock paper',
      targetExam: 'JEE Main',
      testType: 'Full Mock',
      subject: 'All',
      durationMinutes: 180,
      difficulty: 'Moderate',
      marksPerQuestion: 4,
      negativeMarks: 1,
      questionIds: ['question-1'],
    }, profile));
    expect(await screen.findByText('Test publish ho gaya!')).toBeTruthy();
    expect(screen.getByPlaceholderText(/Test title/)).toHaveProperty('value', '');
  });

  it('keeps withdrawn questions selected for review and requires an explicit partial-publish choice', async () => {
    mocks.publishPlatformTest.mockResolvedValueOnce({ ok: false, code: 'QUESTIONS_MISSING', message: 'One selected question was withdrawn.' });
    await openPanel();
    fireEvent.change(screen.getByPlaceholderText(/Test title/), { target: { value: 'Verified mock paper' } });
    fireEvent.click(screen.getByRole('button', { name: /What is two plus two/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish karein' }));

    expect(await screen.findByText(/One selected question was withdrawn/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /1 selected/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Jo bache hain unse publish karein' }));

    await waitFor(() => expect(mocks.publishPlatformTest).toHaveBeenLastCalledWith({
      allowPartial: true,
      title: 'Verified mock paper',
      targetExam: 'JEE Main',
      testType: 'Full Mock',
      subject: 'All',
      durationMinutes: 180,
      difficulty: 'Moderate',
      marksPerQuestion: 4,
      negativeMarks: 1,
      questionIds: ['question-1'],
    }, profile));
  });
});
