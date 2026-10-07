// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Question } from '../../../types';
import { ChapterPage } from '../ChapterPage';

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ testAttempts: [], currentUser: { id: 'student' }, isBookmarked: () => false }),
}));
vi.mock('../../../context/PreparationContext', () => ({
  usePreparation: () => ({ events: [], rows: [], put: vi.fn(), startPractice: vi.fn() }),
}));
vi.mock('../QuestionCard', () => ({
  QuestionCard: ({ q }: { q: Question }) => <article data-testid="pyq-question">{q.questionText}</article>,
}));
vi.mock('../../study/ChapterLibraryStrip', () => ({ ChapterLibraryStrip: () => null }));

afterEach(cleanup);

const rows = [2024, 2023].map((year) => ({
  id: `q-${year}`, examType: 'JEE Main', year, subject: 'Physics',
  chapter: 'Mechanics', topic: 'Motion', questionText: `Question from ${year}`,
  questionType: 'single_correct', options: ['A', 'B', 'C', 'D'],
  correctOptionIndex: 0, explanation: 'Solution', difficulty: 'Medium', tags: [],
})) as unknown as Question[];

describe('PYQ chapter year visibility', () => {
  it('auto-expands every year on first render and toggles back', () => {
    render(<ChapterPage subject="Physics" chapter="Mechanics" questions={rows} onBack={vi.fn()} />);

    // All years open by default so students see questions immediately,
    // not just a year header with zero visible cards.
    expect(screen.getAllByTestId('pyq-question')).toHaveLength(2);
    expect(screen.getByText('Question from 2024')).toBeTruthy();
    expect(screen.getByText('Question from 2023')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Collapse all years' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse all years' }));
    expect(screen.queryAllByTestId('pyq-question')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Expand all years' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Expand all years' }));
    expect(screen.getAllByTestId('pyq-question')).toHaveLength(2);
  });
});
