/** @vitest-environment jsdom */
/**
 * My Batches — the card is the template's (classes.html): facts, a class
 * average from real marked papers, and the three actions Gradebook / Plans /
 * Report. This test pins that each action goes somewhere and that the
 * self-invented roster table has not crept back in.
 */
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import TeacherBatches from '../TeacherBatches';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../../types';

const batch: Batch = {
  id: 'b1',
  institutionId: 'i1',
  name: '11B Chemistry',
  targetExam: 'NEET UG',
  standardClass: 'Class 11',
  teacherName: 'T',
  teacherId: 'u1',
  studentCount: 2,
  schedule: 'Mon, Wed, Fri (4:00 PM - 7:30 PM)',
  assignedTests: ['t1'],
};

const students: EnrolledStudent[] = [
  { studentId: 's1', studentName: 'Aarav Sen', batchId: 'b1', enrolledAt: '2026-09-01' },
  { studentId: 's2', studentName: 'Meera Rao', batchId: 'b1', enrolledAt: '2026-09-02' },
];

const tests = [
  { id: 't1', title: 'Atomic structure test', scheduledAt: '2026-10-20T09:30:00.000Z' },
] as unknown as Test[];

const paper = (student: string, pct: number): TestAttempt =>
  ({
    id: student,
    testId: 't1',
    testTitle: 'Atomic structure test',
    userId: student,
    userName: student,
    userSchoolConnectId: student,
    targetExam: 'NEET UG',
    startedAt: '',
    completedAt: '',
    totalQuestions: 10,
    attemptedQuestions: 10,
    correctAnswers: 5,
    incorrectAnswers: 5,
    unattempted: 0,
    score: pct,
    maxScore: 100,
    accuracy: pct,
    percentile: null,
    timeSpentSeconds: 10,
    subjectScores: {},
    questionResponses: {},
  }) as TestAttempt;

const handlers = {
  onClearFilter: vi.fn(),
  onOpenChat: vi.fn(),
  onOpenGradebook: vi.fn(),
  onOpenPlans: vi.fn(),
  onOpenReport: vi.fn(),
};

const renderBatches = () =>
  render(
    <TeacherBatches
      batches={[batch]}
      students={students}
      tests={tests}
      attempts={[paper('s1', 70), paper('s2', 90)]}
      isLinkedToInstitution
      institutionName="West High"
      independentNote=""
      independentActionLabel="Message"
      batchFilter=""
      {...handlers}
    />,
  );

afterEach(() => {
  cleanup();
  Object.values(handlers).forEach((fn) => fn.mockClear());
});

