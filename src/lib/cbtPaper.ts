/**
 * Turning the composer's form into a paper.
 *
 * Kept out of the component so the scoping fields can be asserted directly:
 * a class that is typed but never written, or a batch list that silently
 * becomes `[]`, is exactly the bug this feature exists to end — and a DOM test
 * would only prove the box rendered.
 *
 * Pure: no React, no storage, no clock (the caller passes the id/date it
 * already generated for this submission).
 */
import type { Question, Test } from '../types';

export type CbtStatus = 'draft' | 'published';

export interface CbtPaperInput {
  id: string;
  title: string;
  subject: string;
  /** 'Class 11' / 'Dropper'. Required for a school paper. */
  standardClass: string;
  /** Empty array = the whole class. */
  batchIds: string[];
  targetExam: string;
  testType: Test['testType'];
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarks: number;
  /** The optional series label the composer collects. */
  seriesTitle?: string;
  /** ISO or ''. */
  opensAt?: string;
  /** ISO or ''. */
  closesAt?: string;
  /** 0 = unlimited. */
  maxAttempts: number;
  instructions?: string;
  questions: Question[];
  authorId: string;
  authorName?: string;
  institutionId?: string;
  status?: CbtStatus;
  createdAt?: string;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Everything that must be true before a paper may be published or saved.
 * Empty array = ready.
 */
export function cbtPreflight(input: {
  title: string;
  standardClass: string;
  questionCount: number;
  durationMinutes: number;
  marksPerQuestion: number;
  opensAt?: string;
  closesAt?: string;
  maxAttempts: number;
}): string[] {
  const problems: string[] = [];
  if (!input.title.trim()) problems.push('Give the paper a title.');
  if (!input.standardClass.trim()) problems.push('Pick the class this paper is for.');
  if (input.questionCount < 1) problems.push('Select at least one question.');
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes < 5) {
    problems.push('Duration must be at least 5 minutes.');
  }
  if (!Number.isFinite(input.marksPerQuestion) || input.marksPerQuestion <= 0) {
    problems.push('Marks per question must be positive.');
  }
  const opens = input.opensAt ? Date.parse(input.opensAt) : NaN;
  const closes = input.closesAt ? Date.parse(input.closesAt) : NaN;
  if (Number.isFinite(opens) && Number.isFinite(closes) && closes <= opens) {
    problems.push('The closing time must be after the opening time.');
  }
  if (!Number.isFinite(input.maxAttempts) || input.maxAttempts < 0) {
    problems.push('Attempts must be 0 (unlimited) or more.');
  }
  return problems;
}

/** Build the `Test` row the app stores. Never invents a field it was not given. */
export function buildCbtPaper(input: CbtPaperInput): Test {
  const questions = input.questions;
  const marks = Number(input.marksPerQuestion) || 0;
  const negative = Number(input.negativeMarks) || 0;
  const minutes = Number(input.durationMinutes) || 0;
  const totalMarks = round2(questions.length * marks);
  const cap = Number(input.maxAttempts);
  const lines = String(input.instructions || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    id: input.id,
    title: input.title.trim(),
    durationMinutes: minutes,
    totalMarks,
    targetExam: input.targetExam as Test['targetExam'],
    testType: input.testType,
    subject: input.subject as Test['subject'],
    // ── the scoping this whole feature is about ──────────────────────────
    standardClass: input.standardClass.trim() || undefined,
    classLevel: input.standardClass.trim() || undefined,
    batchIds: [...(input.batchIds || [])],
    status: input.status || 'published',
    closesAt: input.closesAt || undefined,
    maxAttempts: Number.isFinite(cap) ? cap : 0,
    // ────────────────────────────────────────────────────────────────────
    seriesTitle: input.seriesTitle?.trim() || undefined,
    scheduledAt: input.opensAt || undefined,
    questions,
    instructions: lines.length
      ? lines
      : [
          'Read each question carefully.',
          `Each correct answer carries ${marks} mark${marks === 1 ? '' : 's'}.`,
          negative > 0
            ? `Each wrong answer deducts ${negative} mark${negative === 1 ? '' : 's'}.`
            : 'There is no negative marking in this paper.',
          `Total: ${questions.length} questions · ${totalMarks} marks · ${minutes} minutes.`,
        ],
    authorName: input.authorName,
    authorId: input.authorId,
    institutionId: input.institutionId,
    difficulty: 'Moderate',
    marksPerQuestion: marks,
    negativeMarks: negative,
    attemptsCount: 0,
    avgScore: 0,
    ...(input.createdAt ? { createdAt: input.createdAt } : {}),
  };
}
