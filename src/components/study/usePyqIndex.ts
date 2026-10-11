import { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { chapterQuestionGroups } from '../../lib/revisionContent';
import { subjectScope } from '../../lib/subjectScope';
import type { Question, SubjectName } from '../../types';
import { examMatches } from '../../lib/pyqExamMatch';

export interface PyqChapterInfo {
  /** Total questions for this chapter in the current exam's bank. */
  count: number;
  /** Chapter names as the bank spells them (what the PYQ explorer filters on). */
  bankChapters: string[];
  subject: SubjectName;
}

/**
 * Index of the installed question bank for the student's exam + subject scope,
 * keyed by bundled-chapter id. Lets every revision surface show "N PYQs" and
 * open the explorer with the chapter name the bank actually uses.
 */
export function usePyqIndex(): {
  byKnowledge: Map<string, PyqChapterInfo>;
  questionsFor: (knowledgeId: string) => Question[];
  scopedSubjects: SubjectName[];
} {
  const { currentUser, institution, currentExam, questions } = useApp();
  const { items } = useChapterKnowledge();
  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  const scopeKey = scopedSubjects.join('|');

  const index = useMemo(() => {
    const byKnowledge = new Map<string, PyqChapterInfo>();
    const questionsByKnowledge = new Map<string, Question[]>();
    chapterQuestionGroups(questions, currentExam, scopedSubjects).forEach((g) => {
      const k = findChapterKnowledge(items, g.subject, g.chapter);
      if (!k) return;
      const info = byKnowledge.get(k.id) || { count: 0, bankChapters: [], subject: k.subject };
      info.count += g.count;
      if (!info.bankChapters.includes(g.chapter)) info.bankChapters.push(g.chapter);
      byKnowledge.set(k.id, info);
      const list = questions.filter((q) => examMatches(q.examType, currentExam) && q.subject === g.subject && q.chapter === g.chapter);
      questionsByKnowledge.set(k.id, [...(questionsByKnowledge.get(k.id) || []), ...list]);
    });
    return { byKnowledge, questionsByKnowledge };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, currentExam, items, scopeKey]);

  return {
    byKnowledge: index.byKnowledge,
    questionsFor: (id: string) => index.questionsByKnowledge.get(id) || [],
    scopedSubjects,
  };
}