describe('TeacherBatches', () => {
  it('offers the template’s three actions and opens each one', () => {
    renderBatches();
    for (const [label, handler] of [
      ['Gradebook', handlers.onOpenGradebook],
      ['Plans', handlers.onOpenPlans],
      ['Report', handlers.onOpenReport],
    ] as const) {
      const button = screen.getByRole('button', { name: label });
      fireEvent.click(button);
      expect(handler).toHaveBeenCalledWith(batch.id);
    }
  });

  it('has no roster button or roster table', () => {
    renderBatches();
    expect(screen.queryByRole('button', { name: /roster/i })).toBeNull();
    expect(screen.queryByText(/student roster/i)).toBeNull();
  });

  it('opens the selected batch’s real students, filters them and returns', () => {
    renderBatches();
    fireEvent.click(screen.getByRole('button', {name: /View students/}));
    expect(screen.getByText('Aarav Sen')).toBeTruthy();
    expect(screen.getByLabelText('Recorded average 70%')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox', {name: 'Search students'}), {target: {value: 'Meera'}});
    expect(screen.queryByText('Aarav Sen')).toBeNull();
    expect(screen.getByText('Meera Rao')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: /All batches/}));
    expect(screen.getByText('11B Chemistry')).toBeTruthy();
  });

  it('draws the template sparkline from real per-paper averages', () => {
    const twoPapers = [
      { id: 't1', title: 'Atomic structure test', scheduledAt: '2026-10-20T09:30:00.000Z' },
      { id: 't2', title: 'Bonding test', scheduledAt: '2026-10-25T09:30:00.000Z' },
    ] as unknown as Test[];
    const mark = (student: string, testId: string, pct: number) =>
      ({ ...paper(student, pct), id: `${student}-${testId}`, testId }) as TestAttempt;
    render(
      <TeacherBatches
        batches={[batch]}
        students={students}
        tests={twoPapers}
        attempts={[
          mark('s1', 't1', 70),
          mark('s2', 't1', 90),
          mark('s1', 't2', 50),
          mark('s2', 't2', 70),
        ]}
        isLinkedToInstitution
        institutionName="West High"
        independentNote=""
        independentActionLabel="Message"
        batchFilter=""
        {...handlers}
      />,
    );

    // 80% then 60% across the two papers — the line is the data, not decoration.
    const spark = screen.getByRole('img', {
      name: /Assessment averages this term: 80%, 60%/i,
    });
    expect(spark.querySelector('path')?.getAttribute('d')).toMatch(/^M4 /);
    expect(spark.querySelectorAll('circle')).toHaveLength(1);
  });

  it('draws the slot even with one paper or none — the graph is never simply missing', () => {
    const { unmount } = render(
      <TeacherBatches
        batches={[batch]}
        students={students}
        tests={tests}
        attempts={[paper('s1', 72)]}
        isLinkedToInstitution
        institutionName="West High"
        independentNote=""
        independentActionLabel="Message"
        batchFilter=""
        {...handlers}
      />,
    );
    const one = screen.getByRole('img', { name: /Ek hi paper marked hua hai: 72%/i });
    expect(one.getAttribute('class')).toContain('is-partial');
    expect(one.querySelector('circle')).toBeTruthy();
    unmount();

    render(
      <TeacherBatches
        batches={[batch]}
        students={students}
        tests={tests}
        attempts={[]}
        isLinkedToInstitution
        institutionName="West High"
        independentNote=""
        independentActionLabel="Message"
        batchFilter=""
        {...handlers}
      />,
    );
    const none = screen.getByRole('img', { name: /Abhi koi marked paper nahi/i });
    expect(none.getAttribute('class')).toContain('is-partial');
    expect(none.querySelector('circle')).toBeNull();
  });

  it('prints a real delta against the previous paper, with the down tone', () => {
    const twoPapers = [
      { id: 't1', title: 'Atomic structure test', scheduledAt: '2026-10-20T09:30:00.000Z' },
      { id: 't2', title: 'Bonding test', scheduledAt: '2026-10-25T09:30:00.000Z' },
    ] as unknown as Test[];
    const mark = (student: string, testId: string, pct: number) =>
      ({ ...paper(student, pct), id: `${student}-${testId}`, testId }) as TestAttempt;
    render(
      <TeacherBatches
        batches={[batch]}
        students={students}
        tests={twoPapers}
        attempts={[
          mark('s1', 't1', 80),
          mark('s1', 't2', 60),
          mark('s2', 't2', 50),
        ]}
        isLinkedToInstitution
        institutionName="West High"
        independentNote=""
        independentActionLabel="Message"
        batchFilter=""
        {...handlers}
      />,
    );
    // 80% then 55% — a 25 pt fall, so the template's is-down tone applies.
    const diff = screen.getByText(/25 pts vs last paper/i);
    expect(diff.className).toContain('is-down');
  });

  it('closes the grid with the template’s glance tile', () => {
    // A paper due tomorrow, so the tile is not a slave to the wall clock.
    const soon = [
      {
        id: 't1',
        title: 'Atomic structure test',
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      },
    ] as unknown as Test[];
    render(
      <TeacherBatches
        batches={[batch]}
        students={students}
        tests={soon}
        attempts={[]}
        isLinkedToInstitution
        institutionName="West High"
        independentNote=""
        independentActionLabel="Message"
        batchFilter=""
        {...handlers}
      />,
    );
    expect(screen.getByText(/Next 7 days/i)).toBeTruthy();
    expect(screen.getByText(/1 paper across 1 batch/i)).toBeTruthy();
    const link = screen.getByRole('button', { name: /Assignments kholo/i });
    fireEvent.click(link);
    expect(handlers.onOpenPlans).toHaveBeenCalledTimes(1);
  });

  it('states the class average it really has', () => {
    renderBatches();
    expect(screen.getByText('Class average')).toBeTruthy();
    expect(screen.getByText('80')).toBeTruthy(); // (70 + 90) / 2
    expect(screen.getByText(/from 2 marked papers/i)).toBeTruthy();
    expect(screen.getByText('Atomic structure test')).toBeTruthy();
  });
});

describe('phone batches layout', () => {
  it('uses actual cohort counts and retains filter controls', () => {
    renderBatches();
    expect(screen.getByText('2 Students')).toBeTruthy();
    expect(screen.getByText('1 batch · West High')).toBeTruthy();
    const filters = screen.getByRole('button', { name: 'Filter & sort batches' });
    expect(filters.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(filters);
    expect(filters.getAttribute('aria-expanded')).toBe('true');
    fireEvent.change(screen.getByPlaceholderText('Search a batch'), { target: { value: 'Chemistry' } });
    fireEvent.click(filters);
    expect(screen.getByRole('button', { name: /filters active/ })).toBeTruthy();
  });
});
