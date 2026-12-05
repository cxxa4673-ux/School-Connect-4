/**
 * @vitest-environment jsdom
 *
 * Gradebook, attendance and assignments — behaviour guards.
 *
 * These three screens were added with the template. Each one has an honesty
 * rule worth pinning down:
 *
 *   • Gradebook: a missing attempt is "—", never 0; averages are computed from
 *     the teacher's own tests only.
 *   • Attendance: a register round-trips through the per-account store.
 *   • Assignments: marks are capped at the rubric total and progress is
 *     counted from real rows.
 */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const signedIn = { currentUser: { id: 'teacher-1', name: 'Tanay Teacher', role: 'teacher' } };
vi.mock('../../../context/AppContext', () => ({
  useApp: () => signedIn,
  // The shared register card reads the teacher through the optional hook so it
  // can also render on the dashboard, where the user is passed as a prop.
  useOptionalApp: () => signedIn,
}));

/**
 * Pin the network boundary: these tests are about the screens, not the API.
 * `fetchClassroom` defaults to "no shared copy" so the local path is
 * exercised; individual tests opt into a server snapshot.
 */
const api = vi.hoisted(() => ({
  fetchClassroom: vi.fn(),
  saveAttendanceDay: vi.fn(),
  createAssignmentOnServer: vi.fn(),
  deleteAssignmentOnServer: vi.fn(),
  saveAssignmentMark: vi.fn(),
}));

vi.mock('../../../services/teacherClassroomService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/teacherClassroomService')>();
  return {
    ...actual,
    fetchClassroom: api.fetchClassroom,
    saveAttendanceDay: api.saveAttendanceDay,
    createAssignmentOnServer: api.createAssignmentOnServer,
    deleteAssignmentOnServer: api.deleteAssignmentOnServer,
    saveAssignmentMark: api.saveAssignmentMark,
  };
});

import { readTeacherRecords, writeTeacherRecords, todayKey } from '../../../lib/teacherRecords';
import { PAGE_SIZE } from '../../../lib/pageSizes';
import TeacherGradebook from '../TeacherGradebook';
import TeacherAttendance from '../TeacherAttendance';
import TeacherAssignments from '../TeacherAssignments';
import type { Batch, EnrolledStudent, Test, TestAttempt } from '../../../types';

const batch: Batch = {
  id: 'b1',
  institutionId: 'i1',
  name: '12A Physics',
  targetExam: 'JEE Main',
  standardClass: 'Class 12',
  teacherName: 'Tanay Teacher',
  teacherId: 'teacher-1',
  studentCount: 2,
  schedule: 'Mon–Fri · 6 pm',
};

const students: EnrolledStudent[] = [
  { studentId: 'SC-1', studentName: 'Aarav Sen', batchId: 'b1', enrolledAt: '2026-01-01' },
  { studentId: 'SC-2', studentName: 'Zoya Khan', batchId: 'b1', enrolledAt: '2026-01-01' },
];

const test = (id: string, title: string, testType = 'Mock'): Test =>
  ({ id, title, questions: [], durationMinutes: 30, totalMarks: 40, targetExam: 'JEE Main', testType }) as unknown as Test;

