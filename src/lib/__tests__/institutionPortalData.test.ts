import { describe, expect, it } from 'vitest';
import {
  attendanceByDate,
  attendanceTrend,
  batchAttendanceFor,
  buildRoster,
  enrolmentCount,
  filterRoster,
  paginate,
  portalKpis,
  rosterToCsv,
  slotAt,
  sortRoster,
  studentAttendancePct,
  studentsNeedingFollowUp,
  teacherPeriodLoad,
  type AttendanceRecord,
} from '../institutionPortalData';
import type { Batch, EnrolledStudent, Institution, Test } from '../../types';

const institution = {
  id: 'ins_1',
  name: 'Harbourview',
  type: 'School',
  schoolConnectId: 'SC-INS-9001',
  logo: '',
  city: 'Kolkata',
  contactEmail: '',
  contactPhone: '',
  totalStudents: 999, // the legacy counter: must never be the answer
  totalTeachers: 999,
  establishedYear: 1998,
  batches: [
    { id: 'b1', institutionId: 'ins_1', name: 'Class 10 A', targetExam: 'Boards', standardClass: 'Class 10', teacherName: '', teacherId: '', studentCount: 0, schedule: '' },
    { id: 'b2', institutionId: 'ins_1', name: 'Class 9 B', targetExam: 'Boards', standardClass: 'Class 9', teacherName: '', teacherId: '', studentCount: 0, schedule: '' },
  ],
  teachers: ['SC-TCH-1', 'SC-TCH-2', 'SC-TCH-3'],
  enrolledStudents: [
    { studentId: 'SC-STU-1', studentName: 'Aarav Sen', batchId: 'b1', enrolledAt: '2026-04-02' },
    { studentId: 'SC-STU-2', studentName: 'Ira Bose', batchId: 'b1', enrolledAt: '2026-04-02' },
    { studentId: 'SC-STU-1', studentName: 'Aarav Sen', batchId: 'b2', enrolledAt: '2026-04-03' }, // duplicate row, one child
    { studentId: 'SC-STU-3', studentName: 'Rohan Das', batchId: 'b2', enrolledAt: '2026-04-04' },
  ],
  enrolledTeachers: [{ teacherId: 'SC-TCH-1', teacherName: 'Neha Roy', addedAt: '2026-04-01' }],
} as unknown as Institution;

const records: AttendanceRecord[] = [
  { batchId: 'b1', studentId: 'SC-STU-1', classDate: '2026-10-12', status: 'present' },
  { batchId: 'b1', studentId: 'SC-STU-2', classDate: '2026-10-12', status: 'absent' },
  { batchId: 'b1', studentId: 'SC-STU-1', classDate: '2026-10-13', status: 'late' },
  { batchId: 'b1', studentId: 'SC-STU-2', classDate: '2026-10-13', status: 'absent' },
  { batchId: 'b2', studentId: 'SC-STU-3', classDate: '2026-10-19', status: 'present' },
  { batchId: 'b2', studentId: 'SC-STU-3', classDate: '2026-10-20', status: 'absent' },
];

const tests = [
  { id: 't1', status: 'published' },
  { id: 't2', status: 'draft' },
  { id: 't3' }, // legacy paper with no status
] as unknown as Test[];

describe('portalKpis', () => {
  it('counts the roster, not the legacy counter, and de-duplicates a child in two batches', () => {
    expect(enrolmentCount(institution)).toBe(3);
    expect(portalKpis(institution, tests)).toEqual({
      enrolment: 3,
      faculty: 1, // real roster wins over the three bare teacher IDs
      batches: 2,
      publishedTests: 1,
    });
  });

  it('survives an empty campus', () => {
    expect(portalKpis(undefined, undefined)).toEqual({
      enrolment: 0,
      faculty: 0,
      batches: 0,
      publishedTests: 0,
    });
  });

  it('falls back to the id list only when no roster exists', () => {
    const legacy = { ...institution, enrolledTeachers: undefined } as Institution;
    expect(portalKpis(legacy, []).faculty).toBe(3);
  });
});

describe('attendanceByDate', () => {
  it('groups by day, oldest first, and counts a late arrival as present', () => {
    const rows = attendanceByDate(records);
    expect(rows.map((row) => row.date)).toEqual(['2026-10-12', '2026-10-13', '2026-10-19', '2026-10-20']);
    expect(rows[0]).toMatchObject({ present: 1, absent: 1, late: 0, total: 2, presentPct: 50 });
    expect(rows[1]).toMatchObject({ present: 0, absent: 1, late: 1, total: 2, presentPct: 50 });
  });

  it('reports null — never 0 — for an empty register', () => {
    expect(attendanceByDate([])).toEqual([]);
  });
});

describe('attendanceTrend', () => {
  it('buckets the last N weeks by the newest recorded day, not by today', () => {
    const trend = attendanceTrend(records, 2);
    expect(trend).toHaveLength(2);
    expect(trend[1].weekEnd).toBe('2026-10-20');
    expect(trend[1]).toMatchObject({ presentPct: 50, total: 2 });
    expect(trend[0].weekEnd).toBe('2026-10-13');
    expect(trend[0].total).toBe(4);
  });

  it('has nothing to draw when nothing was marked', () => {
    expect(attendanceTrend([], 4)).toEqual([]);
    expect(attendanceTrend(records, 0)).toEqual([]);
  });
});

