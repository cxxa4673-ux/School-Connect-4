// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';
import { listPlatformQuestions, updatePlatformQuestion } from '../../../services/platformContentService';

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'owner', email: 'owner@example.com', role: 'admin' } }),
}));
vi.mock('../AdminNeetPaperCatalog', () => ({
  AdminNeetPaperCatalog: () => <div>NEET paper metadata catalog</div>,
  neetPaperReferences: [{ shiftOrSet: '2015-07-25 | AIPMT | Re-test' }],
}));
vi.mock('../../../services/platformContentService', () => ({
  listPlatformQuestions: vi.fn(), updatePlatformQuestion: vi.fn(), uploadPlatformQuestions: vi.fn(),
  withdrawPlatformQuestion: vi.fn(), parseBulkImport: vi.fn(), purgeQuestionBank: vi.fn(),
}));

const row = {
  id: 'q1', examType: 'NEET UG', subject: 'Biology', chapter: 'Cell', topic: 'Cytology',
  year: 2015, shiftOrSet: '2015-07-25 | AIPMT | Re-test', difficulty: 'Medium',
  questionText: 'Verified question text', questionType: 'mcq',
  options: ['option one', 'option two', 'option three', 'option four'],
  correctOptionIndex: 1, explanation: 'Verified multi-step explanation', authorId: 'owner',
};

describe('admin question answer and solution editor', () => {
  it('displays the keyed answer and saves a corrected option, chapter/topic and detailed explanation', async () => {
    vi.mocked(listPlatformQuestions).mockResolvedValue({ ok: true, data: { questions: [row], total: 1 } });
    vi.mocked(updatePlatformQuestion).mockResolvedValue({ ok: true });
    render(<AdminQuestionBankPanel />);
    expect(await screen.findByText('Verified question text')).toBeTruthy();
    expect(screen.getByText(/✓ B: option two/)).toBeTruthy();
    expect(screen.getByText('Detailed solution added')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Edit'));
    fireEvent.click(screen.getByRole('button', { name: 'Set correct answer C' }));
    fireEvent.change(screen.getByLabelText('Edit option C'), { target: { value: 'corrected option text' } });
    fireEvent.change(screen.getByLabelText('Edit topic'), { target: { value: 'Cell cycle' } });
    fireEvent.change(screen.getByLabelText('Edit detailed explanation'), { target: { value: 'Step 1: verified principle. Step 2: apply it. The other options are wrong.' } });
    expect(screen.getByText('Correct answer: C — corrected option text')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(updatePlatformQuestion).toHaveBeenCalledWith('q1', expect.objectContaining({
      correctOptionIndex: 2, topic: 'Cell cycle', year: 2015,
      explanation: 'Step 1: verified principle. Step 2: apply it. The other options are wrong.',
      options: ['option one', 'option two', 'corrected option text', 'option four'],
    }), expect.objectContaining({ id: 'owner' })));
  });

  it('does not disguise a failed bank read as a genuine 0-question bank', async () => {
    vi.mocked(listPlatformQuestions).mockResolvedValueOnce({ ok: false, code: 'DB_ERROR', message: 'Bank load nahi hua: permission denied' });
    render(<AdminQuestionBankPanel />);
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('Actual question count unknown'));
    expect(screen.getByText(/unknown \(read failed\)/)).toBeTruthy();
    expect(screen.queryByText('Is filter mein abhi questions nahi hain.')).toBeNull();
    expect(screen.queryByText(/Abhi bank khali hai/)).toBeNull();
    vi.mocked(listPlatformQuestions).mockResolvedValue({ ok: true, data: { questions: [], total: 0 } });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh question bank' }));
    await waitFor(() => expect(screen.getByText('Is filter mein abhi questions nahi hain.')).toBeTruthy());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('locates older questions using server pagination and the exact NEET sitting label', async () => {
    vi.mocked(listPlatformQuestions).mockResolvedValue({ ok: true, data: { questions: [row], total: 201 } });
    render(<AdminQuestionBankPanel />);
    await screen.findByText('Verified question text');
    fireEvent.click(screen.getByRole('button', { name: 'Next 100' }));
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalledWith(expect.objectContaining({ offset: 100 }), expect.anything()));
    fireEvent.change(screen.getByLabelText('Filter bank by exam'), { target: { value: 'NEET UG' } });
    fireEvent.change(screen.getByLabelText('Filter bank by NEET paper'), { target: { value: row.shiftOrSet } });
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalledWith(expect.objectContaining({
      exam: 'NEET UG', paper: row.shiftOrSet, offset: 0,
    }), expect.anything()));
  });

  it('blocks clearing a dated paper solution before sending it to the server', async () => {
    vi.mocked(listPlatformQuestions).mockResolvedValue({ ok: true, data: { questions: [row], total: 1 } });
    vi.mocked(updatePlatformQuestion).mockClear();
    render(<AdminQuestionBankPanel />);
    await screen.findByText('Verified question text');
    fireEvent.click(screen.getByTitle('Edit'));
    fireEvent.change(screen.getByLabelText('Edit detailed explanation'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(updatePlatformQuestion).not.toHaveBeenCalled();
    expect(screen.getByText(/verified detailed explanation zaroori hai/)).toBeTruthy();
  });
});
