// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { Question } from '../../../types';
import { QuestionCard } from '../QuestionCard';

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: { id: 'student' }, toggleBookmark: vi.fn(), isBookmarked: () => false,
  }),
}));
vi.mock('../../../context/PreparationContext', () => ({
  usePreparation: () => ({ recordAnswer: vi.fn() }),
}));
vi.mock('../../../lib/config', () => ({ serverDataPlaneAvailable: () => false }));
vi.mock('../../../utils/mathRenderer', () => ({ RichText: ({ text }: { text: string }) => <span>{text}</span> }));
vi.mock('../../../utils/richBlocks', () => ({ AiAnswerBody: ({ text }: { text: string }) => <span>{text}</span> }));

afterEach(cleanup);

const row = {
  id: 'q1', examType: 'NEET UG', year: 2026,
  shiftOrSet: '2026-06-21 | NEET-UG | Re-exam', subject: 'Biology',
  chapter: 'Cell', topic: 'Cytology', questionText: 'Imported question text',
  options: ['one', 'two', 'three', 'four'], questionType: 'single_correct',
  difficulty: 'Medium', tags: [],
  // questions_safe omits the answer and explanation before the on-demand check.
} as unknown as Question;

describe('verified NEET solution surface', () => {
  it('never offers AI-generated guesses for date-labelled NEET papers', () => {
    render(<QuestionCard q={row} index={1} />);
    expect(screen.getByRole('button', { name: 'View Solution' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /AI Step-by-Step Breakdown/ })).toBeNull();
  });

  it('leaves the existing AI option available for other practice questions', () => {
    render(<QuestionCard q={{ ...row, examType: 'JEE Main' }} index={1} />);
    expect(screen.getByRole('button', { name: /AI Step-by-Step Breakdown/ })).toBeTruthy();
  });
});
