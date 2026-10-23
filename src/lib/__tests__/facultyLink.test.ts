/**
 * @vitest-environment jsdom
 *
 * THE FACULTY LINK — "Add Faculty" and what a hired teacher can then see.
 *
 * WHAT THIS PINS
 * --------------
 * 1. ADDING A TEACHER LINKS THEIR ACCOUNT. The roster row lives on the
 *    OWNER's institute row; without the link on the teacher's own profile
 *    they never knew they had joined, their teaching desk said
 *    "Independent (no institution)" and their batches stayed invisible.
 * 2. THE OWNER IS FACULTY TOO. A tuition run by one person is ONE teacher,
 *    not zero — in the roster, in the picker, in the count, on the public page.
 * 3. A HIRED TEACHER SEES ONLY THEIR OWN BATCHES — and only the students in
 *    them. The rest of the campus is not theirs to read.
 */
import { describe, expect, it } from 'vitest';
import type { UserProfile } from '../../types';
import {
  batchesAndStudentsForTeacher,
  batchBelongsToTeacher,
} from '../batchOwnership';
import {
  facultyCountWithOwner,
  facultyRosterWithOwner,
  ownerFacultyKey,
  ownerTeaches,
} from '../faculty';

const owner: UserProfile = {
  id: 'u-owner',
  name: 'Ravi Verma',
  email: 'ravi@vermaclasses.in',
  role: 'institution_admin',
  accountType: 'institution',
  instituteDesignation: 'teacher',
  schoolConnectId: 'SC-INS-9001',
  institutionId: 'SC-INS-9001',
  institutionName: 'Verma Classes',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const principal: UserProfile = { ...owner, instituteDesignation: 'principal' };

const hiredTeacher: UserProfile = {
  id: 'u-hired',
  name: 'Asha Menon',
  email: 'asha@example.com',
  role: 'teacher',
  accountType: 'institution',
  schoolConnectId: 'SC-TCH-4821',
  institutionId: 'SC-INS-9001',
  institutionName: 'Verma Classes',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const institution = {
  enrolledTeachers: [
    {
      teacherId: 'SC-TCH-4821',
      teacherName: 'Asha Menon',
      subject: 'Physics',
      addedAt: '2026-02-01T00:00:00.000Z',
    },
  ],
};

const batches = [
  { id: 'b1', name: 'JEE Physics', teacherId: 'SC-INS-9001' },
  { id: 'b2', name: 'Class 10 Maths', teacherId: 'SC-TCH-4821' },
  { id: 'b3', name: 'NEET Biology', teacherId: 'SC-TCH-9999' },
];

const students = [
  { studentId: 'SC-STU-1', studentName: 'A', batchId: 'b1' },
  { studentId: 'SC-STU-2', studentName: 'B', batchId: 'b2' },
  { studentId: 'SC-STU-3', studentName: 'C', batchId: 'b3' },
];

describe('the faculty roster', () => {
  it('counts the owner when they teach', () => {
    expect(facultyCountWithOwner({ enrolledTeachers: [] }, owner)).toBe(1);
    expect(facultyCountWithOwner(institution, owner)).toBe(2);
  });

  it('does NOT count the owner when they do not teach', () => {
    expect(facultyCountWithOwner({ enrolledTeachers: [] }, principal)).toBe(0);
    expect(facultyCountWithOwner(institution, principal)).toBe(1);
  });

  it('lists the owner first, marked as the owner', () => {
    const roster = facultyRosterWithOwner({ enrolledTeachers: [] }, owner);
    expect(roster).toHaveLength(1);
    expect(roster[0].isOwner).toBe(true);
    expect(roster[0].name).toBe('Ravi Verma');
  });

  it('lists the hired teachers too', () => {
    const roster = facultyRosterWithOwner(institution, owner);
    expect(roster.map((r) => r.name)).toEqual(['Ravi Verma', 'Asha Menon']);
    expect(roster[1].isOwner).toBe(false);
  });

  it('never lists the owner twice', () => {
    const roster = facultyRosterWithOwner(
      {
        enrolledTeachers: [
          {
            teacherId: 'SC-INS-9001',
            teacherName: 'Ravi Verma',
            addedAt: '2026-02-01T00:00:00.000Z',
          },
        ],
      },
      owner
    );
    expect(roster).toHaveLength(1);
    expect(facultyCountWithOwner(
      {
        enrolledTeachers: [
          {
            teacherId: 'SC-INS-9001',
            teacherName: 'Ravi Verma',
            addedAt: '2026-02-01T00:00:00.000Z',
          },
        ],
      },
      owner
    )).toBe(1);
  });

  it('files the owner under their School-Connect ID', () => {
    expect(ownerFacultyKey(owner)).toBe('SC-INS-9001');
    expect(ownerFacultyKey({ id: 'x', schoolConnectId: '' })).toBe('x');
    expect(ownerFacultyKey(null)).toBe('');
  });

  it('knows who teaches', () => {
    expect(ownerTeaches(owner)).toBe(true);
    expect(ownerTeaches(principal)).toBe(false);
    expect(ownerTeaches(hiredTeacher)).toBe(false);
  });
});

describe('a hired teacher sees only their own work', () => {
  it('finds their own batch by the School-Connect ID the roster stores', () => {
    expect(batchBelongsToTeacher({ teacherId: 'SC-TCH-4821' }, hiredTeacher)).toBe(true);
    expect(batchBelongsToTeacher({ teacherId: 'SC-INS-9001' }, hiredTeacher)).toBe(false);
  });

  it('returns their batch and the students in it — and nothing else', () => {
    const mine = batchesAndStudentsForTeacher(batches, students, hiredTeacher);
    expect(mine.batches.map((b) => b.id)).toEqual(['b2']);
    expect(mine.students.map((s) => s.studentId)).toEqual(['SC-STU-2']);
  });

  it('gives the owner their own batch (never somebody else\'s)', () => {
    const mine = batchesAndStudentsForTeacher(batches, students, owner);
    expect(mine.batches.map((b) => b.id)).toEqual(['b1']);
    expect(mine.students.map((s) => s.studentId)).toEqual(['SC-STU-1']);
  });

  it('leaves a teacher with no batch nothing', () => {
    const stranger = { id: 'u-x', schoolConnectId: 'SC-TCH-0000' };
    const mine = batchesAndStudentsForTeacher(batches, students, stranger);
    expect(mine.batches).toEqual([]);
    expect(mine.students).toEqual([]);
  });

  it('survives a campus that has no batches or students at all', () => {
    const mine = batchesAndStudentsForTeacher(null, null, hiredTeacher);
    expect(mine.batches).toEqual([]);
    expect(mine.students).toEqual([]);
  });
});
