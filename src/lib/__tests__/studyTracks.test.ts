/**
 * School track + prep track (design: "Class = school, Exams = optional").
 *
 * `standardClass` is the school track every student has; `enrolledExams` is the
 * optional, plural PREP track. These cases pin the three states that the rest
 * of the app relies on:
 *
 *   undefined  → legacy profile: behaves exactly as before (targetExam drives),
 *                so no existing account loses PYQ on the first load;
 *   []         → school-only: no PYQ view, no exam switcher, Boards as scope;
 *   [A] / [A,B] → prep track, with the first entry active.
 */
import { describe, expect, it } from 'vitest';
import {
  canSelectExam,
  effectiveExamFor,
  enrolledExamsFor,
  examSwitchOptions,
  hasExamTrack,
  isSchoolLinked,
  isSchoolOnly,
  prepExamsFor,
  seesClassroomTests,
  seesPYQ,
  studyTrackOf,
  testFeedFor,
  trackViewAllowed,
} from '../trackRules';
import { filterScopedTests, getScopedQueryFilter } from '../userScope';
import { subjectScope } from '../subjectScope';
import type { Test, UserProfile } from '../../types';

const student = (over: Partial<UserProfile> = {}): UserProfile =>
  ({
    id: 'u1',
    name: 'Riya',
    email: 'riya@example.com',
    role: 'student',
    accountType: 'independent',
    schoolConnectId: 'SC-STU-1',
    avatar: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }) as UserProfile;

const paper = (over: Partial<Test> = {}): Test =>
  ({ id: 't1', title: 'Paper', durationMinutes: 180, totalMarks: 300, targetExam: 'JEE Main', testType: 'Full Mock', questions: [], instructions: [], difficulty: 'Moderate', attemptsCount: 0, avgScore: 0, isPublic: true, ...over }) as Test;

describe('legacy profiles (enrolledExams never set) keep the old behaviour', () => {
  it('a student on JEE Main still sees PYQ and the exam switcher', () => {
    const legacy = student({ targetExam: 'JEE Main', standardClass: 'Class 12' });
    expect(enrolledExamsFor(legacy)).toEqual(['JEE Main']);
    expect(hasExamTrack(legacy)).toBe(true);
    expect(isSchoolOnly(legacy)).toBe(false);
    expect(seesPYQ(legacy)).toBe(true);
    expect(trackViewAllowed('pyq', legacy)).toBe(true);
    expect(examSwitchOptions(legacy, ['JEE Main', 'NEET UG']).enrolled).toEqual(['JEE Main']);
  });

  it('a junior class is school-only even when the row still carries an exam', () => {
    const junior = student({ standardClass: 'Class 6' });
    expect(effectiveExamFor(junior)).toBe('Boards');
    expect(canSelectExam(junior.standardClass)).toBe(false);
    // `hasExamTrack` is the raw data question (a class change must still clear a
    // stale list — see AppContext.updateStudentTrack)…
    expect(hasExamTrack(junior)).toBe(true);
    // …while everything the student can SEE goes through the class-aware track.
    const juniorWithStaleExam = student({ standardClass: 'Class 6', targetExam: 'JEE Main' });
    expect(prepExamsFor(juniorWithStaleExam)).toEqual([]);
    expect(isSchoolOnly(juniorWithStaleExam)).toBe(true);
    expect(seesPYQ(juniorWithStaleExam)).toBe(false);
    expect(trackViewAllowed('pyq', juniorWithStaleExam)).toBe(false);
    expect(studyTrackOf(juniorWithStaleExam)).toBe('school');
    // No class on the profile → cannot be told, so the legacy fallback stands.
    const noClass = student({ targetExam: 'JEE Main' });
    expect(prepExamsFor(noClass)).toEqual(['JEE Main']);
    expect(isSchoolOnly(noClass)).toBe(false);
  });

  it('the placeholder institution is not a school', () => {
    // AppContext parks every school-less account on an "Independent Candidate"
    // record with id 'indep', and older ones had it stamped onto the profile.
    // A truthiness check counted that as a school link — the Classroom Tests
    // menu with an empty list. Every other call site already excluded it.
    expect(isSchoolLinked(student({ institutionId: 'indep' }))).toBe(false);
    expect(isSchoolLinked(student({ institutionId: '   ' }))).toBe(false);
    expect(seesClassroomTests(student({ institutionId: 'indep' }))).toBe(false);
    expect(testFeedFor(student({ institutionId: 'indep', enrolledExams: ['JEE Main'] }))).toBe('prep');
  });
});

describe('test-series renders one feed per account (the school/prep split)', () => {
  it('picks the feed from the track', () => {
    expect(testFeedFor(student({ standardClass: 'Class 12', enrolledExams: ['JEE Main'] }))).toBe('prep');
    expect(testFeedFor(student({ standardClass: 'Class 12', enrolledExams: [], institutionId: 'i1' }))).toBe('school');
    expect(testFeedFor(student({ standardClass: 'Class 12', enrolledExams: [] }))).toBe('school');
    expect(testFeedFor(student({ standardClass: 'Class 12', enrolledExams: ['JEE Main'], institutionId: 'i1' }))).toBe('school');
    expect(testFeedFor(student({ role: 'teacher', institutionId: 'i1' }))).toBe('all');
    expect(testFeedFor(student({ role: 'parent' }))).toBe('all');
  });

  it('the view itself is not gated — only the PYQ view is', () => {
    // Gating `test-series` on "has a school" bounced independent aspirants off
    // their own mock feed and off every "back to tests" button; the feed filter
    // is what keeps a school-only student away from another exam's papers.
    const independent = student({ standardClass: 'Class 12', enrolledExams: ['JEE Main'] });
    expect(trackViewAllowed('test-series', independent)).toBe(true);
    expect(trackViewAllowed('test-series', student({ standardClass: 'Class 12', enrolledExams: [] }))).toBe(true);
    expect(trackViewAllowed('dashboard', independent)).toBe(true);
  });
});

