/**
 * The audience gate every TEST LIST asks before it renders a card.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * `lib/testAudience` owns the decision ("may this viewer see this paper?"), and
 * `TestSeriesListDesk` adopted it. The student-facing `TestSeriesList` did not:
 * it filtered by school, class and exam only. Because `filterScopedTests`
 * already trims the list to the student's INSTITUTION, the leak was invisible
 * in a one-school review — but inside a school every student still saw, and
 * could sit, a paper targeted at another batch, a draft nobody published, or a
 * class-tagged paper for a different class. `startCBTTest` re-checks status and
 * the attempt cap, but it never checked class/batch targeting, so "Start CBT
 * Test" worked on the wrong student's paper.
 *
 * Both lists (and the dashboard's quick-launch cards) now build this gate, so
 * the student's screen and the staff preview can never disagree again. The
 * module is thin on purpose: the rule itself stays in `testAudience.ts`.
 */
import type { Institution, Test, TestAttempt, UserProfile } from '../types';
import { attemptsLeft, resolveAudience, type AudienceViewer } from './testAudience';

/**
 * Batches this viewer sits in.
 *
 * A student's profile carries `enrolledBatches`, but a campus admin can also
 * put them in a batch through the roster (`institution.enrolledStudents`),
 * which is where the admin's own screens write it. Reading only the profile
 * hid every paper assigned after enrolment, so both are merged here — the same
 * merge the desk used inline.
 */
export function viewerBatchesFor(
  currentUser: Pick<UserProfile, 'enrolledBatches' | 'schoolConnectId'>,
  institution: Pick<Institution, 'enrolledStudents'> | null | undefined,
): string[] {
  const fromProfile = Array.isArray(currentUser?.enrolledBatches)
    ? [...currentUser.enrolledBatches]
    : [];
  const roster = Array.isArray(institution?.enrolledStudents) ? institution.enrolledStudents : [];
  const code = String(currentUser?.schoolConnectId || '').trim().toUpperCase();
  for (const row of roster) {
    if (!row?.batchId) continue;
    if (
      code &&
      String(row.studentId || '').trim().toUpperCase() === code &&
      !fromProfile.includes(row.batchId)
    ) {
      fromProfile.push(row.batchId);
    }
  }
  return fromProfile;
}

export interface TestAudienceGate {
  /** The viewer shape `testAudience.resolveAudience` reads. */
  viewer: AudienceViewer;
  /** May this viewer see the card at all? */
  canSee: (test: Test) => boolean;
  /** Attempts this viewer already recorded on the paper. */
  attemptsUsed: (testId: string) => number;
  /**
   * Attempts left (null = unlimited). 0 means the paper is capped out and its
   * Start control must be disabled — the server refuses the attempt anyway, so
   * a live button here is a dead end.
   */
  attemptsLeftFor: (test: Test) => number | null;
  /** Visible AND still attemptable. */
  canSit: (test: Test) => boolean;
}

/**
 * Build the gate for one render.
 *
 * Staff and parents keep today's behaviour (`canSee` is true — `resolveAudience`
 * already treats staff as previewers and parents read through the child's
 * mirror), so this changes nothing for them. For a student it is the full
 * school/class/batch/draft rule.
 */
export function createTestAudienceGate(
  currentUser: Pick<
    UserProfile,
    'id' | 'role' | 'institutionId' | 'standardClass' | 'schoolConnectId' | 'enrolledBatches'
  >,
  institution: Pick<Institution, 'enrolledStudents' | 'batches'> | null | undefined,
  testAttempts: readonly TestAttempt[] | null | undefined,
): TestAudienceGate {
  const viewer: AudienceViewer = {
    id: currentUser.id,
    role: currentUser.role,
    institutionId: currentUser.institutionId,
    standardClass: currentUser.standardClass,
    schoolConnectId: currentUser.schoolConnectId,
    batchIds: viewerBatchesFor(currentUser, institution),
  };

  /** Batches the campus admin explicitly assigned a paper to (roster side). */
  const assignedBatchesFor = (testId: string): string[] =>
    (Array.isArray(institution?.batches) ? institution.batches : [])
      .filter((batch) => Array.isArray(batch.assignedTests) && batch.assignedTests.includes(testId))
      .map((batch) => batch.id);

  const attemptsUsed = (testId: string): number =>
    (testAttempts || []).filter(
      (attempt) => attempt.testId === testId && attempt.userId === currentUser.id,
    ).length;

  const canSee = (test: Test): boolean => {
    if (currentUser.role !== 'student') return true;
    return resolveAudience({
      paper: test,
      viewer,
      assignedBatchIds: assignedBatchesFor(test.id),
    }).visible;
  };

  const attemptsLeftFor = (test: Test): number | null =>
    attemptsLeft(test.maxAttempts, attemptsUsed(test.id));

  return {
    viewer,
    canSee,
    attemptsUsed,
    attemptsLeftFor,
    canSit: (test: Test) => canSee(test) && attemptsLeftFor(test) !== 0,
  };
}
