/**
 * @vitest-environment jsdom
 */
/**
 * Admin Console → Question Bank / Test Composer, rendered for real.
 *
 * These two panels are the only way the owner loads and corrects 15 000 PYQs,
 * and every earlier bug in them was invisible to type-checking: a row without
 * `tags`, a facets payload that has not arrived yet, a paper with a null year.
 * Rendering them against realistic service answers is what catches that.
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

const mocks = vi.hoisted(() => ({
  appStub: {
    currentUser: { id: 'u1', email: 'owner@example.com', role: 'admin', name: 'Owner' },
    isAuthenticated: true,
    theme: 'dark',
  },
  listPlatformQuestions: vi.fn(),
  fetchBankFacets: vi.fn(),
  uploadPlatformQuestions: vi.fn(),
  updatePlatformQuestion: vi.fn(),
  withdrawPlatformQuestion: vi.fn(),
  restorePlatformQuestions: vi.fn(),
  bulkDeleteQuestions: vi.fn(),
  buildPyqPapers: vi.fn(),
  buildCustomPyqTest: vi.fn(),
  purgeQuestionBank: vi.fn(),
  publishPlatformTest: vi.fn(),
}));

vi.mock('../../../context/AppContext', async () => {
  const ReactMod = await import('react');
  return {
    AppContext: ReactMod.createContext<unknown>(null),
    useApp: () => mocks.appStub,
    useOptionalApp: () => mocks.appStub,
  };
});

vi.mock('../../../services/platformContentService', async () => {
  const actual = await vi.importActual<typeof import('../../../services/platformContentService')>(
    '../../../services/platformContentService'
  );
  return {
    ...actual,
    listPlatformQuestions: mocks.listPlatformQuestions,
    fetchBankFacets: mocks.fetchBankFacets,
    uploadPlatformQuestions: mocks.uploadPlatformQuestions,
    updatePlatformQuestion: mocks.updatePlatformQuestion,
    withdrawPlatformQuestion: mocks.withdrawPlatformQuestion,
    restorePlatformQuestions: mocks.restorePlatformQuestions,
    bulkDeleteQuestions: mocks.bulkDeleteQuestions,
    buildPyqPapers: mocks.buildPyqPapers,
    buildCustomPyqTest: mocks.buildCustomPyqTest,
    purgeQuestionBank: mocks.purgeQuestionBank,
    publishPlatformTest: mocks.publishPlatformTest,
  };
});

import { AdminQuestionBankPanel } from '../AdminQuestionBankPanel';
import { AdminTestComposerPanel } from '../AdminTestComposerPanel';

/** A row as the server really sends it — and one stripped down to nothing. */
const row = (over: Record<string, unknown> = {}) => ({
  id: 'q1',
  examType: 'JEE Main',
  subject: 'Physics',
  chapter: 'Kinematics',
  topic: 'Projectile',
  year: 2025,
  shiftOrSet: '2025 Jan 22 Shift 1',
  difficulty: 'Moderate',
  questionText: 'A body is projected at 45°. Max height?',
  questionType: 'single_correct',
  options: ['u²/2g', 'u²/4g', 'u²/8g', 'u²/g'],
  correctOptionIndex: 1,
  explanation: 'H = u²sin²θ/2g',
  tags: ['PYQ'],
  authorId: 'u1',
  ...over,
});

const facets = {
  total: 2,
  withdrawn: 0,
  truncated: false,
  exams: [{ name: 'JEE Main', count: 2 }],
  subjects: [{ name: 'Physics', count: 2 }],
  papers: [
    { examType: 'JEE Main', year: 2025, shiftOrSet: '2025 Jan 22 Shift 1', count: 75, withdrawn: 0, linked: 75 },
    { examType: 'JEE Main', year: null, shiftOrSet: '', count: 1, withdrawn: 1, linked: 0 },
  ],
};

afterEach(() => cleanup());

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listPlatformQuestions.mockResolvedValue({
    ok: true,
    data: { total: 2, limit: 50, offset: 0, questions: [row(), row({ id: 'q2', questionText: 'If 2x + 3 = 11, find x.', questionType: 'numerical', options: [], numericalAnswer: 4, tags: undefined, shiftOrSet: '', year: undefined })] },
  });
  mocks.fetchBankFacets.mockResolvedValue({ ok: true, data: facets });
});

