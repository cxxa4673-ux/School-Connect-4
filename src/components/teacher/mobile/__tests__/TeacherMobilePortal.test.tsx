/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Batch, EnrolledStudent, Question, Test, TestAttempt, UserProfile } from '../../../../types';

/**
 * The pushed desk screens read the signed-in account from context (the same
 * provider the dashboard sits in on a real phone). Only `currentUser` is
 * needed to open Plans, so the stub carries just that.
 */
vi.mock('../../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 't-1', name: 'Rohit Verma', role: 'teacher' } }),
}));

/**
 * The faculty phone desk (supplied designs in `design-references/teacher/`).
 *
 * These tests pin two things the mockups cannot: every figure is measured from
 * the props (never a literal from the design) and every control calls the same
 * handler the desktop branch calls.
 */

const currentUser = {
  id: 't-1',
  name: 'Rohit Verma',
  role: 'teacher',
  institutionId: 'inst-1',
  institutionName: 'Delhi Public School',
} as unknown as UserProfile;

const batches = [
  { id: 'b1', name: 'XII-A PCM Target', standardClass: '12A', studentCount: 2, schedule: 'Mon–Fri 10:15' },
  { id: 'b2', name: 'XI-A Foundation', standardClass: '11A', studentCount: 1, schedule: 'Tue–Sat 12:15' },
] as unknown as Batch[];

const students = [
  { studentId: 'SC-1', studentName: 'Aarav Sharma', batchId: 'b1', rollNo: '12', enrolledAt: '2026-01-01' },
  { studentId: 'SC-2', studentName: 'Ananya Mehta', batchId: 'b1', enrolledAt: '2026-01-01' },
  { studentId: 'SC-3', studentName: 'Ishaan Rao', batchId: 'b2', enrolledAt: '2026-01-01' },
] as unknown as EnrolledStudent[];

const tests = [{ id: 't1', title: 'JEE Mock 1' }] as unknown as Test[];

const attempts = [
  { id: 'a1', testId: 't1', userId: 'SC-1', userName: 'Aarav', userSchoolConnectId: 'SC-1', accuracy: 80, score: 80 },
  { id: 'a2', testId: 't1', userId: 'SC-3', userName: 'Ishaan', userSchoolConnectId: 'SC-3', accuracy: 40, score: 40 },
] as unknown as TestAttempt[];

const questions = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }] as unknown as Question[];

const doubts = [
  { id: 'd1', title: 'Torque derivation', studentName: 'Aarav Sharma', subject: 'Physics', lastMessage: 'Rolling torque derivation?', lastMessageTime: '14m' },
  { id: 'd2', title: 'Lenz law sign', studentName: 'Ananya Mehta', subject: 'Physics', lastMessage: 'Lenz law sign check', lastMessageTime: '38m' },
];

const renderPortal = (over: Partial<React.ComponentProps<typeof import('../TeacherMobilePortal')['TeacherMobilePortal']>> = {}) =>
  render(
    <TeacherMobilePortal
      currentUser={currentUser}
      institutionName="Delhi Public School"
      batches={batches}
      students={students}
      questions={questions}
      tests={tests}
      attempts={attempts}
      doubts={doubts}
      listings={3}
      reviewCount={12}
      avgRating={4.6}
      openDoubts={vi.fn()}
      composeTest={vi.fn()}
      openView={vi.fn()}
      {...over}
    />,
  );

import { TeacherMobilePortal } from '../TeacherMobilePortal';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TeacherMobilePortal — desk', () => {
  it('greets the signed-in teacher and never prints a mockup name', () => {
    renderPortal();
    expect(screen.getByRole('heading', { level: 1, name: /faculty desk/i })).toBeTruthy();
    expect(screen.getByText(/Rohit/)).toBeTruthy();
    expect(screen.queryByText(/Rahul/)).toBeNull();
  });

  it('measures the class average from attempts instead of the design’s 79%', () => {
    renderPortal();
    // b1 = 80%, b2 = 40% → 60% overall (the design's literal 79% must not appear)
    expect(screen.getAllByText('60%').length).toBeGreaterThan(0);
    expect(screen.queryByText('79%')).toBeNull();
  });

  it('shows the real student total and question count', () => {
    renderPortal();
    expect(screen.getByText('3 students')).toBeTruthy();
    expect(screen.getByText('3 Qs')).toBeTruthy();
    expect(screen.getByText('1 paper')).toBeTruthy();
  });

  it('says "No attempts yet" when nothing has been sat', () => {
    renderPortal({ attempts: [] });
    expect(screen.getAllByText(/No attempts yet/i).length).toBeGreaterThan(0);
    expect(screen.queryByText('0%')).toBeNull();
  });

  it('counts the open doubt queue by subject', () => {
    renderPortal();
    expect(screen.getByText(/2 open · Physics — Aarav Sharma/)).toBeTruthy();
  });

  it('never invents attendance: unmarked reads as Not marked', () => {
    renderPortal();
    expect(screen.getByText('Not marked')).toBeTruthy();
    expect(screen.queryByText(/94\.3/)).toBeNull();
  });

  it('composes a paper through the dashboard’s own tab handler', () => {
    const composeTest = vi.fn();
    renderPortal({ composeTest });
    fireEvent.click(screen.getByRole('button', { name: /Compose test/i }));
    expect(composeTest).toHaveBeenCalledTimes(1);
  });
});

