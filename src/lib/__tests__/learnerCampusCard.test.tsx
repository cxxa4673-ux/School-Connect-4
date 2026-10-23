/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { UserProfile } from '../../types';
import type { LearnerCampusPayload } from '../../lib/learnerCampus';

const state = vi.hoisted(() => ({
  currentUser: null as unknown as UserProfile,
  setCurrentView: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ ...state }),
}));

const api = vi.hoisted(() => ({
  fetchLearnerClassroom: vi.fn(),
  submitAssignmentWork: vi.fn(),
  withdrawSubmission: vi.fn(),
}));

vi.mock('../../services/learnerClassroomService', () => api);

import { LearnerCampusCard } from '../../components/dashboard/LearnerCampusCard';

const payload: LearnerCampusPayload = {
  student: { id: 'SC-1', name: 'Aarav Sen' },
  campus: { code: 'SC-INST-1', name: 'Aurora Academy' },
  batch: { id: 'b1', name: '12A Physics' },
  attendance: [
    { date: '2026-10-20', status: 'present' },
    { date: '2026-10-19', status: 'late' },
    { date: '2026-10-18', status: 'absent' },
    { date: '2026-10-17', status: 'present' },
  ],
  timetable: [
    {
      id: 's1',
      dayOfWeek: 1,
      periodNo: 1,
      subject: 'Physics',
      teacherName: 'R. Nair',
      room: 'Lab 2',
      startTime: '09:00',
      endTime: '09:45',
    },
  ],
  assignments: [
    {
      id: 'a1',
      title: 'Ohm’s law sums',
      subject: 'Physics',
      type: 'Homework',
      instructions: '',
      setOn: '2026-10-20',
      dueDate: '2026-10-25',
      criteria: [],
      createdAt: '2026-10-20T00:00:00.000Z',
    },
  ],
  marks: [],
  submissions: [],
};

const student = {
  id: 'uid-student',
  name: 'Aarav Sen',
  email: 'aarav@example.com',
  role: 'student',
  accountType: 'institution',
  schoolConnectId: 'SC-1',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
} as UserProfile;

const parent = {
  ...student,
  id: 'uid-parent',
  role: 'parent',
  schoolConnectId: 'SC-P-1',
  linkedChildIds: ['SC-1'],
} as UserProfile;

describe('LearnerCampusCard', () => {
  beforeEach(() => {
  state.setCurrentView.mockReset();
    cleanup();
    api.fetchLearnerClassroom.mockReset().mockResolvedValue({ ok: true, data: payload });
  });

  it('shows the child’s attendance, today’s class and the work still pending', async () => {
    state.currentUser = student;
    render(<LearnerCampusCard />);

    expect(await screen.findByText('Meri class')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText(/4 din me se 3 present/i)).toBeTruthy();
    expect(screen.getByText(/Aurora Academy · 12A Physics/)).toBeTruthy();
    expect(screen.getByText('Ohm’s law sums')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeTruthy();
  });

  it('gives a parent the same numbers, read-only', async () => {
    state.currentUser = parent;
    render(<LearnerCampusCard childId="SC-1" />);

    expect(await screen.findByText('Aarav Sen ki class')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();
    expect(screen.getByText(/Submission Aarav Sen hi kar sakta hai/i)).toBeTruthy();
    // The child id travels with the request — the parent never reads "somebody".
    expect(api.fetchLearnerClassroom).toHaveBeenCalledWith(expect.anything(), 'SC-1');
  });

  it('shows the mark and the teacher’s feedback once the work is graded', async () => {
    state.currentUser = student;
    api.fetchLearnerClassroom.mockResolvedValue({
      ok: true,
      data: {
        ...payload,
        assignments: [
          {
            ...payload.assignments[0],
            criteria: [
              { id: 'c1', label: 'Method', maxMarks: 5 },
              { id: 'c2', label: 'Answer', maxMarks: 5 },
            ],
          },
        ],
        marks: [{ assignmentId: 'a1', status: 'graded', marks: 8, feedback: 'Q9 dobara likho.' }],
        submissions: [
          {
            assignmentId: 'a1',
            submittedAt: '2026-10-21T10:00:00.000Z',
            note: 'done',
            filePath: '',
            fileName: '',
            fileSize: 0,
          },
        ],
      },
    });
    render(<LearnerCampusCard />);

    expect(await screen.findByText('Marks mile')).toBeTruthy();
    expect(screen.getByText('8/10')).toBeTruthy();
    expect(screen.getByText('Q9 dobara likho.')).toBeTruthy();
    // Graded work is not offered for re-submission.
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
  });

  /**
   * A student who is not in a batch used to get `return null` — the entire
   * classroom feature vanished with no explanation, which is exactly how it was
   * reported ("attendance mere student profile me dikh nahi raha"). Silence is
   * not an empty state; the card must say which situation applies.
   */
  it('explains — instead of disappearing — when a student has no campus yet', async () => {
    state.currentUser = student;
    api.fetchLearnerClassroom.mockResolvedValue({
      ok: true,
      data: { ...payload, batch: null, campus: null, attendance: [], timetable: [], assignments: [] },
    });
    render(<LearnerCampusCard />);
    await waitFor(() => expect(api.fetchLearnerClassroom).toHaveBeenCalled());
    expect(await screen.findByText(/kisi school se linked nahi ho/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Explore Institutes' })).toBeTruthy();
  });

  it('says the batch is missing when the school exists but the batch does not', async () => {
    state.currentUser = student;
    api.fetchLearnerClassroom.mockResolvedValue({
      ok: true,
      data: { ...payload, batch: null, attendance: [], timetable: [], assignments: [] },
    });
    render(<LearnerCampusCard />);
    expect(await screen.findByText(/kisi batch me nahi ho/i)).toBeTruthy();
  });

  it('shows the server’s reason and a retry instead of hiding a failed load', async () => {
    state.currentUser = student;
    api.fetchLearnerClassroom.mockResolvedValue({
      ok: false,
      code: 'BACKEND_NOT_CONFIGURED',
      message: 'Class details are not available on this server yet.',
    });
    render(<LearnerCampusCard />);
    expect(await screen.findByText(/not available on this server yet/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });

  it('stays silent for a parent with no linked child (the link card owns that)', async () => {
    state.currentUser = parent;
    api.fetchLearnerClassroom.mockResolvedValue({ ok: false, code: 'NO_CHILD', message: 'Link your child first.' });
    const { container } = render(<LearnerCampusCard />);
    await waitFor(() => expect(api.fetchLearnerClassroom).toHaveBeenCalled());
    expect(container.firstChild).toBeNull();
  });
});
