/**
 * `useExamChapterScope` — the Revision Studio's chapter scope for the exam the
 * learner is actually on (see `src/lib/examChapterScope.ts` for the rules).
 *
 * One hook, every tab: the hero counts, the formula sheets, the short notes and
 * the mistake notebook's trap list all read the same object, so a tab can never
 * disagree with the header about whose chapters are on screen.
 *
 * `useExamBundledFilter` is the same rule for the LIBRARY surfaces (Study,
 * Library): bundled editorial rows are chapter material, so they follow the
 * exam, while teacher / admin uploads (`isBundled` falsy) are never hidden.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { ChapterKnowledge } from '../data/chapterKnowledge';
import { examChapterScope, type ExamChapterScope, type ExamContentRow, type ExamScopeRow } from './examChapterScope';
import { subjectScope } from './subjectScope';

export type { ExamChapterScope };

export function useExamChapterScope(items: readonly ChapterKnowledge[]): ExamChapterScope {
  const { currentExam, questions, syllabus } = useApp();
  return useMemo(
    () =>
      examChapterScope(items, currentExam, {
        questions: questions as unknown as ExamContentRow[],
        syllabus: syllabus as unknown as ExamContentRow[],
      }),
    // `questions`/`syllabus` are state arrays from the provider; a new identity
    // is exactly what a bank install / syllabus publish produces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, currentExam, questions, syllabus],
  );
}

/** A row that can be exam-scoped (see `ExamScopeRow`). */
export interface BundledScopable extends ExamScopeRow {
  isBundled?: boolean;
}

export interface ExamBundledFilter {
  scope: ExamChapterScope;
  /** True while the student asked to see the general (JEE/NEET) material. */
  showGeneral: boolean;
  setShowGeneral: (on: boolean) => void;
  /** Keep this row? Uploads (not bundled) always pass. */
  keep: (item: BundledScopable) => boolean;
}

export function useExamBundledFilter(items: readonly ChapterKnowledge[]): ExamBundledFilter {
  const { currentUser, institution, currentExam } = useApp();
  const scope = useExamChapterScope(items);
  const [showGeneral, setShowGeneral] = useState(false);
  // A different exam is a different scope — never carry the opt-in across.
  useEffect(() => {
    setShowGeneral(false);
  }, [currentExam]);

  const subjects = useMemo(
    () => subjectScope(currentUser, institution, currentExam).subjects,
    [currentUser, institution, currentExam],
  );

  const keep = useCallback(
    (item: BundledScopable) => {
      // Teacher / admin uploads are not exam-tagged: a school's own material
      // must never disappear from its students' library.
      if (!item.isBundled) return true;
      if (subjects.length && item.subject && !(subjects as string[]).includes(item.subject)) return false;
      if (scope.covered) return scope.chapterInScope(item);
      return showGeneral;
    },
    [scope, subjects, showGeneral],
  );

  return { scope, showGeneral, setShowGeneral, keep };
}

export default useExamChapterScope;
