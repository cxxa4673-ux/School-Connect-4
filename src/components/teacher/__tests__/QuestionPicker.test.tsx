/**
 * @vitest-environment jsdom
 */
/**
 * Writing the first question — the hole this fixes.
 *
 * The teacher's composer only listed questions whose `authorId` was already the
 * signed-in teacher. A teacher with an empty bank therefore saw "No question is
 * on your desk yet" and nothing else: `teacher-create-question` was redirected
 * into the same composer, so the one screen that could have filled the bank had
 * no form on it at all. The form function (`handleCreateQuestion`) existed in
 * the file but no JSX rendered it.
 *
 * Pinned here, on the real component:
 *   - an empty bank still offers the form, and saving adds the question to the
 *     paper that is being built (not just to the bank);
 *   - the TYPE decides the inputs — numerical asks for an answer and a
 *     tolerance, not options; multi-correct needs at least one tick;
 *   - the save button stays disabled until the draft is scoreable, and the
 *     reason is on screen rather than silent;
 *   - a question that already exists is *named*, not silently duplicated;
 *   - the syllabus filter narrows by chapter with counts, and auto-paper spreads
 *     across the chapters that survived the filter.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ hydrateQuestions: vi.fn() }),
}));

import { QuestionPicker } from '../QuestionPicker';
import type { Question, SubjectName, SyllabusChapter } from '../../../types';

const q = (over: Partial<Question>): Question =>
  ({
    id: 'q-x',
    subject: 'Physics',
    chapter: 'Ray Optics',
    topic: 'Refraction',
    examType: 'JEE Main',
    year: 2025,
    questionText: 'What is the shift produced by a glass slab?',
    questionType: 'single_correct',
    options: ['Zero', 't(1 − 1/μ)', 't·μ', 't/μ'],
    correctOptionIndex: 1,
    authorId: 't-1',
    ...over,
  }) as Question;

const syllabus: SyllabusChapter[] = [
  { id: 's1', subject: 'Physics', name: 'Ray Optics', standardClass: 'Class 12', topics: [], weightagePercent: 8, status: 'Not Started', isHighYield: false, formulaSheetAvailable: false },
  { id: 's2', subject: 'Physics', name: 'Laws of Motion', standardClass: 'Class 11', topics: [], weightagePercent: 6, status: 'Not Started', isHighYield: false, formulaSheetAvailable: false },
];

const baseProps = {
  selectedIds: [] as string[],
  onToggle: vi.fn(),
  onAddMany: vi.fn(),
  onClearSelection: vi.fn(),
  syllabus,
  defaultSubject: 'Physics' as SubjectName,
  defaultClass: undefined as string | undefined,
  examType: 'JEE Main' as const,
  authorId: 't-1',
  authorName: 'R. Sen',
  onCreate: vi.fn(),
};

beforeEach(() => {
  baseProps.onToggle.mockReset();
  baseProps.onAddMany.mockReset();
  baseProps.onClearSelection.mockReset();
  baseProps.onCreate.mockReset();
});

describe('QuestionPicker — an empty bank is not a dead end', () => {
  it('offers the form and says so when there is nothing to pick', () => {
    render(<QuestionPicker {...baseProps} questions={[]} />);

    expect(screen.getByText(/your bank is empty/i)).toBeTruthy();
    // The form is a click away, not a separate route.
    fireEvent.click(screen.getByRole('button', { name: /write a question/i }));
    expect(screen.getByRole('group', { name: /write a new question/i })).toBeTruthy();
  });

  it('saves a single-correct question with its key and hands it to the paper', () => {
    render(<QuestionPicker {...baseProps} questions={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /write a question/i }));

    const form = screen.getByRole('group', { name: /write a new question/i });
    fireEvent.change(within(form).getByLabelText(/^chapter/i), {
      target: { value: 'Ray Optics' },
    });
    fireEvent.change(within(form).getByLabelText(/^question$/i), {
      target: { value: 'A glass slab of thickness 6 cm is placed on paper. Find the shift.' },
    });

    const optionBoxes = within(form).getAllByRole('textbox', { name: /^option [a-d]$/i });
    ['0', '2 cm', '3 cm', '6 cm'].forEach((value, index) =>
      fireEvent.change(optionBoxes[index], { target: { value } }),
    );
    fireEvent.click(within(form).getByLabelText(/mark option b correct/i));

    fireEvent.click(within(form).getByRole('button', { name: /save & add to paper/i }));

    expect(baseProps.onCreate).toHaveBeenCalledTimes(1);
    const created = baseProps.onCreate.mock.calls[0][0] as Question;
    expect(created.questionType).toBe('single_correct');
    expect(created.correctOptionIndex).toBe(1);
    expect(created.chapter).toBe('Ray Optics');
    expect(created.authorId).toBe('t-1');
    // It is the teacher's question, so it will show up in their own picker.
    expect(created.teacherId).toBe('t-1');
  });

  it('swaps the option grid for a key + tolerance when the type is numerical', () => {
    render(<QuestionPicker {...baseProps} questions={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /write a question/i }));
    const form = screen.getByRole('group', { name: /write a new question/i });

    fireEvent.change(within(form).getByLabelText(/question type/i), {
      target: { value: 'numerical' },
    });

    expect(within(form).getByLabelText(/correct answer/i)).toBeTruthy();
    expect(within(form).getByLabelText(/tolerance/i)).toBeTruthy();
    expect(within(form).queryAllByRole('textbox', { name: /^option/i })).toHaveLength(0);

    fireEvent.change(within(form).getByLabelText(/^chapter/i), {
      target: { value: 'Ray Optics' },
    });
    fireEvent.change(within(form).getByLabelText(/^question$/i), {
      target: { value: 'A convex lens of focal length 20 cm forms an image at 60 cm. Find v/u.' },
    });
    fireEvent.change(within(form).getByLabelText(/correct answer/i), { target: { value: '3' } });

    fireEvent.click(within(form).getByRole('button', { name: /save & add to paper/i }));
    const created = baseProps.onCreate.mock.calls[0][0] as Question;
    expect(created.questionType).toBe('numerical');
    expect(created.numericalAnswer).toBe(3);
    // Blank tolerance means exact, not undefined.
    expect(created.numericalTolerance).toBe(0);
    expect(created.options).toHaveLength(0);
  });

  it('refuses to save a multi-correct with no key and says why', () => {
    render(<QuestionPicker {...baseProps} questions={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /write a question/i }));
    const form = screen.getByRole('group', { name: /write a new question/i });

    fireEvent.change(within(form).getByLabelText(/question type/i), {
      target: { value: 'multi_correct' },
    });
    fireEvent.change(within(form).getByLabelText(/^chapter/i), { target: { value: 'Ray Optics' } });
    fireEvent.change(within(form).getByLabelText(/^question$/i), {
      target: { value: 'Which of the following are true for a concave mirror?' },
    });
    within(form)
      .getAllByRole('textbox', { name: /^option [a-d]$/i })
      .forEach((box, index) => fireEvent.change(box, { target: { value: `Choice ${index}` } }));

    const save = within(form).getByRole('button', { name: /save & add to paper/i });
    expect(save.hasAttribute('disabled')).toBe(true);
    expect(within(form).getByText(/tick at least one correct/i)).toBeTruthy();
    expect(baseProps.onCreate).not.toHaveBeenCalled();
  });

  it('names the duplicate instead of quietly filing a second copy', () => {
    const existing = [q({ id: 'old-1', questionText: 'A glass slab of thickness 6 cm is placed on paper. Find the shift.' })];
    render(<QuestionPicker {...baseProps} questions={existing} />);
    fireEvent.click(screen.getByRole('button', { name: /write a question/i }));
    const form = screen.getByRole('group', { name: /write a new question/i });

    fireEvent.change(within(form).getByLabelText(/^chapter/i), { target: { value: 'Ray Optics' } });
    fireEvent.change(within(form).getByLabelText(/^question$/i), {
      target: { value: 'A glass slab of thickness 6 cm is placed on paper. Find the shift.' },
    });
    within(form)
      .getAllByRole('textbox', { name: /^option [a-d]$/i })
      .forEach((box, index) => fireEvent.change(box, { target: { value: `Choice ${index}` } }));
    fireEvent.click(within(form).getByLabelText(/mark option a correct/i));

    // Warned, not blocked: the teacher may still save (e.g. a different key).
    expect(within(form).getByText(/already in your bank/i)).toBeTruthy();
    expect(within(form).getByRole('button', { name: /save & add to paper/i }).hasAttribute('disabled')).toBe(false);
  });
});

describe('QuestionPicker — filters and shortcuts', () => {
  const bank = [
    q({ id: 'a1', chapter: 'Ray Optics', topic: 'Refraction' }),
    q({ id: 'a2', chapter: 'Ray Optics', topic: 'Lenses' }),
    q({ id: 'b1', chapter: 'Laws of Motion', topic: 'Friction', difficulty: 'Hard' }),
  ];

  it('narrows by chapter chip and keeps the other chapters countable', () => {
    render(<QuestionPicker {...baseProps} questions={bank} selectedIds={[]} />);

    const chip = screen.getByRole('button', { name: /ray optics · 2/i });
    fireEvent.click(chip);

    // Both chapters still offered — the list you chose from must not empty out.
    expect(screen.getByRole('button', { name: /laws of motion · 1/i })).toBeTruthy();
    expect(screen.getByText(/2 of 3 match/i)).toBeTruthy();
  });

  it('adds N random questions from the filtered pool', () => {
    render(<QuestionPicker {...baseProps} questions={bank} selectedIds={[]} />);

    fireEvent.change(screen.getByLabelText(/number of questions/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /pick at random/i }));

    expect(baseProps.onAddMany).toHaveBeenCalledTimes(1);
    const ids = baseProps.onAddMany.mock.calls[0][0] as string[];
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('builds an auto-paper spread across the chapters in scope', () => {
    render(<QuestionPicker {...baseProps} questions={bank} selectedIds={[]} />);

    fireEvent.change(screen.getByLabelText(/number of questions/i), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /auto-paper/i }));

    const ids = baseProps.onAddMany.mock.calls[0][0] as string[];
    const chapters = ids.map((id) => bank.find((row) => row.id === id)?.chapter);
    expect(new Set(chapters)).toEqual(new Set(['Ray Optics', 'Laws of Motion']));
  });

  it('pins a selection at the top even when it falls outside the filter', () => {
    render(<QuestionPicker {...baseProps} questions={bank} selectedIds={['b1']} />);

    // b1 is not in the selected chapter filter, but a pick must stay undoable.
    fireEvent.click(screen.getByRole('button', { name: /ray optics · 2/i }));
    expect((screen.getByRole('checkbox', { name: /laws of motion/i }) as HTMLInputElement).checked).toBe(true);
  });
});
