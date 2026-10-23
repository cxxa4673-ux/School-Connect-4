import { describe, expect, it } from 'vitest';
import { buildDemoSchool } from '../demoSchool';

/**
 * HERO SCOPES — the demo is deep for three people and shallow for everybody else.
 *
 * v2.1.8 filled every collection for ~20 classmates: twenty syllabus records,
 * twenty study histories, none of them openable (there is only one student lens).
 * The plan replaced that with depth for the personas the demo can actually show:
 *
 *   • Student A — the Student lens persona (Class 11-A)
 *   • Student B — the parent's second child (Class 8-A), parent lens only
 *   • Teacher T — the Teacher lens persona (Physics, three sections)
 *
 * These tests pin the boundary. If somebody later "fills" the dataset by giving
 * the other 193 students history again, the storage and the plan's promise both
 * break — and this file is what notices.
 */

const TODAY = '2026-10-22';
const school = buildDemoSchool({ ownerId: 'hero-scope-owner', today: TODAY });

const student = school.personas.student;
const parent = school.personas.parent;
const teacher = school.personas.teacher;

describe('demo hero scopes — depth only where a lens can reach', () => {
  it('keeps exactly two syllabus records: the student and the sibling', () => {
    const records = school.study.studentSyllabusRecords;
    expect(records).toHaveLength(2);

    const ids = records.map((record) => record.studentId).sort();
    expect(ids).toContain(student.id);

    const siblingId = (parent.linkedChildIds || []).find((sc) => sc !== student.schoolConnectId) || '';
    const sibling = school.profiles.find((profile) => profile.schoolConnectId === siblingId);
    expect(sibling, 'the parent’s second child must be a real profile').toBeTruthy();
    expect(ids).toContain(sibling!.id);

    // The two children are in different classes, which is the point of the second
    // child: the parent switches between two curricula, not two copies of one.
    const classes = new Set(records.map((record) => record.standardClass));
    expect(classes.size).toBe(2);
  });

  it('gives the parent exactly two children and both are reachable', () => {
    const children = parent.linkedChildIds || [];
    expect(children).toHaveLength(2);

    for (const code of children) {
      const profile = school.profiles.find((row) => row.schoolConnectId === code);
      expect(profile, `${code} has no profile row`).toBeTruthy();
      expect(profile!.role).toBe('student');
      // …and each child has a syllabus record the parent dashboard can read.
      expect(school.study.studentSyllabusRecords.some((record) => record.studentId === profile!.id)).toBe(true);
      // …and scorecards, otherwise the report is a blank page.
      expect(school.study.testAttempts.some((attempt) => attempt.userId === profile!.id)).toBe(true);
    }
  });

  it('gives no study history to the 193 students nobody can open', () => {
    const lensees = new Set([
      student.id,
      ...(parent.linkedChildIds || [])
        .map((code) => school.profiles.find((row) => row.schoolConnectId === code)?.id)
        .filter(Boolean),
    ]);

    const withSyllabus = new Set(school.study.studentSyllabusRecords.map((record) => record.studentId));
    for (const id of withSyllabus) expect(lensees.has(id), `${id} has a syllabus record but no lens`).toBe(true);

    const withGoals = new Set(school.study.dailyGoals.map((goal) => goal.userId));
    for (const id of withGoals) expect(lensees.has(id)).toBe(true);

    const withCards = new Set(school.study.flashcards.map((card) => card.userId));
    for (const id of withCards) expect(lensees.has(id)).toBe(true);

    const withSessions = new Set(school.study.studySessions.map((session) => session.userId));
    for (const id of withSessions) expect(lensees.has(id)).toBe(true);
  });

  it('still gives the teacher a full class to grade', () => {
    // Roster-level rows are allowed (and required) for everybody: a gradebook of
    // one student is not a gradebook. Only deep study history is restricted.
    const attempts = school.study.testAttempts;
    const authors = new Set(attempts.map((attempt) => attempt.userId));
    expect(authors.size).toBeGreaterThanOrEqual(10);

    const studentAttempts = attempts.filter((attempt) => attempt.userId === student.id);
    expect(studentAttempts.length).toBeGreaterThanOrEqual(24);

    // Two scorecards per classmate: enough for class averages and a trend, not
    // enough to pretend they have a study history.
    for (const id of authors) {
      if (id === student.id) continue;
      const count = attempts.filter((attempt) => attempt.userId === id).length;
      expect(count).toBeLessThanOrEqual(8);
    }
  });

  it('publishes the curriculum for the two hero classes only', () => {
    const classes = new Set(school.study.syllabus.map((chapter) => chapter.standardClass));
    expect([...classes].sort()).toEqual(['Class 11', 'Class 8']);

    // Every subject on the hero student's timetable has chapters; a tab that
    // opens on "no chapters" is the exact failure the plan was written for.
    const record = school.study.studentSyllabusRecords.find((row) => row.studentId === student.id)!;
    const subjects = new Set(record.chapters.map((chapter) => String(chapter.subject)));
    expect(subjects.size).toBeGreaterThanOrEqual(5);
  });

  it('keeps the shared catalogue small (no 490-row syllabus for classes nobody opens)', () => {
    const rows = school.study.syllabus.length;
    expect(rows).toBeGreaterThan(60); // both hero classes, fully covered
    expect(rows).toBeLessThan(200); // and nothing else
  });
});
