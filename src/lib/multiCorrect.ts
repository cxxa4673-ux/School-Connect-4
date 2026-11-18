/**
 * Multi-correct answering — ONE implementation shared by the CBT engine (local
 * scoring), the PYQ check card, the review screen and the server (submission
 * scoring + `/api/pyq/check`), so the verdict a student sees can never disagree
 * with the score the server records.
 *
 * The only multi-select format this product ships is WBJEE **Category III**
 * (one or more options correct, four options). Its marking rule, from the
 * WBJEEB pattern/brochure:
 *
 *   • every correct option ticked            → full marks (+2)
 *   • only some correct options ticked       → partial = full × ticked / total
 *   • any wrong option ticked                → 0 marks (NO negative marking)
 *   • nothing ticked                         → 0 (unattempted)
 *
 * WBJEE never deducts marks for a wrong Category III answer, so `negative`
 * deliberately does not apply to `multi_correct`; single-correct / numerical
 * questions keep the paper's normal +full / −negative scheme.
 *
 * Bounds: option indices are 0-based, unique and ascending everywhere they are
 * stored (`correctOptionIndices`, `selectedOptions`), so comparing two answer
 * sets is a plain array comparison and jsonb ordering never matters.
 */
import type { Question, QuestionResponse } from '../types';

/** The `questionType` value that means "tick one or more options". */
export const MULTI_CORRECT = 'multi_correct' as const;

export type MultiOutcome = 'unattempted' | 'correct' | 'partial' | 'wrong';

/**
 * A written answer is neither right nor wrong until a teacher says so, so it
 * has its own outcome instead of being forced into `wrong` (which would add a
 * negative mark and tell the student they failed before anyone read it).
 */
export type MarkOutcome = MultiOutcome | 'pending';

/** True for a multi-select question (safe on a stub / partial object). */
export function isMultiCorrectQuestion(q: { questionType?: string } | null | undefined): boolean {
  return q?.questionType === MULTI_CORRECT;
}

/**
 * Coerce anything a caller may hold (number, `[2]`, `['2','0']`, jsonb output)
 * into the canonical answer-set shape: unique, integer, ≥ 0, ascending.
 * Invalid entries are dropped rather than throwing — an answer key that fails
 * this is a data bug, not a runtime error.
 */