describe('AdminQuestionBankPanel', () => {
  it('renders the bank, including rows with missing optional fields', async () => {
    render(<AdminQuestionBankPanel />);

    await waitFor(() => expect(mocks.listPlatformQuestions).toHaveBeenCalled());
    expect(await screen.findByText(/A body is projected/)).toBeInTheDocument();
    // A numerical row with no tags / shift / year must not crash the list.
    expect(screen.getByText(/NAT = 4/)).toBeInTheDocument();
  });

  it('asks the server for the page, not the whole bank', async () => {
    render(<AdminQuestionBankPanel />);

    await waitFor(() => expect(mocks.listPlatformQuestions).toHaveBeenCalled());
    const [opts] = mocks.listPlatformQuestions.mock.calls[0];
    expect(opts.limit).toBeLessThanOrEqual(200);
    expect(opts.offset).toBe(0);
  });

  it('survives a backend that is not configured', async () => {
    mocks.listPlatformQuestions.mockResolvedValue({ ok: false, code: 'BACKEND_NOT_CONFIGURED', message: 'Backend available nahi hai.' });
    mocks.fetchBankFacets.mockResolvedValue({ ok: false, code: 'BACKEND_NOT_CONFIGURED' });
    render(<AdminQuestionBankPanel />);

    await waitFor(() => expect(mocks.listPlatformQuestions).toHaveBeenCalled());
    expect(screen.getByText(/Question Bank/i)).toBeInTheDocument();
  });

  it('never withdraws without asking, and never deletes without a typed confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue('nope');
    render(<AdminQuestionBankPanel />);
    await screen.findByText(/A body is projected/);

    const purge = screen.getByRole('button', { name: /purge/i });
    fireEvent.click(purge);
    await waitFor(() => expect(promptSpy).toHaveBeenCalled());
    expect(mocks.purgeQuestionBank).not.toHaveBeenCalled();

    confirmSpy.mockRestore();
    promptSpy.mockRestore();
  });
});

describe('AdminTestComposerPanel', () => {
  it('renders the PYQ auto-build card from the facets it is given', async () => {
    render(<AdminTestComposerPanel />);

    await waitFor(() => expect(mocks.fetchBankFacets).toHaveBeenCalled());
    expect(screen.getAllByText(/PYQ/i).length).toBeGreaterThan(0);
  });

  it('previews before it publishes', async () => {
    mocks.buildPyqPapers.mockResolvedValue({
      ok: true,
      data: { papers: [{ year: 2025, shift: '2025 Jan 22 Shift 1', questions: 75 }], dryRun: true },
      message: '1 papers banenge',
    });
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(mocks.fetchBankFacets).toHaveBeenCalled());

    // Two cards now offer a Preview (shift replay and custom set), so the
    // click has to be scoped to the auto-build card or it is ambiguous.
    const autoBuild = screen.getByText(/PYQ Paper auto-build/i).closest('div.rounded-2xl') as HTMLElement;
    fireEvent.click(within(autoBuild).getByRole('button', { name: /preview/i }));
    await waitFor(() => expect(mocks.buildPyqPapers).toHaveBeenCalled());
    const [opts] = mocks.buildPyqPapers.mock.calls[0];
    expect(opts.dryRun).toBe(true);
    expect(mocks.buildCustomPyqTest).not.toHaveBeenCalled();
  });

  /**
   * The custom builder must refuse to fire with no filter — an admin pressing
   * Preview on an empty form would otherwise ask the server for a random slice
   * of the entire bank.
   */
  it('keeps the custom-test buttons disabled until a filter is chosen', async () => {
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(mocks.fetchBankFacets).toHaveBeenCalled());

    const customCard = screen.getByText(/Custom PYQ test banao/i).closest('div.rounded-2xl') as HTMLElement;
    const previewBtn = within(customCard).getByRole('button', { name: /preview/i });
    expect(previewBtn).toBeDisabled();
    fireEvent.click(previewBtn);
    expect(mocks.buildCustomPyqTest).not.toHaveBeenCalled();
  });

  it('sends the chosen syllabus filters as a dry run', async () => {
    mocks.fetchBankFacets.mockResolvedValue({
      ok: true,
      data: {
        total: 3, withdrawn: 0, truncated: false,
        exams: [{ name: 'JEE Main', count: 3 }],
        subjects: [{ name: 'Physics', count: 3 }],
        papers: [],
        years: [{ year: 2024, count: 2 }, { year: 2023, count: 1 }],
        chapters: [{ name: 'Kinematics', subject: 'Physics', count: 3 }],
        topics: [],
      },
    });
    mocks.buildCustomPyqTest.mockResolvedValue({
      ok: true,
      data: { title: 'T', pool: 3, selected: 3, duration: 20, totalMarks: 12, bySubject: [], byChapter: [], byYear: [], dryRun: true },
      message: 'preview',
    });
    render(<AdminTestComposerPanel />);
    await waitFor(() => expect(mocks.fetchBankFacets).toHaveBeenCalled());

    const customCard = screen.getByText(/Custom PYQ test banao/i).closest('div.rounded-2xl') as HTMLElement;
    const chapterSelect = within(customCard).getByRole('listbox', { name: /chapters/i });
    fireEvent.change(chapterSelect, { target: { value: 'Kinematics' } });

    fireEvent.click(within(customCard).getByRole('button', { name: /preview/i }));
    await waitFor(() => expect(mocks.buildCustomPyqTest).toHaveBeenCalled());
    const [spec] = mocks.buildCustomPyqTest.mock.calls[0];
    expect(spec).toMatchObject({ examType: 'JEE Main', chapters: ['Kinematics'], dryRun: true });
  });
});
