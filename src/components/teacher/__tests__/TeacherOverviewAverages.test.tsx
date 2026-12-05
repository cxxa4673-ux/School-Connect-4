/**
 * @vitest-environment jsdom
 *
 * Teacher overview — class averages and accuracy sparkline.
 *
 * The template draws the "class averages" panel as a bar chart with a target
 * line. School-Connect has no marks table, so the bars are derived from real
 * submitted attempts only. These assertions pin the honesty rules:
 *
 *   • a batch average counts attempts by students on THAT batch only,
 *   • a batch with no attempts reads "—", never a made-up number,
 *   • the facts under the chart come from the same numbers the bars draw.
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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
  openStore: vi.fn(),
  previewTest: vi.fn(),
};

describe('TeacherOverview — class averages', () => {
  const marks = () => Array.from(document.querySelectorAll('.chart-plot .mark'));
  const labelOf = (name: string) =>
    marks()
      .map((mark) => mark.getAttribute('aria-label') || '')
      .find((label) => label.startsWith(name));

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

    expect(marks()).toHaveLength(2);
    expect(labelOf('12A Physics')).toBe('12A Physics: 70%');
    expect(labelOf('12B Chemistry')).toBe('12B Chemistry: 10%');
    // Both bars are drawn from those real numbers, not from a placeholder.
    expect(document.querySelectorAll('.chart-plot .bar')).toHaveLength(2);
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

    expect(labelOf('12A Physics')).toBe('12A Physics: no attempts yet');
    expect(marks()[0].textContent).toContain('—');
    // No green bar is painted for a class with nothing to average.
    expect(document.querySelectorAll('.chart-plot .bar')).toHaveLength(0);
    expect(document.querySelectorAll('.chart-plot .bar-empty')).toHaveLength(1);
  });

  it('draws the target line and reads the facts off the same averages', () => {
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

    const target = document.querySelector('.chart-plot .target-line') as SVGLineElement;
    expect(target).toBeTruthy();
    const facts = (document.querySelector('.chart-facts')?.textContent || '').replace(/\s+/g, ' ');
    // One batch, average (40 + 90) / 2 = 65 — below the 70% default target.
    expect(facts).toContain('65%');
    expect(facts).toContain('0 of 1');
  });

  it('stores the target the teacher sets and reads the facts against it', () => {
    localStorage.clear();
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics')]}
        students={[student('SC-STU-1', 'b1')]}
        tests={[test]}
        attempts={[attempt({ id: 'a1', userSchoolConnectId: 'SC-STU-1', accuracy: 80 })]}
      />,
    );

    // 80% is above the 70% default…
    expect(document.querySelector('.chart-facts')?.textContent).toContain('1 of 1');

    fireEvent.click(screen.getByRole('button', { name: /show table/i }));
    const input = screen.getByLabelText(/class target/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '85' } });

    // …and below the target the teacher just set.
    expect(document.querySelector('.chart-facts')?.textContent).toContain('0 of 1');
    const stored = JSON.parse(localStorage.getItem('sc_teacher_records_t1') || '{}');
    expect(stored.settings.classTarget).toBe(85);
    // The table the toggle reveals carries the same target.
    expect(document.querySelector('#avg-table')?.textContent).toContain('85%');
    localStorage.clear();
  });

  it('renders the quick-attendance register in the same row, as the template does', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics')]}
        students={[student('SC-STU-1', 'b1')]}
        tests={[test]}
        attempts={[]}
      />,
    );

    // The second half of the template's dashboard row: the register card, with
    // the learner pills — not a link and not a second list of averages.
    expect(screen.getByText('12A Physics register')).toBeTruthy();
    expect(document.querySelectorAll('.register-grid .reg-chip')).toHaveLength(1);
    expect(document.querySelectorAll('.register-tally .tally')).toHaveLength(3);
  });

  it('keeps the table closed until the teacher asks for it', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics')]}
        students={[student('SC-STU-1', 'b1')]}
        tests={[test]}
        attempts={[attempt({ id: 'a1', userSchoolConnectId: 'SC-STU-1', accuracy: 80 })]}
      />,
    );

    // The template's card shows the chart, not a table with it. The wrap is the
    // one the stylesheet hides while `is-shown` is absent.
    const wrap = document.querySelector('.chart-table-wrap');
    expect(wrap).toBeTruthy();
    expect(wrap?.className).not.toContain('is-shown');

    fireEvent.click(screen.getByRole('button', { name: /show table/i }));
    expect(document.querySelector('.chart-table-wrap')?.className).toContain('is-shown');
    expect(screen.getByRole('button', { name: /hide table/i })).toBeTruthy();
  });

  it('marks the first batch that actually has a roster', () => {
    render(
      <TeacherOverview
        {...props}
        batches={[batch('b1', '12A Physics'), batch('b2', '12B Chemistry')]}
        students={[student('SC-STU-9', 'b2')]}
        tests={[test]}
        attempts={[]}
      />,
    );

    // b1 has no roster, so the dashboard card marks b2 rather than rendering
    // an empty register over an empty batch.
    expect(screen.getByText('12B Chemistry register')).toBeTruthy();
    expect(document.querySelectorAll('.register-grid .reg-chip')).toHaveLength(1);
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
  it('shows real teacher test accuracy in the mobile desk and keeps its actions working', () => {
    const goTo = vi.fn();
    const openChat = vi.fn();
    render(<TeacherOverview {...props} goTo={goTo} openChat={openChat}
      batches={[batch('b1', 'Physics')]} students={[student('SC-STU-1', 'b1')]}
      tests={[test]} attempts={[attempt({ accuracy: 60 }), attempt({ id: 'a2', accuracy: 80 }), attempt({ id: 'other', testId: 'other-test', accuracy: 100 })]} />);
    const cards = document.querySelector('.teacher-mobile-desk-cards')!;
    expect(cards.textContent).toContain('70%');
    expect(cards.textContent).toContain('Average test accuracy');
    fireEvent.click(cards.querySelector('.teacher-mobile-desk-cohort')!);
    fireEvent.click(cards.querySelector('.teacher-mobile-desk-doubts')!);
    fireEvent.click(cards.querySelector('.teacher-mobile-desk-attendance')!);
    expect(goTo).toHaveBeenCalledWith('batches');
    expect(goTo).toHaveBeenCalledWith('attendance');
    expect(openChat).toHaveBeenCalled();
  });

});