describe('school-only: an empty prep list is a real answer', () => {
  const schoolOnly = student({ standardClass: 'Class 12', targetExam: 'Boards', enrolledExams: [] });

  it('hides every exam surface instead of inventing an exam', () => {
    expect(hasExamTrack(schoolOnly)).toBe(false);
    expect(isSchoolOnly(schoolOnly)).toBe(true);
    expect(seesPYQ(schoolOnly)).toBe(false);
    expect(trackViewAllowed('pyq', schoolOnly)).toBe(false);
  });

  it('resolves the app-wide exam to Boards (class/board scope)', () => {
    expect(effectiveExamFor(schoolOnly)).toBe('Boards');
    expect(effectiveExamFor(student({ standardClass: 'Class 12', enrolledExams: [] }))).toBe('Boards');
  });

  it('keeps the school side: class subjects, not the exam catalogue', () => {
    const scope = subjectScope(
      { role: 'student', standardClass: 'Class 6', accountType: 'independent', enrolledExams: [] } as never,
      null,
      'Boards',
    );
    expect(scope.subjects).toEqual(['Science', 'Mathematics']);
    // A junior student enrolled at a school used to fall through to the
    // institution branch (and then to ALL_SUBJECTS) — PCMB chips for a learner
    // who owns one Science book.
    const enrolledJunior = subjectScope(
      { role: 'student', standardClass: 'Class 6', accountType: 'institution', institutionId: 'i1', enrolledExams: [] } as never,
      { name: 'DPS', enrolledTeachers: [] } as never,
      'Boards',
    );
    expect(enrolledJunior.subjects).toEqual(['Science', 'Mathematics']);
  });
});

describe('prep track: one exam, then a second one joins it', () => {
  const jee = student({ standardClass: 'Class 12', targetExam: 'JEE Main', enrolledExams: ['JEE Main'] });

  it('lists the enrolled exams first and the rest as "add another"', () => {
    const { enrolled, more } = examSwitchOptions(jee, ['JEE Main', 'WBJEE', 'NEET UG']);
    expect(enrolled).toEqual(['JEE Main']);
    expect(more).toEqual(['WBJEE', 'NEET UG']);
  });

  it('two exams coexist; the first one is the active scope', () => {
    const both = student({ standardClass: 'Class 12', targetExam: 'JEE Main', enrolledExams: ['JEE Main', 'WBJEE'] });
    expect(enrolledExamsFor(both)).toEqual(['JEE Main', 'WBJEE']);
    expect(effectiveExamFor(both)).toBe('JEE Main');
    expect(seesPYQ(both)).toBe(true);
  });

  it('school + exam is "both" — the school side is NOT switched off', () => {
    const both = student({ standardClass: 'Class 12', institutionId: 'inst_1', enrolledExams: ['JEE Main'] });
    expect(studyTrackOf(both)).toBe('both');
    expect(isSchoolLinked(both)).toBe(true);
    expect(seesClassroomTests(both)).toBe(true);
    expect(seesPYQ(both)).toBe(true);
  });
});

describe('a student who joins a school AFTER signing up still gets their papers', () => {
  // The bug: the Classroom Tests menu is gated on `institutionId` while the
  // test filter/query were gated on `accountType === 'institution'`, a column
  // that is only ever written at signup. The menu appeared and the list stayed
  // empty. School side is now ONE rule: `institutionId`.
  const joinedLate = student({
    accountType: 'independent',
    institutionId: 'inst_west',
    standardClass: 'Class 11',
    enrolledExams: ['JEE Main'],
  });

  it('reads the school from institutionId, not accountType', () => {
    expect(isSchoolLinked(joinedLate)).toBe(true);
    expect(seesClassroomTests(joinedLate)).toBe(true);
    expect(getScopedQueryFilter('tests', joinedLate)).toEqual({ institution_id: 'inst_west' });
  });

  it('keeps their school paper and still hides another school’s private paper', () => {
    const own = paper({ id: 'own', institutionId: 'inst_west' });
    const other = paper({ id: 'other', institutionId: 'inst_east', isPublic: false });
    expect(filterScopedTests([own, other], joinedLate).map((t) => t.id)).toEqual(['own']);
  });
});

describe('non-student roles are untouched by the prep track', () => {
  // The prep track (this file's subject) never changes what a staff member
  // sees. The one exception is deliberate and belongs to the tuition-owner
  // branch: a teacher could always AUTHOR a PYQ but could never read the bank
  // — a gap, not a policy (the approved plan, G4).
  it('parents never get exam screens', () => {
    const parent = student({ role: 'parent', targetExam: undefined, standardClass: undefined });
    expect(seesPYQ(parent)).toBe(false);
  });

  it('admins keep PYQ; a teacher does not — the bank is a learner surface', () => {
    expect(seesPYQ(student({ role: 'institution_admin' }))).toBe(true);
    // Reversed on purpose (2026-10-18). The teaching desk is for a school's
    // own batches: a teacher composing a paper never needs "attempt this
    // JEE Main paper", and showing it read as the wrong role. Authoring
    // previous-year questions still works from the composer.
    expect(seesPYQ(student({ role: 'teacher', targetExam: 'JEE Main' }))).toBe(false);
    expect(seesPYQ(student({ role: 'teacher', targetExam: 'NEET UG' }))).toBe(false);
  });
});
