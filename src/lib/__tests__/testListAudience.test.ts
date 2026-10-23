/**
 * The audience gate that BOTH test lists build.
 *
 * The defect this locks down: the desk list applied `testAudience`, the
 * student-facing list did not, so inside one school every student saw (and
 * could start) a paper targeted at another batch, a draft nobody published, or
 * a paper for a different class. The gate now lives in one module — these tests
 * cover the matrix, and the component test next door proves the student screen
 * actually calls it.
 */
import { describe, expect, it } from 'vitest';
import { createTestAudienceGate, startRefusalFor, viewerBatchesFor } from '../testListAudience';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Institution, Test, TestAttempt, UserProfile } from '../../types';

const student = (over: Partial<UserProfile> = {}): UserProfile =>
  ({
    id: 'stu-1',
    name: 'Vidya Student',
    email: 'vidya@example.com',
    role: 'student',
    accountType: 'institution',
    institutionId: 'inst-1',
    schoolConnectId: 'SC-STU-12345678',
    standardClass: 'Class 11',
    enrolledBatches: ['b-12a'],
    ...over,
  }) as UserProfile;

const paper = (over: Partial<Test> = {}): Test =>
  ({
    id: 'test-1',
    title: 'Unit Test',
    durationMinutes: 60,
    totalMarks: 100,
    targetExam: 'JEE Main',
    testType: 'Chapter Test',
    questions: [],
    instructions: [],
    institutionId: 'inst-1',
    authorId: 'teacher-1',
    status: 'published',
    attemptsCount: 0,
    avgScore: 0,
    difficulty: 'Moderate',
    ...over,
  }) as Test;

const institution = (over: Partial<Institution> = {}): Institution =>
  ({ id: 'inst-1', name: 'Sunrise Public School', ...over }) as Institution;

const attempt = (testId: string, userId = 'stu-1'): TestAttempt =>
  ({ id: `att-${testId}-${userId}`, testId, testTitle: 'x', userId, userName: 'x' }) as TestAttempt;

describe('createTestAudienceGate — the student feed', () => {
  const gate = (papers: Test[], over: Partial<UserProfile> = {}, inst = institution()) =>
    createTestAudienceGate(student(over), inst, []);

  it('shows a paper targeted at the student’s own batch', () => {
    const g = gate([]);
    expect(g.canSee(paper({ batchIds: ['b-12a'] }))).toBe(true);
  });

  it('hides a paper targeted at another batch of the same school', () => {
    const g = gate([]);
    expect(g.canSee(paper({ batchIds: ['b-12b'] }))).toBe(false);
  });

  it('hides a draft, another class and another school', () => {
    const g = gate([]);
    expect(g.canSee(paper({ status: 'draft' }))).toBe(false);
    expect(g.canSee(paper({ standardClass: 'Class 12' }))).toBe(false);
    expect(g.canSee(paper({ institutionId: 'inst-2' }))).toBe(false);
  });

  it('shows a batch assigned by the campus admin (institution.batches)', () => {
    // The paper targets 12B, and the campus admin assigned it to this
    // student's 12A batch. The admin's assignment is an ADDITIONAL allowed
    // batch, not a replacement for the teacher's targeting.
    const inst = institution({
      batches: [{ id: 'b-12a', name: '12A', assignedTests: ['test-admin'] }] as Institution['batches'],
    });
    const g = createTestAudienceGate(student(), inst, []);
    expect(g.canSee(paper({ id: 'test-admin', batchIds: ['b-12b'] }))).toBe(true);
    expect(g.canSee(paper({ id: 'test-other', batchIds: ['b-other'] }))).toBe(false);
  });

  it('merges the roster batch into the profile’s list', () => {
    const inst = institution({
      enrolledStudents: [
        {
          studentId: 'SC-STU-12345678',
          studentName: 'Vidya',
          batchId: 'b-roster',
          enrolledAt: '2026-04-01T00:00:00.000Z',
        },
      ] as Institution['enrolledStudents'],
    });
    const g = createTestAudienceGate(student(), inst, []);
    expect(g.viewer.batchIds).toContain('b-12a');
    expect(g.viewer.batchIds).toContain('b-roster');
    expect(g.canSee(paper({ batchIds: ['b-roster'] }))).toBe(true);
  });

  it('counts only THIS student’s attempts and disables a capped paper', () => {
    const capped = paper({ id: 'test-capped', maxAttempts: 1 });
    const g = createTestAudienceGate(student(), institution(), [attempt('test-capped')]);
    expect(g.attemptsUsed('test-capped')).toBe(1);
    expect(g.attemptsLeftFor(capped)).toBe(0);
    expect(g.canSit(capped)).toBe(false);
    // Another student's attempt on the same paper must not consume this one's.
    const other = createTestAudienceGate(student({ id: 'stu-2' }), institution(), [
      attempt('test-capped', 'stu-1'),
    ]);
    expect(other.attemptsLeftFor(capped)).toBe(1);
    expect(other.canSit(capped)).toBe(true);
  });

  it('leaves staff and parents ungated (their preview paths are unchanged)', () => {
    const teacher = createTestAudienceGate(
      student({ id: 't-1', role: 'teacher', institutionId: 'inst-1' }),
      institution(),
      [],
    );
    expect(teacher.canSee(paper({ status: 'draft' }))).toBe(true);
    const parent = createTestAudienceGate(student({ id: 'p-1', role: 'parent' }), institution(), []);
    expect(parent.canSee(paper({ institutionId: 'inst-2' }))).toBe(true);
  });

  it('viewerBatchesFor tolerates a missing roster and a missing profile list', () => {
    expect(viewerBatchesFor({ enrolledBatches: undefined, schoolConnectId: '' }, null)).toEqual([]);
    expect(viewerBatchesFor({ enrolledBatches: ['a'], schoolConnectId: 'x' }, undefined)).toEqual(['a']);
  });
});

