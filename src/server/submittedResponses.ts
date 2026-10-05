import type { Question, QuestionResponse } from '../types';

/** Keep the evaluated paper, not a pointer to a mutable/deletable test. Never
 * trust client correctness or client-supplied solution snapshots. */
export function submittedResponses(
  questions: Record<string, any>[],
  responses: Record<string, any>,
  verdicts: Record<string, { isCorrect: boolean }>,
): Record<string, QuestionResponse> {
  return Object.fromEntries(questions.map((q) => {
    const response = responses[q.id] || {};
    const answered = typeof response.selectedOption === 'number' || typeof response.numericalAnswer === 'number';
    const snapshot: Question = {
      id: q.id, tags: q.tags || [], subject: q.subject, chapter: q.chapter, topic: q.topic,
      questionText: q.question_text, questionType: q.question_type,
      // The figure the student answered with — the review screen re-renders the
      // same diagram, so a snapshot without it is a different question. Omitted
      // (not '') when the deploy has not applied 20261005120000.
      imageUrl: q.image_url || undefined,
      examType: q.exam_type, year: q.year, options: q.options || [],
      correctOptionIndex: q.correct_option_index, numericalAnswer: q.numerical_answer,
      numericalTolerance: q.numerical_tolerance, explanation: q.explanation,
      difficulty: q.difficulty, formulaUsed: q.formula_used, keyConcept: q.key_concept,
    };
    return [q.id, {
      selectedOption: typeof response.selectedOption === 'number' ? response.selectedOption : undefined,
      numericalAnswer: typeof response.numericalAnswer === 'number' ? response.numericalAnswer : undefined,
      timeSpentSeconds: Number.isFinite(response.timeSpentSeconds) ? Math.max(0, response.timeSpentSeconds) : 0,
      isMarkedForReview: Boolean(response.isMarkedForReview),
      status: answered ? 'answered' : 'not_answered',
      isCorrect: verdicts[q.id]?.isCorrect === true,
      correctOptionIndex: q.correct_option_index,
      correctNumericalAnswer: q.numerical_answer,
      explanation: q.explanation,
      questionSnapshot: snapshot,
    } as QuestionResponse];
  }));
}
