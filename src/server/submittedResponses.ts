import type { Question, QuestionResponse } from '../types';
import { normalizeIndices, responseIsAnswered, resolveSelectedIndices } from '../lib/multiCorrect';
import { communityOptionAlternatives } from './communityAnswerAlternatives';

/** Keep the evaluated paper, not a pointer to a mutable/deletable test. Never
 * trust client correctness or client-supplied solution snapshots. */
export function submittedResponses(
  questions: Record<string, any>[],
  responses: Record<string, any>,
  verdicts: Record<string, { isCorrect: boolean; partial?: boolean; awarded?: number; bonus?: boolean }>,
): Record<string, QuestionResponse> {
  return Object.fromEntries(questions.map((q) => {
    const response = responses[q.id] || {};
    const answered = responseIsAnswered(response);
    const selected = resolveSelectedIndices(response);
    const multi = (q.question_type || 'single_correct') === 'multi_correct';
    const alternatives = communityOptionAlternatives(q.id, q.correct_option_index);
    const snapshot: Question = {
      id: q.id, tags: q.tags || [], subject: q.subject, chapter: q.chapter, topic: q.topic,
      questionText: q.question_text, questionType: q.question_type,
      examType: q.exam_type, year: q.year, options: q.options || [],
      correctOptionIndex: q.correct_option_index, numericalAnswer: q.numerical_answer,
      numericalTolerance: q.numerical_tolerance, explanation: q.explanation,
      difficulty: q.difficulty, formulaUsed: q.formula_used, keyConcept: q.key_concept,
      // The snapshot rides in the attempt's jsonb; it is the student's own
      // submitted paper, read after scoring, so carrying the key is the same
      // information the /submit response already returns for review.
      ...(multi
        ? { correctOptionIndices: normalizeIndices(q.correct_option_indices).length ? normalizeIndices(q.correct_option_indices) : normalizeIndices(q.correct_option_index) }
        : {}),
    };
    const verdict = verdicts[q.id];
    return [q.id, {
      selectedOption: multi
        ? undefined
        : typeof response.selectedOption === 'number' ? response.selectedOption : undefined,
      selectedOptions: multi && selected.length ? selected : undefined,
      numericalAnswer: typeof response.numericalAnswer === 'number' ? response.numericalAnswer : undefined,
      timeSpentSeconds: Number.isFinite(response.timeSpentSeconds) ? Math.max(0, response.timeSpentSeconds) : 0,
      isMarkedForReview: Boolean(response.isMarkedForReview),
      status: answered ? 'answered' : 'not_answered',
      isCorrect: verdict?.isCorrect === true,
      // Category III partial credit: neither full marks nor a plain wrong
      // answer — recorded so the review screen and the AI recap can say so.
      ...(verdict?.partial ? { partial: true } : {}),
      ...(verdict?.bonus ? { bonus: true } : {}),
      ...(typeof verdict?.awarded === 'number' ? { awarded: verdict.awarded } : {}),
      correctOptionIndex: q.correct_option_index,
      ...(multi
        ? { correctOptionIndices: normalizeIndices(q.correct_option_indices).length ? normalizeIndices(q.correct_option_indices) : normalizeIndices(q.correct_option_index) }
        : alternatives.length ? { correctOptionIndices: [...alternatives] } : {}),
      correctNumericalAnswer: q.numerical_answer,
      explanation: q.explanation,
      questionSnapshot: snapshot,
    } as QuestionResponse];
  }));
}
