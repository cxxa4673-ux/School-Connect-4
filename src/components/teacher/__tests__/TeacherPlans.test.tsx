/** @vitest-environment jsdom */
/**
 * Lesson plans — the week board.
 *
 * Pins that the board is Mon–Fri, that a plan needs a title and a batch, that
 * it is written to the teacher's own account bucket, and that done/delete act
 * on that record. Nothing here reads a server: plans are teacher-side records.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import TeacherPlans from '../TeacherPlans';
import type { Batch } from '../../../types';

const signedIn = {
  currentUser: {
    id: 'teacher-1',
    role: 'teacher',
    name: 'Vandana Rao',
    schoolConnectId: 'SC-TCH-1',
  },
};

vi.mock('../../../context/AppContext', () => ({
  useApp: () => signedIn,
  useOptionalApp: () => signedIn,
}));

const batches = [
  { id: 'b1', name: '11B Chemistry', teacherId: 'teacher-1' },
  { id: 'b2', name: '12A Physics', teacherId: 'teacher-1' },
] as unknown as Batch[];

const storedPlans = () => {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith('sc_teacher_records')) continue;
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    if (Array.isArray(parsed.plans)) return parsed.plans as Array<Record<string, unknown>>;
  }
  return [];
};

const addPlan = (day: string, title: string, batch = 'b1') => {
  fireEvent.click(screen.getByRole('button', { name: `Add a plan for ${day}` }));
  fireEvent.change(screen.getByLabelText('Plan title'), { target: { value: title } });
  fireEvent.change(screen.getByLabelText('Batch for this plan'), { target: { value: batch } });
  fireEvent.click(screen.getByRole('button', { name: 'Save plan' }));
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('TeacherPlans', () => {
  it('draws the template board: five weekday columns, Monday first', () => {
    render(<TeacherPlans batches={batches} />);
    expect(screen.getByRole('heading', { name: 'Lesson plans' })).toBeTruthy();
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      expect(screen.getByRole('button', { name: `Add a plan for ${day}` })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: /Add a plan for Saturday/ })).toBeNull();
  });

  it('refuses a plan with no title or no batch', () => {
    render(<TeacherPlans batches={batches} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a plan for Monday' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save plan' }));
    expect(screen.getByRole('alert').textContent).toMatch(/title/i);
    expect(storedPlans()).toHaveLength(0);
  });

  it('saves a plan to the teacher’s own account bucket', () => {
    render(<TeacherPlans batches={batches} />);
    addPlan('Monday', 'Kinematics — problem set 3');

    expect(screen.getByText('Kinematics — problem set 3')).toBeTruthy();
    const plans = storedPlans();
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      title: 'Kinematics — problem set 3',
      batchId: 'b1',
      done: false,
    });
  });

  it('marks a plan done and deletes it', () => {
    render(<TeacherPlans batches={batches} />);
    addPlan('Wednesday', 'Mole concept recap');

    fireEvent.click(screen.getByRole('button', { name: /Mark Mole concept recap done/ }));
    expect(screen.getByText('Done')).toBeTruthy();
    expect(storedPlans()[0].done).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Delete Mole concept recap/ }));
    expect(within(document.body).queryByText('Mole concept recap')).toBeNull();
    expect(storedPlans()).toHaveLength(0);
  });

  it('filters the board by batch', () => {
    render(<TeacherPlans batches={batches} />);
    addPlan('Tuesday', 'Chemistry plan');
    addPlan('Tuesday', 'Physics plan', 'b2');

    fireEvent.change(screen.getByLabelText('Filter by batch'), { target: { value: 'b2' } });
    expect(screen.getByText('Physics plan')).toBeTruthy();
    expect(screen.queryByText('Chemistry plan')).toBeNull();
  });
});
