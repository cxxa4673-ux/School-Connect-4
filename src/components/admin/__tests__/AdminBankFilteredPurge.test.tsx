/**
 * @vitest-environment jsdom
 */
/**
 * 📚 Question Bank — the two ways the panel and the rest of the screen used to
 * disagree about what "the bank" is.
 *
 *   1. The Exam filter listed only the exams somebody had already banked, while
 *      the "Question banks" installer panel two rows above listed three exams
 *      straight from the shipped bundles. Same screen, two answers to "which
 *      exams are there?" — so the filter now offers the shipped exams too, and
 *      picking one that is not installed points at the install button instead of
 *      showing an unexplained empty bank.
 *
 *   2. Purge ignored the filters and only knew "mine" or "everyone's". Deleting
 *      one exam/chapter meant clicking the row-level withdraw button a few
 *      hundred times. Purge now carries the SAME filters the list is showing,
 *      says which set it will destroy, and re-arms (typed phrase cleared) if the
 *      filters move under an open panel.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QUESTION_BANK_CHANGED_EVENT } from '../../../services/questionBankService';

const listPlatformQuestions = vi.fn();
const fetchQuestionFacets = vi.fn();
const purgeQuestionBank = vi.fn();

vi.mock('../../../services/platformContentService', () => ({
  listPlatformQuestions: (...args: unknown[]) => listPlatformQuestions(...(args as [])),
  fetchQuestionFacets: (...args: unknown[]) => fetchQuestionFacets(...(args as [])),
  purgeQuestionBank: (...args: unknown[]) => purgeQuestionBank(...(args as [])),
  uploadPlatformQuestions: vi.fn(async () => ({ ok: true })),
  updatePlatformQuestion: vi.fn(async () => ({ ok: true })),
  withdrawPlatformQuestion: vi.fn(async () => ({ ok: true })),
  publishPlatformTest: vi.fn(async () => ({ ok: true })),
  parseBulkImport: vi.fn(() => ({ items: [], errors: [], duplicates: 0 })),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'admin-1', email: 'owner@example.com', role: 'student' } }),
}));

import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';

const QUESTION = {
  id: 'q1',
  examType: 'NEET UG',
  subject: 'Biology',
  chapter: 'Cell: The Unit of Life',
  topic: 'Cell Wall',
  year: 2026,
  difficulty: 'Medium',
  questionText: 'Question q1 — plant cell wall is mainly made of:',
  questionType: 'mcq',
  options: ['Cellulose', 'Chitin', 'Protein', 'Lipid'],
  correctOptionIndex: 0,
  explanation: 'Cellulose.',
  authorId: 'admin-1',
};

/** The bank as the server sees it: JEE Main + NEET UG rows, nothing for WBJEE. */
const COMBOS = [
  { exam: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium', n: 12 },
  { exam: 'JEE Main', subject: 'Physics', chapter: 'Kinematics', topic: 'Projectile', year: 2025, difficulty: 'Easy', n: 40 },
];
/** …while the platform ships three exams' worth of banks (installer panel). */
const PLATFORM_EXAMS = ['JEE Main', 'NEET UG', 'WBJEE'];

beforeEach(() => {
  listPlatformQuestions.mockReset();
  fetchQuestionFacets.mockReset();
  purgeQuestionBank.mockReset();
  listPlatformQuestions.mockResolvedValue({
    ok: true,
    data: { total: 52, mineTotal: 12, questions: [QUESTION] },
  });
  fetchQuestionFacets.mockResolvedValue({
    ok: true,
    data: { combos: COMBOS, scanned: 52, truncated: false, platformExams: PLATFORM_EXAMS },
  });
  purgeQuestionBank.mockResolvedValue({ ok: true, data: { deleted: 12, scope: 'mine' } });
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    });
  }
});

const optionTexts = (select: HTMLElement) =>
  within(select).getAllByRole('option').map((o) => o.textContent);

const openPurge = async () => {
  render(<AdminQuestionBankPanel />);
  await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
  fireEvent.click(await screen.findByText(/Purge/));
};

describe('Exam filter ↔ Question banks panel', () => {
  it('lists the exams the platform ships, installed or not', async () => {
    render(<AdminQuestionBankPanel />);
    const exam = await screen.findByLabelText('Exam filter');

    await waitFor(() => expect(optionTexts(exam)).toContain('WBJEE (0)'));
    expect(optionTexts(exam)).toEqual(['Sab exams', 'JEE Main (40)', 'NEET UG (12)', 'WBJEE (0)']);
  });

  it('re-reads the bank when the installer above it finishes a bank', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(fetchQuestionFacets).toHaveBeenCalled());

    listPlatformQuestions.mockClear();
    fetchQuestionFacets.mockClear();
    act(() => { window.dispatchEvent(new Event(QUESTION_BANK_CHANGED_EVENT)); });

    // Both halves move: the rows (list) and the taxonomy (exam counts).
    await waitFor(() => expect(fetchQuestionFacets).toHaveBeenCalled());
    expect(listPlatformQuestions).toHaveBeenCalled();
  });

  it('explains a shipped-but-not-installed exam instead of showing a silent empty bank', async () => {
    // Picking WBJEE asks the server for WBJEE rows — and there are none yet.
    listPlatformQuestions
      .mockResolvedValueOnce({ ok: true, data: { total: 52, mineTotal: 12, questions: [QUESTION] } })
      .mockResolvedValue({ ok: true, data: { total: 0, mineTotal: 0, questions: [] } });

    render(<AdminQuestionBankPanel />);
    const exam = await screen.findByLabelText('Exam filter');
    await waitFor(() => expect(optionTexts(exam)).toContain('WBJEE (0)'));
    fireEvent.change(exam, { target: { value: 'WBJEE' } });

    // The bar says "0 dikh raha hai kyunki bank install nahi hua"…
    await waitFor(() => expect(screen.getByText(/install nahi hue — isliye 0 dikh raha hai/)).toBeTruthy());
    // …and the empty state repeats the fix, not just the emptiness.
    expect(await screen.findByText(/ka bank platform ke saath ship hota hai, lekin abhi install nahi hua/)).toBeTruthy();
    expect(screen.getByText('"Question banks"')).toBeTruthy();
  });
});

