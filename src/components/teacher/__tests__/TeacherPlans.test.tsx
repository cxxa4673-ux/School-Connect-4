/** @vitest-environment jsdom */
/**
 * Lesson plans — the template's week board.
 *
 * Pins the structure the template draws: five day columns, a plan card with its
 * slot, class, title, objectives and resources, the taught/ready/draft state,
 * an Edit panel, and the dashed Add plan under every column.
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
  it('opens the selected batch and defaults new plans to it', () => {
    render(<TeacherPlans batches={batches} initialBatchId="b2" />);
    expect((screen.getByLabelText('Filter by batch') as HTMLSelectElement).value).toBe('b2');
    fireEvent.click(screen.getByRole('button', { name: 'Add a plan for Monday' }));
    expect((screen.getByLabelText('Batch for this plan') as HTMLSelectElement).value).toBe('b2');
  });

  it('draws the template board: five weekday columns, Monday first', () => {
    render(<TeacherPlans batches={batches} />);
    expect(screen.getByRole('region', { name: 'Monday' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Friday' })).toBeTruthy();
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      expect(screen.getByRole('button', { name: `Add a plan for ${day}` })).toBeTruthy();
    }
    expect(screen.queryByRole('region', { name: 'Saturday' })).toBeNull();
  });

  it('switches the mobile day without losing an unfinished plan', () => {
    render(<TeacherPlans batches={batches} />);
    const days = screen.getByRole('group', { name: 'Choose a plan day' });
    fireEvent.click(within(days).getByRole('button', { name: /^Show Monday/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a plan for Monday' }));
    fireEvent.change(screen.getByLabelText('Plan title'), { target: { value: 'Unfinished lesson' } });
    fireEvent.click(within(days).getByRole('button', { name: /^Show Tuesday/ }));
    expect(screen.getByRole('region', { name: 'Tuesday' }).getAttribute('data-mobile-day')).toBe('active');
    fireEvent.click(within(days).getByRole('button', { name: /^Show Monday/ }));
    expect((screen.getByLabelText('Plan title') as HTMLInputElement).value).toBe('Unfinished lesson');
    fireEvent.click(screen.getByRole('button', { name: 'Save plan' }));
    expect(storedPlans()[0].title).toBe('Unfinished lesson');
  });

  it('refuses a plan with no title and writes nothing', () => {
    render(<TeacherPlans batches={batches} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a plan for Monday' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save plan' }));
    expect(screen.getByRole('alert').textContent).toMatch(/title/i);
    expect(storedPlans()).toHaveLength(0);
  });

  it('saves a plan with its objectives and resources into the account bucket', () => {
    render(<TeacherPlans batches={batches} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a plan for Monday' }));
    fireEvent.change(screen.getByLabelText('Plan title'), {
      target: { value: 'Rates of reaction: practical' },
    });
    fireEvent.change(screen.getByLabelText('Period and time'), { target: { value: 'P2 · 09:50' } });
    fireEvent.change(screen.getByLabelText('Objectives'), {
      target: { value: 'Measure rate by collecting gas\nRecord results with units' },
    });
    fireEvent.change(screen.getByLabelText('Resources'), {
      target: { value: 'Magnesium ribbon\nGas syringes × 8' },
    });
    fireEvent.change(screen.getByLabelText('Batch for this plan'), { target: { value: 'b1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save plan' }));

    const monday = screen.getByRole('region', { name: 'Monday' });
    expect(within(monday).getByText('Rates of reaction: practical')).toBeTruthy();
    expect(within(monday).getByText('P2 · 09:50')).toBeTruthy();
    expect(within(monday).getByText('Measure rate by collecting gas')).toBeTruthy();
    expect(within(monday).getByText('Magnesium ribbon')).toBeTruthy();
    expect(within(monday).getByText('Draft')).toBeTruthy();

    const plans = storedPlans();
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({
      title: 'Rates of reaction: practical',
      slot: 'P2 · 09:50',
      batchId: 'b1',
      status: 'draft',
      objectives: ['Measure rate by collecting gas', 'Record results with units'],
      resources: ['Magnesium ribbon', 'Gas syringes × 8'],
    });
  });

  it('edits a plan to Taught and deletes it', () => {
    render(<TeacherPlans batches={batches} />);
    addPlan('Wednesday', 'Mole concept recap');

    fireEvent.click(screen.getByRole('button', { name: /Edit Mole concept recap/ }));
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'taught' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save plan' }));

    expect(screen.getByText('Taught')).toBeTruthy();
    expect(storedPlans()[0].status).toBe('taught');

    fireEvent.click(screen.getByRole('button', { name: /Edit Mole concept recap/ }));
    fireEvent.click(screen.getByRole('button', { name: /Delete Mole concept recap/ }));
    expect(within(document.body).queryByText('Mole concept recap')).toBeNull();
    expect(storedPlans()).toHaveLength(0);
  });

  it('counts the week and filters the board by batch', () => {
    render(<TeacherPlans batches={batches} />);
    addPlan('Tuesday', 'Chemistry plan');
    addPlan('Tuesday', 'Physics plan', 'b2');

    const stats = screen.getByLabelText('This week');
    // "2 lessons" is the first stat; the two status counts are 0 each.
    expect(within(stats).getAllByText('2')[0]).toBeTruthy();
    expect(within(stats).getAllByText('lessons', { exact: false }).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText('Filter by batch'), { target: { value: 'b2' } });
    expect(screen.getByText('Physics plan')).toBeTruthy();
    expect(screen.queryByText('Chemistry plan')).toBeNull();
  });

  it('keeps one composer open, so a second day cannot discard a draft', () => {
    render(<TeacherPlans batches={batches} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a plan for Monday' }));
    fireEvent.change(screen.getByLabelText('Plan title'), { target: { value: 'Half-typed plan' } });

    expect(
      (screen.getByRole('button', { name: 'Add a plan for Tuesday' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(
      (screen.getByRole('button', { name: 'Add a plan for Tuesday' }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('orders a day by period and survives legacy rows (notes, no title)', () => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1));
    const mondayKey = [
      monday.getFullYear(),
      String(monday.getMonth() + 1).padStart(2, '0'),
      String(monday.getDate()).padStart(2, '0'),
    ].join('-');

    localStorage.setItem(
      'sc_teacher_records_teacher-1',
      JSON.stringify({
        attendance: {},
        assignments: [],
        settings: { classTarget: 70 },
        plans: [
          {
            id: 'legacy-plan',
            batchId: 'b1',
            date: mondayKey,
            notes: 'Read the graph\nFind the gradient',
            done: true,
          },
          {
            id: 'late-plan',
            batchId: 'b1',
            date: mondayKey,
            title: 'Afternoon lab',
            slot: 'P5 · 14:00',
            objectives: ['Wire the circuit'],
            resources: [],
            status: 'ready',
            createdAt: '2026-10-01T00:00:00.000Z',
          },
        ],
      }),
    );

    render(<TeacherPlans batches={batches} />);
    const cards = Array.from(document.querySelectorAll('.day-col .plan-card'));
    const titles = cards.map((card) => card.querySelector('.plan-title')?.textContent || '');
    // The row with no slot sorts first; the legacy row keeps what was written
    // and its `done` flag reads as Taught.
    expect(titles).toEqual(['Untitled plan', 'Afternoon lab']);
    const legacy = document.querySelector('[aria-labelledby="plan-legacy-plan"]');
    expect(legacy?.textContent).toContain('Read the graph');
    expect(legacy?.textContent).toContain('Taught');
  });
});
