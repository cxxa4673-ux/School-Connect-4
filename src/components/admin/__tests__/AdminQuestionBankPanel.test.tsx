/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';

const mockCurrentUser = {
  id: 'admin-1',
  email: 'admin@schoolconnect.com',
  name: 'Admin User',
  role: 'admin',
};

const mockQuestion = {
  id: 'q_test_1',
  questionText: 'Valency of sodium:',
  options: ['1', '2', '3', '0'],
  correctOptionIndex: 0,
  examType: 'NEET UG',
  subject: 'Chemistry',
  chapter: 'Classification of Elements and Periodicity in Properties',
  topic: 'Valency Trends',
  year: 2026,
  difficulty: 'Medium',
  explanation: 'Losing single 3s electron gives Na+ with stable neon configuration.',
  authorId: 'admin-1',
  createdAt: '2026-09-20T10:00:00.000Z',
  questionType: 'mcq',
};

const mockListPlatformQuestions = vi.fn();
const mockUpdatePlatformQuestion = vi.fn();
const mockWithdrawPlatformQuestion = vi.fn();
const mockUploadPlatformQuestions = vi.fn();
const mockPurgeQuestionBank = vi.fn();

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: mockCurrentUser,
  }),
}));

vi.mock('../../../services/platformContentService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/platformContentService')>();
  return {
    ...actual,
    listPlatformQuestions: (...args: any[]) => mockListPlatformQuestions(...args),
    updatePlatformQuestion: (...args: any[]) => mockUpdatePlatformQuestion(...args),
    withdrawPlatformQuestion: (...args: any[]) => mockWithdrawPlatformQuestion(...args),
    uploadPlatformQuestions: (...args: any[]) => mockUploadPlatformQuestions(...args),
    purgeQuestionBank: (...args: any[]) => mockPurgeQuestionBank(...args),
  };
});

describe('AdminQuestionBankPanel Edit functionality', () => {
  beforeEach(() => {
    mockListPlatformQuestions.mockResolvedValue({
      ok: true,
      data: {
        total: 1,
        questions: [mockQuestion],
      },
    });
    mockUpdatePlatformQuestion.mockResolvedValue({
      ok: true,
      message: 'Question update ho gaya.',
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders question and opens full edit form with all fields populated', async () => {
    render(<AdminQuestionBankPanel />);

    const item = await screen.findByText(/Valency of sodium:/);
    expect(item).toBeDefined();

    // Click the Edit button
    const editBtn = screen.getByTitle('Edit');
    fireEvent.click(editBtn);

    // Verify all fields are present and pre-filled with question data
    const questionInput = screen.getByPlaceholderText('Question ka text…') as HTMLTextAreaElement;
    expect(questionInput.value).toBe('Valency of sodium:');

    const optA = screen.getByPlaceholderText('Option A') as HTMLInputElement;
    const optB = screen.getByPlaceholderText('Option B') as HTMLInputElement;
    const optC = screen.getByPlaceholderText('Option C') as HTMLInputElement;
    const optD = screen.getByPlaceholderText('Option D') as HTMLInputElement;
    expect(optA.value).toBe('1');
    expect(optB.value).toBe('2');
    expect(optC.value).toBe('3');
    expect(optD.value).toBe('0');

    const subjectInputs = screen.getAllByPlaceholderText('Subject');
    expect((subjectInputs[subjectInputs.length - 1] as HTMLInputElement).value).toBe('Chemistry');

    const chapterInputs = screen.getAllByPlaceholderText('Chapter *');
    expect((chapterInputs[chapterInputs.length - 1] as HTMLInputElement).value).toBe('Classification of Elements and Periodicity in Properties');

    const topicInputs = screen.getAllByPlaceholderText('Topic');
    expect((topicInputs[topicInputs.length - 1] as HTMLInputElement).value).toBe('Valency Trends');

    const yearInputs = screen.getAllByPlaceholderText('Year (jaise 2023)');
    expect((yearInputs[yearInputs.length - 1] as HTMLInputElement).value).toBe('2026');

    const explanationInput = screen.getByPlaceholderText('Solution / explanation (students ko yahi dikhega)') as HTMLTextAreaElement;
    expect(explanationInput.value).toBe('Losing single 3s electron gives Na+ with stable neon configuration.');

    // Save changes button exists
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDefined();
  });

  it('updates options, correct answer, and metadata when saving edit', async () => {
    render(<AdminQuestionBankPanel />);

    const item = await screen.findByText(/Valency of sodium:/);
    expect(item).toBeDefined();

    // Click edit
    fireEvent.click(screen.getByTitle('Edit'));

    // The edit form has the input fields (filter bar also has subject/chapter/topic/year)
    const chapterInputs = screen.getAllByPlaceholderText('Chapter *');
    fireEvent.change(chapterInputs[chapterInputs.length - 1], { target: { value: 'Periodic Classification' } });

    const topicInputs = screen.getAllByPlaceholderText('Topic');
    fireEvent.change(topicInputs[topicInputs.length - 1], { target: { value: 'Valency & Oxidation' } });

    // Click 'B' option circle to mark Option B as correct answer
    const optionBBtns = screen.getAllByTitle('Sahi option chuno');
    const btnB = optionBBtns.find((btn) => btn.textContent === 'B');
    if (btnB) fireEvent.click(btnB);

    // Click Save changes button
    const saveBtn = screen.getByRole('button', { name: 'Save changes' });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockUpdatePlatformQuestion).toHaveBeenCalledWith(
        'q_test_1',
        expect.objectContaining({
          questionText: 'Valency of sodium:',
          options: ['1', '2', '3', '0'],
          correctOptionIndex: 1,
          chapter: 'Periodic Classification',
          topic: 'Valency & Oxidation',
          subject: 'Chemistry',
          examType: 'NEET UG',
        }),
        expect.any(Object)
      );
    });
  });

  it('closes edit mode on Cancel without saving', async () => {
    render(<AdminQuestionBankPanel />);

    const item = await screen.findByText(/Valency of sodium:/);
    expect(item).toBeDefined();

    fireEvent.click(screen.getByTitle('Edit'));
    expect(screen.getByPlaceholderText('Question ka text…')).toBeDefined();

    // Click Cancel button
    const cancelBtns = screen.getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(cancelBtns[0]);

    await waitFor(() => {
      expect(screen.queryByPlaceholderText('Question ka text…')).toBeNull();
      expect(mockUpdatePlatformQuestion).not.toHaveBeenCalled();
    });
  });
});
