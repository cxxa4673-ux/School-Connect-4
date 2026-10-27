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
import { isRenderablePaper, hasNoPaperContent } from './emptyPaper';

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
    // A published paper with zero questions is a failed bank install, not a
    // test. Hide it everywhere the gate is used (both lists, structured series
    // and the dashboard quick-launch cards) — see lib/emptyPaper.ts.
    if (!isRenderablePaper(test, false)) return false;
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

/**
 * Why a STUDENT may not start this paper — or `null` when they may.
 *
 * The lists hide papers the viewer cannot see, so this is the second line of
 * defence: a card can outlive a batch change (the roster moves a student the
 * same day), arrive from a stale dashboard quick-launch, or be reached through
 * `?view=cbt-engine` with a paper already in state. `startCBTTest` checked the
 * embargo, the closed state and the attempt cap — never class/batch targeting,
 * so the wrong student's paper could still be started.
 *
 * The returned sentence is what the student reads in `testPaperNotice`; a
 * generic "not allowed" would leave them with nothing to do. Staff and parents
 * are never refused here: their paths are preview / mirror and are handled
 * before this is called.
 */
export function startRefusalFor(
  currentUser: Pick<
    UserProfile,
    'id' | 'role' | 'institutionId' | 'standardClass' | 'schoolConnectId' | 'enrolledBatches'
  >,
  institution: Pick<Institution, 'enrolledStudents' | 'batches'> | null | undefined,
  test: Test,
): string | null {
  if (currentUser.role !== 'student') return null;
  // Second line of defence behind `canSee`: a stale card or a deep link must not
  // start a paper that has no questions at all.
  if (hasNoPaperContent(test) && (test.status ?? 'published') !== 'draft') {
    return 'This paper has no questions yet. Ask your teacher to publish the full paper, or pick another paper.';
  }
  // Platform / prep papers carry no school and are not classroom-targeted —
  // exactly the rule the Structured Series catalogue applies.
  if (!test.institutionId) return null;

  const viewer: AudienceViewer = {
    id: currentUser.id,
    role: currentUser.role,
    institutionId: currentUser.institutionId,
    standardClass: currentUser.standardClass,
    schoolConnectId: currentUser.schoolConnectId,
    batchIds: viewerBatchesFor(currentUser, institution),
  };
  const assignedBatchIds = (Array.isArray(institution?.batches) ? institution.batches : [])
    .filter((batch) => Array.isArray(batch.assignedTests) && batch.assignedTests.includes(test.id))
    .map((batch) => batch.id);
  const verdict = resolveAudience({ paper: test, viewer, assignedBatchIds });
  if (verdict.visible) return null;

  switch (verdict.reason) {
    case 'draft':
      return 'This paper is still a draft — your teacher has not published it yet.';
    case 'other-class':
      return `This paper is for ${test.standardClass || 'another class'}, not your class. Ask your teacher to share it with your class.`;
    case 'other-batch':
      return 'This paper is not assigned to your batch. Ask your teacher to assign it to your batch.';
    case 'other-school':
      return 'This paper belongs to another school.';
    case 'closed':
      return 'This paper has closed. Earlier attempts are in My Tests History.';
    default:
      return 'This paper is not available for your account right now.';
  }
}
