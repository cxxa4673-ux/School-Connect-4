/**
 * Written answers: scored by a person, helped by a suggestion.
 *
 * Decision #2 of the plan is not negotiable: **AI suggests, a teacher confirms.
 * Nothing is final until a teacher clicks.** That rules out the obvious design
 * (auto-score by similarity) and it also rules out "pending forever" — a
 * student who wrote a paragraph must eventually see a mark.
 *
 * The flow this file implements:
 *
 *   submit   the attempt is saved with the written answer and NO score for it;
 *            `gradingStatus: 'pending'` on the attempt
 *   suggest  `suggestMarks()` compares the answer to the model answer and the
 *            key phrases a teacher wrote, and returns a mark + a confidence and
 *            a sentence saying WHY. It is shown prefilled in the queue.
 *   confirm  `applyGrades()` writes the teacher's number, recomputes the score
 *            and flips the attempt to 'graded' once nothing is pending.
 *
 * A suggestion is never written to the attempt by any code path here. Only
 * `applyGrades()` writes, and it takes the teacher's marks explicitly.
 *
 * Pure functions: no React, no network.
 */

import type { Question, QuestionResponse, TestAttempt } from '../types';

/** Marks a written answer is worth when neither the question nor the paper says. */
export const DEFAULT_SUBJECTIVE_MARKS = 5;

export function isSubjective(question: { questionType?: string } | null | undefined): boolean {
  return question?.questionType === 'subjective';
}

/** The words a written answer is compared against. */
function tokenise(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .split(' ')
    .filter((word) => word.length > 2);
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'were',
  'has', 'have', 'had', 'not', 'but', 'its', 'can', 'will', 'would', 'should', 'than',
  'then', 'there', 'their', 'them', 'they', 'you', 'your', 'which', 'when', 'what',
  'how', 'why', 'also', 'any', 'all', 'one', 'two', 'because', 'been', 'being', 'does',
]);

function keywords(text: string): Set<string> {
  return new Set(tokenise(text).filter((word) => !STOPWORDS.has(word)));
}

export interface MarkSuggestion {
  /** The mark to pre-fill. The teacher can change it; nothing is saved yet. */
  marks: number;
  maxMarks: number;
  /** 0–1. Below `lowConfidence` the queue asks the teacher to read it fully. */
  confidence: number;
  lowConfidence: boolean;
  /** One sentence explaining the number — shown next to the field. */
  reason: string;
  /** Model-answer keywords the student did NOT mention. */
  missing: string[];
}

/** How many marks a written question is worth. */
export function maxMarksFor(question: Pick<Question, 'subjectiveMarks'> | null | undefined, paperDefault: number): number {
  const own = Number(question?.subjectiveMarks);
  if (Number.isFinite(own) && own > 0) return own;
  const paper = Number(paperDefault);
  if (Number.isFinite(paper) && paper > 0) return paper;
  return DEFAULT_SUBJECTIVE_MARKS;
}

/**
 * Suggest a mark. Deliberately simple and explainable:
 *
 *   coverage = share of the model answer's keywords the student used
 *   length   = a floor so a three-word answer cannot score well by luck
 *
 * That is enough to sort a queue (the confident ones first) and to pre-fill a
 * field. It is NOT a grader: `lowConfidence` is set whenever the signal is
 * weak, and the UI says so.
 */
export function suggestMarks(
  question: Pick<Question, 'modelAnswer' | 'subjectiveMarks' | 'questionText'>,
  answer: string,
  paperDefault = DEFAULT_SUBJECTIVE_MARKS,
): MarkSuggestion {
  const maxMarks = maxMarksFor(question, paperDefault);
  const text = String(answer || '').trim();
  if (!text) {
    return { marks: 0, maxMarks, confidence: 1, lowConfidence: false, reason: 'No answer was written.', missing: [] };
  }

  const model = keywords(question.modelAnswer || '');
  const written = keywords(text);
  const missing: string[] = [];
  let covered = 0;
  for (const word of model) {
    if (written.has(word)) covered += 1;
    else missing.push(word);
  }

  const coverage = model.size ? covered / model.size : 0;
  const words = tokenise(text).length;
  // 25+ words is a paragraph; below that the answer is thin no matter which
  // keywords happen to appear.
  const lengthFactor = Math.min(1, words / 25);
  const signal = 0.75 * coverage + 0.25 * lengthFactor;
  const marks = Math.round(maxMarks * signal * 2) / 2; // half-mark precision

  const confidence = model.size >= 4 ? Math.min(1, 0.35 + coverage * 0.65) : Math.min(0.55, 0.2 + coverage * 0.5);
  const lowConfidence = confidence < 0.6 || model.size < 4 || words < 8;

  const reason = model.size
    ? `Mentions ${covered} of ${model.size} key ideas from the model answer; ${words} words written.`
    : 'No model answer was set for this question — read the answer and mark it.';

  return {
    marks: Math.max(0, Math.min(maxMarks, marks)),
    maxMarks,
    confidence: Math.round(confidence * 100) / 100,
    lowConfidence,
    reason,
    missing: model.size ? missing.slice(0, 8) : [],
  };
}

