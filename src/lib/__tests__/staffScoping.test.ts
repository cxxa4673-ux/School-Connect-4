/**
 * Organisation scoping for staff (teacher / institution_admin).
 *
 * These functions are the app's own stated boundary — AppContext calls them
 * with the comment "Real users NEVER see … external school assessments". The
 * server enforces the same rule with RLS (`attempt_select_staff` in migration
 * 016 pins staff reads to `me.institution_id`), so the client filter must not
 * be LOOSER than the database. Where it is looser, any row that reaches the
 * client through a path RLS does not cover — local/demo storage mode, a relaxed
 * policy, a future Realtime subscription — is rendered to the wrong school.
 */
import { describe, it, expect } from 'vitest';
import {
  filterScopedAttempts,
  filterScopedChannels,
  filterScopedSyllabusRecords,
  filterScopedTests,
  getScopedQueryFilter,
} from '../userScope';
import type {
  UserProfile,
  TestAttempt,
  ChatChannel,
  Test,
  StudentSyllabusProgress,
} from '../../types';

const staff = (over: Partial<UserProfile>): UserProfile =>
  ({
    id: 'user_tch_real',
    name: 'Ms. Kapoor',
    email: 'kapoor@westhigh.edu',
    role: 'teacher',
    accountType: 'institution',
    schoolConnectId: 'SC-TCH-1111',
    avatar: '',
    targetExam: 'JEE Main',
    createdAt: '2026-01-01T00:00:00.000Z',
    institutionId: 'inst_west',
    institutionName: 'West High',
    ...over,
  }) as UserProfile;

const teacher = staff({ role: 'teacher' });
const admin = staff({ role: 'institution_admin', id: 'user_adm_real' });

const attempt = (over: Partial<TestAttempt>): TestAttempt =>
  ({
    id: `att_${Math.random().toString(36).slice(2)}`,
    userId: 'user_stu_other',
    userName: 'Some Student',
    testId: 'test_1',
    testTitle: 'Mock 1',
    score: 120,
    totalMarks: 300,
    date: '2026-09-01',
    ...over,
  }) as TestAttempt;

describe('filterScopedAttempts — staff are scoped to their own institution', () => {
  it('shows a teacher their own institution\u2019s attempts', () => {
    const own = attempt({ userId: 'user_stu_west', institutionId: 'inst_west' });
    expect(filterScopedAttempts([own], teacher)).toHaveLength(1);
  });

  it('hides another institution\u2019s attempts from a teacher', () => {
    const other = attempt({ userId: 'user_stu_east', institutionId: 'inst_east' });
    expect(filterScopedAttempts([other], teacher)).toHaveLength(0);
  });

  it('hides another institution\u2019s attempts from an admin', () => {
    const other = attempt({ userId: 'user_stu_east', institutionId: 'inst_east' });
    expect(filterScopedAttempts([other], admin)).toHaveLength(0);
  });

  it('hides attempts with no institution at all from a teacher with one', () => {
    // A free/independent student's attempt belongs to nobody's school.
    const orphan = attempt({ userId: 'user_stu_free' });
    expect(filterScopedAttempts([orphan], teacher)).toHaveLength(0);
  });

  it('a teacher with no institution sees only their own students\u2019 attempts, not everyone\u2019s', () => {
    const freelance = staff({ role: 'teacher', institutionId: undefined });
    const a = attempt({ userId: 'user_stu_x', institutionId: 'inst_east' });
    const b = attempt({ userId: 'user_stu_y', institutionId: 'inst_west' });
    expect(filterScopedAttempts([a, b], freelance)).toHaveLength(0);
  });
});

describe('filterScopedChannels — chat access requires explicit membership', () => {
  const channel = (over: Partial<ChatChannel>): ChatChannel =>
    ({
      id: `ch_${Math.random().toString(36).slice(2)}`,
      type: 'class_group',
      name: 'Physics 12-A',
      participantIds: [],
      messages: [],
      ...over,
    }) as ChatChannel;

  it('does not treat a shared institution as membership in every class group', () => {
    const unrelated = channel({ institutionId: 'inst_west', participantIds: ['user_stu_west'] });
    expect(filterScopedChannels([unrelated], teacher)).toHaveLength(0);
  });

  it('shows a teacher a class group they moderate', () => {
    const own = channel({ institutionId: 'inst_west', moderatorId: teacher.id });
    expect(filterScopedChannels([own], teacher)).toHaveLength(1);
  });

  it('hides another institution\u2019s class group from a teacher', () => {
    const other = channel({ institutionId: 'inst_east' });
    expect(filterScopedChannels([other], teacher)).toHaveLength(0);
  });

  it('hides another institution\u2019s channel from an admin', () => {
    const other = channel({
      id: 'ch_east',
      type: 'class_group',
      institutionId: 'inst_east',
      participantIds: ['user_stu_east'],
    });
    expect(filterScopedChannels([other], admin)).toHaveLength(0);
  });

  it('does not let an admin read unrelated private chats from their institution', () => {
    const unrelated = channel({ institutionId: 'inst_west', participantIds: ['user_stu_west'] });
    expect(filterScopedChannels([unrelated], admin)).toHaveLength(0);
  });

  it('shows an admin a channel they explicitly moderate', () => {
    const moderated = channel({ institutionId: 'inst_west', moderatorId: admin.id });
    expect(filterScopedChannels([moderated], admin)).toHaveLength(1);
  });

  it('always shows a channel the staff member is a participant in', () => {
    // 'peer_student' is the app's DM channel type (see ChatChannelType in
    // src/types.ts) — there is no literal 'dm'.
    const dm = channel({ type: 'peer_student', institutionId: 'inst_east', participantIds: [teacher.id, 'user_stu_east'] });
    expect(filterScopedChannels([dm], teacher)).toHaveLength(1);
  });
});