describe('batch and student attendance', () => {
  it('scopes one batch to one day', () => {
    expect(batchAttendanceFor(records, 'b1', '2026-10-12')).toMatchObject({
      present: 1,
      absent: 1,
      total: 2,
      presentPct: 50,
    });
  });

  it('reports null for a day nobody marked, instead of a fake 0%', () => {
    expect(batchAttendanceFor(records, 'b1', '2026-10-14').presentPct).toBeNull();
  });

  it('gives a student their own percentage across batches', () => {
    expect(studentAttendancePct(records, 'sc-stu-1')).toBe(100);
    expect(studentAttendancePct(records, 'SC-STU-2')).toBe(0);
    expect(studentAttendancePct(records, 'SC-STU-404')).toBeNull();
  });

  it('sends the office after absences only, worst first', () => {
    expect(studentsNeedingFollowUp(records, 2)).toEqual([{ studentId: 'SC-STU-2', absences: 2 }]);
    expect(studentsNeedingFollowUp(records, 3)).toEqual([]);
  });
});

describe('buildRoster', () => {
  const students = institution.enrolledStudents as EnrolledStudent[];

  it('uses the profile for the name and the parent link for the guardian', () => {
    const rows = buildRoster(students, institution.batches, [
      { schoolConnectId: 'SC-STU-1', name: 'Aarav Sen', role: 'student', standardClass: 'Class 10' },
      { schoolConnectId: 'SC-PAR-1', name: 'Anita Sen', role: 'parent', linkedChildIds: ['SC-STU-1'] },
    ], records);
    expect(rows[0]).toMatchObject({
      name: 'Aarav Sen',
      batchName: 'Class 10 A',
      classLevel: 'Class 10',
      guardian: 'Anita Sen',
      attendancePct: 100,
    });
  });

  it('keeps a student whose profile is missing, named by their ID', () => {
    const rows = buildRoster(
      [{ studentId: 'SC-STU-9', studentName: '', batchId: 'b1', enrolledAt: '' }],
      institution.batches,
      [],
    );
    expect(rows[0].name).toBe('SC-STU-9');
    expect(rows[0].guardian).toBe('');
    expect(rows[0].attendancePct).toBeNull();
  });
});

describe('roster table', () => {
  const rows = buildRoster(institution.enrolledStudents, institution.batches, [], records);

  it('searches name, id and guardian', () => {
    expect(filterRoster(rows, { query: 'ira' }).map((row) => row.studentId)).toEqual(['SC-STU-2']);
    expect(filterRoster(rows, { query: 'stu-3' }).map((row) => row.studentId)).toEqual(['SC-STU-3']);
    expect(filterRoster(rows, { batchId: 'b2' })).toHaveLength(2);
  });

  it('sorts attendance with never-marked last, both ways', () => {
    const withUnmarked = [
      ...rows,
      { studentId: 'SC-STU-0', name: 'Zoya Khan', batchId: 'b1', batchName: 'Class 10 A', classLevel: '', guardian: '', attendancePct: null },
    ];
    const asc = sortRoster(withUnmarked, 'attendance', 'asc').map((row) => row.attendancePct);
    expect(asc).toEqual([0, 50, 100, 100, null]);
    const desc = sortRoster(withUnmarked, 'attendance', 'desc');
    expect(desc.map((row) => row.attendancePct)).toEqual([100, 100, 50, 0, null]);
  });

  it('pages without ever claiming a page that does not exist', () => {
    expect(paginate(rows, 1, 3)).toMatchObject({ pages: 2, from: 1, to: 3 });
    expect(paginate(rows, 99, 3)).toMatchObject({ page: 2, from: 4, to: 4 });
    expect(paginate([], 1, 25)).toMatchObject({ pages: 1, from: 0, to: 0, total: 0 });
  });

  it('writes RFC-4180 CSV', () => {
    const csv = rosterToCsv([
      {
        studentId: 'SC-STU-1',
        name: 'Rao, "Anita"',
        batchId: 'b1',
        batchName: '10 A',
        classLevel: 'Class 10',
        guardian: '',
        attendancePct: null,
      },
    ]);
    expect(csv.split('\r\n')[0]).toBe('School-Connect ID,Name,Class,Batch,Guardian,Attendance %');
    expect(csv).toContain('"Rao, ""Anita"""');
    expect(csv.split('\r\n')[1].endsWith(',')).toBe(true); // null attendance is blank, not "null"
  });
});

describe('timetable helpers', () => {
  const slots = [
    { id: 's1', batchId: 'b1', dayOfWeek: 1, periodNo: 1, subject: 'Physics', teacherId: 'T1', room: '101' },
    { id: 's2', batchId: 'b1', dayOfWeek: 1, periodNo: 2, subject: 'Maths', teacherId: 'T1', room: '101' },
    { id: 's3', batchId: 'b1', dayOfWeek: 2, periodNo: 1, subject: 'Chemistry', teacherId: 'T2', room: '102' },
  ];

  it('finds a cell by day and period', () => {
    expect(slotAt(slots, 1, 2)?.subject).toBe('Maths');
    expect(slotAt(slots, 3, 1)).toBeUndefined();
  });

  it('sums periods per teacher', () => {
    expect(teacherPeriodLoad(slots)).toEqual([
      { teacherId: 'T1', periods: 2, subjects: ['Physics', 'Maths'] },
      { teacherId: 'T2', periods: 1, subjects: ['Chemistry'] },
    ]);
  });
});