export interface PendingGrade {
  attemptId: string;
  testId: string;
  testTitle: string;
  studentName: string;
  studentId: string;
  questionId: string;
  questionText: string;
  answer: string;
  maxMarks: number;
  suggestion: MarkSuggestion;
}

/**
 * Everything waiting for a human, flattened to one row per written answer.
 *
 * Only attempts that belong to this teacher's papers should reach this — the
 * caller passes `attemptsForMyTests`, and the server route re-checks the test's
 * author on every write.
 */
export function pendingGrades(attempts: TestAttempt[], paperMarksPerQuestion = DEFAULT_SUBJECTIVE_MARKS): PendingGrade[] {
  const rows: PendingGrade[] = [];
  for (const attempt of attempts) {
    const responses = attempt.questionResponses || {};
    for (const [questionId, response] of Object.entries(responses)) {
      if (response?.gradingStatus !== 'pending') continue;
      const question = response.questionSnapshot;
      if (!question) continue;
      const answer = String(response.textAnswer || '');
      rows.push({
        attemptId: attempt.id,
        testId: attempt.testId,
        testTitle: attempt.testTitle,
        studentName: attempt.userName,
        studentId: attempt.userId,
        questionId,
        questionText: String(question.questionText || ''),
        answer,
        maxMarks: maxMarksFor(question, paperMarksPerQuestion),
        suggestion: suggestMarks(question, answer, paperMarksPerQuestion),
      });
    }
  }
  // The confident ones first: a teacher clears the easy half quickly.
  return rows.sort((a, b) => b.suggestion.confidence - a.suggestion.confidence);
}

/** How many written answers still need a human. */
export function pendingCount(attempts: TestAttempt[]): number {
  return pendingGrades(attempts).length;
}

export interface GradingSummary {
  total: number;
  pending: number;
  graded: number;
}

export function gradingSummary(attempts: TestAttempt[]): GradingSummary {
  let total = 0;
  let pending = 0;
  let graded = 0;
  for (const attempt of attempts) {
    for (const response of Object.values(attempt.questionResponses || {})) {
      if (!response?.gradingStatus) continue;
      total += 1;
      if (response.gradingStatus === 'pending') pending += 1;
      else graded += 1;
    }
  }
  return { total, pending, graded };
}

/**
 * Write a teacher's marks into an attempt.
 *
 * `grades` is questionId → marks. Marks are clamped to the question's maximum
 * and rounded to a half mark; a negative mark is treated as 0, because a wrong
 * written answer earns nothing (there is no negative marking on written work).
 * The score is recomputed from the responses, never adjusted by a delta — an
 * attempt graded twice must land on the same total.
 */
export function applyGrades(
  attempt: TestAttempt,
  grades: Record<string, number>,
  gradedBy: string,
  paperMarksPerQuestion = DEFAULT_SUBJECTIVE_MARKS,
  now = new Date().toISOString(),
): TestAttempt {
  const responses: Record<string, QuestionResponse> = { ...(attempt.questionResponses || {}) };
  let anyPending = false;

  for (const [questionId, response] of Object.entries(responses)) {
    if (!response?.gradingStatus) continue;
    const raw = grades[questionId];
    const question = response.questionSnapshot;
    const max = maxMarksFor(question, paperMarksPerQuestion);

    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const marks = Math.max(0, Math.min(max, Math.round(raw * 2) / 2));
      responses[questionId] = {
        ...response,
        gradedMarks: marks,
        awarded: marks,
        isCorrect: marks >= max && max > 0 ? true : marks > 0 ? false : false,
        gradingStatus: 'graded',
        gradedBy,
        gradedAt: now,
      };
    } else if (response.gradingStatus === 'pending') {
      anyPending = true;
    }
  }

  // Recompute: objective marks already in `awarded`, written marks now fixed.
  let score = 0;
  let correct = 0;
  let incorrect = 0;
  let attempted = 0;
  for (const response of Object.values(responses)) {
    if (!response) continue;
    const answered =
      typeof response.selectedOption === 'number' ||
      (Array.isArray(response.selectedOptions) && response.selectedOptions.length > 0) ||
      typeof response.numericalAnswer === 'number' ||
      Boolean(String(response.textAnswer || '').trim());
    if (answered) attempted += 1;
    if (typeof response.awarded === 'number') score += response.awarded;
    if (response.isCorrect === true) correct += 1;
    if (response.isCorrect === false && response.gradingStatus !== 'pending') incorrect += 1;
  }
  score = Math.round(score * 100) / 100;

  return {
    ...attempt,
    questionResponses: responses,
    score,
    correctAnswers: correct,
    incorrectAnswers: incorrect,
    attemptedQuestions: attempted,
    accuracy: attempted > 0 ? Math.round((correct / attempted) * 10000) / 100 : 0,
    gradingStatus: anyPending ? 'pending' : 'graded',
  };
}

/** Questions in a paper that will need a human. */
export function subjectiveQuestions(questions: Question[] | undefined | null): Question[] {
  return (questions || []).filter((question) => isSubjective(question));
}

/** Does this paper need a grading queue at all? */
export function paperNeedsGrading(questions: Question[] | undefined | null): boolean {
  return subjectiveQuestions(questions).length > 0;
}
