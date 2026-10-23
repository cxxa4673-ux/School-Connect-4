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
import { createTestAudienceGate, viewerBatchesFor } from '../testListAudience';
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