const attempt = (over: Partial<TestAttempt>): TestAttempt =>
  ({
    id: 'a',
    testId: 't1',
    testTitle: 'Kinematics',
    userId: 'u',
    userName: 'Student',
    userSchoolConnectId: 'SC-1',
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

beforeEach(() => {
  localStorage.clear();
  api.fetchClassroom.mockReset().mockResolvedValue({ ok: false, code: 'MIGRATION_MISSING' });
  api.saveAttendanceDay.mockReset().mockResolvedValue({ ok: true, data: { saved: 2 } });
  api.createAssignmentOnServer.mockReset().mockImplementation(async (draft: any) => ({
    ok: true,
    data: { assignment: { id: 'server-asg-1', created_at: '2026-10-18T00:00:00.000Z', ...draft } },
  }));
  api.deleteAssignmentOnServer.mockReset().mockResolvedValue({ ok: true, data: { removed: 'x' } });
  api.saveAssignmentMark.mockReset().mockResolvedValue({ ok: true, data: { marks: 5 } });
});

describe('TeacherGradebook', () => {
  it('opens the requested batch and its roster', () => {
    const second = { ...batch, id: 'b2', name: '11B Chemistry' };
    const secondStudent = { ...students[0], studentId: 'SC-3', studentName: 'Meera Rao', batchId: 'b2' };
    render(<TeacherGradebook batches={[batch, second]} students={[...students, secondStudent]} tests={[test('t1', 'Kinematics')]} attempts={[attempt({ userSchoolConnectId: 'SC-3' })]} initialBatchId="b2" />);
    expect((screen.getByLabelText('Class') as HTMLSelectElement).value).toBe('b2');
    expect(screen.getAllByText('Meera Rao').length).toBeGreaterThan(0);
    expect(screen.queryByText('Aarav Sen')).toBeNull();
  });

  it('can switch out of a batch with no attempts', () => {
    const second = { ...batch, id: 'b2', name: '11B Chemistry' };
    render(<TeacherGradebook batches={[batch, second]} students={students} tests={[test('t1', 'Kinematics')]} attempts={[attempt({})]} initialBatchId="b2" />);
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'b1' } });
    expect(screen.getAllByText('Aarav Sen').length).toBeGreaterThan(0);
  });

  it('renders a dash for a student with no attempt and averages only real marks', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={[test('t1', 'Kinematics'), test('t2', 'Optics')]}
        attempts={[
          attempt({ id: 'a1', testId: 't1', userSchoolConnectId: 'SC-1', accuracy: 80 }),
          attempt({ id: 'a2', testId: 't2', userSchoolConnectId: 'SC-1', accuracy: 60 }),
          attempt({ id: 'a3', testId: 't1', userSchoolConnectId: 'SC-2', accuracy: 40 }),
        ]}
      />,
    );

    const rows = Array.from(document.querySelectorAll('.gb-table tbody tr'));
    const aarav = rows.find((row) => row.textContent?.includes('Aarav')) as HTMLElement;
    const zoya = rows.find((row) => row.textContent?.includes('Zoya')) as HTMLElement;

    expect(within(aarav).getAllByText('70%').length).toBeGreaterThan(0); // (80 + 60) / 2
    expect(within(zoya).getAllByText('40%').length).toBeGreaterThan(0);
    // Optics was never attempted: its cell is a dash, not a zero.
    expect(within(zoya).getAllByText('—').length).toBeGreaterThan(0);
    const cells = Array.from(zoya.querySelectorAll('td')).map((cell) => cell.textContent);
    expect(cells).not.toContain('0%');
  });

  it('shows the LATEST re-attempt, not the first one it happened to read', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={[test('t1', 'Kinematics')]}
        attempts={[
          attempt({
            id: 'first',
            testId: 't1',
            userSchoolConnectId: 'SC-1',
            accuracy: 40,
            completedAt: '2026-02-01T01:00:00.000Z',
          }),
          attempt({
            id: 'retake',
            testId: 't1',
            userSchoolConnectId: 'SC-1',
            accuracy: 90,
            completedAt: '2026-03-01T01:00:00.000Z',
          }),
        ]}
      />,
    );
    const row = Array.from(document.querySelectorAll('.gb-table tbody tr')).find((el) =>
      el.textContent?.includes('Aarav'),
    ) as HTMLElement;
    // The column header already says March, so the cell must be March's score.
    expect(within(row).getAllByText('90%').length).toBeGreaterThan(0);
    expect(within(row).queryAllByText('40%')).toHaveLength(0);
  });

  it('offers a CSV export once there is something to export', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={[test('t1', 'Kinematics')]}
        attempts={[attempt({ id: 'a1', accuracy: 80 })]}
      />,
    );

    const exportButton = screen.getByRole('button', { name: /export csv/i }) as HTMLButtonElement;
    expect(exportButton.disabled).toBe(false);
  });

  it('explains itself instead of showing an empty grid', () => {
    render(<TeacherGradebook batches={[batch]} students={students} tests={[]} attempts={[]} />);
    expect(screen.getByText(/no attempt from this batch yet/i)).toBeTruthy();
  });

  /* ── Composition: the gradebook must render the template's own grid ──────
     These pin the markup the reference `gradebook.html` uses — the five-cell
     summary strip and the `gb-table` grid with typed headers and colour bands.
     A Bootstrap `.table` here is a layout defect even when the numbers are
     right, which is exactly what this guard prevents from coming back. */
  const gridTests = [
    test('t1', 'Kinematics', 'Chapter Test'),
    test('t2', 'Optics', 'Full Mock'),
  ];
  const gridAttempts = [
    attempt({ id: 'g1', testId: 't1', userSchoolConnectId: 'SC-1', accuracy: 90, score: 36 }),
    attempt({ id: 'g2', testId: 't2', userSchoolConnectId: 'SC-1', accuracy: 50, score: 20 }),
    attempt({ id: 'g3', testId: 't1', userSchoolConnectId: 'SC-2', accuracy: 30, score: 12 }),
  ];

  it('renders the template summary strip, not metric cards', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={gridTests}
        attempts={gridAttempts}
      />,
    );

    const summary = document.querySelector('.gb-summary') as HTMLElement;
    const cells = Array.from(summary.querySelectorAll('.gb-sum'));
    expect(cells).toHaveLength(5);
    expect(cells.map((cell) => cell.querySelector('.gb-sum-label')?.textContent)).toEqual([
      'Class average',
      'Highest',
      'Lowest',
      'Missing entries',
      'Students with marks',
    ]);
    // Real numbers: Aarav 70, Zoya 30 → class 50; Zoya never sat Optics.
    expect(cells[0].querySelector('.gb-sum-value')?.textContent).toBe('50%');
    expect(cells[1].querySelector('.gb-sum-note')?.textContent).toBe('Aarav Sen');
    expect(cells[2].querySelector('.gb-sum-note')?.textContent).toBe('Zoya Khan');
    expect(cells[3].querySelector('.gb-sum-value')?.textContent).toBe('1');
    expect(cells[4].querySelector('.gb-sum-value')?.textContent).toBe('2');
  });

  it('draws typed column headers and colour-banded cells', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={gridTests}
        attempts={gridAttempts}
      />,
    );

    // Header: a type chip, the title and a date · /max line per column.
    const types = Array.from(document.querySelectorAll('.gb-col .gb-type')).map(
      (node) => node.textContent,
    );
    expect(types).toEqual(['Chapter Test', 'Full Mock']);
    expect(document.querySelector('.gb-col .gb-col-title')?.textContent).toBe('Kinematics');
    expect(document.querySelector('.gb-col .gb-col-meta')?.textContent).toMatch(/^1 Feb · \/40$/);

    // Cells carry the 5-band scale; a missing attempt stays neutral (never 0).
    const row = (name: string) =>
      Array.from(document.querySelectorAll('.gb-table tbody tr')).find((tr) =>
        tr.textContent?.includes(name),
      ) as HTMLElement;
    const aarav = row('Aarav Sen');
    const zoya = row('Zoya Khan');
    expect(aarav.querySelectorAll('.gb-cell.s5')).toHaveLength(1); // 90%
    expect(aarav.querySelectorAll('.gb-cell.s2')).toHaveLength(1); // 50%
    expect(zoya.querySelectorAll('.gb-cell.s1')).toHaveLength(1); // 30%
    expect(zoya.querySelectorAll('.gb-cell.sx')).toHaveLength(1); // not attempted
    expect(aarav.querySelector('.gb-student .flag')).toBeNull();
    expect(zoya.querySelector('.gb-student .flag')?.textContent).toBe('1 missing');

    // The legend under the grid lists every band, as the template does.
    expect(document.querySelectorAll('.gb-under .legend .sw')).toHaveLength(6);
  });

  it('filters, toggles display and switches the colour scale off', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={gridTests}
        attempts={gridAttempts}
      />,
    );
    const rowNames = () =>
      Array.from(document.querySelectorAll('.gb-table tbody .gb-name')).map(
        (node) => node.textContent,
      );
    expect(rowNames()).toEqual(['Aarav Sen', 'Zoya Khan']);

    fireEvent.change(screen.getByLabelText('Find student'), { target: { value: 'zoya' } });
    expect(rowNames()).toEqual(['Zoya Khan']);
    fireEvent.change(screen.getByLabelText('Find student'), { target: { value: '' } });

    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'missing' } });
    expect(rowNames()).toEqual(['Zoya Khan']);
    fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'all' } });

    // Marks mode shows the raw mark; the average column stays a percentage.
    fireEvent.click(screen.getByRole('button', { name: 'Marks' }));
    const aarav = Array.from(document.querySelectorAll('.gb-table tbody tr')).find((tr) =>
      tr.textContent?.includes('Aarav'),
    ) as HTMLElement;
    expect(aarav.querySelector('.gb-cell.s5')?.textContent).toBe('36');
    expect(aarav.querySelector('.gb-avg')?.textContent).toBe('70%');

    // Colour scale off → no band classes at all.
    fireEvent.click(screen.getByRole('switch', { name: /colour scale/i }));
    expect(document.querySelectorAll('.gb-table .s1, .gb-table .s2, .gb-table .s5')).toHaveLength(0);
  });

  it('sorts by average from the column header', () => {
    render(
      <TeacherGradebook
        batches={[batch]}
        students={students}
        tests={gridTests}
        attempts={gridAttempts}
      />,
    );
    const rowNames = () =>
      Array.from(document.querySelectorAll('.gb-table tbody .gb-name')).map(
        (node) => node.textContent,
      );
    const head = document.querySelector('.gb-avg-head') as HTMLElement;

    fireEvent.click(within(head).getByRole('button', { name: /average/i }));
    expect(head.getAttribute('aria-sort')).toBe('descending');
    expect(rowNames()).toEqual(['Aarav Sen', 'Zoya Khan']);

    fireEvent.click(within(head).getByRole('button', { name: /average/i }));
    expect(head.getAttribute('aria-sort')).toBe('ascending');
    expect(rowNames()).toEqual(['Zoya Khan', 'Aarav Sen']);
  });
});

