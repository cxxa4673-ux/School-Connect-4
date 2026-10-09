// @vitest-environment jsdom
/**
 * Exam filter on the Question Bank Manager (staff "Install / update" panel).
 *
 * The panel lists banks from more than one exam — 5 JEE Main (2 paper sets + 3
 * ExamGOAL subject banks) and 1 NEET UG on the real install list. The normal job
 * is "install/update the exam I am working on", so the chips narrow the list AND
 * the Install-all button: pressing it while filtered must install only the exam
 * on screen, never quietly install the other exam's banks too.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const listQuestionBanks = vi.fn();
const installQuestionBank = vi.fn();
const importQuestionBank = vi.fn();
const refreshSyncErrors = vi.fn();

vi.mock('../../../services/questionBankService', () => ({
  listQuestionBanks: (...args: unknown[]) => listQuestionBanks(...(args as [])),
  installQuestionBank: (...args: unknown[]) => installQuestionBank(...(args as [])),
  // The panel and this manager talk through this DOM event (no shared store).
  QUESTION_BANK_CHANGED_EVENT: 'school-connect:question-bank-changed',
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    importQuestionBank,
    refreshSyncErrors,
    currentUser: { id: 'owner', role: 'teacher' },
    platformAdmin: true,
  }),
}));

vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'supabase' }));

import { QuestionBankManager } from '../QuestionBankManager';

const bank = (id: string, exam: string, title: string, questionCount: number) => ({
  id,
  title,
  exam,
  description: `${title} description`,
  licence: 'CC BY',
  questionCount,
  tests: [{ id: `${id}-t1`, title: `${title} paper 1`, questionCount }],
  installed: null,
});

const BANKS = [
  bank('jee-2025', 'JEE Main', 'JEE Main 2025 PYQ', 90),
  bank('jee-2026', 'JEE Main', 'JEE Main 2026 PYQ', 360),
  bank('jee-eg-physics', 'JEE Main', 'JEE Main PYQ 2002–2025 — Physics', 5083),
  bank('neet-ug', 'NEET UG', 'NEET UG PYQ 2000–2025 · 35 papers', 6520),
];

beforeEach(() => {
  listQuestionBanks.mockReset();
  installQuestionBank.mockReset();
  importQuestionBank.mockReset();
  refreshSyncErrors.mockReset();
  listQuestionBanks.mockResolvedValue({ ok: true, banks: BANKS, serverCanInstall: true });
  installQuestionBank.mockResolvedValue({ ok: true, message: 'Installed.', mode: 'supabase', installed: { tests: 1, questions: 90 } });
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (query: string) => ({
      matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    });
  }
});

const openPanel = async () => {
  fireEvent.click(screen.getByRole('button', { name: /Question banks/ }));
  await screen.findByText('JEE Main 2025 PYQ');
};

// The panel holds two lists (banks, and each bank's papers) and nested <li>s —
// count only the outer list's own rows.
const listItems = () => screen.getByRole('list', { name: 'Available question banks' }).querySelectorAll(':scope > li');

describe('question bank manager — exam filter', () => {
  it('offers one chip per exam that is actually in the list, with counts', async () => {
    render(<QuestionBankManager />);
    await openPanel();

    const group = screen.getByRole('group', { name: 'Filter question banks by exam' });
    expect(within(group).getByRole('button', { name: 'Sab (4)' })).toBeTruthy();
    expect(within(group).getByRole('button', { name: 'JEE Main (3)' })).toBeTruthy();
    expect(within(group).getByRole('button', { name: 'NEET UG (1)' })).toBeTruthy();
    // Unfiltered: every bank is listed.
    expect(listItems()).toHaveLength(4);
  });

  it('narrows the list to the chosen exam and back', async () => {
    render(<QuestionBankManager />);
    await openPanel();

    fireEvent.click(screen.getByRole('button', { name: 'NEET UG (1)' }));
    await waitFor(() => expect(listItems()).toHaveLength(1));
    expect(screen.getByText('NEET UG PYQ 2000–2025 · 35 papers')).toBeTruthy();
    expect(screen.queryByText('JEE Main 2025 PYQ')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'JEE Main (3)' }));
    await waitFor(() => expect(listItems()).toHaveLength(3));
    expect(screen.queryByText('NEET UG PYQ 2000–2025 · 35 papers')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Sab (4)' }));
    await waitFor(() => expect(listItems()).toHaveLength(4));
  });

  it('Install all while filtered installs ONLY that exam, and says so', async () => {
    render(<QuestionBankManager />);
    await openPanel();

    fireEvent.click(screen.getByRole('button', { name: 'NEET UG (1)' }));
    // main's wording is 'Install / update all' — filtered, it names the exam.
    const installAll = await screen.findByRole('button', { name: /NEET UG \(6520 questions\)/ });

    fireEvent.click(installAll);

    await waitFor(() => expect(installQuestionBank).toHaveBeenCalledTimes(1));
    expect(installQuestionBank).toHaveBeenCalledWith('neet-ug');
  });

  it('marks the active chip as pressed and the summary counts the filtered exam', async () => {
    render(<QuestionBankManager />);
    await openPanel();

    const neet = screen.getByRole('button', { name: 'NEET UG (1)' });
    fireEvent.click(neet);
    await waitFor(() => expect(neet.getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByRole('button', { name: 'Sab (4)' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(/1 of 1 NEET UG bank still to install/)).toBeTruthy();
  });

  it('hides the chip row when the list holds a single exam', async () => {
    listQuestionBanks.mockResolvedValue({ ok: true, banks: [BANKS[0]], serverCanInstall: true });
    render(<QuestionBankManager />);
    await screen.findByText(/Question banks/);
    fireEvent.click(screen.getByRole('button', { name: /Question banks/ }));
    await screen.findByText('JEE Main 2025 PYQ');

    expect(screen.queryByRole('group', { name: 'Filter question banks by exam' })).toBeNull();
  });
});