describe('TeacherMobilePortal — navigation', () => {
  it('opens the batches screen from the bottom bar', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('button', { name: 'Batches' }));
    expect(screen.getByRole('heading', { level: 1, name: /my batches/i })).toBeTruthy();
    expect(screen.getByText('XII-A PCM Target')).toBeTruthy();
    expect(screen.getByText(/2 students · Mon–Fri 10:15/)).toBeTruthy();
  });

  it('opens a batch roster with the real students and today’s register state', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('button', { name: 'Batches' }));
    fireEvent.click(screen.getByRole('button', { name: /Roster \(2\)/ }));
    expect(screen.getByText('Aarav Sharma')).toBeTruthy();
    expect(screen.getByText('Roll 12')).toBeTruthy();
    expect(screen.queryByText('Ishaan Rao')).toBeNull();
    expect(screen.getByText(/Attendance not marked today/)).toBeTruthy();
  });

  it('returns from a roster to the batch list', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('button', { name: 'Batches' }));
    fireEvent.click(screen.getByRole('button', { name: /Roster \(2\)/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { level: 1, name: /my batches/i })).toBeTruthy();
  });

  it('flags a batch under the teacher’s target once one is measured', () => {
    window.localStorage.setItem('sc_teacher_records_t-1', JSON.stringify({ attendance: {}, plans: [], assignments: [], settings: { classTarget: 75 } }));
    renderPortal();
    expect(screen.getByText(/1 batch below your 75% target/)).toBeTruthy();
  });
});

describe('TeacherMobilePortal — doubts', () => {
  it('lists the open queue and opens the desktop chat for one thread', () => {
    const openDoubts = vi.fn();
    renderPortal({ openDoubts });
    fireEvent.click(screen.getByRole('button', { name: 'Doubts' }));
    expect(screen.getByRole('heading', { level: 1, name: /Chat & doubts \(2 open\)/i })).toBeTruthy();
    fireEvent.click(screen.getByText('Rolling torque derivation?').closest('button') as HTMLElement);
    expect(openDoubts).toHaveBeenCalledWith('d1');
  });

  it('filters the inbox by search text', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('button', { name: 'Doubts' }));
    fireEvent.change(screen.getByLabelText('Search doubts'), { target: { value: 'lenz' } });
    expect(screen.getByText('Lenz law sign check')).toBeTruthy();
    expect(screen.queryByText('Rolling torque derivation?')).toBeNull();
  });

  it('says so when the queue is empty', () => {
    renderPortal({ doubts: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Doubts' }));
    expect(screen.getByText(/No open doubts — every thread is answered/)).toBeTruthy();
  });
});

describe('TeacherMobilePortal — the rest of the desk', () => {
  it('offers every remaining desk screen from More', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('heading', { level: 1, name: 'More' })).toBeTruthy();
    ['Attendance', 'Gradebook', 'Class performance', 'Lesson plans', 'Assignments'].forEach((label) => {
      expect(screen.getByText(label)).toBeTruthy();
    });
  });

  it('hands the shared school tools their real routes', () => {
    const openView = vi.fn();
    renderPortal({ openView });
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByText('School library').closest('button') as HTMLElement);
    expect(openView).toHaveBeenCalledWith('ncert');
    fireEvent.click(screen.getByText('Book store & payouts').closest('button') as HTMLElement);
    expect(openView).toHaveBeenCalledWith('book-store');
  });

  it('pushes a screen and comes back to More', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByText('Lesson plans').closest('button') as HTMLElement);
    expect(screen.getByRole('heading', { level: 1, name: 'Lesson plans' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('heading', { level: 1, name: 'More' })).toBeTruthy();
  });
});

describe('TeacherMobilePortal — layout contract', () => {
  it('marks itself phone-only so desktop markup is never replaced', () => {
    const { container } = renderPortal();
    expect(container.querySelector('[data-tch-mobile]')).toBeTruthy();
  });

  it('renders no fake device chrome', () => {
    renderPortal();
    expect(screen.queryByText('9:41')).toBeNull();
    expect(screen.queryByText(/5G/)).toBeNull();
  });
});
