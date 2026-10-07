/**
 * ONE vocabulary for everything tagged on a banked question or a published
 * test. Imported by both the browser (Admin Console) and the server
 * (`src/server/platformContent.ts`), so a value can never be written on one
 * side and be unreadable on the other.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * The Admin Console used to offer `Easy / Moderate / Tough` for a QUESTION's
 * difficulty. The student-facing shape is `Question.difficulty: 'Easy' |
 * 'Medium' | 'Hard'` (src/types.ts) and `QuestionCard` literally compares
 * against `'Medium'` — so every question the owner added through the console
 * carried a label the rest of the product did not recognise, and a bulk CSV
 * written with "Medium" could not be reached by the console's own difficulty
 * filter. Two vocabularies for one column, neither aware of the other.
 *
 * A TEST is a different object with a different (also pre-existing) scale:
 * `Test.difficulty: 'Easy' | 'Moderate' | 'Challenging'`. The console wrote
 * "Tough" there, which is in neither scale.
 *
 * So: two canonical scales, one normaliser each, and every writer goes
 * through them. `normalizeQuestionDifficulty` is deliberately forgiving on
 * INPUT (imports come from spreadsheets typed by humans) and strict on
 * OUTPUT.
 */

export const QUESTION_DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export const TEST_DIFFICULTIES = ['Easy', 'Moderate', 'Challenging'] as const;
export type TestDifficulty = (typeof TEST_DIFFICULTIES)[number];

/** Spreadsheet spellings seen in real imports → the canonical question scale. */
const QUESTION_DIFFICULTY_ALIASES: Record<string, QuestionDifficulty> = {
  easy: 'Easy',
  simple: 'Easy',
  basic: 'Easy',
  l1: 'Easy',
  medium: 'Medium',
  moderate: 'Medium',
  average: 'Medium',
  intermediate: 'Medium',
  l2: 'Medium',
  hard: 'Hard',
  tough: 'Hard',
  difficult: 'Hard',
  challenging: 'Hard',
  advanced: 'Hard',
  l3: 'Hard',
};

const TEST_DIFFICULTY_ALIASES: Record<string, TestDifficulty> = {
  easy: 'Easy',
  simple: 'Easy',
  basic: 'Easy',
  moderate: 'Moderate',
  medium: 'Moderate',
  average: 'Moderate',
  intermediate: 'Moderate',
  challenging: 'Challenging',
  hard: 'Challenging',
  tough: 'Challenging',
  difficult: 'Challenging',
};

/** Canonical question difficulty. Unknown/blank input → 'Medium' (the middle
 *  of the scale is the honest default; it is also what the bulk importers
 *  overwhelmingly mean when the column is missing). */
export function normalizeQuestionDifficulty(raw: unknown): QuestionDifficulty {
  const key = String(raw ?? '').trim().toLowerCase();
  return QUESTION_DIFFICULTY_ALIASES[key] || 'Medium';
}

export function normalizeTestDifficulty(raw: unknown): TestDifficulty {
  const key = String(raw ?? '').trim().toLowerCase();
  return TEST_DIFFICULTY_ALIASES[key] || 'Moderate';
}

/** True when the stored label is already canonical — used to report how many
 *  legacy rows still need rewriting, without guessing. */
export const isCanonicalQuestionDifficulty = (raw: unknown): raw is QuestionDifficulty =>
  (QUESTION_DIFFICULTIES as readonly string[]).includes(String(raw ?? ''));

/* ── Exams ────────────────────────────────────────────────────────────────── */

/**
 * The exams the console ships with. NOT a closed list: a CSV import can
 * introduce any exam string, and `mergeExamChoices` folds whatever the bank
 * actually holds back into the pickers — otherwise an imported exam would be
 * impossible to select when adding the next question by hand.
 */
export const DEFAULT_EXAMS = [
  'JEE Main',
  'JEE Advanced',
  'NEET UG',
  'WBJEE',
  'CBSE Class 12',
  'CBSE Class 11',
  'CBSE Class 10',
  'SSC CGL',
  'UPSC CSE',
] as const;

export function mergeExamChoices(fromBank: readonly string[] = [], current = ''): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const exam of [...DEFAULT_EXAMS, ...fromBank, current]) {
    const value = String(exam || '').trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
}

/* ── Years ────────────────────────────────────────────────────────────────── */

/** PYQ archives in this product start in the 1990s; nothing older is real. */
export const MIN_QUESTION_YEAR = 1990;
/** Next year is allowed: papers for the upcoming session get banked early. */
export const maxQuestionYear = (now = new Date()): number => now.getFullYear() + 1;