describe('TeacherAttendance', () => {
  it('cycles a student and saves the register to the account', async () => {
    render(<TeacherAttendance batches={[batch]} students={students} />);

    const aarav = screen.getByRole('button', { name: /Aarav Sen/i });
    fireEvent.click(aarav); // present
    fireEvent.click(aarav); // absent
    expect(aarav.textContent).toContain('Absent');

    fireEvent.click(screen.getByRole('button', { name: /mark all present/i }));
    expect(screen.getByRole('button', { name: /Aarav Sen/i }).textContent).toContain('Present');

    const save = screen.getByRole('button', { name: /save register/i }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    // The local write is immediate; the server push follows.
    const stored = localStorage.getItem('sc_teacher_records_teacher-1');
    expect(stored).toBeTruthy();
    expect(stored).toContain('SC-1');
    expect(stored).toContain('present');

    await waitFor(() => expect(api.saveAttendanceDay).toHaveBeenCalledTimes(1));
    const [batchId, , entries] = api.saveAttendanceDay.mock.calls[0];
    expect(batchId).toBe('b1');
    expect(entries).toEqual(
      expect.arrayContaining([{ studentId: 'SC-1', status: 'present' }]),
    );
    await waitFor(() => expect(screen.getByText(/register saved to your account/i)).toBeTruthy());
  });

  it('says plainly when the server is unreachable instead of claiming a sync', async () => {
    api.saveAttendanceDay.mockResolvedValue({ ok: false, code: 'MIGRATION_MISSING' });
    render(<TeacherAttendance batches={[batch]} students={students} />);

    fireEvent.click(screen.getByRole('button', { name: /Aarav Sen/i }));
    fireEvent.click(screen.getByRole('button', { name: /save register/i }));

    await waitFor(() => expect(screen.getByText(/saved on this device only/i)).toBeTruthy());
    // Still stored locally — a failed request must never lose the register.
    expect(localStorage.getItem('sc_teacher_records_teacher-1')).toContain('SC-1');
  });

  it('fills the rest of the tab with the week and the follow-up panel', () => {
    // One card left the page half empty on a laptop. The side column is
    // derived from the same local record, so it can never disagree with the
    // tally inside the register.
    render(<TeacherAttendance batches={[batch]} students={students} />);
    expect(document.querySelector('.att-layout')).toBeTruthy();
    expect(document.querySelectorAll('.att-week li')).toHaveLength(7);
    expect(document.querySelector('.att-side')?.textContent).toMatch(/This week/i);
    expect(document.querySelector('.att-side')?.textContent).toMatch(/Needs follow-up/i);
    // A dashboard card stays ONE card — no side panels in that slot.
    const { container } = render(
      <TeacherAttendance batches={[batch]} students={students} variant="card" />,
    );
    expect(container.querySelector('.att-layout')).toBeNull();
  });

  it('shows an unmarked register as empty rather than assuming present', () => {
    render(<TeacherAttendance batches={[batch]} students={students} />);
    expect(screen.getAllByText('Not marked')).toHaveLength(2);
    // The template's pill grid, not the old row list: one chip per learner.
    expect(document.querySelectorAll('.register-grid .reg-chip')).toHaveLength(2);
    expect(document.querySelectorAll('.reg-chip[data-state="unmarked"]')).toHaveLength(2);
    expect(document.querySelectorAll('.register-tally .tally')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /save register/i })).toHaveProperty('disabled', true);
  });
});

