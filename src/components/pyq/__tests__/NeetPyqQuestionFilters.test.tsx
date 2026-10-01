// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { Question } from '../../../types';
import { NeetPyqQuestionFilters } from '../NeetPyqQuestionFilters';

// The real QuestionCard uses the app context + on-demand answer check. Keep
// those outside these metadata-filter tests; never inspect a key while listing.
vi.mock('../QuestionCard', () => ({
  QuestionCard: ({ q }: { q: Question }) => <div data-testid="question-result">{q.questionText}</div>,
}));

const question = (id: string, year: number, shiftOrSet: string, subject: Question['subject'], chapter: string, topic: string): Question => ({
  id, year, shiftOrSet, subject, chapter, topic,
  questionText: `Question ${id}: ${topic}`, examType: 'NEET UG', questionType: 'single_correct',
  options: ['a', 'b', 'c', 'd'], correctOptionIndex: 1, explanation: 'Solution remains on demand',
  difficulty: 'Medium', tags: [],
});

const rows = [
  question('main', 2022, '2022-07-17 | NEET-UG | Main', 'Physics', 'Mechanics', 'Motion'),
  question('retest-phy', 2022, '2022-09-04 | NEET-UG | Re-test', 'Physics', 'Mechanics', 'Energy'),
  question('retest-bio', 2022, '2022-09-04 | NEET-UG | Re-test', 'Biology', 'Cell', 'Cytology'),
  question('next-year', 2023, '2023-05-07 | NEET-UG | Main', 'Chemistry', 'Organic', 'Reactions'),
];

describe('student NEET PYQ question filters', () => {
  it('combines year, sitting, subject, chapter, topic and text without filtering on the hidden answer key', () => {
    render(<NeetPyqQuestionFilters questions={rows} />);
    expect(screen.getByRole('status').textContent).toContain('4 of 4');
    fireEvent.change(screen.getByLabelText('Filter by year'), { target: { value: '2022' } });
    expect(screen.getByRole('status').textContent).toContain('3 of 4');
    fireEvent.change(screen.getByLabelText('Filter by paper'), { target: { value: rows[1].shiftOrSet } });
    expect(screen.getByRole('status').textContent).toContain('2 of 4');
    fireEvent.change(screen.getByLabelText('Filter by subject'), { target: { value: 'Physics' } });
    fireEvent.change(screen.getByLabelText('Filter by chapter'), { target: { value: 'Mechanics' } });
    fireEvent.change(screen.getByLabelText('Filter by topic'), { target: { value: 'Energy' } });
    fireEvent.change(screen.getByLabelText('Search question text'), { target: { value: 'energy' } });
    expect(screen.getAllByTestId('question-result')).toHaveLength(1);
    expect(screen.getByText('Question retest-phy: Energy')).toBeTruthy();
    expect(screen.queryByText('Solution remains on demand')).toBeNull();
    expect(screen.queryByText('Question main: Motion')).toBeNull();

    // Switching an earlier filter clears stale later selections.
    fireEvent.change(screen.getByLabelText('Filter by year'), { target: { value: '2023' } });
    expect((screen.getByLabelText('Filter by paper') as HTMLSelectElement).value).toBe('');
    expect((screen.getByLabelText('Filter by topic') as HTMLSelectElement).value).toBe('');
    fireEvent.change(screen.getByLabelText('Search question text'), { target: { value: '' } });
    expect(screen.getByRole('status').textContent).toContain('1 of 4');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('status').textContent).toContain('4 of 4');
  });

  it('sends the selected metadata to the personal test builder without exposing the answer', () => {
    const build = vi.fn();
    render(<NeetPyqQuestionFilters questions={rows} onBuildTest={build} />);
    fireEvent.change(screen.getByLabelText('Filter by year'), { target: { value: '2022' } });
    fireEvent.change(screen.getByLabelText('Filter by paper'), { target: { value: rows[1].shiftOrSet } });
    fireEvent.change(screen.getByLabelText('Filter by subject'), { target: { value: 'Physics' } });
    fireEvent.change(screen.getByLabelText('Filter by chapter'), { target: { value: 'Mechanics' } });
    fireEvent.change(screen.getByLabelText('Filter by topic'), { target: { value: 'Energy' } });
    fireEvent.change(screen.getByLabelText('Search question text'), { target: { value: 'energy' } });
    fireEvent.click(screen.getByRole('button', { name: 'Build custom test from these filters' }));
    expect(build).toHaveBeenCalledWith(expect.objectContaining({
      year: 2022, paper: rows[1].shiftOrSet, subject: 'Physics', chapter: 'Mechanics',
      topic: 'Energy', searchText: 'energy',
    }), 1);
    expect(screen.queryByText('Solution remains on demand')).toBeNull();
  });

  it('filters by available difficulty without requiring answer/solution data', () => {
    // questions_safe omits answers at runtime, even though the historical Question type requires them.
    const safeRow = { ...rows[1], difficulty: 'Hard', correctOptionIndex: undefined, explanation: undefined } as unknown as Question;
    render(<NeetPyqQuestionFilters questions={[rows[0], safeRow]} />);
    fireEvent.change(screen.getByLabelText('Filter by difficulty'), { target: { value: 'Hard' } });
    expect(screen.getAllByTestId('question-result')).toHaveLength(1);
    expect(screen.getByText('Question retest-phy: Energy')).toBeTruthy();
  });

  it('derives filters from bank data and paginates instead of rendering thousands of cards', () => {
    const many = Array.from({ length: 21 }, (_, i) => ({ ...rows[0], id: `q${i}`, questionText: `Question ${i}` }));
    render(<NeetPyqQuestionFilters questions={many} />);
    expect(screen.getAllByTestId('question-result')).toHaveLength(20);
    fireEvent.click(screen.getByRole('button', { name: /Load more \(1 remaining\)/ }));
    expect(screen.getAllByTestId('question-result')).toHaveLength(21);
    expect((screen.getByLabelText('Filter by year') as HTMLSelectElement).options).toHaveLength(2);
  });

  it('does not invent any NEET questions or filter categories for an empty bank', () => {
    render(<NeetPyqQuestionFilters questions={[]} />);
    expect(screen.getByRole('status').textContent).toContain('0 of 0');
    expect(screen.getByText(/NEET-UG questions abhi bank mein nahi hain/)).toBeTruthy();
    expect(screen.queryByTestId('question-result')).toBeNull();
    expect((screen.getByLabelText('Filter by topic') as HTMLSelectElement).options).toHaveLength(1);
  });
});
