// @vitest-environment jsdom
/**
 * QuestionBankManager — the update path.
 *
 * When a bank is already fully installed but a newer deploy ships MORE
 * questions (the ExamGOAL banks gained 27 restored questions), the panel must
 * say "Update available — 5083 → 5094 questions" and offer an Update button
 * — NOT the confusing "Partly installed (28/28 papers)" it fell back to
 * before, which read like a broken install instead of a refresh.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QUESTION_BANK_CHANGED_EVENT, type QuestionBankSummary } from '../../../services/questionBankService';
import { QuestionBankManager } from '../QuestionBankManager';

const listQuestionBanks = vi.fn();
const installQuestionBank = vi.fn();

vi.mock('../../../services/questionBankService', () => ({
  listQuestionBanks: (...args: unknown[]) => listQuestionBanks(...(args as [])),
  installQuestionBank: (...args: unknown[]) => installQuestionBank(...(args as [])),
  // The panel and this manager talk through this DOM event (no shared store).
  QUESTION_BANK_CHANGED_EVENT: 'school-connect:question-bank-changed',
}));

vi.mock('../../../lib/config', () => ({ getStorageMode: () => 'supabase' }));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'admin-1', email: 'owner@example.com', role: 'student' },
    platformAdmin: true,
    importQuestionBank: vi.fn(),
    refreshSyncErrors: vi.fn(),
  }),
}));

const bank = (over: Partial<QuestionBankSummary>): QuestionBankSummary => ({
  id: 'jee-main-pyq-eg-physics',
  title: 'JEE Main PYQ 2002–2025 — Physics (ExamGOAL)',
  exam: 'JEE Main',
  description: 'Every Physics previous-year question of JEE Main / AIEEE.',
  licence: 'Community dataset',
  questionCount: 5094,
  tests: Array.from({ length: 28 }, (_, i) => ({
    id: `jee-eg-physics-${i}`,
    title: `Chapter ${i}`,
    questionCount: 25,
  })),
  supabaseOnly: true,
  installed: { tests: 28, questions: 5083 },
  ...over,
});

const openPanel = () => {
  // The panel fetches lazily — it only lists banks once expanded.
  fireEvent.click(screen.getByText('Install / update'));
};

describe('QuestionBankManager update path', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listQuestionBanks.mockResolvedValue({
      ok: true,
      serverCanInstall: true,
      banks: [],
    });
  });

  it('shows "Update available" with old → new counts and an Update button when the server ships more questions', async () => {
    listQuestionBanks.mockResolvedValue({
      ok: true,
      serverCanInstall: true,
      banks: [bank({})],
    });
    render(<QuestionBankManager />);
    openPanel();

    expect(await screen.findByText(/Update available — 5083 → 5094 questions/i)).toBeTruthy();
    expect(screen.queryByText(/Partly installed/i)).toBeNull();
    expect(screen.getByRole('button', { name: /^Update$/i })).toBeTruthy();
  });

  it('announces a finished install so the Question Bank panel re-reads the bank', async () => {
    listQuestionBanks.mockResolvedValue({
      ok: true,
      serverCanInstall: true,
      banks: [bank({})],
    });
    installQuestionBank.mockResolvedValue({
      ok: true,
      message: 'Updated.',
      mode: 'supabase',
      installed: { tests: 28, questions: 5094 },
    });
    const heard = vi.fn();
    window.addEventListener(QUESTION_BANK_CHANGED_EVENT, heard);

    try {
      render(<QuestionBankManager />);
      openPanel();
      fireEvent.click(await screen.findByRole('button', { name: /^Update$/i }));

      // The exam filter next door shows a shipped exam at 0 until this lands.
      await waitFor(() => expect(heard).toHaveBeenCalled());
    } finally {
      window.removeEventListener(QUESTION_BANK_CHANGED_EVENT, heard);
    }
  });

  it('keeps "Partly installed" only for banks with missing papers', async () => {
    listQuestionBanks.mockResolvedValue({
      ok: true,
      serverCanInstall: true,
      banks: [bank({ installed: { tests: 12, questions: 5083 } })],
    });
    render(<QuestionBankManager />);
    openPanel();

    expect(await screen.findByText(/Partly installed \(12\/28 papers\)/i)).toBeTruthy();
    expect(screen.queryByText(/Update available/i)).toBeNull();
    expect(screen.getByRole('button', { name: /^Install$/i })).toBeTruthy();
  });
});
