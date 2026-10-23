/**
 * The school's own curriculum and bank — the numbers, with no markup.
 *
 * WHY THIS IS SEPARATE FROM THE PANEL
 * -----------------------------------
 * The campus console is going to be re-skinned with its own template (the same
 * way the teacher desk was). Markup written now would be thrown away; the
 * questions "how much of the bank is ours?", "which chapters are empty?" and
 * "how much free text is still unmapped?" would not. So the rules live here, in
 * pure functions with tests, and the screen is a thin renderer over them.
 *
 * THE RULE THAT MUST NOT DRIFT
 * ----------------------------
 * `questions` in context is the UNION of the platform bank and every school's
 * rows. A count of `questions.length` would report the paid catalogue as if the
 * campus owned it — the one number a school admin must never be shown, because
 * the standing constraint is that a campus seat does not buy the platform bank.
 * Every total below is bucketed by `questionScopeOf`, and the platform bucket
 * is returned separately so the UI can label it read-only instead of adding it
 * into "yours".
 */
import type { Question, SyllabusChapter } from '../types';
import { chapterCoverage, emptyChapters, questionScopeOf } from './questionScope';
import { isOwnedBySchool } from './syllabusMapping';

export interface BankTotals {
  /** Questions owned by the platform — readable, never the school's. */
  platform: number;
  /** This school's rows (all teachers of this campus). */
  institution: number;
  /** Individual teachers' private rows — theirs, not the campus's. */
  teacher: number;
  /**
   * Rows this campus can actually manage: `institution` rows whose
   * `institutionId` matches. Kept separate from `institution` because a legacy
   * or mis-stamped row can be scoped `institution` without carrying our id.
   */
  mine: number;
}

export interface CurriculumStats {
  bank: BankTotals;
  /** Chapters the school sees (platform defaults it has not replaced + copies). */
  chapterCount: number;
  /** Chapters that already have at least one question. */
  coveredChapters: number;
  /** Chapter names with no questions at all — the authoring to-do list. */
  emptyChapters: string[];
  /** Chapters this school owns a copy of (copy-on-write). */
  ownChapters: number;
}

/** Bucket every question by who owns it. */
export function institutionBankTotals(
  questions: Question[],
  institutionId?: string | null,
): BankTotals {
  const totals: BankTotals = { platform: 0, institution: 0, teacher: 0, mine: 0 };
  for (const question of questions) {
    const scope = questionScopeOf(question);
    totals[scope] += 1;
    const owner = (question as Question & { institutionId?: string }).institutionId;
    if (scope === 'institution' && institutionId && owner === institutionId) totals.mine += 1;
  }
  return totals;
}

/**
 * The syllabus a school actually sees: platform defaults it has not replaced,
 * plus its own copies. A default that this school has already copied is hidden,
 * otherwise the same chapter appears twice and the coverage chips disagree with
 * the syllabus studio.
 */
export function visibleChaptersForSchool(
  syllabus: SyllabusChapter[],
  institutionId?: string | null,
): SyllabusChapter[] {
  const mine = institutionId || '';
  const replaced = new Set(
    syllabus
      .filter((chapter) => {
        const row = chapter as SyllabusChapter & {
          institutionId?: string | null;
          sourceChapterId?: string | null;
        };
        return Boolean(mine) && row.institutionId === mine && row.sourceChapterId;
      })
      .map((chapter) => (chapter as SyllabusChapter & { sourceChapterId?: string }).sourceChapterId as string),
  );

  return syllabus.filter((chapter) => {
    const row = chapter as SyllabusChapter & { institutionId?: string | null };
    if (replaced.has(chapter.id)) return false;
    return !row.institutionId || row.institutionId === mine;
  });
}

/**
 * Everything the campus screen shows, in one pass.
 *
 * `viewer` is passed through to `chapterCoverage` so the coverage counts are
 * the questions this account may actually use — the same rule as the teacher
 * picker, so a chip here and a chip there cannot disagree.
 */
export function curriculumStats(
  questions: Question[],
  syllabus: SyllabusChapter[],
  viewer: { id: string; institutionId?: string | null; role?: string },
): CurriculumStats {
  const institutionId = viewer.institutionId || null;
  const chapters = visibleChaptersForSchool(syllabus, institutionId);
  const coverage = chapterCoverage(questions, chapters, viewer);
  const empty = emptyChapters(coverage);

  return {
    bank: institutionBankTotals(questions, institutionId),
    chapterCount: coverage.length,
    coveredChapters: coverage.length - empty.length,
    emptyChapters: empty.map((row) => row.chapter),
    ownChapters: syllabus.filter((chapter) => isOwnedBySchool(chapter, institutionId)).length,
  };
}

/** One line the overview card can print without inventing anything. */
export function curriculumHeadline(stats: CurriculumStats): string {
  if (stats.chapterCount === 0) return 'No syllabus mapped for this school yet.';
  if (stats.coveredChapters === 0) {
    return `None of your ${stats.chapterCount} chapters have questions yet.`;
  }
  return `${stats.coveredChapters} of ${stats.chapterCount} chapters have questions · ${stats.bank.mine} in your bank`;
}
