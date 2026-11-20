import type { Question } from '../types';
import { isMultiCorrectQuestion, normalizeIndices } from './multiCorrect';
import { requiresServerAnswerCheck } from './requiresServerAnswerCheck';
import { isDisputedPyq } from './disputedPyq';

/** A local primary key is insufficient when the full answer is server-only. */
export function canScoreLocally(questions: Question[]): boolean {
  if (questions.length === 0) return false;
  return questions.every((q) => {
    if (isDisputedPyq(q.id) || requiresServerAnswerCheck(q.id)) return false;
    if (q.questionType === 'subjective') return true;
    if (q.questionType === 'numerical') return typeof q.numericalAnswer === 'number';
    if (isMultiCorrectQuestion(q)) {
      return normalizeIndices(q.correctOptionIndices).length > 0 || typeof q.correctOptionIndex === 'number';
    }
    return typeof q.correctOptionIndex === 'number';
  });
}
