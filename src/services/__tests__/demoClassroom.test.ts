/**
 * @vitest-environment jsdom
 *
 * A demo lens must never open an EMPTY screen.
 *
 * The classroom data does not come through `fetchCollection` — it comes from two
 * `/api/(teacher|learner)/classroom` endpoints that answer 403 for a persona with
 * no database row. With the demo building its school in the browser, those
 * endpoints are unreachable by design, so both services read the sandbox
 * instead. These tests pin the NUMBERS, because "0 rows" is precisely how the
 * teacher portal and the student register failed before: the screen opened, the
 * tabs rendered, and every tab was blank.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { clearDemoStore, currentDemoSchool, ensureDemoStore } from '../../lib/demoLocalStore';
import { demoTeacherClassroom } from '../teacherClassroomService';
import { fetchLearnerClassroom } from '../learnerClassroomService';

const OWNER = 'real-owner-uid';

const personas = () => (currentDemoSchool() as unknown as { personas: Record<string, any> }).personas;

beforeEach(() => {
  clearDemoStore();
  localStorage.clear();
  ensureDemoStore(OWNER);
});

describe('teacher lens', () => {
  it('opens a register, coursework and attendance — not an empty portal', () => {
    const teacher = personas().teacher;
    const classroom = demoTeacherClassroom(teacher);
    expect(classroom).toBeTruthy();
    expect(classroom!.batches.length).toBeGreaterThan(5);
    expect(classroom!.attendance.length).toBeGreaterThan(100);
    expect(classroom!.assignments.length).toBeGreaterThan(5);
    expect(classroom!.marks.length).toBeGreaterThan(0);
    expect(classroom!.submissions?.length ?? 0).toBeGreaterThan(0);
  });

  it('only shows THIS teacher’s classes', () => {
    const teacher = personas().teacher;
    const classroom = demoTeacherClassroom(teacher)!;
    const assignmentIds = new Set(classroom.assignments.map((row) => row.id));
    for (const mark of classroom.marks) expect(assignmentIds.has(mark.assignment_id)).toBe(true);
  });

  it('is null for a real account, so the real endpoint still answers', () => {
    expect(demoTeacherClassroom({ id: 'real-uid', role: 'teacher' } as any)).toBeNull();
  });
});

describe('student and parent lenses', () => {
  it('the student sees attendance, timetable, coursework and marks', async () => {
    const student = personas().student;
    const result = await fetchLearnerClassroom(student);
    expect(result.ok).toBe(true);
    const data = (result as { data: any }).data;
    expect(data.attendance.length).toBeGreaterThan(5);
    expect(data.timetable.length).toBeGreaterThan(10);
    expect(data.assignments.length).toBeGreaterThan(0);
    expect(data.marks.length).toBeGreaterThan(0);
    expect(data.batch?.name).toBeTruthy();
  });

  it('the parent sees the SAME child’s record, through the link', async () => {
    const parent = personas().parent;
    const childId = (parent.linkedChildIds || [])[0];
    expect(childId).toBeTruthy();
    const result = await fetchLearnerClassroom(parent, childId);
    expect(result.ok).toBe(true);
    const data = (result as { data: any }).data;
    expect(data.attendance.length).toBeGreaterThan(5);
    expect(data.student?.id).toBeTruthy();
  });

  it('the timetable comes from the school’s own slots', async () => {
    const student = personas().student;
    const data = ((await fetchLearnerClassroom(student)) as { data: any }).data;
    const subjects = new Set(data.timetable.map((slot: any) => slot.subject).filter(Boolean));
    // A real week, not one placeholder row.
    expect(subjects.size).toBeGreaterThan(2);
    for (const slot of data.timetable) {
      expect(slot.periodNo).toBeGreaterThanOrEqual(1);
      expect(slot.dayOfWeek).toBeGreaterThanOrEqual(1);
    }
  });
});
