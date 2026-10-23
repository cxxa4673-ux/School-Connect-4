/** @vitest-environment jsdom */
/**
 * CBT Studio — the two panes beside the composer.
 *
 * Pins the things a teacher decides with them:
 *   • coverage is attempts ÷ the roster of the paper's BATCHES (not the school);
 *   • a draft can be published, a live paper can be closed;
 *   • deleting asks first;
 *   • material cannot be "published to Library" without a file or link.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CbtMaterialPane, CbtPublishedPane } from '../TeacherCbtStudio';
import type { Batch, EnrolledStudent, ResourceItem, Test } from '../../../types';

const updateTest = vi.fn(() => true);
const deleteTest = vi.fn();
const startCBTTest = vi.fn();
const addMarketplaceItem = vi.fn();

const signedIn = {
  currentUser: {
    id: 'teacher-1',
    role: 'teacher',
    name: 'Vandana Rao',
    schoolConnectId: 'SC-TCH-1',
    institutionId: 'inst-1',
  },
  updateTest,
  deleteTest,
  startCBTTest,
  addMarketplaceItem,
};

vi.mock('../../../context/AppContext', () => ({
  useApp: () => signedIn,
  useOptionalApp: () => signedIn,
}));

vi.mock('../../../services/uploadService', () => ({
  uploadBookFile: vi.fn(async () => ({ ok: true, url: 'https://cdn.example/notes.pdf' })),
  MAX_BOOK_BYTES: 10 * 1024 * 1024,
}));

vi.mock('../../../services/storeService', () => ({
  saveItemContent: vi.fn(async () => true),
}));

const batches = [
  { id: 'b-12a', name: '12A Physics' },
  { id: 'b-12b', name: '12B Physics' },
] as unknown as Batch[];

const students = [
  { studentId: 'SC-1', studentName: 'Aarav', batchId: 'b-12a', enrolledAt: '2026-04-01' },
  { studentId: 'SC-2', studentName: 'Zoya', batchId: 'b-12a', enrolledAt: '2026-04-01' },
  { studentId: 'SC-3', studentName: 'Ishaan', batchId: 'b-12b', enrolledAt: '2026-04-01' },
] as unknown as EnrolledStudent[];

const paper = (over: Partial<Test> = {}): Test =>
  ({
    id: 't-1',
    title: 'Rotational motion',
    durationMinutes: 60,
    totalMarks: 40,
    targetExam: 'JEE Main',
    testType: 'Chapter Test',
    subject: 'Physics',
    standardClass: 'Class 11',
    batchIds: ['b-12a'],
    status: 'published',
    maxAttempts: 1,
    questions: [],
    questionCount: 10,
    instructions: [],
    difficulty: 'Moderate',
    attemptsCount: 0,
    avgScore: 0,
    authorId: 'teacher-1',
    createdAt: '2026-10-20T09:00:00.000Z',
    ...over,
  }) as Test;

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe('CbtPublishedPane', () => {
  it('counts coverage against the paper’s own batches, not the whole school', () => {
    render(
      <CbtPublishedPane
        onFlash={vi.fn()}
        tests={[paper()]}
        attempts={[{ testId: 't-1', userId: 'u1' }, { testId: 't-1', userId: 'u2' }]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    // 12A holds two students; both sat it. 12B is not in scope.
    expect(screen.getByText(/2 of 2 students attempted/)).toBeTruthy();
    expect(screen.getByText(/Class 11 · 12A/)).toBeTruthy();
    expect(screen.getByText(/1 attempt allowed/)).toBeTruthy();
  });

  it('prints a real zero instead of guessing', () => {
    render(
      <CbtPublishedPane
        onFlash={vi.fn()}
        tests={[paper({ batchIds: [] })]}
        attempts={[]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    expect(screen.getByText(/0 of 3 students attempted/)).toBeTruthy();
  });

  it('publishes a draft for real (updateTest, not a toast-only lie)', () => {
    const onFlash = vi.fn();
    render(
      <CbtPublishedPane
        onFlash={onFlash}
        tests={[paper({ status: 'draft' })]}
        attempts={[]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    expect(screen.getByText('Draft')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Publish/ }));
    expect(updateTest).toHaveBeenCalledWith('t-1', { status: 'published' });
    expect(onFlash).toHaveBeenCalledWith('Paper published.', 'ok');
  });

  it('closes a live paper', () => {
    render(
      <CbtPublishedPane
        onFlash={vi.fn()}
        tests={[paper()]}
        attempts={[]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Close now/ }));
    expect(updateTest).toHaveBeenCalledWith('t-1', { status: 'closed' });
  });

  it('asks before deleting', () => {
    render(
      <CbtPublishedPane
        onFlash={vi.fn()}
        tests={[paper()]}
        attempts={[]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Delete/ }));
    expect(deleteTest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Confirm delete/ }));
    expect(deleteTest).toHaveBeenCalledWith('t-1');
  });

  it('previews the paper in place, without handing the window to the engine', () => {
    // Preview used to call startCBTTest, which swaps the whole window for the
    // learner's exam engine — a teacher checking their own paper looked like
    // they had switched role. The preview is now a dialog in this desk.
    render(
      <CbtPublishedPane
        onFlash={vi.fn()}
        tests={[paper()]}
        attempts={[]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Preview/ }));
    expect(startCBTTest).not.toHaveBeenCalled();
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toMatch(/Paper preview/);
    expect(dialog.textContent).toMatch(/no attempt is recorded/i);
    fireEvent.click(screen.getByRole('button', { name: /Close preview/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says so when there is nothing yet', () => {
    render(
      <CbtPublishedPane
        onFlash={vi.fn()}
        tests={[]}
        attempts={[]}
        batches={batches}
        students={students}
        onEdit={vi.fn()}
      />,
    );
    expect(screen.getByText(/No paper yet/)).toBeTruthy();
  });
});

describe('CbtMaterialPane', () => {
  it('refuses to publish material with no file and no link', () => {
    const onFlash = vi.fn();
    render(
      <CbtMaterialPane
        onFlash={onFlash}
        chapters={[]}
        defaultClass="Class 11"
        defaultSubject="Physics"
        materials={[]}
      />,
    );
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Formula sheet' } });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/ }));
    expect(addMarketplaceItem).not.toHaveBeenCalled();
    expect(onFlash).toHaveBeenCalledWith('Upload a PDF or paste a link first.', 'err');
  });

  it('refuses a material with no title', () => {
    const onFlash = vi.fn();
    render(
      <CbtMaterialPane
        onFlash={onFlash}
        chapters={[]}
        defaultClass="Class 11"
        defaultSubject="Physics"
        materials={[]}
      />,
    );
    fireEvent.change(screen.getByLabelText(/or paste a link/), {
      target: { value: 'https://example.com/x.pdf' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/ }));
    expect(addMarketplaceItem).not.toHaveBeenCalled();
    expect(onFlash).toHaveBeenCalledWith('Give the material a title.', 'err');
  });

  it('publishes a school-scoped library item with the class, subject and chapter', () => {
    render(
      <CbtMaterialPane
        onFlash={vi.fn()}
        chapters={['Rotational Motion']}
        defaultClass="Class 11"
        defaultSubject="Physics"
        materials={[]}
      />,
    );
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Formula sheet' } });
    fireEvent.change(screen.getByLabelText(/Chapter \(optional\)/), {
      target: { value: 'Rotational Motion' },
    });
    fireEvent.change(screen.getByLabelText(/or paste a link/), {
      target: { value: 'https://example.com/x.pdf' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish to Library/ }));

    expect(addMarketplaceItem).toHaveBeenCalledTimes(1);
    const item = addMarketplaceItem.mock.calls[0][0] as ResourceItem;
    expect(item.title).toBe('Formula sheet');
    expect(item.classLevel).toBe('Class 11');
    expect(item.subject).toBe('Physics');
    expect(item.chapter).toBe('Rotational Motion');
    // School scope, not global: another school must not receive it.
    expect(item.audience).toBe('school');
    expect(item.schoolId).toBe('inst-1');
    expect(item.authorId).toBe('teacher-1');
  });

  it('lists only this teacher’s uploads', () => {
    const mine = {
      id: 'm1',
      title: 'My notes',
      contentType: 'Notes',
      classLevel: 'Class 11',
      authorId: 'teacher-1',
    } as ResourceItem;
    const others = {
      id: 'm2',
      title: 'Someone else’s notes',
      contentType: 'Notes',
      authorId: 'teacher-9',
    } as ResourceItem;
    render(
      <CbtMaterialPane
        onFlash={vi.fn()}
        chapters={[]}
        defaultClass="Class 11"
        defaultSubject="Physics"
        materials={[mine, others]}
      />,
    );
    expect(screen.getByText('My notes')).toBeTruthy();
    expect(screen.queryByText('Someone else’s notes')).toBeNull();
  });
});
