/**
 * Empty-paper guard — a published paper with zero questions is not a paper.
 *
 * The 2026-10-27 DB audit found 149 published `tests` rows whose embedded
 * `questions` array was `[]` and whose `question_count` was 0 — shells left by
 * an older question-bank install whose question rows were later purged.
 * `test_paper()` happily returned that empty array, so the CBT engine started
 * a test with nothing in it.
 *
 * The database now deletes those shells and refuses to serve an empty published
 * paper (migration 20261027143010). This is the client-side mirror: every test
 * list, dashboard card and Start button uses `createTestAudienceGate()`, so one
 * guard here covers all of them. Staff keep seeing empty papers (they need to
 * diagnose / re-install a bank); drafts are never hidden — a teacher builds a
 * paper one question at a time.
 */
import type { Test } from '../types';

type PaperShape = Pick<Test, 'questions' | 'questionCount' | 'status'>;

/** True when the row declares no questions AND embeds none. */
export function hasNoPaperContent(test: PaperShape): boolean {
  const embedded = Array.isArray(test.questions) ? test.questions.length : 0;
  const declared = Number(test.questionCount ?? 0);
  return embedded === 0 && (!Number.isFinite(declared) || declared <= 0);
}

/**
 * False for a published empty paper (hidden from students). Drafts and staff
 * previews stay visible.
 */
export function isRenderablePaper(test: PaperShape, isStaff: boolean): boolean {
  if (isStaff) return true;
  if ((test.status ?? 'published') === 'draft') return true;
  return !hasNoPaperContent(test);
}
