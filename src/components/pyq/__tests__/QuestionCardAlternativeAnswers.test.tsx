// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Question } from '../../../types';
import { QuestionCard } from '../QuestionCard';

const authorizedFetch = vi.fn();
const serverAvailable = vi.fn(() => true);
vi.mock('../../../context/AppContext', () => ({ useApp: () => ({ currentUser: { id: 'student' }, toggleBookmark: vi.fn(), isBookmarked: () => false }) }));
vi.mock('../../../context/PreparationContext', () => ({ usePreparation: () => ({ recordAnswer: vi.fn() }) }));
vi.mock('../../../lib/config', () => ({ serverDataPlaneAvailable: () => serverAvailable() }));
vi.mock('../../../services/serverAuth', () => ({ authorizedFetch: (...args: unknown[]) => authorizedFetch(...args), explainAuthFailure: () => 'Auth failed' }));
vi.mock('../../../utils/mathRenderer', () => ({ RichText: ({ text }: { text: string }) => <span>{text}</span> }));
vi.mock('../../../utils/richBlocks', () => ({ AiAnswerBody: ({ text }: { text: string }) => <span>{text}</span> }));
afterEach(() => { cleanup(); authorizedFetch.mockReset(); serverAvailable.mockReset(); serverAvailable.mockReturnValue(true); });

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

describe('alternate-answer questions with a local primary key', () => {
  const q = { id: 'bitsat-2021-013', examType: 'BITSAT', year: 2021, subject: 'Chemistry', chapter: 'Kinetics', questionText: 'Select an answer', questionType: 'single_correct', options: ['one','two','three','four'], correctOptionIndex: 2, difficulty: 'Medium', tags: [] } as unknown as Question;
  it('uses the server even when the local primary key exists', async () => {
    authorizedFetch.mockResolvedValue({ ok: true, json: async () => ({ ok: true, isCorrect: true, correctOptionIndex: 2, correctOptionIndices: [2, 3], explanation: 'Both are valid.' }) });
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('D').closest('button')!);
    await waitFor(() => expect(screen.getByText(/Correct \(\+4 Marks\)/)).toBeTruthy());
    expect(authorizedFetch).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'View Solution' }));
    expect(screen.getByText(/Correct: C, D/)).toBeTruthy();
  });
  it('does not incorrectly grade an alternate when offline', async () => {
    serverAvailable.mockReturnValue(false);
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('D').closest('button')!);
    await waitFor(() => expect(screen.getByText(/requires an online server check/)).toBeTruthy());
    expect(authorizedFetch).not.toHaveBeenCalled();
    expect(screen.queryByText(/Incorrect \(-1 Mark\)/)).toBeNull();
  });
});

describe('Advanced multi-select practice verdicts', () => {
  const q = { id: 'jee-adv-example', examType: 'JEE Advanced', year: 2025, subject: 'Physics', chapter: 'Physics', questionText: 'Select options', questionType: 'multi_correct', options: ['one', 'two', 'three', 'four'], correctOptionIndex: 0, correctOptionIndices: [0, 2], difficulty: 'Medium', tags: [] } as unknown as Question;
  it('does not present a practice subset as WBJEE scoring', async () => {
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('A').closest('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    await waitFor(() => expect(screen.getByText(/Partially correct — some correct options are missing/)).toBeTruthy());
    expect(screen.queryByText(/WBJEE Category III/)).toBeNull();
  });
  it('does not claim a wrong Advanced selection costs zero marks', async () => {
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('B').closest('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    await waitFor(() => expect(screen.getByText('Incorrect')).toBeTruthy());
    expect(screen.queryByText(/0 marks — no negative/)).toBeNull();
  });
});

describe('disputed community questions', () => {
  it.each(['jee-adv-iit-jee-2006-039', 'bitsat-2017-114', 'bitsat-2018-019'])('does not score %s from a local key or the server', async (id) => {
    const q = { id, examType: 'BITSAT', year: 2017, subject: 'Mathematics', chapter: 'Maths', questionText: 'Select an answer', questionType: 'single_correct', options: ['one','two','three','four'], correctOptionIndex: 0, difficulty: 'Medium', tags: [] } as unknown as Question;
    render(<QuestionCard q={q} index={1} />);
    fireEvent.click(screen.getByText('A').closest('button')!);
    await waitFor(() => expect(screen.getByText(/Answer checking is paused/)).toBeTruthy());
    expect(authorizedFetch).not.toHaveBeenCalled();
    expect(screen.queryByText(/Correct \(\+4 Marks\)/)).toBeNull();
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
