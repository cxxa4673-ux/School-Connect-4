import { describe, expect, it } from 'vitest';
import {
  clockLabel,
  daysUntil,
  nextClass,
  shortDate,
  slotsForDay,
  summarizeAttendance,
  summarizeWork,
  weekdayIndex,
  workItems,
  type LearnerAssignment,
  type LearnerMark,
  type LearnerSubmission,
  type LearnerTimetableSlot,
} from '../learnerCampus';

const slot = (over: Partial<LearnerTimetableSlot>): LearnerTimetableSlot => ({
  id: 's',
  dayOfWeek: 1,
  periodNo: 1,
  subject: 'Physics',
  teacherName: '',
  room: '',
  startTime: null,
  endTime: null,
  ...over,
});

const assignment = (over: Partial<LearnerAssignment>): LearnerAssignment => ({
  id: 'a1',
  title: 'Homework',
  subject: 'Physics',
  type: 'Homework',
  instructions: '',
  setOn: '2026-10-20',
  dueDate: '2026-10-25',
  criteria: [],
  createdAt: '2026-10-20T00:00:00.000Z',
  ...over,
});

const mark = (over: Partial<LearnerMark>): LearnerMark => ({
  assignmentId: 'a1',
  status: 'pending',
  marks: null,
  feedback: '',
  ...over,
});

const submission = (over: Partial<LearnerSubmission>): LearnerSubmission => ({
  assignmentId: 'a1',
  submittedAt: '2026-10-21T10:00:00.000Z',
  note: '',
  filePath: '',
  fileName: '',
  fileSize: 0,
  ...over,
});

describe('attendance summary', () => {
  it('is empty — not 0% — when nothing has been marked', () => {
    const summary = summarizeAttendance([]);
    expect(summary.marked).toBe(0);
    expect(summary.percentage).toBeNull();
    expect(summary.recentPercentage).toBeNull();
  });

  it('counts a late as attendance but reports it separately', () => {
    const summary = summarizeAttendance([
      { date: '2026-10-20', status: 'present' },
      { date: '2026-10-19', status: 'late' },
      { date: '2026-10-18', status: 'absent' },
      { date: '2026-10-17', status: 'present' },
    ]);
    expect(summary).toMatchObject({ marked: 4, present: 2, late: 1, absent: 1, percentage: 75 });
    expect(summary.lastMarkedOn).toBe('2026-10-20');
  });

  it('does not depend on the order the API returns', () => {
    const forwards = summarizeAttendance([
      { date: '2026-10-18', status: 'present' },
      { date: '2026-10-20', status: 'absent' },
    ]);
    const backwards = summarizeAttendance([
      { date: '2026-10-20', status: 'absent' },
      { date: '2026-10-18', status: 'present' },
    ]);
    expect(forwards).toEqual(backwards);
    expect(forwards.lastMarkedOn).toBe('2026-10-20');
  });

  it('keeps the recent figure to the last 30 marked days', () => {
    const rows = Array.from({ length: 40 }, (_, index) => {
      // Newest first, one day apart: the first 30 are the recent window.
      const day = new Date(Date.UTC(2026, 9, 30));
      day.setUTCDate(day.getUTCDate() - index);
      return {
        date: day.toISOString().slice(0, 10),
        status: index < 30 ? 'present' : 'absent',
      };
    });
    const summary = summarizeAttendance(rows);
    expect(summary.marked).toBe(40);
    expect(summary.recentPercentage).toBe(100);
  });
});

