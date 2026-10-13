/**
 * @vitest-environment jsdom
 */
/**
 * Admin Console — the destructive and the lossy paths.
 *
 * Four separate complaints, all about the console doing something the admin
 * could neither see nor undo:
 *   - "Purge All" hard-deleted the WHOLE platform bank (other admins' rows
 *     included) behind one browser confirm();
 *   - the edit drawer only exposed question text + explanation, so a row
 *     imported under the wrong exam/subject/chapter/year was stuck there;
 *   - questions picked in the Test Composer disappeared from view the moment
 *     you changed page or filter, so a 90-question paper was unreviewable;
 *   - every bank load fired two near-identical requests to fill one badge.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listPlatformQuestions = vi.fn();
const fetchQuestionFacets = vi.fn();
const purgeQuestionBank = vi.fn();
const updatePlatformQuestion = vi.fn();
const publishPlatformTest = vi.fn();
const withdrawPlatformQuestion = vi.fn();

vi.mock('../../../services/platformContentService', () => ({
  listPlatformQuestions: (...args: unknown[]) => listPlatformQuestions(...(args as [])),
  fetchQuestionFacets: (...args: unknown[]) => fetchQuestionFacets(...(args as [])),
  purgeQuestionBank: (...args: unknown[]) => purgeQuestionBank(...(args as [])),
  updatePlatformQuestion: (...args: unknown[]) => updatePlatformQuestion(...(args as [])),
  publishPlatformTest: (...args: unknown[]) => publishPlatformTest(...(args as [])),
  uploadPlatformQuestions: vi.fn(async () => ({ ok: true })),
  withdrawPlatformQuestion: (...args: unknown[]) => withdrawPlatformQuestion(...(args as [])),
  parseBulkImport: vi.fn(() => ({ items: [], errors: [], duplicates: 0 })),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'admin-1', email: 'owner@example.com', role: 'student' } }),
}));

import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';
import { AdminTestComposerPanel } from '../AdminTestComposerPanel';

const mkQuestion = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  examType: 'NEET UG',
  subject: 'Biology',
  chapter: 'Cell: The Unit of Life',
  topic: 'Cell Wall',
  year: 2026,
  difficulty: 'Medium',
  questionText: `Question ${id} — plant cell wall is mainly made of:`,
  questionType: 'mcq',
  options: ['Cellulose', 'Chitin', 'Protein', 'Lipid'],
  correctOptionIndex: 0,
  explanation: 'Cellulose.',
  authorId: 'admin-1',
  ...over,
});

beforeEach(() => {
  listPlatformQuestions.mockReset();
  fetchQuestionFacets.mockReset();
  purgeQuestionBank.mockReset();
  updatePlatformQuestion.mockReset();
  publishPlatformTest.mockReset();
  withdrawPlatformQuestion.mockReset();
  withdrawPlatformQuestion.mockResolvedValue({ ok: true });
  listPlatformQuestions.mockResolvedValue({
    ok: true,
    data: { total: 40, mineTotal: 3, questions: [mkQuestion('q1')] },
  });
  fetchQuestionFacets.mockResolvedValue({
    ok: true,
    data: {
      combos: [
        { exam: 'NEET UG', subject: 'Biology', chapter: 'Cell: The Unit of Life', topic: 'Cell Wall', year: 2026, difficulty: 'Medium', n: 4 },
        { exam: 'WBJEE', subject: 'Physics', chapter: 'Optics', topic: 'Lenses', year: 2024, difficulty: 'Hard', n: 2 },
      ],
      scanned: 6,
      truncated: false,
    },
  });
  purgeQuestionBank.mockResolvedValue({ ok: true, data: { deleted: 3, scope: 'mine' } });
  updatePlatformQuestion.mockResolvedValue({ ok: true });
  publishPlatformTest.mockResolvedValue({ ok: true, message: 'done' });
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    });
  }
});

describe('one request per bank load', () => {
  it.each([
    ['Question Bank', AdminQuestionBankPanel],
    ['Test Composer', AdminTestComposerPanel],
  ])('%s asks for the list and the "mine" count together', async (_name, Panel) => {
    render(<Panel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    // Settle any follow-up renders before counting.
    await waitFor(() => expect(screen.getAllByLabelText('Exam filter').length).toBe(1));

    expect(listPlatformQuestions).toHaveBeenCalledTimes(1);
    const [opts] = listPlatformQuestions.mock.calls[0];
    expect((opts as any).mineOf).toBe('admin-1');
  });

  it('shows the count the server returned, not a second fetch', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(screen.getByText('40')).toBeTruthy());
    expect(screen.getByText('3')).toBeTruthy();
  });
});

describe('Purge is scoped and typed', () => {
  const openPurge = async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByText(/Purge/));
  };

  it('never fires from a single click', async () => {
    await openPurge();
    expect(purgeQuestionBank).not.toHaveBeenCalled();
    const confirmBtn = screen.getByText('Delete karein') as HTMLButtonElement;
    expect(confirmBtn.disabled).toBe(true);
  });

  it('defaults to the admin\'s own uploads, not the whole platform bank', async () => {
    await openPurge();
    fireEvent.change(screen.getByLabelText('Type PURGE to confirm'), { target: { value: 'PURGE' } });
    fireEvent.click(screen.getByText('Delete karein'));
    await waitFor(() => expect(purgeQuestionBank).toHaveBeenCalled());
    expect(purgeQuestionBank.mock.calls[0][0]).toMatchObject({ scope: 'mine', confirm: 'PURGE' });
  });

  it('demands a longer phrase before wiping everyone\'s questions', async () => {
    await openPurge();
    fireEvent.click(screen.getByText(/Poora bank/));
    // The phrase for the wider blast radius is different on purpose.
    fireEvent.change(screen.getByLabelText('Type PURGE ALL to confirm'), { target: { value: 'PURGE' } });
    expect((screen.getByText('Delete karein') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Type PURGE ALL to confirm'), { target: { value: 'PURGE ALL' } });
    fireEvent.click(screen.getByText('Delete karein'));
    await waitFor(() => expect(purgeQuestionBank).toHaveBeenCalled());
    expect(purgeQuestionBank.mock.calls[0][0]).toMatchObject({ scope: 'all', confirm: 'PURGE ALL' });
  });

  it('stays closed until asked', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    expect(screen.queryByText('Delete karein')).toBeNull();
  });
});

describe('editing a mis-tagged question', () => {
  it('can re-file exam, subject, chapter, topic, year and difficulty', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle(/^Edit/));

    // Every tag the filters run on is present and pre-filled.
    const examSelect = screen.getAllByDisplayValue('NEET UG')[0];
    fireEvent.change(examSelect, { target: { value: 'JEE Main' } });
    fireEvent.change(screen.getByPlaceholderText('Subject *'), { target: { value: 'Physics' } });
    fireEvent.change(screen.getByPlaceholderText('Chapter *'), { target: { value: 'Optics' } });
    fireEvent.change(screen.getByDisplayValue('2026'), { target: { value: '2019' } });

    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updatePlatformQuestion).toHaveBeenCalled());
    const [, patch] = updatePlatformQuestion.mock.calls[0];
    expect(patch).toMatchObject({
      examType: 'JEE Main',
      subject: 'Physics',
      chapter: 'Optics',
      year: 2019,
    });
    // …and the body of the question still rides along.
    expect((patch as any).options).toHaveLength(4);
  });

  it('offers only the canonical difficulty scale', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle(/^Edit/));
    const diff = screen.getAllByDisplayValue('Medium').find((el) => el.tagName === 'SELECT')!;
    expect(within(diff).getAllByRole('option').map((o) => o.textContent)).toEqual(['Easy', 'Medium', 'Hard']);
  });

  it('refuses to save a question stripped of its chapter', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle(/^Edit/));
    fireEvent.change(screen.getByPlaceholderText('Chapter *'), { target: { value: '  ' } });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByText(/zaroori hain/)).toBeTruthy());
    expect(updatePlatformQuestion).not.toHaveBeenCalled();
  });
});

describe('Single Add cannot produce impossible tags', () => {
  it('picks the year from a list instead of accepting "20233"', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Single Add'));

    const yearSelect = screen.getByText('Year (optional)').closest('select')!;
    const years = within(yearSelect).getAllByRole('option').map((o) => (o as HTMLOptionElement).value);
    expect(years).not.toContain('20233');
    expect(years).toContain(String(new Date().getFullYear()));
  });

  it('lists an exam that only exists in the bank', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(fetchQuestionFacets).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Single Add'));
    const examSelect = screen.getAllByDisplayValue('JEE Main').find((el) => el.tagName === 'SELECT')!;
    // WBJEE is in no hardcoded list — it arrived via CSV.
    await waitFor(() =>
      expect(within(examSelect).getAllByRole('option').map((o) => o.textContent)).toContain('WBJEE')
    );
  });
});

describe('Test Composer keeps its selection reviewable', () => {
  it('shows picks made on an earlier page after the list changes', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByText(/Question q1/));
    expect(screen.getByText(/1 selected/)).toBeTruthy();

    // The next page returns completely different rows.
    listPlatformQuestions.mockResolvedValue({
      ok: true,
      data: { total: 40, mineTotal: 3, questions: [mkQuestion('q2')] },
    });
    fireEvent.click(screen.getByText('Next'));
    await waitFor(() => expect(screen.getByText(/Question q2/)).toBeTruthy());
    // q1 is off-list now — but still counted, and still reachable.
    expect(screen.queryByText(/Question q1/)).toBeNull();
    expect(screen.getByText(/1 selected/)).toBeTruthy();

    fireEvent.click(screen.getByText(/1 selected/));
    expect(screen.getByText(/Question q1/)).toBeTruthy();
  });

  it('can drop a question from the review list', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByText(/Question q1/));
    fireEvent.click(screen.getByText(/1 selected/));
    fireEvent.click(screen.getByLabelText('Remove question 1 from the test'));
    expect(screen.getByText(/0 selected/)).toBeTruthy();
  });
});

describe('Test Composer marking scheme', () => {
  it('defaults to the chosen exam\'s real paper and publishes it', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());

    const examSelect = screen.getAllByDisplayValue('JEE Main').find((el) => el.tagName === 'SELECT')!;
    fireEvent.change(examSelect, { target: { value: 'SSC CGL' } });
    await waitFor(() =>
      expect((screen.getByLabelText('Marks per correct answer') as HTMLInputElement).value).toBe('2')
    );
    expect((screen.getByLabelText('Negative marks per wrong answer') as HTMLInputElement).value).toBe('0.5');

    fireEvent.change(screen.getByPlaceholderText(/Test title/), { target: { value: 'SSC Mock 1' } });
    fireEvent.click(await screen.findByText(/Question q1/));
    fireEvent.click(screen.getByText(/Publish karein/));

    await waitFor(() => expect(publishPlatformTest).toHaveBeenCalled());
    expect(publishPlatformTest.mock.calls[0][0]).toMatchObject({
      marksPerQuestion: 2,
      negativeMarks: 0.5,
    });
  });

  it('respects a hand-typed scheme instead of resetting it', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Marks per correct answer'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Negative marks per wrong answer'), { target: { value: '0' } });

    // Changing exam must not stomp on numbers the admin set by hand.
    const examSelect = screen.getAllByDisplayValue('JEE Main').find((el) => el.tagName === 'SELECT')!;
    fireEvent.change(examSelect, { target: { value: 'NEET UG' } });
    expect((screen.getByLabelText('Marks per correct answer') as HTMLInputElement).value).toBe('3');
    expect(screen.getByText(/no negative marking/)).toBeTruthy();
  });

  it('totals the paper with the real marks, not a hardcoded x4', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Marks per correct answer'), { target: { value: '2' } });
    fireEvent.click(await screen.findByText(/Question q1/));
    expect(screen.getByText(/1 chune · 2 marks/)).toBeTruthy();
  });

  it('offers the Test difficulty scale, not the question one', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    const diff = screen.getAllByDisplayValue('Moderate').find((el) => el.tagName === 'SELECT')!;
    expect(within(diff).getAllByRole('option').map((o) => o.textContent)).toEqual(['Easy', 'Moderate', 'Challenging']);
  });
});

describe('withdrawing another admin\'s question', () => {
  const othersQuestion = { ...mkQuestion('q9'), authorId: 'another-admin' };

  beforeEach(() => {
    listPlatformQuestions.mockResolvedValue({
      ok: true,
      data: { total: 1, mineTotal: 0, questions: [othersQuestion] },
    });
  });

  it('labels the row instead of implying it is yours', async () => {
    render(<AdminQuestionBankPanel />);
    expect(await screen.findByText('DUSRE ADMIN KA')).toBeTruthy();
    expect(screen.queryByText('MY UPLOAD')).toBeNull();
  });

  it('warns inside the edit drawer before overwriting it', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle(/^Edit/));
    expect(screen.getByText(/kisi aur admin ka hai/)).toBeTruthy();
  });

  it('sends the cross-admin confirmation when saved', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle(/^Edit/));
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updatePlatformQuestion).toHaveBeenCalled());
    expect(updatePlatformQuestion.mock.calls[0][1]).toMatchObject({ confirmOther: true });
  });

  it('needs a second click before withdrawing it', async () => {
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle('Withdraw'));
    expect(withdrawPlatformQuestion).not.toHaveBeenCalled();
    expect(screen.getByText(/dobara dabayein/)).toBeTruthy();

    fireEvent.click(screen.getByTitle(/Are you sure\?|Pakka/i));
    await waitFor(() => expect(withdrawPlatformQuestion).toHaveBeenCalled());
    expect(withdrawPlatformQuestion.mock.calls[0][1]).toMatchObject({ confirmOther: true });
  });

  it('withdraws your own upload on the first click', async () => {
    listPlatformQuestions.mockResolvedValue({
      ok: true,
      data: { total: 1, mineTotal: 1, questions: [mkQuestion('q1')] },
    });
    render(<AdminQuestionBankPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.click(await screen.findByTitle('Withdraw'));
    await waitFor(() => expect(withdrawPlatformQuestion).toHaveBeenCalled());
    expect(withdrawPlatformQuestion.mock.calls[0][1]).toMatchObject({ confirmOther: false });
  });
});

describe('Test Composer — questions that vanished before publish', () => {
  it('offers a choice instead of shrinking the paper silently', async () => {
    publishPlatformTest.mockResolvedValue({
      ok: false,
      code: 'QUESTIONS_MISSING',
      message: '2 question ab bank me nahi hain (withdraw ya delete ho chuke). 1 bache hain.',
    });
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText(/Test title/), { target: { value: 'Mock 1' } });
    fireEvent.click(await screen.findByText(/Question q1/));
    fireEvent.click(screen.getByText(/Publish karein/));

    await waitFor(() => expect(screen.getByText(/ab bank me nahi hain/)).toBeTruthy());
    // The selection is NOT cleared — the admin can still cancel and refresh.
    expect(screen.getByText(/1 selected/)).toBeTruthy();

    publishPlatformTest.mockResolvedValue({ ok: true, message: 'done' });
    fireEvent.click(screen.getByText(/Jo bache hain unse publish karein/));
    await waitFor(() => expect(publishPlatformTest).toHaveBeenCalledTimes(2));
    expect(publishPlatformTest.mock.calls[1][0]).toMatchObject({ allowPartial: true });
  });

  it('never sends allowPartial on a normal publish', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(listPlatformQuestions).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText(/Test title/), { target: { value: 'Mock 1' } });
    fireEvent.click(await screen.findByText(/Question q1/));
    fireEvent.click(screen.getByText(/Publish karein/));
    await waitFor(() => expect(publishPlatformTest).toHaveBeenCalled());
    expect(publishPlatformTest.mock.calls[0][0].allowPartial).toBeUndefined();
  });
});