/**
 * THE SECOND LINE OF DEFENCE.
 *
 * The lists hide papers the viewer cannot see, but `startCBTTest` is also
 * reachable from a stale quick-launch card, a deep link with a paper already in
 * state, or a batch change that happened after the card rendered. It checked
 * the embargo, the closed state and the attempt cap — never class/batch
 * targeting — so the wrong student's paper could be started.
 */
describe('startRefusalFor — starting a school paper', () => {
  it('allows a paper the student may see', () => {
    expect(startRefusalFor(student(), institution(), paper({}))).toBeNull();
  });

  it('refuses a draft, with a sentence that says why', () => {
    const msg = startRefusalFor(student(), institution(), paper({ status: 'draft' }));
    expect(msg).toMatch(/draft/i);
  });

  it('refuses another batch and names the action', () => {
    const msg = startRefusalFor(student(), institution(), paper({ batchIds: ['b-12b'] }));
    expect(msg).toMatch(/not assigned to your batch/i);
    expect(msg).toMatch(/teacher/i);
  });

  it('refuses another class and names the class', () => {
    const msg = startRefusalFor(student(), institution(), paper({ standardClass: 'Class 12' }));
    expect(msg).toContain('Class 12');
  });

  it('refuses another school’s paper', () => {
    const msg = startRefusalFor(student(), institution(), paper({ institutionId: 'inst-2' }));
    expect(msg).toMatch(/another school/i);
  });

  it('never gates a platform/prep paper or a non-student', () => {
    expect(startRefusalFor(student(), institution(), paper({ institutionId: undefined }))).toBeNull();
    const teacher = student({ id: 't-1', role: 'teacher' });
    expect(startRefusalFor(teacher, institution(), paper({ status: 'draft' }))).toBeNull();
    const parent = student({ id: 'p-1', role: 'parent' });
    expect(startRefusalFor(parent, institution(), paper({ batchIds: ['b-12b'] }))).toBeNull();
  });

  it('is still wired into startCBTTest (a hidden card is not a guard)', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/context/AppContext.tsx'), 'utf8');
    expect(source).toContain('startRefusalFor(currentUser, institution, test)');
    // …and it must refuse BEFORE the engine opens.
    const refusalAt = source.indexOf('startRefusalFor(currentUser, institution, test)');
    const openAt = source.indexOf("setCurrentView('cbt-engine')", refusalAt);
    expect(refusalAt).toBeGreaterThan(-1);
    expect(openAt).toBeGreaterThan(refusalAt);
  });
});
