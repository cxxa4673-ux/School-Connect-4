// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Question } from '../../../types';
import { QuestionCard } from '../QuestionCard';

const recordAnswer = vi.fn();

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'student' }, toggleBookmark: vi.fn(), isBookmarked: () => false,
  }),
}));
vi.mock('../../../context/PreparationContext', () => ({
  usePreparation: () => ({ recordAnswer }),
}));
vi.mock('../../../lib/config', () => ({ serverDataPlaneAvailable: () => false }));
vi.mock('../../../utils/mathRenderer', () => ({ RichText: ({ text }: { text: string }) => <span data-testid="rich-text" data-rich-text={text}>{text}</span> }));
vi.mock('../../../utils/richBlocks', () => ({ AiAnswerBody: ({ text }: { text: string }) => <span>{text}</span> }));

afterEach(() => {
  cleanup();
  recordAnswer.mockClear();
});

/** WBJEE Category III: local key [A, C] with an explanation, as the bank ships it. */
const multiRow = {
  id: 'wbjee-pyq-2021-phys-0161', examType: 'WBJEE', year: 2021,
  shiftOrSet: 'WBJEE 2021', subject: 'Physics',
  chapter: 'Laws of Motion', topic: 'Friction', questionText: 'Which statements are true?',
  options: ['one', 'two', 'three', 'four'], questionType: 'multi_correct',
  correctOptionIndex: 0, correctOptionIndices: [0, 2],
  explanation: 'Because of the free-body diagram.',
  difficulty: 'Medium', tags: [],
} as unknown as Question;

const optionButton = (letter: string) =>
  screen.getByText(new RegExp(`^${letter}$`)).closest('button')!;

describe('QuestionCard — WBJEE Category III (multi-correct)', () => {
  it('routes option and correct-answer image markdown through the shared rich-text renderer', () => {
    const optionImage = '![option diagram](/question-assets/physics/option-a.png)';
    render(<QuestionCard q={{ ...multiRow, options: [optionImage, 'two', 'three', 'four'] } as Question} index={1} />);

    fireEvent.click(optionButton('A'));
    fireEvent.click(optionButton('C'));
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    fireEvent.click(screen.getByRole('button', { name: 'View Solution' }));

    expect(screen.getAllByTestId('rich-text').filter((node) => node.getAttribute('data-rich-text') === optionImage)).toHaveLength(2);
  });

  it('ticks options instead of grading the first click, then checks the whole set', () => {
    render(<QuestionCard q={multiRow} index={1} />);
    // Nothing is graded on the first tick — a Category III answer is a set.
    expect(screen.getByRole('button', { name: 'Check answer' })).toBeTruthy();

    fireEvent.click(optionButton('A'));
    // Every other option stays tickable until the whole set is checked.
    expect((optionButton('C') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(optionButton('C'));
    expect(recordAnswer).not.toHaveBeenCalled();
    expect(screen.getByText(/chune gaye: A, C/)).toBeTruthy();

    // Once a verdict is on screen the set is frozen.
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect((optionButton('A') as HTMLButtonElement).disabled).toBe(true);

    // Exact set A + C = full marks, and the set (not a scalar) is logged.
    expect(recordAnswer).toHaveBeenCalledTimes(1);
    expect(recordAnswer.mock.calls[0][1]).toEqual([0, 2]);
    expect(recordAnswer.mock.calls[0][2]).toBe(true);
    expect(screen.getByText(/Correct \(\+4 Marks\)/)).toBeTruthy();
  });

  it('awards no negative marks for a wrong Category III answer', () => {
    render(<QuestionCard q={multiRow} index={1} />);
    fireEvent.click(optionButton('A'));
    fireEvent.click(optionButton('B'));
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));

    expect(recordAnswer.mock.calls[0][2]).toBe(false);
    expect(screen.getByText(/0 marks — no negative in Category III/)).toBeTruthy();
  });

  it('shows partial credit when only some correct options are ticked', () => {
    render(<QuestionCard q={multiRow} index={1} />);
    fireEvent.click(optionButton('A'));
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));

    expect(recordAnswer.mock.calls[0][2]).toBe(false);
    expect(screen.getByText(/Partially correct/)).toBeTruthy();
  });

  it('reveals the whole answer set in the solution header, not just the first option', () => {
    const { container } = render(<QuestionCard q={multiRow} index={1} />);
    fireEvent.click(optionButton('A'));
    fireEvent.click(optionButton('C'));
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    fireEvent.click(screen.getByRole('button', { name: 'View Solution' }));

    // The card was re-skinned onto the template tokens; the summary is the
    // brand-ink mono block inside the solution header.
    const correctSummary = Array.from(container.querySelectorAll('.font-mono')).find((el) =>
      (el.textContent || '').startsWith('Correct:'),
    );
    expect(correctSummary?.textContent).toContain('Correct: A, C (');
    const richOptionTexts = screen.getAllByTestId('rich-text').map((node) => node.getAttribute('data-rich-text'));
    expect(richOptionTexts).toContain('one');
    expect(richOptionTexts).toContain('three');
  });

  it('keeps single-correct questions grading on the first click', () => {
    const single = {
      ...multiRow, id: 'q-single', questionType: 'single_correct',
      correctOptionIndices: undefined, correctOptionIndex: 1,
    } as unknown as Question;
    render(<QuestionCard q={single} index={1} />);
    expect(screen.queryByRole('button', { name: 'Check answer' })).toBeNull();

    fireEvent.click(optionButton('B'));
    expect(recordAnswer).toHaveBeenCalledTimes(1);
    expect(recordAnswer.mock.calls[0][1]).toBe(1);
    expect(recordAnswer.mock.calls[0][2]).toBe(true);
  });
});
