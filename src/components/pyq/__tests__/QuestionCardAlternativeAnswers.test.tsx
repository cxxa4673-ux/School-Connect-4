// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Question } from '../../../types';
import { QuestionCard } from '../QuestionCard';

const authorizedFetch = vi.fn();
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({ currentUser: { id: 'student' }, toggleBookmark: vi.fn(), isBookmarked: () => false }) }));
vi.mock('../../../context/PreparationContext', () => ({ usePreparation: () => ({ recordAnswer: vi.fn() }) }));
vi.mock('../../../lib/config', () => ({ serverDataPlaneAvailable: () => true }));
vi.mock('../../../services/serverAuth', () => ({ authorizedFetch: (...args: unknown[]) => authorizedFetch(...args), explainAuthFailure: () => 'Auth failed' }));
vi.mock('../../../utils/mathRenderer', () => ({ RichText: ({ text }: { text: string }) => <span>{text}</span> }));
vi.mock('../../../utils/richBlocks', () => ({ AiAnswerBody: ({ text }: { text: string }) => <span>{text}</span> }));
afterEach(() => { cleanup(); authorizedFetch.mockReset(); });

describe('single-choice source alternatives', () => {
  it('shows both accepted options after the server checks the alternate', async () => {
    authorizedFetch.mockResolvedValue({ ok: true, json: async () => ({ ok: true, isCorrect: true, correctOptionIndex: 2, correctOptionIndices: [2, 3], explanation: 'Both are valid.' }) });
    const q = { id: 'bitsat-2021-013', examType: 'BITSAT', year: 2021, subject: 'Chemistry', chapter: 'Kinetics', questionText: 'Select an answer', questionType: 'single_correct', options: ['one','two','three','four'], difficulty: 'Medium', tags: [] } as unknown as Question;
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('D').closest('button')!);
    await waitFor(() => expect(screen.getByText(/Correct \(\+4 Marks\)/)).toBeTruthy());
    expect(screen.getByText('C').closest('button')?.className).toContain('border-emerald-500');
    expect(screen.getByText('D').closest('button')?.className).toContain('border-emerald-500');
    fireEvent.click(screen.getByRole('button', { name: 'View Solution' }));
    expect(screen.getByText(/Correct: C, D/)).toBeTruthy();
  });
});

describe('official bonus', () => {
  it.each(['local', 'server'])('does not present an option as the official key in %s mode', async (mode) => {
    if (mode === 'server') authorizedFetch.mockResolvedValue({ ok: true, json: async () => ({ ok: true, isCorrect: true, bonus: true, correctOptionIndex: null, explanation: 'MARKS TO ALL' }) });
    const q = { id: 'jee-adv-jee-advanced-2025-paper-2-online-006', examType: 'JEE Advanced', year: 2025, subject: 'Physics', chapter: 'Gravitation', questionText: 'Stars', questionType: 'single_correct', options: ['one','two','three','four'], difficulty: 'Medium', tags: [], ...(mode === 'local' ? { correctOptionIndex: 1, explanation: 'MARKS TO ALL' } : {}) } as unknown as Question;
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('A').closest('button')!);
    await waitFor(() => expect(screen.getByText(/Official bonus: marks to all/)).toBeTruthy());
    expect(screen.getByText('A').closest('button')?.className).not.toContain('border-rose-500');
    expect(screen.getByText('B').closest('button')?.className).not.toContain('border-emerald-500');
    fireEvent.click(screen.getByRole('button', { name: 'View Solution' }));
    expect(screen.queryByText(/Correct: Option/)).toBeNull();
  });
});
