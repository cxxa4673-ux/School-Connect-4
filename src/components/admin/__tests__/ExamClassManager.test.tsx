/**
 * @vitest-environment jsdom
 */
/**
 * "Add Exam" / "Add Class" in the admin Curriculum & Exams tab.
 *
 * REGRESSION: the context guarded these writes on `role === 'institution_admin'`
 * and returned void, so in the Platform Admin Console (an ordinary account with
 * the platform-admin capability) the click did nothing while the panel still
 * flashed "added and synced to database". The write now reports its outcome and
 * the panel shows the real result.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const state: {
  exams: string[];
  classes: string[];
  canManageCatalog: boolean;
} = { exams: ['JEE Main'], classes: ['Class 10'], canManageCatalog: true };

let examSync: Promise<{ ok: boolean; message?: string }> | undefined;

const addExam = vi.fn((v: string) =>
  state.canManageCatalog
    ? (state.exams.push(v), { ok: true, sync: examSync })
    : { ok: false, message: 'Only an institution admin or the platform admin can change the shared exam/class catalog.' }
);
const addClass = vi.fn((v: string) =>
  state.canManageCatalog ? (state.classes.push(v), { ok: true }) : { ok: false, message: 'Not allowed.' }
);

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({
    exams: state.exams,
    classes: state.classes,
    addExam,
    addClass,
    removeExam: () => ({ ok: true }),
    removeClass: () => ({ ok: true }),
    canManageCatalog: state.canManageCatalog,
  }),
}));

import { ExamClassManager } from '../ExamClassManager';

describe('ExamClassManager', () => {
  it('adds a custom exam and reports success', () => {
    state.canManageCatalog = true;
    render(<ExamClassManager />);
    fireEvent.change(screen.getByLabelText('New exam name'), { target: { value: 'IIT JAM' } });
    fireEvent.click(screen.getByRole('button', { name: /add exam/i }));
    expect(addExam).toHaveBeenCalledWith('IIT JAM');
    expect(screen.getByRole('status').textContent).toMatch(/IIT JAM/);
  });

  it('replaces the optimistic toast when the database refuses the row', async () => {
    state.canManageCatalog = true;
    examSync = Promise.resolve({ ok: false, message: 'Database ne ye entry reject kar di.' });
    render(<ExamClassManager />);
    fireEvent.change(screen.getByLabelText('New exam name'), { target: { value: 'IAT' } });
    fireEvent.click(screen.getByRole('button', { name: /add exam/i }));
    await screen.findByText(/reject kar di/i);
    examSync = undefined;
  });

  it('never claims success when the account cannot edit the catalog', () => {
    state.canManageCatalog = false;
    render(<ExamClassManager />);
    fireEvent.change(screen.getByLabelText('New class name'), { target: { value: 'Class 13' } });
    fireEvent.click(screen.getByRole('button', { name: /add class/i }));
    const texts = screen.getAllByRole('status').map((n) => n.textContent || '');
    expect(texts.some((t) => /Not allowed|catalog rights/i.test(t))).toBe(true);
    expect(texts.some((t) => /added and synced/i.test(t))).toBe(false);
  });
});