describe('filterScopedTests — a real teacher never sees another school\u2019s private paper', () => {
  const test = (over: Partial<Test>): Test =>
    ({
      id: `test_${Math.random().toString(36).slice(2)}`,
      title: 'Internal Mock',
      durationMinutes: 60,
      totalMarks: 300,
      questions: [],
      ...over,
    }) as Test;

  it('hides another institution\u2019s private test from a teacher', () => {
    const other = test({ authorId: 'user_tch_east', institutionId: 'inst_east', isPublic: false });
    expect(filterScopedTests([other], teacher)).toHaveLength(0);
  });

  it('shows a teacher their own institution\u2019s test', () => {
    const own = test({ authorId: 'user_tch_west', institutionId: 'inst_west', isPublic: false });
    expect(filterScopedTests([own], teacher)).toHaveLength(1);
  });
});

describe('getScopedQueryFilter — asks the server for the same rows the filter keeps', () => {
  it('scopes staff attempt queries to their institution', () => {
    expect(getScopedQueryFilter('testAttempts', teacher)).toEqual({ institution_id: 'inst_west' });
    expect(getScopedQueryFilter('testAttempts', admin)).toEqual({ institution_id: 'inst_west' });
  });

  it('still scopes a student to their own rows', () => {
    const student = staff({ role: 'student', id: 'user_stu_me' });
    expect(getScopedQueryFilter('testAttempts', student)).toEqual({ user_id: 'user_stu_me' });
  });
});

describe('filterScopedSyllabusRecords — staff are scoped to their own institution', () => {
  const record = (over: Partial<StudentSyllabusProgress>): StudentSyllabusProgress =>
    ({
      studentId: 'user_stu_other',
      studentName: 'Some Student',
      schoolConnectId: 'SC-STU-9999',
      avatar: '',
      targetExam: 'JEE Main',
      standardClass: '12',
      enrolledBatch: 'b1',
      enrolledBatchName: 'Batch 1',
      subjectProgress: {},
      chapters: [],
      ...over,
    }) as StudentSyllabusProgress;

  it('shows a teacher their own institution\u2019s progress', () => {
    const own = record({ studentId: 'user_stu_west', institutionId: 'inst_west' });
    expect(filterScopedSyllabusRecords([own], teacher)).toHaveLength(1);
  });

  it('hides another institution\u2019s progress from a teacher', () => {
    const other = record({ studentId: 'user_stu_east', institutionId: 'inst_east' });
    expect(filterScopedSyllabusRecords([other], teacher)).toHaveLength(0);
  });

  it('hides another institution\u2019s progress from an admin', () => {
    const other = record({ studentId: 'user_stu_east', institutionId: 'inst_east' });
    expect(filterScopedSyllabusRecords([other], admin)).toHaveLength(0);
  });

  it('hides progress with no institution from a teacher with one', () => {
    // An independent student's progress belongs to nobody's school, so it must
    // not be swept into some school's staff view.
    const independent = record({ studentId: 'user_stu_indie', institutionId: undefined });
    expect(filterScopedSyllabusRecords([independent], teacher)).toHaveLength(0);
  });

  it('shows a teacher with no institution nobody else\u2019s progress (fail closed)', () => {
    const homeless = staff({ id: 'user_tch_none', institutionId: undefined });
    const other = record({ studentId: 'user_stu_west', institutionId: 'inst_west' });
    expect(filterScopedSyllabusRecords([other], homeless)).toHaveLength(0);
  });

  it('still shows a student only their own progress', () => {
    const student = staff({ role: 'student', id: 'user_stu_me' });
    const mine = record({ studentId: 'user_stu_me', institutionId: 'inst_west' });
    const theirs = record({ studentId: 'user_stu_other', institutionId: 'inst_west' });
    expect(filterScopedSyllabusRecords([mine, theirs], student)).toHaveLength(1);
  });
});
