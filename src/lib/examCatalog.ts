import type { ExamType } from "../types";
import { normExamKey } from "./pyqExamMatch";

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

/**
 * Stable row id for a catalogue entry ("IIT JAM" → "iit_jam").
 *
 * Shared by the browser (optimistic write) and the server (service-role write)
 * so one label can never map to two ids — a mismatch there would leave a
 * "removed" exam sitting in the table under a different key. Normalising first
 * also means "IIT  JAM" and "IIT JAM" are recognised as the same entry instead
 * of becoming two chips.
 */
export function catalogEntryId(value: unknown): string {
  return normalizeExamName(value).toLowerCase().replace(/[^a-z0-9]+/g, '_');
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

/**
 * Exam catalog helpers.
 *
 * The default catalog is deliberately SHORT (user decision: a Class 6 kid and
 * a JEE dropper must not stare at a wall of entrance exams). Admins can still
 * add their own exams from "Exams & Classes"; loaded catalogs are always
 * merged with these defaults additively so every account — old or new — sees
 * them without anyone's custom exam being removed.
 */

/** Board exams are one family: "Boards" replaces the old per-class splits,
 * but papers authored earlier against CBSE Class 10/11/12 stay reachable. */
const BOARDS_FAMILY: ReadonlySet<string> = new Set<ExamType>([
  'Boards',
  'CBSE Class 10',
  'CBSE Class 11',
  'CBSE Class 12',
]);

/** Curated default exams, in picker order. Legacy values stay at the end so
 * existing profiles/tests keep resolving, without crowding the new picker. */
export const DEFAULT_EXAM_CATALOG: ExamType[] = [
  'Boards',
  'JEE Main',
  'JEE Advanced',
  'WBJEE',
  'NEET UG',
  'CUET UG',
  'NDA / CDS',
  // Repository-backed community PYQ banks (BITSAT … VITEEE). Additive: the
  // legacy entries above keep their order and shape.
  'BITSAT',
  'MHT CET',
  'KCET',
  'AP EAPCET',
  'TG EAPCET',
  'GUJCET',
  'COMEDK',
  'VITEEE',
  'Other',

];

/** Classes 1–12 for every student (independent candidates always get the full
 * range; institution admins may configure their own labels on top). */
export const DEFAULT_CLASS_CATALOG: string[] = [
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12',
  'Dropper Batch', 'Graduate / Other',
];

/**
 * Merge a loaded catalog with the defaults ADDITIVELY: defaults first (so the
 * curated order wins), then anything saved that is not a default. Never
 * removes — an admin-added exam survives, and an old account that never had
 * "Boards" still gets it.
 */
export function mergeCatalogWithDefaults<T extends string>(
  saved: T[] | undefined | null,
  defaults: T[]
): T[] {
  const savedList = Array.isArray(saved) ? saved.filter(Boolean) : [];
  if (savedList.length === 0) return [...defaults];
  const defaultSet = new Set<string>(defaults);
  // Curated defaults keep their order up front; anything saved that is not a
  // default (admin-added exams, legacy labels) is appended after them.
  const extras = [...new Set(savedList.filter((s) => typeof s === 'string' && s.trim() && !defaultSet.has(s)))];
  return [...defaults, ...extras];
}

/** True when a paper authored for `testExam` belongs in `currentExam`.
 * Exact match always wins; board-family exams match each other so the new
 * single "Boards" option still surfaces older CBSE-labelled papers. */
export function examsCompatible(testExam: ExamType | string | undefined, currentExam: ExamType | string | undefined): boolean {
  if (!testExam || !currentExam) return false;
  if (testExam === currentExam) return true;
  if (BOARDS_FAMILY.has(testExam) && BOARDS_FAMILY.has(currentExam)) return true;
  // Same normaliser the PYQ explorer uses ('NEET' ~ 'NEET UG', 'JEE Mains' ~
  // 'JEE Main', CBSE Class N ~ Boards) so every screen agrees on what belongs
  // to the current exam.
  return normExamKey(testExam) === normExamKey(currentExam);
}
