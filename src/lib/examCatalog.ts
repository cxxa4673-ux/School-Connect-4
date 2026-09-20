import type { ExamType } from "../types";

/**
 * The exam catalogue is DERIVED, never a hardcoded ladder.
 *
 * `exam_options` stays the admin-curated base list (institution admins manage
 * it, migration 029). On top of that, every exam that actually has content —
 * a question in the visible bank or a published (non-practice) paper — is
 * offered automatically. A teacher who publishes the first WBJEE question
 * makes WBJEE appear in the exam switcher, onboarding, PYQ path, custom-test
 * builder, series, goals and readiness without any admin action, and it shows
 * up in the verification SQL inventory the moment it is added.
 */
export const MAX_EXAM_NAME_LENGTH = 60;
export const NEW_EXAM_CHOICE = "__new_exam__";

/** Trim + collapse whitespace. Deliberately does NOT silently truncate: an
 * over-long name is rejected by resolveExamChoice, not quietly mangled. */
export function normalizeExamName(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

export function deriveAvailableExams(
  base: readonly string[],
  questions: readonly { examType?: string }[],
  tests: readonly { id?: string; targetExam?: string }[],
): ExamType[] {
  const seen = new Map<string, string>();
  const add = (value: unknown) => {
    const exam = normalizeExamName(value);
    // Defensive: corrupt/oversized rows must not poison every dropdown.
    if (
      exam &&
      exam.length <= MAX_EXAM_NAME_LENGTH &&
      !seen.has(exam.toLowerCase())
    )
      seen.set(exam.toLowerCase(), exam);
  };
  for (const exam of base) add(exam);
  for (const q of questions) add(q?.examType);
  for (const t of tests) {
    // Personal practice drills only mirror an exam the student already
    // selected; they must never introduce a brand-new target exam.
    if (typeof t?.id === "string" && t.id.startsWith("practice_")) continue;
    add(t?.targetExam);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b)) as ExamType[];
}

/**
 * Resolve the composer's exam choice. Selecting the "new exam" option requires
 * a typed name; a typed name that matches a known exam (case-insensitive)
 * reuses the known spelling so the bank never grows duplicate exams.
 */
export function resolveExamChoice(
  choice: string,
  customDraft: string,
  known: readonly string[],
): { exam: ExamType | null; error?: string } {
  if (choice !== NEW_EXAM_CHOICE) {
    const exam = normalizeExamName(choice);
    return exam
      ? { exam: exam as ExamType }
      : { exam: null, error: "Choose a target exam." };
  }
  const draft = normalizeExamName(customDraft);
  if (!draft)
    return { exam: null, error: "Type the new exam name (e.g. WBJEE)." };
  if (draft.length > MAX_EXAM_NAME_LENGTH)
    return {
      exam: null,
      error: `The exam name must be ${MAX_EXAM_NAME_LENGTH} characters or fewer.`,
    };
  const existing = known.find(
    (e) => normalizeExamName(e).toLowerCase() === draft.toLowerCase(),
  );
  return { exam: (existing ?? draft) as ExamType };
}