describe('timetable helpers', () => {
  it('treats Sunday as day 7, not 0', () => {
    expect(weekdayIndex(new Date('2026-10-25T10:00:00'))).toBe(7); // Sunday
    expect(weekdayIndex(new Date('2026-10-26T10:00:00'))).toBe(1); // Monday
    // 2026-10-25 19:00Z is already Monday 00:30 in Kolkata. The card must ask
    // for Monday's periods; `getDay()` on a UTC device said Sunday.
    expect(weekdayIndex(new Date('2026-10-25T19:00:00Z'))).toBe(1);
  });

  it('orders a day by period number', () => {
    const day = slotsForDay(
      [
        slot({ id: 'p3', periodNo: 3 }),
        slot({ id: 'p1', periodNo: 1 }),
        slot({ id: 'p2', periodNo: 2, dayOfWeek: 2 }),
      ],
      1,
    );
    expect(day.map((item) => item.id)).toEqual(['p1', 'p3']);
  });

  it('finds the next class today, then rolls into the week', () => {
    // Written as IST instants on purpose: a period time is the SCHOOL's clock, so
    // "08:00 on Monday" means 08:00 at the campus, not 08:00 wherever the
    // browser happens to be.
    const mondayMorning = new Date('2026-10-26T08:00:00+05:30');
    const slots = [
      slot({ id: 'm1', dayOfWeek: 1, periodNo: 1, startTime: '09:00' }),
      slot({ id: 't1', dayOfWeek: 2, periodNo: 1, startTime: '10:00' }),
    ];
    expect(nextClass(slots, mondayMorning)?.slot.id).toBe('m1');

    const mondayNoon = new Date('2026-10-26T12:00:00+05:30');
    const rolled = nextClass(slots, mondayNoon);
    expect(rolled?.slot.id).toBe('t1');
    expect(rolled?.inDays).toBe(1);

    expect(nextClass([], mondayNoon)).toBeNull();
  });
});

describe('homework state', () => {
  it('puts every assignment in exactly one state', () => {
    const items = workItems({
      assignments: [
        assignment({ id: 'a1' }),
        assignment({ id: 'a2', dueDate: '2026-10-01' }),
        assignment({ id: 'a3' }),
        assignment({ id: 'a4' }),
      ],
      marks: [mark({ assignmentId: 'a4', status: 'graded', marks: 5 })],
      submissions: [submission({ assignmentId: 'a3' })],
      today: '2026-10-21',
    });
    const states = Object.fromEntries(items.map((item) => [item.assignment.id, item.state]));
    expect(states).toEqual({ a1: 'pending', a2: 'overdue', a3: 'submitted', a4: 'graded' });
  });

  it('counts a submitted mark as handed in even without a matching file row', () => {
    const items = workItems({
      assignments: [assignment({ id: 'a1' })],
      marks: [mark({ assignmentId: 'a1', status: 'submitted' })],
      submissions: [],
      today: '2026-10-21',
    });
    expect(items[0].state).toBe('submitted');
  });

  it('summarises how much of the class work is in', () => {
    const items = workItems({
      assignments: [assignment({ id: 'a1' }), assignment({ id: 'a2' }), assignment({ id: 'a3' })],
      marks: [mark({ assignmentId: 'a2', status: 'graded', marks: 4 })],
      submissions: [submission({ assignmentId: 'a1' })],
      today: '2026-10-21',
    });
    expect(summarizeWork(items)).toMatchObject({
      total: 3,
      submitted: 2,
      graded: 1,
      pending: 1,
      overdue: 0,
      submittedPercent: 67,
    });
    expect(summarizeWork([]).submittedPercent).toBeNull();
  });
});

describe('labels', () => {
  it('formats a stored 24h time as a 12h clock', () => {
    expect(clockLabel('09:00')).toBe('9:00 AM');
    expect(clockLabel('15:40')).toBe('3:40 PM');
    expect(clockLabel('00:05')).toBe('12:05 AM');
    expect(clockLabel(null)).toBe('');
  });

  it('formats a date and a due-day count', () => {
    expect(shortDate('2026-10-21')).toMatch(/21/);
    expect(shortDate('nonsense')).toBe('');
    expect(daysUntil('2026-10-24', new Date('2026-10-21T10:00:00'))).toBe(3);
    expect(daysUntil(null)).toBeNull();
  });
});
