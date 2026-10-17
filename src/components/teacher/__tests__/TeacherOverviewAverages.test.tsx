/**
 * @vitest-environment jsdom
 *
 * Teacher overview — class averages and accuracy sparkline.
 *
 * The template shows a "class averages" panel. School-Connect has no marks
 * table, so the panel is derived from real submitted attempts only. These
 * assertions pin the honesty rules:
 *
 *   • a batch average counts attempts by students on THAT batch only,
 *   • a batch with no attempts reads "—", never a made-up number,
 *   • the sparkline appears only once there are two real attempts.
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import TeacherOverview from '../TeacherOverview';
import type {
  Batch,
  EnrolledStudent,
  Question,
  Test,
  TestAttempt,
  UserProfile,
} from '../../../types';

const user = {
  id: 't1',
  name: 'Tanay Teacher',
  role: 'teacher',
} as unknown as UserProfile;

const batch = (id: string, name: string): Batch => ({
  id,
  institutionId: 'i1',
  name,
  targetExam: 'JEE Main',
  standardClass: 'Class 12',
  teacherName: 'Tanay Teacher',
  teacherId: 't1',
  studentCount: 2,
  schedule: 'Mon–Fri · 6 pm',
});

const student = (studentId: string, batchId: string): EnrolledStudent => ({
  studentId,
  studentName: `Student ${studentId}`,
  batchId,
  enrolledAt: '2026-01-01T00:00:00.000Z',
});

const attempt = (over: Partial<TestAttempt>): TestAttempt =>
  ({
    id: 'a1',
    testId: 'test-1',
    testTitle: 'Kinematics drill',
    userId: 'u1',
    userName: 'Student',
    userSchoolConnectId: 'SC-STU-1',
    targetExam: 'JEE Main',
    startedAt: '2026-02-01T00:00:00.000Z',
    completedAt: '2026-02-01T01:00:00.000Z',
    totalQuestions: 10,
    attemptedQuestions: 10,
    correctAnswers: 6,
    incorrectAnswers: 4,
    unattempted: 0,
    score: 24,
    maxScore: 40,
    accuracy: 60,
    percentile: null,
    timeSpentSeconds: 1800,
    subjectScores: {},
    questionResponses: {},
    ...over,
  }) as TestAttempt;

const test = { id: 'test-1', title: 'Kinematics drill' } as Test;

const props = {
  currentUser: user,
  isLinkedToInstitution: true,
  institutionName: 'Aurora Academy',
  institutionStudents: 40,
  questions: [] as Question[],
  doubts: [],
  doubtChannels: [],
  listings: 0,
  reviewCount: 0,
  avgRating: 0,
  goTo: vi.fn(),
  openChat: vi.fn(),
  openGroups: vi.fn(),
  openSyllabus: vi.fn(),
  openLibrary: vi.fn(),
  previewTest: vi.fn(),
};

describe('TeacherOverview — class averages', () => {
  it('averages only attempts by students on that batch', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics'), batch('b2', '12B Chemistry')]}
        students={[student('SC-STU-1', 'b1'), student('SC-STU-2', 'b1'), student('SC-STU-3', 'b2')]}
        tests={[test]}
        attempts={[
          attempt({ id: 'a1', userSchoolConnectId: 'SC-STU-1', accuracy: 60 }),
          attempt({ id: 'a2', userSchoolConnectId: 'SC-STU-2', accuracy: 80 }),
          // On b2 only, so it must not leak into b1's average.
          attempt({ id: 'a3', userSchoolConnectId: 'SC-STU-3', accuracy: 10 }),
        ]}
      />,
    );

    const rows = Array.from(document.querySelectorAll('.gb-avg-list > li')).map((row) =>
      (row.textContent || '').replace(/\s+/g, ' ').trim(),
    );

    const b1 = rows.find((row) => row.includes('12A Physics'));
    const b2 = rows.find((row) => row.includes('12B Chemistry'));

    expect(b1).toContain('70%');
    expect(b1).toContain('2 attempts');
    expect(b2).toContain('10%');
  });

  it('shows a dash instead of inventing an average for a batch with no attempts', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics')]}
        students={[student('SC-STU-1', 'b1')]}
        tests={[test]}
        attempts={[]}
      />,
    );

    const row = document.querySelector('.gb-avg-list > li') as HTMLElement;
    expect(row.textContent).toContain('—');
    expect(row.textContent).toMatch(/no attempts yet/i);
    expect(document.querySelector('.gb-spark')).toBeNull();
  });

  it('draws one point per real attempt once there are at least two', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics')]}
        students={[student('SC-STU-1', 'b1'), student('SC-STU-2', 'b1')]}
        tests={[test]}
        attempts={[
          attempt({ id: 'a1', userSchoolConnectId: 'SC-STU-1', accuracy: 40 }),
          attempt({ id: 'a2', userSchoolConnectId: 'SC-STU-2', accuracy: 90 }),
        ]}
      />,
    );

    const spark = document.querySelector('.gb-spark polyline') as SVGPolylineElement;
    expect(spark).toBeTruthy();
    expect(spark.getAttribute('points')?.split(' ')).toHaveLength(2);
    expect(screen.getByRole('img', { name: /last 2 attempts/i })).toBeTruthy();
  });

  it('does not claim an average when the batch has nobody on it', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', 'Empty Batch')]}
        students={[]}
        tests={[test]}
        attempts={[attempt({ accuracy: 99 })]}
      />,
    );

    expect(document.querySelector('.gb-avg-list')).toBeNull();
    expect(screen.getByText(/averages appear once a batch has a roster/i)).toBeTruthy();
  });
});