describe('Purge follows the live filters', () => {
  it('travels with no filter fields at all when the bank is unfiltered', async () => {
    await openPurge();

    fireEvent.change(screen.getByLabelText('Type PURGE to confirm'), { target: { value: 'PURGE' } });
    fireEvent.click(screen.getByText('Delete karein'));

    await waitFor(() => expect(purgeQuestionBank).toHaveBeenCalled());
    const opts = purgeQuestionBank.mock.calls[0][0] as { scope: string; confirm: string; filters: Record<string, unknown> };
    expect(opts).toMatchObject({ scope: 'mine', confirm: 'PURGE' });
    expect(Object.values(opts.filters).filter(Boolean)).toEqual([]);
  });

  it('sends the filtered set, not the whole bank', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());

    // Narrow to one exam + subject — the same request the list itself sends.
    fireEvent.change(screen.getByLabelText('Exam filter'), { target: { value: 'NEET UG' } });
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalledWith(
      expect.objectContaining({ exam: 'NEET UG' }), expect.anything(),
    ));
    fireEvent.change(await screen.findByLabelText('Subject filter'), { target: { value: 'Biology' } });
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalledWith(
      expect.objectContaining({ exam: 'NEET UG', subject: 'Biology' }), expect.anything(),
    ));

    fireEvent.click(await screen.findByText(/Purge/));
    fireEvent.change(screen.getByLabelText('Type PURGE to confirm'), { target: { value: 'PURGE' } });
    fireEvent.click(screen.getByText('Delete karein'));

    await waitFor(() => expect(purgeQuestionBank).toHaveBeenCalled());
    expect(purgeQuestionBank.mock.calls[0][0]).toMatchObject({
      scope: 'mine',
      confirm: 'PURGE',
      filters: expect.objectContaining({ exam: 'NEET UG', subject: 'Biology' }),
    });
  });

  it('spells out exactly what it will destroy, and can drop the filters', async () => {
    await openPurge();
    fireEvent.change(screen.getByLabelText('Exam filter'), { target: { value: 'NEET UG' } });

    const target = await screen.findByTestId('purge-target');
    expect(within(target).getByText('Exam: NEET UG')).toBeTruthy();
    // The scope chips count the FILTERED set (12 mine / 52 total), not the bank's
    // unfiltered numbers — a wrong number next to a delete button is worse than
    // no number.
    expect(screen.getByRole('button', { name: '1 · Mere uploads (12)' })).toBeTruthy();

    fireEvent.click(within(target).getByText('Filters hatao'));
    await waitFor(() => expect((screen.getByLabelText('Exam filter') as HTMLSelectElement).value).toBe(''));
    expect(within(await screen.findByTestId('purge-target')).getByText(/Koi filter nahi/)).toBeTruthy();
  });

  it('re-arms the typed phrase when the filters move under an open panel', async () => {
    await openPurge();
    const phrase = screen.getByLabelText('Type PURGE to confirm') as HTMLInputElement;
    fireEvent.change(phrase, { target: { value: 'PURGE' } });
    expect(phrase.value).toBe('PURGE');
    expect((screen.getByText('Delete karein') as HTMLButtonElement).disabled).toBe(false);

    // A phrase typed for one set of rows must not unlock a different one.
    fireEvent.change(screen.getByLabelText('Subject filter'), { target: { value: 'Biology' } });
    await waitFor(() => expect((screen.getByLabelText('Type PURGE to confirm') as HTMLInputElement).value).toBe(''));
    expect((screen.getByText('Delete karein') as HTMLButtonElement).disabled).toBe(true);
  });

  it('explains why option 1 is zero when the rows came from an installed platform bank', async () => {
    listPlatformQuestions.mockResolvedValue({
      ok: true,
      data: { total: 52, mineTotal: 0, questions: [{ ...QUESTION, authorId: '' }] },
    });
    await openPurge();

    expect(screen.getByRole('button', { name: '1 · Mere uploads (0)' })).toBeTruthy();
    expect(screen.getByText(/Installed platform bank option 2 me aata hai/)).toBeTruthy();
    expect(screen.getByText('PLATFORM BANK')).toBeTruthy();
  });

  it('locks the platform-wide scope while the filter bar is on My Uploads', async () => {
    await openPurge();
    fireEvent.click(screen.getByRole('button', { name: 'My Uploads (12)' }));

    const allChip = await screen.findByRole('button', { name: '2 · Poora bank (52)' });
    await waitFor(() => expect((allChip as HTMLButtonElement).disabled).toBe(true));
    expect(screen.getByText(/sirf aapke Single Add\/Bulk Import questions delete ho sakte hain/)).toBeTruthy();
  });
});
