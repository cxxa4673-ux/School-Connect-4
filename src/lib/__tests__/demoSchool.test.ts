import { describe, expect, it } from 'vitest';
import {
  buildDemoSchool,
  DEMO_SECTIONS,
  DEMO_STAFF,
  designationForDb,
  hashSeed,
  prng,
  recentSchoolDays,
} from '../demoSchool';
import { INSTITUTE_DESIGNATIONS } from '../designations';

/**
 * The demo school is the first thing a buyer sees, so every claim the card
 * makes has to be true in the DATA — not in a marketing sentence. These tests
 * encode the promises:
 *
 *   • classes 6–12, a separate section in every class,
 *   • more than one teacher per subject, so the timetable can be clash-free,
 *   • a parent who really has two children (and a child who really has a parent),
 *   • marks/submissions that point at an assignment that exists,
 *   • a reload that never reshuffles the roster.
 */

const TODAY = '2026-10-22';
const school = buildDemoSchool({ ownerId: 'owner-uid-1', today: TODAY });

describe('buildDemoSchool — the shape of the school', () => {
  it('covers classes 6 to 12 with at least one section per class', () => {
    expect(DEMO_SECTIONS.map((section) => section.name)).toEqual([
      '6-A', '7-A', '8-A', '9-A', '9-B', '10-A', '10-B', '11-A', '11-B', '11-C', '12-A', '12-B', '12-C',
    ]);
    const classes = new Set(DEMO_SECTIONS.map((section) => section.standardClass));
    expect([...classes].sort()).toEqual([
      'Class 10', 'Class 11', 'Class 12', 'Class 6', 'Class 7', 'Class 8', 'Class 9',
    ]);
  });

  it('has enough teachers that no subject depends on one person', () => {
    const teachers = DEMO_STAFF.filter((person) => person.role === 'teacher');
    expect(teachers.length).toBeGreaterThanOrEqual(20);
    const perSubject = new Map<string, number>();
    for (const teacher of teachers) {
      for (const subject of teacher.subjects) perSubject.set(subject, (perSubject.get(subject) || 0) + 1);
    }
    for (const section of DEMO_SECTIONS) {
      for (const subject of section.subjects) {
        expect(perSubject.get(subject) || 0, `${subject} (${section.name}) has no teacher`).toBeGreaterThan(0);
      }
    }
  });

  it('enrols every student in a batch that exists on the campus', () => {
    const batches = (school.institution.batches as Array<{ id: string; name: string }>);
    const batchIds = new Set(batches.map((batch) => batch.id));
    const enrolled = school.institution.enrolled_students as Array<{ studentId: string; batchId: string }>;
    const students = school.profiles.filter((profile) => profile.role === 'student');

    expect(batches).toHaveLength(DEMO_SECTIONS.length);
    expect(enrolled).toHaveLength(students.length);
    for (const row of enrolled) expect(batchIds.has(row.batchId)).toBe(true);

    // The roster names every student the profiles table carries.
    const enrolledIds = new Set(enrolled.map((row) => row.studentId));
    for (const student of students) expect(enrolledIds.has(student.schoolConnectId)).toBe(true);
  });

  it('gives the four personas a real, linked identity', () => {
    const { admin, teacher, student, parent } = school.personas;

    expect(admin.role).toBe('institution_admin');
    expect(teacher.role).toBe('teacher');
    expect(student.role).toBe('student');
    expect(parent.role).toBe('parent');

    // Every persona is inside the demo row space…
    for (const persona of [admin, teacher, student, parent]) {
      expect(persona.id.startsWith(`${school.prefix}_`)).toBe(true);
      expect(persona.institutionId).toBe(school.institutionCode);
    }

    // …the student is on the roster…
    const enrolled = school.institution.enrolled_students as Array<{ studentId: string }>;
    expect(enrolled.some((row) => row.studentId === student.schoolConnectId)).toBe(true);

    // …and the parent is the parent OF that student.
    expect(parent.linkedChildIds).toContain(student.schoolConnectId);
    expect(parent.schoolConnectId.startsWith('SC-PAR-')).toBe(true);
    expect(parent.schoolConnectId).not.toContain('_');
  });

  it('contains at least one parent with two children (siblings are real)', () => {
    const parents = school.profiles.filter((profile) => profile.role === 'parent');
    expect(parents.some((parent) => (parent.linkedChildIds || []).length === 2)).toBe(true);
  });
});

