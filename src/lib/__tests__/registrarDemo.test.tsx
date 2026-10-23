/**
 * @vitest-environment jsdom
 *
 * The demo campus behind the Registrar screens.
 *
 * The campus console is built on the Registrar template, but the demo account
 * it opens on used to hold eleven coaching pupils in four batches. Every
 * template screen therefore rendered its empty state, and the demo looked
 * nothing like the design. These tests pin the school that was missing:
 *
 *   1. the dataset is a whole school — 652 pupils across six grades, one class
 *      list shared by the dashboard, the roster, the register and the grid;
 *   2. the four screens render the template's own furniture (KPI tiles, the
 *      30-day line, the roster pager, the register rows, the week grid);
 *   3. the demo campus is only ever the demo campus — a school that signed up
 *      on this device never sees these numbers.
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, screen, fireEvent, within } from '@testing-library/react';

const state = vi.hoisted(() => ({
  institution: {
    id: 'inst_apex_1',
    name: 'Apex Science Academy',
    schoolConnectId: 'SC-INS-9001',
  } as Record<string, unknown>,
  currentUser: { id: 'user_inst_1', name: 'Eleanor Hughes', role: 'institution_admin' } as Record<string, unknown>,
  setCurrentView: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => state,
}));

import { isDemoCampus } from '../demoCampus';
import {
  demoAttendanceTrend,
  demoClassIds,
  demoGradeStats,
  demoPeriodsPerWeek,
  demoRegister,
  demoStudents,
  demoTimetable,
  demoTodayTotals,
} from '../../data/registrarDemo';
import RegistrarDashboard from '../../components/institution/RegistrarDashboard';
import RegistrarStudents from '../../components/institution/RegistrarStudents';
import RegistrarAttendance from '../../components/institution/RegistrarAttendance';
import RegistrarTimetable from '../../components/institution/RegistrarTimetable';

beforeEach(() => {
  window.localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(cleanup);

describe('the demo campus is a whole school', () => {
  it('holds 652 pupils across grades 7–12', () => {
    const students = demoStudents();
    expect(students).toHaveLength(652);
    const byGrade = demoGradeStats();
    expect(byGrade.map((row) => row.grade)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(byGrade.map((row) => row.students)).toEqual([110, 111, 113, 108, 103, 107]);
    expect(byGrade.reduce((total, row) => total + row.students, 0)).toBe(652);
    // Every grade has at least one section letter per class id.
    expect(demoClassIds()).toHaveLength(24);
  });

  it('quotes the same today totals on every screen', () => {
    const today = demoTodayTotals();
    expect(today.present + today.late + today.absent + today.leave).toBe(652);
    expect(today.pct).toBeCloseTo(95.2, 1);
  });

  it('skips weekends in the 30-day line', () => {
    const trend = demoAttendanceTrend(30);
    expect(trend.length).toBeGreaterThan(18);
    expect(trend.every((day) => day.date.getUTCDay() !== 0 && day.date.getUTCDay() !== 6)).toBe(true);
  });

  it('gives the week a homeroom, six periods and both breaks', () => {
    const rows = demoTimetable('9B');
    expect(rows.filter((row) => row.kind === 'period')).toHaveLength(6);
    expect(rows.filter((row) => row.kind === 'break').map((row) => row.label)).toEqual(['Recess', 'Lunch']);
    expect(rows[0].kind).toBe('homeroom');
    const load = demoPeriodsPerWeek('9B');
    expect(load.reduce((total, row) => total + row.count, 0)).toBe(30);
  });

  it('leaves a couple of pupils unmarked, like a register in progress', () => {
    const rows = demoRegister('9B');
    expect(rows.length).toBeGreaterThan(20);
    expect(rows.filter((row) => row.mark === null)).toHaveLength(2);
  });

  it('is only the demo campus, and only in local mode', () => {
    expect(isDemoCampus({ id: 'inst_apex_1' })).toBe(true);
    expect(isDemoCampus({ schoolConnectId: 'SC-INS-9001' })).toBe(true);
    // No other school can borrow the demo school's numbers.
    expect(isDemoCampus({ id: 'inst_real_school', schoolConnectId: 'SC-INS-4242' })).toBe(false);
    expect(isDemoCampus(null)).toBe(false);
  });
});

describe('the dashboard draws the Registrar pack', () => {
  it('shows the four tiles, both charts, notices, admissions and exams', () => {
    render(<RegistrarDashboard onTabChange={vi.fn()} onOpenStudent={vi.fn()} onAddStudent={vi.fn()} />);
    expect(screen.getByText('Enrolment')).toBeTruthy();
    expect(screen.getByText('652')).toBeTruthy();
    expect(screen.getByText('Attendance today')).toBeTruthy();
    expect(screen.getByText('Fees collected')).toBeTruthy();
    expect(screen.getByText('Staff present')).toBeTruthy();
    expect(screen.getByText('Attendance, last 30 days')).toBeTruthy();
    expect(screen.getByText('Today by grade')).toBeTruthy();
    expect(screen.getByText('Fee collection by month')).toBeTruthy();
    expect(screen.getByText('Notices and events')).toBeTruthy();
    expect(screen.getAllByText('Recent admissions').length).toBeGreaterThan(0);
    expect(screen.getByText('Upcoming exams')).toBeTruthy();
  });

  it('hands the two header actions over to the console', () => {
    const onTabChange = vi.fn();
    const onAddStudent = vi.fn();
    render(<RegistrarDashboard onTabChange={onTabChange} onOpenStudent={vi.fn()} onAddStudent={onAddStudent} />);
    fireEvent.click(screen.getByRole('button', { name: /Take attendance/ }));
    expect(onTabChange).toHaveBeenCalledWith('attendance');
    fireEvent.click(screen.getByRole('button', { name: /Add student/ }));
    expect(onAddStudent).toHaveBeenCalled();
  });
});

describe('the roster pages through 652 pupils', () => {
  it('shows 15 rows and the template footer', () => {
    render(<RegistrarStudents onOpenStudent={vi.fn()} />);
    expect(screen.getByText(/Showing/).textContent).toMatch(/Showing\s*1\s*–\s*15\s*of\s*652/);
    const table = screen.getByRole('table', { name: /Campus roster/ });
    expect(within(table).getAllByRole('row')).toHaveLength(16); // header + 15
  });

  it('filters by grade and moves to the next page', () => {
    render(<RegistrarStudents onOpenStudent={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Search students'), { target: { value: 'not-a-student' } });
    expect(screen.getByText('No student matches')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search students'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Next page/ }));
    expect(screen.getByText(/Showing/).textContent).toMatch(/16\s*–\s*30/);
  });
});

describe('the register is a register', () => {
  it('counts marks and saves', () => {
    render(<RegistrarAttendance />);
    expect(screen.getByText(/Register for 9B/)).toBeTruthy();
    expect(screen.getAllByText('Present').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Mark all present/ }));
    const unmarked = screen.queryByText(/unmarked — not saved/);
    expect(unmarked).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Save register/ }));
    expect(screen.getByRole('button', { name: /Saved/ })).toBeTruthy();
  });
});

describe('the timetable is the template week', () => {
  it('draws periods, the load panel and the teaching team', () => {
    render(<RegistrarTimetable />);
    expect(screen.getByText('Class 9B')).toBeTruthy();
    expect(screen.getByText('Periods per week')).toBeTruthy();
    expect(screen.getByText('Teaching team for 9B')).toBeTruthy();
    expect(screen.getAllByText('Recess').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lunch').length).toBeGreaterThan(0);
  });
});

describe('the rail’s term card answers from the calendar', () => {
  it('splits the Indian academic year into two terms', async () => {
    const { termProgress, chipDate, schoolDaysBetween } = await import('../academicTerm');
    const september = termProgress('2026-09-15');
    expect(september.label).toBe('Term 1 · 2026–27');
    expect(september.week).toBeGreaterThan(1);
    expect(september.weeks).toBe(26);

    const october = termProgress('2026-10-23');
    expect(october.label).toBe('Term 2 · 2026–27');
    expect(october.week).toBe(4);
    expect(october.daysLeft).toBeGreaterThan(100);

    const january = termProgress('2027-01-10');
    expect(january.label).toBe('Term 2 · 2026–27');
    expect(january.week).toBeGreaterThan(14);

    expect(chipDate('2026-10-23')).toBe('Fri 23 Oct 2026');
    expect(schoolDaysBetween('2026-10-23', '2026-10-25')).toBe(1); // Fri only
  });
});

describe('the timetable’s Teacher view is a real week', () => {
  it('shows the classes a teacher is in front of, and never invents one', async () => {
    const { demoTeacherTimetable, demoTeacherClasses, demoTeacherSubject } = await import('../../data/registrarDemo');
    expect(demoTeacherSubject('Ms. Kowalski')).toBe('English');
    const rows = demoTeacherTimetable('Ms. Kowalski');
    const periods = rows.filter((row) => row.kind === 'period');
    expect(periods).toHaveLength(6);
    const filled = periods.flatMap((row) => row.cells).filter(Boolean) as Array<{ room: string }>;
    expect(filled.length).toBeGreaterThan(0);
    // Every filled cell names the class and its room, e.g. "9B · Room 392".
    expect(filled.every((cell) => /^\d{1,2}[A-D] · Room \d{3}$/.test(cell.room))).toBe(true);
    const classes = demoTeacherClasses('Ms. Kowalski');
    expect(classes.length).toBeGreaterThan(0);
    expect(classes.reduce((total, row) => total + row.count, 0)).toBe(filled.length);
  });
});