export function isValidQuestionYear(value: unknown, now = new Date()): boolean {
  const year = Number(value);
  return Number.isInteger(year) && year >= MIN_QUESTION_YEAR && year <= maxQuestionYear(now);
}

/** Newest first — an admin banking PYQs works backwards from this year. */
export function questionYearChoices(now = new Date()): number[] {
  const out: number[] = [];
  for (let y = maxQuestionYear(now); y >= MIN_QUESTION_YEAR; y--) out.push(y);
  return out;
}

/** Out-of-range / junk year ("20233") becomes "no year", never a fake one. */
export function sanitizeQuestionYear(value: unknown, now = new Date()): number | null {
  const year = Number(value);
  return isValidQuestionYear(year, now) ? year : null;
}

/* ── Marking schemes ──────────────────────────────────────────────────────── */

export interface MarkingScheme {
  marksPerQuestion: number;
  negativeMarks: number;
}

/**
 * Published, exam-board marking for the papers where it is unambiguous:
 *   JEE Main / NEET UG  +4, −1
 *   SSC CGL (Tier 1)    +2, −0.50
 *   UPSC CSE (Prelims GS-1) +2, −0.66  (one third of 2)
 *   CBSE MCQ papers     +1, no negative marking
 * JEE Advanced is deliberately absent: its scheme changes by section and year
 * (partial marking), so it takes the generic default and the admin sets the
 * real one. Every value here is only a DEFAULT — the composer lets the admin
 * override both numbers before publishing.
 */
export const EXAM_MARKING_DEFAULTS: Record<string, MarkingScheme> = {
  'JEE Main': { marksPerQuestion: 4, negativeMarks: 1 },
  'NEET UG': { marksPerQuestion: 4, negativeMarks: 1 },
  'SSC CGL': { marksPerQuestion: 2, negativeMarks: 0.5 },
  'UPSC CSE': { marksPerQuestion: 2, negativeMarks: 0.66 },
  'CBSE Class 12': { marksPerQuestion: 1, negativeMarks: 0 },
  'CBSE Class 11': { marksPerQuestion: 1, negativeMarks: 0 },
  'CBSE Class 10': { marksPerQuestion: 1, negativeMarks: 0 },
};

/** Used when the exam has no published single scheme (JEE Advanced, anything
 *  imported). The JEE/NEET pattern is the product's historical default. */
export const FALLBACK_MARKING: MarkingScheme = { marksPerQuestion: 4, negativeMarks: 1 };

export const markingFor = (exam: string): MarkingScheme => EXAM_MARKING_DEFAULTS[exam] || FALLBACK_MARKING;

/** Keeps a hand-typed scheme sane: +1..+100 per question, 0..marks negative. */
export function clampMarking(input: Partial<MarkingScheme>): MarkingScheme {
  const marks = Math.min(100, Math.max(1, Math.round((Number(input.marksPerQuestion) || 0) * 100) / 100 || FALLBACK_MARKING.marksPerQuestion));
  const rawNegative = Number(input.negativeMarks);
  const negative = Number.isFinite(rawNegative) ? Math.min(marks, Math.max(0, Math.round(rawNegative * 100) / 100)) : FALLBACK_MARKING.negativeMarks;
  return { marksPerQuestion: marks, negativeMarks: negative };
}

/** The line students read on the instructions card. Built from the REAL
 *  numbers — it used to say "+4 / −1" no matter what the test was worth. */
export function markingSchemeLine({ marksPerQuestion, negativeMarks }: MarkingScheme): string {
  const plus = `+${marksPerQuestion} for Correct`;
  const minus = negativeMarks > 0 ? `-${negativeMarks} for Incorrect` : 'no negative marking';
  return `Marking Scheme: ${plus}, ${minus}, 0 for Unattempted.`;
}

/* ── Duplicate detection ──────────────────────────────────────────────────── */

/**
 * The identity of a question for "is this already in the bank?".
 * Whitespace, case and punctuation drift between a PDF copy-paste and an
 * Excel re-export, so none of them may make two copies of one question look
 * different. The exam is part of the key: the same statement can legitimately
 * appear in both a NEET and a CBSE bank.
 */
export function questionFingerprint(examType: unknown, questionText: unknown): string {
  const exam = String(examType ?? '').trim().toLowerCase();
  const text = String(questionText ?? '')
    .toLowerCase()
    .replace(/[\s\u00a0]+/g, ' ')
    .replace(/[^\p{L}\p{N} ]+/gu, '')
    .trim();
  return `${exam}::${text}`;
}