export function normalizeIndices(value: unknown): number[] {
  const raw = Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
  const out = new Set<number>();
  for (const item of raw) {
    // `Number(null)` and `Number('')` are 0 — a null placeholder must never
    // become option A.
    if (item === null || item === undefined || item === '') continue;
    const n = typeof item === 'number' ? item : Number(item);
    if (Number.isInteger(n) && n >= 0) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * The full answer key of a question.
 *
 * `correctOptionIndices` is the source of truth for `multi_correct`;
 * `correctOptionIndex` stays populated (first index) so older readers, the
 * `questions.correct_option_index NOT NULL` column and single-correct code
 * keep working unchanged. A `multi_correct` question is still valid with a
 * single correct option — the WBJEE source marks ~a quarter of its Category III
 * rows that way.
 */
export function resolveCorrectIndices(
  q:
    | Pick<Question, 'questionType' | 'correctOptionIndices' | 'correctOptionIndex'>
    | null
    | undefined,
): number[] {
  if (!q) return [];
  if (isMultiCorrectQuestion(q)) {
    const multi = normalizeIndices(q.correctOptionIndices);
    // Fall back to the single index when a row predates the array column (a
    // deploy that has not run the migration still gets a workable key).
    if (multi.length) return multi;
  }
  const single = normalizeIndices(q.correctOptionIndex);
  return single.length ? single : [];
}

/** Every option the student ticked (multi) as a canonical set. */
export function resolveSelectedIndices(
  r: Pick<QuestionResponse, 'selectedOptions' | 'selectedOption'> | null | undefined,
): number[] {
  if (!r) return [];
  const multi = normalizeIndices(r.selectedOptions);
  if (multi.length) return multi;
  return normalizeIndices(r.selectedOption);
}

/** True when a stored response represents a real attempt (any answer type). */
export function responseIsAnswered(
  r: Pick<QuestionResponse, 'selectedOption' | 'selectedOptions' | 'numericalAnswer'> & {
    textAnswer?: string;
  } | null | undefined,
): boolean {
  if (!r) return false;
  return (
    typeof r.selectedOption === 'number' ||
    (Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) ||
    typeof r.numericalAnswer === 'number' ||
    Boolean(String(r.textAnswer || '').trim())
  );
}

/** WBJEE Category III verdict for one ticked set against one answer key. */
export function evaluateMultiCorrect(
  selected: readonly number[] | unknown,
  key: readonly number[] | unknown,
): MultiOutcome {
  const sel = normalizeIndices(selected);
  const answer = normalizeIndices(key);
  if (!sel.length) return 'unattempted';
  if (!answer.length) return 'wrong'; // no key stored → cannot be right
  const keySet = new Set(answer);
  const everyTickCorrect = sel.every((i) => keySet.has(i));
  if (!everyTickCorrect) return 'wrong';
  return sel.length === answer.length ? 'correct' : 'partial';
}

export interface MarkResult {
  outcome: MarkOutcome;
  /** Marks to ADD to the running total (negative for a wrong single/numerical). */
  awarded: number;
}

/**
 * Marks for one multi-correct question. `full` is the question's full credit
 * (WBJEE Category III = 2). Partial credit = full × ticked / total, rounded to
 * 2 decimals so a 3-option key cannot leak floating-point noise into totals.
 */
export function multiCorrectMarks(
  selected: readonly number[] | unknown,
  key: readonly number[] | unknown,
  full: number,
): MarkResult {
  const outcome = evaluateMultiCorrect(selected, key);
  if (outcome === 'unattempted') return { outcome, awarded: 0 };
  if (outcome === 'wrong') return { outcome, awarded: 0 };
  if (outcome === 'correct') return { outcome, awarded: full };
  const total = normalizeIndices(key).length;
  const ticked = normalizeIndices(selected).length;
  const awarded = total > 0 ? Math.round(full * (ticked / total) * 100) / 100 : 0;
  return { outcome, awarded };
}

/**
 * Evaluate ANY objective question (single_correct / multi_correct / numerical)
 * against the paper's marking scheme. This is what both scorers call.
 */
export function evaluateObjectiveAnswer(
  q: {
    id?: string;
    questionType?: string;
    correctOptionIndex?: number | null;
    correctOptionIndices?: number[] | null;
    /** Alternative single-choice keys supplied only after server-side lookup. */
    singleChoiceAlternatives?: readonly number[] | null;
    numericalAnswer?: number | null;
    numericalTolerance?: number | null;
    numericalAlternatives?: readonly number[] | null;
    /** Additional independent inclusive ranges supplied by the server. */
    numericalAlternativeRanges?: readonly (readonly [number, number])[] | null;
  },
  r:
    | {
        selectedOption?: number | null;
        selectedOptions?: number[] | null;
        numericalAnswer?: number | null;
      }
    | null
    | undefined,
  scheme: { full: number; negative?: number },
): MarkResult {
  const negative = Number.isFinite(scheme.negative) ? Number(scheme.negative) : 0;
  if (q?.questionType === 'subjective') {
    // Nothing to score here. `awarded: 0` and a `pending` outcome mean the
    // student is neither marked wrong nor given an unearned mark; the marks
    // arrive later from the grading queue (src/lib/grading.ts).
    const wrote = String((r as { textAnswer?: string } | null | undefined)?.textAnswer || '').trim();
    return wrote ? { outcome: 'pending', awarded: 0 } : { outcome: 'unattempted', awarded: 0 };
  }
  if (q?.questionType === 'numerical') {
    const given = r?.numericalAnswer;
    if (typeof given !== 'number' || !Number.isFinite(given)) return { outcome: 'unattempted', awarded: 0 };
    const target = typeof q.numericalAnswer === 'number' ? q.numericalAnswer : NaN;
    const tolerance = Math.max(0, Number(q.numericalTolerance) || 0);
    const targets = [target, ...(q.numericalAlternatives || [])];
    const ok = targets.some((value) => {
      if (!Number.isFinite(value)) return false;
      // Inclusive source ranges may land a few floating-point ulps outside the
      // computed midpoint ± tolerance. Do not widen zero-tolerance answers.
      const rounding = tolerance > 0
        ? Number.EPSILON * 8 * Math.max(1, Math.abs(given), Math.abs(value))
        : 0;
      return Math.abs(given - value) <= tolerance + rounding;
    });
    const inAlternativeRange = (q.numericalAlternativeRanges || []).some(([min, max]) => {
      if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) return false;
      return given >= min && given <= max;
    });
    return ok || inAlternativeRange ? { outcome: 'correct', awarded: scheme.full } : { outcome: 'wrong', awarded: -negative };
  }
  if (isMultiCorrectQuestion(q)) {
    return multiCorrectMarks(resolveSelectedIndices(r as QuestionResponse), resolveCorrectIndices(q as Question), scheme.full);
  }
  const selected = resolveSelectedIndices(r as QuestionResponse);
  if (!selected.length) return { outcome: 'unattempted', awarded: 0 };
  const key = resolveCorrectIndices(q as Question);
  const accepted = q.singleChoiceAlternatives?.length ? normalizeIndices(q.singleChoiceAlternatives) : key;
  const ok = key.length === 1 && selected.length === 1 && accepted.includes(selected[0]);
  return ok ? { outcome: 'correct', awarded: scheme.full } : { outcome: 'wrong', awarded: -negative };
}

/** "A, C" — the single place answer letters are formatted for the UI/reports. */
export function optionLetters(indices: readonly number[] | unknown): string {
  return normalizeIndices(indices)
    .map((i) => String.fromCharCode(65 + i))
    .join(', ');
}