describe('buildDemoSchool — dates and the register', () => {
  it('never puts a class on a Sunday', () => {
    const days = recentSchoolDays(TODAY, 15);
    expect(days).toHaveLength(15);
    for (const day of days) {
      expect(new Date(`${day}T00:00:00Z`).getUTCDay()).not.toBe(0);
    }
  });

  it('records attendance only on those days, once per student per day', () => {
    const allowed = new Set(recentSchoolDays(TODAY, 15));
    const seen = new Set<string>();
    for (const row of school.attendance) {
      expect(allowed.has(String(row.class_date))).toBe(true);
      const key = `${row.student_id}|${row.class_date}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
    expect(school.attendance.length).toBeGreaterThan(2000);
  });

  it('shows a mix of present, late and absent — not a perfect school', () => {
    const statuses = new Set(school.attendance.map((row) => row.status));
    expect(statuses.has('present')).toBe(true);
    expect(statuses.has('late')).toBe(true);
    expect(statuses.has('absent')).toBe(true);

    const todayRows = school.attendance.filter((row) => row.class_date === TODAY);
    expect(todayRows.some((row) => row.status === 'present')).toBe(true);
    expect(todayRows.some((row) => row.status === 'late')).toBe(true);

    // The learner and parent lenses can both see a meaningful current-day
    // example: the older child is present, the younger sibling is late.
    const studentScId = school.personas.student.schoolConnectId;
    const siblingScId = (school.personas.parent.linkedChildIds || []).find((id) => id !== studentScId);
    expect(todayRows.find((row) => row.student_id === studentScId)?.status).toBe('present');
    expect(todayRows.find((row) => row.student_id === siblingScId)?.status).toBe('late');
  });
});

describe('buildDemoSchool — the timetable', () => {
  it('gives every section a full week with no shared teacher in one period', () => {
    const busy = new Set<string>();
    for (const slot of school.timetable) {
      const key = `${slot.teacher_id}|${slot.day_of_week}|${slot.period_no}`;
      expect(busy.has(key), `${slot.teacher_name} is in two rooms at ${key}`).toBe(false);
      busy.add(key);
    }
  });

  it('fills every period of every section', () => {
    const perBatch = new Map<string, number>();
    for (const slot of school.timetable) {
      perBatch.set(String(slot.batch_id), (perBatch.get(String(slot.batch_id)) || 0) + 1);
    }
    expect(perBatch.size).toBe(DEMO_SECTIONS.length);
    for (const count of perBatch.values()) expect(count).toBe(34); // 5×6 + 4
  });
});

describe('buildDemoSchool — coursework and papers', () => {
  it('ties every mark and submission to an assignment that exists', () => {
    const assignmentIds = new Set(school.assignments.map((row) => row.id));
    for (const mark of school.marks) expect(assignmentIds.has(mark.assignment_id as string)).toBe(true);
    for (const submission of school.submissions) {
      expect(assignmentIds.has(submission.assignment_id as string)).toBe(true);
    }
  });

  it('never grades a submission that was never handed in', () => {
    const submitted = new Set(
      school.submissions.map((row) => `${row.assignment_id}|${row.student_id}`)
    );
    for (const mark of school.marks) {
      if (mark.status === 'graded') {
        expect(submitted.has(`${mark.assignment_id}|${mark.student_id}`)).toBe(true);
      }
    }
  });

  it('keeps one mark per student per assignment', () => {
    const seen = new Set<string>();
    for (const mark of school.marks) {
      const key = `${mark.assignment_id}|${mark.student_id}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it('never sets a mark above the rubric total', () => {
    for (const mark of school.marks) {
      if (mark.marks === null) continue;
      expect(Number(mark.marks)).toBeGreaterThanOrEqual(0);
      expect(Number(mark.marks)).toBeLessThanOrEqual(10);
    }
  });

  it('seeds pending and rejected admissions snapshots for the campus inbox', () => {
    const requests = school.appInstitution.joinRequests || [];
    expect(requests.filter((request) => request.status === 'pending')).toHaveLength(3);
    expect(requests.filter((request) => request.status === 'rejected')).toHaveLength(1);
    for (const request of requests) {
      expect(request.studentName).toBeTruthy();
      expect(request.studentSchoolConnectId).toMatch(/^SC-STU-\d{4,8}$/);
      expect(request.studentNote).toBeTruthy();
      if (request.status === 'pending') {
        expect(request.studentAvatar).toMatch(/^https:\/\/api\.dicebear\.com\//);
        expect(request.studentCity).toBeTruthy();
        expect(request.studentMemberSince).toBeTruthy();
        expect(request.studentMaskedEmail).toContain('***');
        expect(request.requestedAt).toBeTruthy();
      }
    }
  });

  it('covers published, upcoming, draft and closed paper states with valid batches', () => {
    const batchIds = new Set(DEMO_SECTIONS.map((section) => `${school.prefix}_b_${section.key}`));
    const statuses = new Set(school.tests.map((test) => String(test.status)));
    expect(school.tests).toHaveLength(11);
    expect(statuses).toEqual(new Set(['published', 'draft', 'closed']));
    expect(school.tests.filter((test) => test.status === 'published')).toHaveLength(9);
    expect(school.tests.some((test) => test.scheduled_at && Date.parse(String(test.scheduled_at)) > Date.parse(`${TODAY}T00:00:00Z`))).toBe(true);
    expect(school.tests.some((test) => test.closes_at && Date.parse(String(test.closes_at)) < Date.parse(`${TODAY}T00:00:00Z`))).toBe(true);
    for (const test of school.tests) {
      for (const batchId of test.batch_ids as string[]) expect(batchIds.has(batchId)).toBe(true);
    }
    expect(school.attempts.length).toBeGreaterThan(0);
    for (const attempt of school.attempts) {
      expect(attempt.user_id).toBe(school.personas.student.id);
      expect(Number(attempt.score)).toBeLessThanOrEqual(Number(attempt.max_score));
    }
  });
});

describe('buildDemoSchool — chat', () => {
  it('gives every thread messages, and a doubt that is both open and resolved', () => {
    const byChannel = new Map<string, number>();
    for (const message of school.messages) {
      byChannel.set(String(message.channel_id), (byChannel.get(String(message.channel_id)) || 0) + 1);
    }
    expect(byChannel.size).toBe(school.channels.length);
    for (const count of byChannel.values()) expect(count).toBeGreaterThan(0);

    const doubts = school.channels.filter((channel) => channel.is_doubt_channel);
    expect(doubts.some((channel) => channel.is_resolved === false)).toBe(true);
    expect(doubts.some((channel) => channel.is_resolved === true)).toBe(true);
  });

  it('includes a parent–teacher thread and the office notice board', () => {
    const types = school.channels.map((channel) => channel.type);
    expect(types).toContain('student_parent');
    expect(types).toContain('announcement');
    expect(school.personas.parent.id.startsWith(school.prefix)).toBe(true);
  });
});

describe('buildDemoSchool — identity and reversibility', () => {
  it('gives one owner the same school on every call (a reload must not reshuffle)', () => {
    const again = buildDemoSchool({ ownerId: 'owner-uid-1', today: TODAY });
    expect(again.profiles.map((p) => p.name)).toEqual(school.profiles.map((p) => p.name));
    expect(again.timetable).toEqual(school.timetable);
    expect(again.counts).toEqual(school.counts);
  });

  it('gives a different owner a different school', () => {
    const other = buildDemoSchool({ ownerId: 'owner-uid-2', today: TODAY });
    expect(other.prefix).not.toBe(school.prefix);
    expect(other.institutionCode).not.toBe(school.institutionCode);
  });

  it('keeps every id inside the removable prefix, and unique', () => {
    const ids: string[] = [
      ...school.profiles.map((row) => row.id),
      ...school.attendance.map((row) => String(row.id)),
      ...school.assignments.map((row) => String(row.id)),
      ...school.marks.map((row) => String(row.id)),
      ...school.submissions.map((row) => String(row.id)),
      ...school.timetable.map((row) => String(row.id)),
      ...school.tests.map((row) => String(row.id)),
      ...school.attempts.map((row) => String(row.id)),
      ...school.channels.map((row) => String(row.id)),
      ...school.messages.map((row) => String(row.id)),
      ...school.auditLogs.map((row) => String(row.id)),
    ];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id.startsWith(`${school.prefix}_`)).toBe(true);
  });

  it('tags the school code and the audit rows so the delete pass can find them', () => {
    expect(school.institutionCode.startsWith('DEMO-')).toBe(true);
    expect(school.institution.demo_owner).toBe('owner-uid-1');
    for (const row of school.auditLogs) expect(row.demo_owner).toBe('owner-uid-1');
  });

  it('reports counts that match the arrays it returns', () => {
    expect(school.counts.students).toBe(school.profiles.filter((p) => p.role === 'student').length);
    expect(school.counts.sections).toBe(DEMO_SECTIONS.length);
    expect(school.counts.attendance).toBe(school.attendance.length);
    expect(school.counts.assignments).toBe(school.assignments.length);
    expect(school.counts.chatMessages).toBe(school.messages.length);
  });
});

describe('deterministic randomness', () => {
  it('hashes the same string to the same number', () => {
    expect(hashSeed('abc')).toBe(hashSeed('abc'));
    expect(hashSeed('abc')).not.toBe(hashSeed('abd'));
  });

  it('produces the same sequence for the same seed, inside [0, 1)', () => {
    const a = prng(42);
    const b = prng(42);
    for (let index = 0; index < 50; index += 1) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

/**
 * THE REGRESSION THAT BROKE THE BUTTON.
 *
 * `profiles.institute_designation` has a CHECK constraint listing six values.
 * The demo wrote payroll titles (`vice_principal`, `pgt`, `tgt`) straight into
 * it, so Postgres rejected the whole `profiles` insert (23514), no persona
 * existed, `/api/demo/persona` answered 409 and the sidebar button appeared to
 * do nothing at all. These two tests are the guard.
 */
describe('buildDemoSchool — designations the database will accept', () => {
  it('maps every demo title onto one of the six allowed designations', () => {
    for (const person of DEMO_STAFF) {
      expect(INSTITUTE_DESIGNATIONS).toContain(designationForDb(person.designation));
    }
    expect(designationForDb('vice_principal')).toBe('principal');
    expect(designationForDb('pgt')).toBe('teacher');
    expect(designationForDb('tgt')).toBe('teacher');
    expect(designationForDb(undefined)).toBe('teacher');
    expect(designationForDb('SOMETHING-ELSE')).toBe('teacher');
  });

  it('never writes a value outside the CHECK constraint', () => {
    for (const profile of school.profiles) {
      if (!profile.instituteDesignation) continue;
      expect(INSTITUTE_DESIGNATIONS).toContain(profile.instituteDesignation as never);
    }
  });
});

/**
 * The roster is read by `facultyRosterWithOwner` / `buildRoster`, which look for
 * `teacherName`, `qualifications` and `addedAt` — NOT `name`/`qualification`/
 * `joinedAt`. With the old keys the Faculty tab listed teachers with a blank
 * name beside "Details pending".
 */
describe('buildDemoSchool — the roster fields the console reads', () => {
  it('writes enrolled teachers with the names the UI asks for', () => {
    const teachers = school.institution.enrolled_teachers as Array<Record<string, unknown>>;
    expect(teachers.length).toBeGreaterThan(0);
    for (const row of teachers) {
      expect(String(row.teacherName || '')).not.toBe('');
      expect(String(row.qualifications || '')).not.toBe('');
      expect(String(row.addedAt || '')).not.toBe('');
    }
  });

  it('writes enrolled students with an enrolment date', () => {
    const students = school.institution.enrolled_students as Array<Record<string, unknown>>;
    for (const row of students) {
      expect(String(row.enrolledAt || '')).not.toBe('');
      expect(String(row.studentName || '')).not.toBe('');
    }
  });
});
