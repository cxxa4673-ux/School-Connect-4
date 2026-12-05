/** @vitest-environment jsdom */
/**
 * Class performance — the numbers, not the markup.
 *
 * The screen is the only place a teacher reads whole-class statistics, so the
 * arithmetic is pinned here: a student with no submitted paper is absent from
 * the averages (never a zero), "missing" counts expected entries that were
 * never submitted, and the target control moves the "at or above" count.
 */
import React from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

// The screen reads the signed-in teacher only to keep one class target in the
// account bucket (the dashboard chart draws the same line).
vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'teacher-perf-1' } }),
}));
import TeacherPerformance from '../TeacherPerformance';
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
  schedule: '',
};

const students: EnrolledStudent[] = [
  { studentId: 's1', studentName: 'Aarav Sen', batchId: 'b1', enrolledAt: '' },
  { studentId: 's2', studentName: 'Meera Rao', batchId: 'b1', enrolledAt: '' },
  { studentId: 's3', studentName: 'Kabir Shah', batchId: 'b1', enrolledAt: '' },
];

const test = (id: string, title: string): Test =>
  ({
    id,
    title,
    durationMinutes: 30,
    totalMarks: 100,
    targetExam: 'NEET UG',
    testType: 'Chapter Test',
    questions: [],
    instructions: [],
    difficulty: 'Moderate',
    attemptsCount: 0,
    avgScore: 0,
  }) as Test;

const attempt = (student: string, testId: string, pct: number): TestAttempt =>
  ({
    id: `${student}-${testId}`,
    testId,
    testTitle: testId,
    userId: student,
    userName: student,
    userSchoolConnectId: student,
    targetExam: 'NEET UG',
    startedAt: '2026-09-01T00:00:00.000Z',
    completedAt: '2026-09-02T00:00:00.000Z',
    totalQuestions: 10,
    attemptedQuestions: 10,
    correctAnswers: 5,
    incorrectAnswers: 5,
    unattempted: 0,
    score: pct,
    maxScore: 100,
    accuracy: pct,
    percentile: null,
    timeSpentSeconds: 100,
    subjectScores: {},
    questionResponses: {},
  }) as TestAttempt;

const props = {
  batches: [batch],
  students,
  tests: [test('t1', 'Atomic structure test'), test('t2', 'Bonding homework')],
  attempts: [attempt('s1', 't1', 80), attempt('s1', 't2', 90)],
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('TeacherPerformance', () => {
  it('opens the requested class without mixing in another roster', () => {
    const second = { ...batch, id: 'b2', name: '12A Physics' };
    render(<TeacherPerformance {...props} batches={[batch, second]} initialBatchId="b2" />);
    expect((screen.getByLabelText('Class') as HTMLSelectElement).value).toBe('b2');
  });

  it('averages only submitted work and counts the entries nobody handed in', () => {
    render(<TeacherPerformance {...props} />);

    const stats = Array.from(document.querySelectorAll('.stat-value')).map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    expect(screen.getByText('Class average')).toBeTruthy();
    expect(stats[0]).toBe('85.0%'); // (80 + 90) / 2
    expect(stats[1]).toBe('85.0%'); // median of one student
    // One student has marked work; the other two are absent, not "below".
    expect(stats[2]).toBe('1 of 1 marked');
    // 3 students × 2 sat papers = 6 expected entries, 2 submitted.
    expect(stats[3]).toBe('4');
    expect(screen.getAllByText('Aarav Sen').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Meera Rao')).toHaveLength(0); // no marks → not ranked
  });

  it('counts a re-sat paper once when reporting missing work', () => {
    // Same student sits t1 twice: two attempts, but only two (student, paper)
    // cells are filled — the class total must not shrink because of a retake.
    render(
      <TeacherPerformance
        {...props}
        attempts={[
          attempt('s1', 't1', 80),
          { ...attempt('s1', 't1', 60), id: 'a-retake', completedAt: '2026-09-03T00:00:00.000Z' },
          attempt('s1', 't2', 90),
        ]}
      />,
    );
    const stats = Array.from(document.querySelectorAll('.stat-value')).map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    // 3 students × 2 sat papers = 6 expected, 2 distinct submitted.
    expect(stats[3]).toBe('4');
  });

  it('moves the target and with it the "at or above" count', () => {
    render(<TeacherPerformance {...props} />);
    const target = screen.getByLabelText('Target percentage') as HTMLInputElement;
    const above = () => document.querySelectorAll('.stat-value')[2].textContent || '';
    fireEvent.change(target, { target: { value: '90' } });
    expect(above().replace(/\s+/g, ' ').trim()).toBe('0 of 1 marked'); // 85.0 < 90
    fireEvent.change(target, { target: { value: '80' } });
    expect(above().replace(/\s+/g, ' ').trim()).toBe('1 of 1 marked');
  });

  it('keeps one class target with the dashboard instead of a private 50', () => {
    render(<TeacherPerformance {...props} />);
    const target = screen.getByLabelText('Target percentage') as HTMLInputElement;
    // No saved preference yet: the desk's own default, not a second number.
    expect(target.value).toBe('70');
    fireEvent.change(target, { target: { value: '65' } });
    const stored = JSON.parse(localStorage.getItem('sc_teacher_records_teacher-perf-1') || '{}');
    expect(stored.settings.classTarget).toBe(65);

    // A saved preference is what the report opens with.
    cleanup();
    render(<TeacherPerformance {...props} />);
    expect((screen.getByLabelText('Target percentage') as HTMLInputElement).value).toBe('65');
  });

  it('prints a genuine zero rather than "no marked work"', () => {
    const zero = {
      ...props,
      attempts: [attempt('s1', 't1', 0)],
    };
    render(<TeacherPerformance {...zero} />);
    const stats = Array.from(document.querySelectorAll('.stat-value')).map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    expect(stats[0]).toBe('0.0%');
    expect(stats[1]).toBe('0.0%');
  });

  it('shows the report table only when asked', () => {
    render(<TeacherPerformance {...props} />);
    const toggle = screen.getAllByRole('button', { name: /show table/i })[0];
    fireEvent.click(toggle);
    expect(screen.getByRole('table', { name: /students per average band/i })).toBeTruthy();
  });
});