describe('TeacherAssignments', () => {
  it('opens with the template form: Type, Set on and a 30-point starter rubric', () => {
    render(<TeacherAssignments batches={[batch]} students={students} />);

    // Template fields, in its order: Title, Class, Type, Set on, Due.
    expect(screen.getByLabelText('Class')).toBeTruthy();
    expect((screen.getByLabelText('Type') as HTMLSelectElement).value).toBe('Homework');
    expect((screen.getByLabelText('Set on') as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByText(/points in total/i).textContent).toMatch(/30/);
    expect(document.querySelectorAll('.rubric-row')).toHaveLength(4);
  });

  it('creates an assignment with a weighted rubric bar and caps marks at its total', async () => {
    render(<TeacherAssignments batches={[batch]} students={students} />);

    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Kinematics problem set' },
    });
    // The template requires a due date; pick one after the default set date.
    fireEvent.change(screen.getByLabelText('Due'), { target: { value: '2099-01-15' } });
    fireEvent.change(screen.getByLabelText(/criterion 1 maximum marks/i), {
      target: { value: '10' },
    });

    // The template starts with four named criteria worth 30 points. The bar is
    // one weighted segment per criterion, not a decorative stripe.
    const segments = Array.from(
      document.querySelectorAll<HTMLElement>('.rubric-bar span'),
    );
    // Criterion 1 was just retyped to 10; the other three keep their defaults.
    expect(segments.map((seg) => seg.style.flexGrow)).toEqual(['10', '8', '10', '6']);

    fireEvent.change(screen.getByLabelText(/criterion 2 maximum marks/i), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add criterion/i }));
    const five = Array.from(document.querySelectorAll<HTMLElement>('.rubric-bar span'));
    // 10 + 5 + 10 + 6 from the starter rubric, plus the new 5-mark row.
    expect(five.map((seg) => seg.style.flexGrow)).toEqual(['10', '5', '10', '6', '5']);

    fireEvent.click(screen.getByRole('button', { name: /create assignment/i }));

    // The rebuilt screen lists the row instead of a counted heading; the row's
    // title is the stable marker that creation reached the list.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /Kinematics problem set/i }),
      ).toBeTruthy(),
    );
    // The server id replaces the local one once the push succeeds.
    await waitFor(() =>
      expect(localStorage.getItem('sc_teacher_records_teacher-1')).toContain('server-asg-1'),
    );

    // The marking sheet opens straight after creation.
    const status = screen.getByLabelText('Aarav Sen submission status') as HTMLSelectElement;
    fireEvent.change(status, { target: { value: 'graded' } });

    const marks = screen.getByLabelText('Aarav Sen marks') as HTMLInputElement;
    fireEvent.change(marks, { target: { value: '50' } });

    const stored = localStorage.getItem('sc_teacher_records_teacher-1') || '';
    expect(stored).toContain('Kinematics problem set');
    // Clamped to the rubric total (10 + 5 + 10 + 6 + 5 = 36).
    expect(stored).toMatch(/"marks":36/);
    await waitFor(() => expect(api.saveAssignmentMark).toHaveBeenCalled());
    const lastMarkCall = api.saveAssignmentMark.mock.calls.at(-1)!;
    expect(lastMarkCall[1]).toMatchObject({
      studentId: 'SC-1',
      status: 'graded',
      marks: 36,
    });
  });

  it('refuses a due date before the set date, like the template', () => {
    render(<TeacherAssignments batches={[batch]} students={students} />);

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Impossible deadline' } });
    fireEvent.change(screen.getByLabelText('Set on'), { target: { value: '2026-10-20' } });
    fireEvent.change(screen.getByLabelText('Due'), { target: { value: '2026-10-19' } });
    fireEvent.click(screen.getByRole('button', { name: /create assignment/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/due date cannot be before/i);
    expect(api.createAssignmentOnServer).not.toHaveBeenCalled();
  });

  it('keeps working offline and retries the pending assignment later', async () => {
    api.createAssignmentOnServer.mockResolvedValue({ ok: false, code: 'NETWORK_ERROR' });
    render(<TeacherAssignments batches={[batch]} students={students} />);

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Offline set' } });
    fireEvent.change(screen.getByLabelText('Due'), { target: { value: '2099-01-15' } });
    fireEvent.click(screen.getByRole('button', { name: /create assignment/i }));

    await waitFor(() => expect(screen.getByText(/saved on this device/i)).toBeTruthy());
    const stored = localStorage.getItem('sc_teacher_records_teacher-1') || '';
    expect(stored).toContain('Offline set');
    expect(stored).toContain('"pendingSync":true');
  });

  it('refuses to create an assignment without a title', () => {
    render(<TeacherAssignments batches={[batch]} students={students} />);
    fireEvent.click(screen.getByRole('button', { name: /create assignment/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/title/i);
  });
});

/**
 * THE FOUR-ROW CROP, ON THE FACULTY DESK.
 *
 * The campus console cropped every table to 262px; the faculty desk had the
 * mirror problem in its own sheet — a term of marking sheets ran down the page
 * past the form beside it. Assignments are now paged like every console tab,
 * with the page size chosen for a card (not a table row). The rule is the same
 * in both skins: a list either fits, or it says how many more there are and
 * offers a way to reach them.
 */
describe('TeacherAssignments — paged, never an endless card stack', () => {
  const seed = (count: number) => {
    const base = readTeacherRecords('teacher-1');
    writeTeacherRecords('teacher-1', {
      ...base,
      assignments: Array.from({ length: count }, (_, i) => ({
        id: `asg-${i + 1}`,
        batchId: 'b1',
        title: `Marking sheet ${String(i + 1).padStart(2, '0')}`,
        subject: 'Physics',
        type: 'Homework' as const,
        setOn: todayKey(),
        instructions: '',
        dueDate: '2026-12-31',
        criteria: [{ id: 'c1', label: 'Accuracy', maxMarks: 10 }],
        records: {},
        createdAt: '2026-10-01T00:00:00.000Z',
      })),
    });
  };

  it('renders one page of cards and states how many are behind it', () => {
    seed(9);
    render(<TeacherAssignments batches={[batch]} students={students} />);

    expect(document.querySelectorAll('.assign-item')).toHaveLength(PAGE_SIZE.assignments);
    expect(screen.getByText(`1–${PAGE_SIZE.assignments} of 9 assignments`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(document.querySelectorAll('.assign-item')).toHaveLength(9 - PAGE_SIZE.assignments);
    expect(screen.getByText(`7–9 of 9 assignments`)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeTruthy();
  });

  it('leaves a short list alone — no dead pager', () => {
    seed(3);
    render(<TeacherAssignments batches={[batch]} students={students} />);

    expect(document.querySelectorAll('.assign-item')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });
});
