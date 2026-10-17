/**
 * @vitest-environment jsdom
 *
 * Teacher question bank — behaviour guard.
 *
 * The tab used to be a Tailwind list inside the dashboard. It is now a
 * template-native table, so these assertions cover the parts a visual rewrite
 * most easily breaks: filters, the inline editor's validation, and the
 * confirm-before-withdraw flow.
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TeacherQuestionBank from '../TeacherQuestionBank';
import type { Question } from '../../../types';

const question = (over: Partial<Question>): Question => ({
  id: 'q1',
  subject: 'Physics',
  chapter: 'Kinematics',
  topic: 'Motion',
  examType: 'JEE Main',
  year: 2023,
  questionText: 'A ball is thrown vertically upward with a speed of 20 m/s.',
  questionType: 'single_correct',
  options: ['10 m', '20 m', '30 m', '40 m'],
  correctOptionIndex: 1,
  explanation: 'Use v squared = u squared minus 2 g h.',
  difficulty: 'Medium',
  tags: [],
  ...over,
});

const baseProps = {
  tests: [],
  onUpdate: vi.fn(() => true),
  onDelete: vi.fn(() => true),
  onGoCreate: vi.fn(),
};

describe('TeacherQuestionBank', () => {
  it('lists authored questions and filters them by search and difficulty', () => {
    render(
      <TeacherQuestionBank
        {...baseProps}
        questions={[
          question({ id: 'q1', chapter: 'Kinematics' }),
          question({ id: 'q2', chapter: 'Optics', difficulty: 'Hard', subject: 'Physics' }),
        ]}
      />,
    );

    expect(screen.getByText('Published questions (2)')).toBeTruthy();
    expect(screen.getAllByRole('row')).toHaveLength(3); // header + two rows

    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'optics' } });
    expect(screen.getAllByRole('row')).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Search'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Difficulty'), { target: { value: 'Hard' } });
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('1 of 2 shown')).toBeTruthy();
  });

  it('refuses to save an empty stub and reports why', () => {
    const onUpdate = vi.fn(() => true);
    render(
      <TeacherQuestionBank {...baseProps} onUpdate={onUpdate} questions={[question({})]} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    const editor = document.querySelector('.gb-bank-edit') as HTMLElement;
    expect(editor).toBeTruthy();

    const textarea = within(editor).getByLabelText('Question text') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: 'short' } });
    fireEvent.click(within(editor).getByRole('button', { name: /save changes/i }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/at least 10 characters/i);
  });

  it('saves a valid edit with the option texts the teacher typed', () => {
    const onUpdate = vi.fn(() => true);
    render(
      <TeacherQuestionBank {...baseProps} onUpdate={onUpdate} questions={[question({})]} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /edit/i }));
    const editor = document.querySelector('.gb-bank-edit') as HTMLElement;
    const options = Array.from(
      editor.querySelectorAll<HTMLInputElement>('input.form-control[maxlength="500"]'),
    );
    fireEvent.change(options[2], { target: { value: '25 m' } });
    fireEvent.click(within(editor).getByRole('button', { name: /save changes/i }));

    expect(onUpdate).toHaveBeenCalledTimes(1);
    const [id, patch] = onUpdate.mock.calls[0] as unknown as [string, Partial<Question>];
    expect(id).toBe('q1');
    expect(patch.options?.[2]).toBe('25 m');
    expect(patch.questionText).toMatch(/vertically upward/);
  });

  it('asks for confirmation before withdrawing a question', () => {
    const onDelete = vi.fn(() => true);
    render(
      <TeacherQuestionBank {...baseProps} onDelete={onDelete} questions={[question({})]} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /confirm/i }));
    expect(onDelete).toHaveBeenCalledWith('q1');
  });

  it('shows the empty state with a working create shortcut', () => {
    const onGoCreate = vi.fn();
    render(<TeacherQuestionBank {...baseProps} questions={[]} onGoCreate={onGoCreate} />);

    expect(document.querySelector('.gb-bank-empty')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /add your first question/i }));
    expect(onGoCreate).toHaveBeenCalled();
  });
});
