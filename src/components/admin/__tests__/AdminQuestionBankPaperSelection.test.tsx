// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';
import { listPlatformQuestions } from '../../../services/platformContentService';

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'owner', email: 'owner@example.com', role: 'admin' },
  }),
}));

vi.mock('../../../services/platformContentService', () => ({
  listPlatformQuestions: vi.fn(),
  updatePlatformQuestion: vi.fn(),
  uploadPlatformQuestions: vi.fn(),
  withdrawPlatformQuestion: vi.fn(),
  parseBulkImport: vi.fn(),
  purgeQuestionBank: vi.fn(),
}));

// The paper catalog is rendered for real in this test. Keep its optional
// database refresh deterministic so we verify the exact interaction a new
// admin takes: choose a catalog paper → inspect the form fields it prefills.
vi.mock('../../../services/neetPyqCatalogService', () => ({
  fetchNeetPaperReferences: vi.fn().mockResolvedValue(null),
}));

describe('admin NEET paper catalog → question form', () => {
  it('visibly pre-fills the exam, year and exact sitting while leaving the verified question fields empty', async () => {
    vi.mocked(listPlatformQuestions).mockResolvedValue({
      ok: true,
      data: { questions: [], total: 0 },
    });

    render(<AdminQuestionBankPanel />);
    // Wait for the initial async bank read to finish before starting the
    // catalog interaction; this is the same settled state an admin sees.
    await screen.findByText('Is filter mein abhi questions nahi hain.');

    fireEvent.click(screen.getByRole('button', { name: 'Paper list dekhein' }));
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Is paper ke liye Q add karein' })[0],
    );
    // The selection changes filters too, which starts a second async bank read.
    // Let that harmless refresh settle before this user-flow assertion ends.
    await act(async () => {
      await Promise.resolve();
    });

    const selectedPaperNotice = screen.getByRole('status');
    expect(selectedPaperNotice.textContent).toContain('Paper tag auto-filled');
    expect(selectedPaperNotice.textContent).toContain('2013-05-05 | NEET-UG | Main');
    expect((screen.getByRole('combobox', { name: 'Question exam' }) as HTMLSelectElement).value).toBe(
      'NEET UG',
    );
    expect((screen.getByRole('combobox', { name: 'Question year' }) as HTMLSelectElement).value).toBe(
      '2013',
    );
    expect(
      (screen.getByRole('textbox', {
        name: 'Question paper or sitting',
      }) as HTMLInputElement).value,
    ).toBe('2013-05-05 | NEET-UG | Main');

    // The catalog only stores paper metadata. It must never invent a question,
    // options, answer key or solution from that reference row.
    expect((screen.getByPlaceholderText('Question ka text…') as HTMLTextAreaElement).value).toBe('');
    expect((screen.getByLabelText('Edit option A') as HTMLInputElement).value).toBe('');
  });
});
