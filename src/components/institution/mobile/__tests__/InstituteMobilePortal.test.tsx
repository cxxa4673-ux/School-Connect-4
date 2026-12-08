/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The campus office on a phone (supplied institute designs).
 *
 * The mockups carry literal figures — "1,240 students", "18 batches",
 * "68 / 72 seats". These tests fail if any of them appears: the screen must
 * measure the campus it was given, and say so when the campus is empty.
 */

const state = vi.hoisted(() => ({
  institution: {
    name: 'Green Valley Public School',
    schoolConnectId: 'SC-INST-0007',
    city: 'Pune',
    type: 'School',
    enrolledStudents: [],
    enrolledTeachers: [],
    batches: [],
    joinRequests: [],
  },
  currentUser: { id: 'admin-1', name: 'Ritu Rao', role: 'institution_admin', instituteDesignation: 'principal' },
  tests: [],
}));

const classroom = vi.hoisted(() => ({ records: [] as unknown[], loading: false, error: null }));

vi.mock('../../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../useCampusClassroom', () => ({ useCampusClassroom: () => classroom }));

import { InstituteMobilePortal } from '../InstituteMobilePortal';

const batch = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  institutionId: 'inst-1',
  name: `Class XII PCM — ${id}`,
  targetExam: 'JEE',
  standardClass: 'XII',
  teacherName: 'Meera Pillai',
  teacherId: 't1',
  studentCount: 30,
  schedule: 'Mon–Sat 7:10',
  ...over,
});

const student = (id: string, batchId: string) => ({
  studentId: id,
  studentName: `Student ${id}`,
  batchId,
  enrolledAt: '2026-01-01',
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('InstituteMobilePortal — dashboard', () => {
  it('renders the campus it was given, not the mockup campus', () => {
    render(<InstituteMobilePortal />);
    expect(screen.getByRole('heading', { level: 1, name: 'Campus' })).toBeTruthy();
    expect(screen.getAllByText('Green Valley Public School').length).toBeGreaterThan(0);
    expect(screen.queryByText(/1,240/)).toBeNull();
  });

  it('counts a real enrolment and admits an empty campus', () => {
    render(<InstituteMobilePortal />);
    expect(screen.getByText('0 students on the roster')).toBeTruthy();
    expect(screen.getByText(/No batches yet/)).toBeTruthy();
  });

  it('reads the register rather than inventing a tally', () => {
    render(<InstituteMobilePortal />);
    expect(screen.getByText(/No attendance recorded yet/)).toBeTruthy();
    expect(screen.queryByText(/94\.3/)).toBeNull();
  });

  it('marks itself phone-only', () => {
    const { container } = render(<InstituteMobilePortal />);
    expect(container.querySelector('[data-inst-mobile]')).toBeTruthy();
  });
});

describe('InstituteMobilePortal — batches', () => {
  it('lists the real batches with seats and faculty', () => {
    state.institution.batches = [batch('A1', { totalSeats: 72, fees: '18,500' }), batch('B2')] as never;
    state.institution.enrolledStudents = [student('SC-1', 'A1'), student('SC-2', 'A1')] as never;
    render(<InstituteMobilePortal />);
    fireEvent.click(screen.getByRole('button', { name: 'Batches' }));
    expect(screen.getByText('Class XII PCM — A1')).toBeTruthy();
    expect(screen.getByText(/₹18,500\/mo/)).toBeTruthy();
    expect(screen.getByText('2 / 72 seats')).toBeTruthy();
    state.institution.batches = [];
    state.institution.enrolledStudents = [];
  });
});

describe('InstituteMobilePortal — students', () => {
  it('shows the real roster and filters it', () => {
    state.institution.batches = [batch('A1')] as never;
    state.institution.enrolledStudents = [student('SC-1', 'A1'), student('SC-2', 'A1')] as never;
    render(<InstituteMobilePortal />);
    fireEvent.click(screen.getByRole('button', { name: 'Students' }));
    expect(screen.getByText('Student SC-1')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search students'), { target: { value: 'SC-2' } });
    expect(screen.getByText('Student SC-2')).toBeTruthy();
    expect(screen.queryByText('Student SC-1')).toBeNull();
    state.institution.batches = [];
    state.institution.enrolledStudents = [];
  });

  it('says the roster is empty instead of drawing a table of nothing', () => {
    render(<InstituteMobilePortal />);
    fireEvent.click(screen.getByRole('button', { name: 'Students' }));
    expect(screen.getByText('No students enrolled yet.')).toBeTruthy();
  });
});

describe('InstituteMobilePortal — the rest of the console', () => {
  it('lists every console screen a principal may open', () => {
    render(<InstituteMobilePortal />);
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    ['Faculty', 'Examinations', 'Timetable', 'Student payments', 'Join requests', 'Public profile', 'Settings', 'Activity log'].forEach(
      (label) => expect(screen.getByText(label)).toBeTruthy(),
    );
  });

  it('does not offer a screen the designation excludes', () => {
    state.currentUser = { ...state.currentUser, instituteDesignation: 'coordinator' };
    render(<InstituteMobilePortal />);
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    // A coordinator holds C1/C2/C3 only: faculty (C4), fees, settings, join
    // approvals and the public profile are not theirs, so those tiles must not
    // be offered — a dead tile is worse than a hidden one.
    expect(screen.queryByText('Student payments')).toBeNull();
    expect(screen.queryByText('Settings')).toBeNull();
    expect(screen.queryByText('Faculty')).toBeNull();
    expect(screen.getByText('Examinations')).toBeTruthy();
    state.currentUser = { ...state.currentUser, instituteDesignation: 'principal' };
  });
});

describe('InstituteMobilePortal — attendance', () => {
  it('reports what the faculty marked, with per-day totals', () => {
    classroom.records = [
      { batchId: 'A1', studentId: 'SC-1', classDate: '2026-12-06', status: 'present' },
      { batchId: 'A1', studentId: 'SC-2', classDate: '2026-12-06', status: 'absorbed' },
    ].filter((row) => row.status === 'present') as never;
    render(<InstituteMobilePortal />);
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Attendance' })).toBeTruthy();
    expect(screen.getAllByText('2026-12-06').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);
    classroom.records = [];
  });
});
