/**
 * @vitest-environment jsdom
 */
/**
 * The Admin Console's bank filters, rendered for real.
 *
 * The complaint: "jaise question upload karne ke options fixed hain, waise hi
 * filter bhi hona chahiye" — 📚 Question Bank and 🧪 Test Composer asked the
 * admin to TYPE subject / chapter / topic / year. A value had to be spelled
 * exactly as the row was tagged, nothing on screen said what those values
 * were, and a near-miss returned an empty bank.
 *
 * Pinned here, on both screens:
 *   - six dropdowns, in upload order: Exam → Difficulty → Subject → Chapter →
 *     Topic → Year (no free-text filter boxes left);
 *   - their options come from the bank's own taxonomy, with row counts;
 *   - choosing one narrows the next and is sent to the server as a filter;
 *   - the Test Composer's picker heading shares ONE row with its chips and
 *     bulk actions instead of eating a line of its own.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listPlatformQuestions = vi.fn();
const fetchQuestionFacets = vi.fn();

vi.mock('../../../services/platformContentService', () => ({
  listPlatformQuestions: (...args: unknown[]) => listPlatformQuestions(...(args as [])),
  fetchQuestionFacets: (...args: unknown[]) => fetchQuestionFacets(...(args as [])),
  uploadPlatformQuestions: vi.fn(async () => ({ ok: true })),
  updatePlatformQuestion: vi.fn(async () => ({ ok: true })),
  withdrawPlatformQuestion: vi.fn(async () => ({ ok: true })),
  purgeQuestionBank: vi.fn(async () => ({ ok: true })),
  publishPlatformTest: vi.fn(async () => ({ ok: true })),
  parseBulkImport: vi.fn(() => ({ items: [], errors: [] })),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'admin-1', email: 'owner@example.com', role: 'student' } }),
}));

import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';
import { AdminTestComposerPanel } from '../AdminTestComposerPanel';

const COMBOS = [
  { exam: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium', n: 4 },
  { exam: 'NEET UG', subject: 'Chemistry', chapter: 'Periodicity', topic: 'Valency', year: 2026, difficulty: 'Medium', n: 2 },
  { exam: 'JEE Main', subject: 'Physics', chapter: 'Units and Measurements', topic: 'Screw Gauge', year: 2025, difficulty: 'Easy', n: 9 },
];

const QUESTION = {
  id: 'q1', examType: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life',
  topic: 'Cell Wall', year: 2026, difficulty: 'Medium', questionText: 'Plant cell wall is mainly made of:',
  questionType: 'mcq', options: ['Cellulose', 'Chitin'], correctOptionIndex: 0, authorId: 'admin-1',
};

beforeEach(() => {
  listPlatformQuestions.mockReset();
  fetchQuestionFacets.mockReset();
  listPlatformQuestions.mockResolvedValue({ ok: true, data: { total: 15, questions: [QUESTION] } });
  fetchQuestionFacets.mockResolvedValue({ ok: true, data: { combos: COMBOS, scanned: 15, truncated: false } });
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    });
  }
});

const FILTER_LABELS = ['Exam filter', 'Difficulty filter', 'Subject filter', 'Chapter filter', 'Topic filter', 'Year filter'];

const optionTexts = (select: HTMLElement) =>
  within(select).getAllByRole('option').map((o) => o.textContent);

describe.each([
  ['Question Bank', AdminQuestionBankPanel],
  ['Test Composer', AdminTestComposerPanel],
])('%s filter bar', (_name, Panel) => {
  it('offers six dropdowns in upload order instead of free-text boxes', async () => {
    render(<Panel />);
    await waitFor(() => expect(fetchQuestionFacets).toHaveBeenCalled());

    const selects = await Promise.all(FILTER_LABELS.map((label) => screen.findByLabelText(label)));
    selects.forEach((el) => expect(el.tagName).toBe('SELECT'));

    // Reading order on screen must be exam → difficulty → subject → chapter → topic → year.
    const order = Array.from(document.querySelectorAll('select[aria-label$="filter"]')).map((el) =>
      el.getAttribute('aria-label')
    );
    expect(order).toEqual(FILTER_LABELS);

    // The old free-text filter boxes are gone.
    expect(screen.queryByPlaceholderText('Subject')).toBeNull();
    expect(screen.queryByPlaceholderText('Chapter')).toBeNull();
    expect(screen.queryByPlaceholderText('Topic')).toBeNull();
    expect(screen.queryByPlaceholderText('Year')).toBeNull();
  });

  it('keeps All and My Uploads visible as two explicit ownership choices', async () => {
    render(<Panel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());

    const all = screen.getByRole('button', { name: 'All (15)' });
    const mine = screen.getByRole('button', { name: 'My Uploads (0)' });
    expect(all.getAttribute('aria-pressed')).toBe('true');
    expect(mine.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(mine);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: 'admin-1' }), expect.anything(),
    ));
    expect(screen.getByRole('button', { name: /My Uploads/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('fills the dropdowns from the bank, with row counts', async () => {
    render(<Panel />);

    const subject = await screen.findByLabelText('Subject filter');
    await waitFor(() => expect(optionTexts(subject)).toContain('Biology (4)'));
    expect(optionTexts(subject)).toEqual(['Sab subjects', 'Biology (4)', 'Chemistry (2)', 'Physics (9)']);
    expect(optionTexts(await screen.findByLabelText('Year filter'))).toEqual(['Sab years', '2026 (6)', '2025 (9)']);
  });

  it('narrows the next dropdown and sends the choice to the server', async () => {
    render(<Panel />);
    const exam = await screen.findByLabelText('Exam filter');
    await waitFor(() => expect(optionTexts(exam)).toContain('NEET UG (6)'));

    fireEvent.change(exam, { target: { value: 'NEET UG' } });

    const subject = await screen.findByLabelText('Subject filter');
    await waitFor(() => expect(optionTexts(subject)).toEqual(['Sab subjects', 'Biology (4)', 'Chemistry (2)']));

    fireEvent.change(subject, { target: { value: 'Biology' } });

    await waitFor(() =>
      expect(listPlatformQuestions).toHaveBeenCalledWith(
        expect.objectContaining({ exam: 'NEET UG', subject: 'Biology' }),
        expect.anything()
      )
    );
    // Chapter is now scoped to that subject.
    expect(optionTexts(await screen.findByLabelText('Chapter filter'))).toEqual(['Sab chapters', 'Cell: The Unit of Life (4)']);
  });

  it('drops a now-impossible lower choice when the exam changes', async () => {
    render(<Panel />);
    const exam = await screen.findByLabelText('Exam filter');
    await waitFor(() => expect(optionTexts(exam)).toContain('NEET UG (6)'));

    fireEvent.change(exam, { target: { value: 'NEET UG' } });
    fireEvent.change(await screen.findByLabelText('Subject filter'), { target: { value: 'Biology' } });
    await waitFor(() => expect((screen.getByLabelText('Subject filter') as HTMLSelectElement).value).toBe('Biology'));

    fireEvent.change(exam, { target: { value: 'JEE Main' } });

    // Biology does not exist under JEE Main — cleared, and the exam survives.
    await waitFor(() => expect((screen.getByLabelText('Subject filter') as HTMLSelectElement).value).toBe(''));
    expect((screen.getByLabelText('Exam filter') as HTMLSelectElement).value).toBe('JEE Main');
    expect(optionTexts(screen.getByLabelText('Subject filter'))).toEqual(['Sab subjects', 'Physics (9)']);
  });

  it('keeps the dropdowns usable when the facets endpoint is missing', async () => {
    fetchQuestionFacets.mockResolvedValue({ ok: false, code: 'FAILED' });
    render(<Panel />);

    // Falls back to the tags of the rows already on screen.
    const subject = await screen.findByLabelText('Subject filter');
    await waitFor(() => expect(optionTexts(subject)).toEqual(['Sab subjects', 'Biology (1)']));
  });
});

describe('Test Composer picker header', () => {
  it('keeps the heading, its counts and the bulk actions on one strip', async () => {
    render(<AdminTestComposerPanel />);

    const heading = await screen.findByText('Bank se questions chuno');
    const strip = heading.closest('div')!;
    // The count that used to be baked into a long heading is now a chip beside it.
    expect(within(strip).getByText('0 selected')).toBeTruthy();
    expect(within(strip).getByText('1 visible')).toBeTruthy();
    expect(within(strip).getByText('Add visible')).toBeTruthy();
    expect(screen.queryByText(/Bank se questions add karo \(/)).toBeNull();
  });
});
