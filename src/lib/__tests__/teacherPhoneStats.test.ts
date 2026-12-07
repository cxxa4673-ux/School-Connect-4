import { describe, expect, it } from 'vitest';
import {
  batchAverages,
  batchesBelowTarget,
  doubtsBySubject,
  overallClassAverage,
  todayAttendance,
} from '../teacherPhoneStats';
import type { AttendanceLog } from '../teacherRecords';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../types';

const batch = (id: string, over: Partial<Batch> = {}): Batch =>
  ({
    id,
    institutionId: 'inst-1',
    name: `Batch ${id}`,
    targetExam: 'JEE',
    standardClass: 'XII',
    teacherName: 'Rohit',
    teacherId: 't-1',
    studentCount: 2,
    schedule: 'Mon–Fri 10:15',
    ...over,
  }) as Batch;

const student = (id: string, batchId: string): EnrolledStudent =>
  ({
    studentId: id,
    studentName: `Student ${id}`,
    batchId,
    enrolledAt: '2026-01-01T00:00:00.000Z',
  }) as EnrolledStudent;

const attempt = (testId: string, scId: string, accuracy: number): TestAttempt =>
  ({ id: `${testId}-${scId}`, testId, userId: scId, userName: scId, userSchoolConnectId: scId, accuracy, score: accuracy }) as TestAttempt;

const test = (id: string): Test => ({ id, title: id }) as Test;

describe('batchAverages', () => {
  it('averages only attempts on this teacher’s own tests', () => {
    const rows = batchAverages(
      [batch('a')],
      [student('SC-1', 'a'), student('SC-2', 'a')],
      [attempt('t1', 'SC-1', 80), attempt('t1', 'SC-2', 60), attempt('foreign', 'SC-1', 0)],
      [test('t1')],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].average).toBe(70);
    expect(rows[0].attempts).toBe(2);
    expect(rows[0].students).toBe(2);
  });

  it('reports null — never a fake 0% — when a batch has no attempts', () => {
    const [row] = batchAverages([batch('a')], [student('SC-1', 'a')], [], [test('t1')]);
    expect(row.average).toBeNull();
    expect(row.attempts).toBe(0);
  });

  it('falls back to the batch row’s own studentCount when no roster rows arrive', () => {
    const [row] = batchAverages([batch('a', { studentCount: 42 })], [], []);
    expect(row.students).toBe(42);
  });

  it('ignores attempts whose student is not on that batch roster', () => {
    const [row] = batchAverages([batch('a')], [student('SC-1', 'a')], [attempt('t1', 'SC-9', 90)], [test('t1')]);
    expect(row.attempts).toBe(0);
    expect(row.average).toBeNull();
  });
});

describe('overallClassAverage', () => {
  it('averages the measured batches and skips unmeasured ones', () => {
    const rows = batchAverages(
      [batch('a'), batch('b'), batch('c')],
      [student('SC-1', 'a'), student('SC-2', 'b')],
      [attempt('t1', 'SC-1', 90), attempt('t1', 'SC-2', 60)],
      [test('t1')],
    );
    expect(overallClassAverage(rows)).toBe(75);
  });

  it('is null when nothing has been measured', () => {
    expect(overallClassAverage(batchAverages([batch('a')], [], []))).toBeNull();
    expect(overallClassAverage([])).toBeNull();
  });
});

describe('batchesBelowTarget', () => {
  it('returns only measured batches under the target', () => {
    const rows = batchAverages(
      [batch('a'), batch('b')],
      [student('SC-1', 'a'), student('SC-2', 'b')],
      [attempt('t1', 'SC-1', 80), attempt('t1', 'SC-2', 40)],
      [test('t1')],
    );
    const below = batchesBelowTarget(rows, 75);
    expect(below.map((row) => row.id)).toEqual(['b']);
  });

  it('never flags a batch that has no attempts yet', () => {
    const rows = batchAverages([batch('a')], [], []);
    expect(batchesBelowTarget(rows, 75)).toEqual([]);
  });
});

describe('todayAttendance', () => {
  const log: AttendanceLog = {
    '2026-12-06': {
      a: { 'SC-1': 'present', 'SC-2': 'absent', 'SC-3': 'late' },
      b: { 'SC-4': 'present' },
    },
    '2026-12-05': { a: { 'SC-1': 'absent' } },
  };

  it('counts today’s register only', () => {
    const today = todayAttendance(log, '2026-12-06');
    expect(today).toEqual({ present: 2, absent: 1, late: 1, marked: 4, percent: 75 });
  });

  it('reports unmarked, not 0%, when the day has no register', () => {
    expect(todayAttendance(log, '2026-12-07')).toEqual({
      present: 0,
      absent: 0,
      late: 0,
      marked: 0,
      percent: null,
    });
  });

  it('survives an empty log', () => {
    expect(todayAttendance({}, '2026-12-06').percent).toBeNull();
  });
});

describe('doubtsBySubject', () => {
  it('groups by subject, biggest first, and keeps the first student', () => {
    const rows = doubtsBySubject([
      { subject: 'Physics', studentName: 'Aarav', title: 'Torque' },
      { subject: 'Physics', studentName: 'Ananya', title: 'Lenz' },
      { subject: 'Chemistry', studentName: 'Meera' },
    ]);
    expect(rows.map((row) => [row.subject, row.count])).toEqual([
      ['Physics', 2],
      ['Chemistry', 1],
    ]);
    expect(rows[0].oldest).toEqual({ studentName: 'Aarav', title: 'Torque' });
  });

  it('collects subject-less doubts under General instead of dropping them', () => {
    const rows = doubtsBySubject([{ studentName: 'Aarav' }]);
    expect(rows).toEqual([{ subject: 'General', count: 1, oldest: { studentName: 'Aarav', title: undefined } }]);
  });

  it('is empty for an empty queue', () => {
    expect(doubtsBySubject([])).toEqual([]);
  });
});
