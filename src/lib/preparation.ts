import type { Question, Test, TestAttempt } from "../types";
import { localDayKey } from "./dailyGoals";
import { examMatches } from "./pyqExamMatch";

export interface PracticeEvent {
  questionId: string;
  exam: string;
  subject: string;
  chapter: string;
  topic: string;
  correct: boolean;
  /** The ticked answer: one option index, or a SET for multi_correct (WBJEE Category III). */
  answer: number | number[];
  at: string;
}
export interface PrepRecord {
  id: string;
  userId: string;
  /** `session` / `reset` / `note` back the PYQ chapter flow: resumable
   *  practice sessions, scoped progress resets and per-question notes.
   *  `weakpack` = weak-topic pack. 'stages' (four-stage tracker) retire ho
   *  chuka hai — dekho migration 20260922120000_remove_preparation_stages. */
  kind:
    | "practice"
    | "collection"
    | "template"
    | "reading"
    | "goal"
    | "weakpack"
    | "session"
    | "reset"
    | "note";
  data: Record<string, unknown>;
  updatedAt: string;
}
export interface Collection {
  name: string;
  questionIds: string[];
  deleted?: boolean;
}
export interface TestTemplate {
  name: string;
  exam: string;
  subjects: string[];
  chapters: string[];
  difficulty: string;
  questionType: string;
  /** Optional NEET question-bank filters; old saved setups without these still work. */
  year?: number;
  /** Optional inclusive range, distinct from a specific paper/year filter. */
  yearFrom?: number;
  yearTo?: number;
  paper?: string;
  topic?: string;
  searchText?: string;
  count: number;
  minutes: number;
}
export const chapterKey = (exam: string, subject: string, chapter: string) =>
  JSON.stringify([exam, subject, chapter]);
export const questionHasKey = (q: Question) =>
  q.questionType === "numerical"
    ? Number.isFinite(q.numericalAnswer)
    // multi_correct (WBJEE Category III) keys arrive as an array; the scalar
    // first-option index is the pre-migration fallback, so either one counts.
    : q.questionType === "multi_correct"
      ? (Array.isArray(q.correctOptionIndices) && q.correctOptionIndices.length > 0) ||
        Number.isInteger(q.correctOptionIndex)
      : Number.isInteger(q.correctOptionIndex);

/** Local timestamps are converted to the same local day used by goals. */
export function activityDay(at: string) {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? "" : localDayKey(d);
}
/**
 * The newest attempt in a list — the one "Last Attempted Test Analysis" means.
 *
 * `testAttempts` is stored newest-FIRST, and the assistant panel used to read
 * `attempts[attempts.length - 1]` for both the card text and the Diagnose
 * button. That is the student's *first* paper, so the card said "you recently
 * completed <months-old mock>" and the analysis ran on the wrong attempt.
 *
 * Sorted by `completedAt` (descending) instead of trusting array order, so the
 * card and the button agree no matter how the list arrived — localStorage,
 * Supabase, the parent mirror (which flattens several children into one list),
 * or a merged offline queue. Rows without a readable date keep their relative
 * order at the end rather than jumping to the top.
 */
export function latestAttempt<T extends { completedAt?: string }>(
  attempts: T[] | null | undefined,
): T | null {
  const list = (Array.isArray(attempts) ? attempts : []).filter(Boolean);
  if (!list.length) return null;
  const stamp = (row: T) => {
    const t = Date.parse(String(row?.completedAt || ""));
    return Number.isFinite(t) ? t : Number.NEGATIVE_INFINITY;
  };
  return list.reduce((best, row) => (stamp(row) > stamp(best) ? row : best), list[0]);
}

export function ownAttempts(
  attempts: TestAttempt[],
  uid: string,
  exam?: string,
) {
  return attempts.filter(
    (a) => a.userId === uid && !a.isSample && (!exam || examMatches(a.targetExam, exam)),
  );
}
/** One question counts once per day, including questions encountered in both practice and tests. */
export function dailyActivity(
  events: PracticeEvent[],
  attempts: TestAttempt[],
  day: string,
  exam: string,
) {
  const ids = new Set(
    events
      .filter((e) => examMatches(e.exam, exam) && activityDay(e.at) === day)
      .map((e) => e.questionId),
  );
  const todayTests = attempts.filter(
    (a) =>
      examMatches(a.targetExam, exam) &&
      activityDay(a.completedAt) === day &&
      !a.isSample,
  );
  for (const a of todayTests)
    for (const [id, r] of Object.entries(a.questionResponses || {})) {
      if (
        typeof r.selectedOption === "number" ||
        (Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) ||
        typeof r.numericalAnswer === "number"
      )
        ids.add(id);
    }
  return {
    questions: ids.size,
    tests: new Set(todayTests.map((a) => a.id)).size,
  };
}
export function questionStats(
  questions: Question[],
  events: PracticeEvent[],
  attempts: TestAttempt[] = [],
) {
  const latest = new Map<string, { correct: boolean; at: string }>();
  const ids = new Set(questions.map((q) => q.id));
  const put = (id: string, correct: boolean, at: string) => {
    if (ids.has(id) && (!latest.has(id) || at > latest.get(id)!.at))
      latest.set(id, { correct, at });
  };
  for (const e of events) put(e.questionId, e.correct, e.at);
  for (const a of attempts) {
    // A row with no parseable `completedAt` cannot be ordered: `at > undefined`
    // is always false, so one untimed attempt would win nothing and, worse, the
    // question would keep whatever verdict it already had.
    if (activityDay(a.completedAt) === "") continue;
    for (const [id, r] of Object.entries(a.questionResponses || {})) {
      if (
        typeof r.isCorrect === "boolean" &&
        (typeof r.selectedOption === "number" ||
          (Array.isArray(r.selectedOptions) && r.selectedOptions.length > 0) ||
          typeof r.numericalAnswer === "number")
      )
        put(id, r.isCorrect, a.completedAt);
    }
  }
  const correct = [...latest.values()].filter((v) => v.correct).length;
  return {
    total: ids.size,
    attempted: latest.size,
    accuracy: latest.size ? Math.round((correct / latest.size) * 100) : null,
    coverage: ids.size ? Math.round((latest.size / ids.size) * 100) : 0,
  };
}
export function matchingQuestions(questions: Question[], t: TestTemplate) {
  return questions.filter(
    (q) =>
      examMatches(q.examType, t.exam) &&
      (!t.subjects.length || t.subjects.includes(q.subject)) &&
      (!t.chapters.length ||
        t.chapters.includes(chapterKey(q.examType, q.subject, q.chapter)) ||
        t.chapters.includes(chapterKey(t.exam, q.subject, q.chapter))) &&
      (!t.year || q.year === t.year) &&
      (!t.yearFrom || (Number.isFinite(q.year) && q.year >= t.yearFrom)) &&
      (!t.yearTo || (Number.isFinite(q.year) && q.year <= t.yearTo)) &&
      (!t.paper || q.shiftOrSet === t.paper) &&
      (!t.topic || q.topic === t.topic) &&
      (!t.searchText?.trim() || `${q.questionText} ${q.subject} ${q.chapter} ${q.topic || ''} ${q.shiftOrSet || ''}`.toLocaleLowerCase().includes(t.searchText.trim().toLocaleLowerCase())) &&
      (t.difficulty === "All" || q.difficulty === t.difficulty) &&
      (t.questionType === "All" || q.questionType === t.questionType ||
        (t.questionType === "single_correct" && String(q.questionType) === "mcq")),
  );
}
export function selectQuestions(
  questions: Question[],
  count: number,
  random = Math.random,
) {
  const list = [...new Map(questions.map((q) => [q.id, q])).values()];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, Math.min(count, list.length));
}
export function validateTemplate(
  t: TestTemplate,
  available: number,
): string | null {
  if (!t.name.trim()) return "Give your test a name.";
  if ((t.yearFrom && !Number.isInteger(t.yearFrom)) || (t.yearTo && !Number.isInteger(t.yearTo)) || (t.yearFrom && t.yearTo && t.yearFrom > t.yearTo))
    return "Choose a valid year range.";
  // Must match the server contract (`parsePracticeQuestionIds`: 1–200 ids);
  // a larger paper would be accepted here and rejected at submit.
  if (!Number.isInteger(t.count) || t.count < 1 || t.count > 200)
    return "Choose 1–200 questions.";
  if (!Number.isInteger(t.minutes) || t.minutes < 1 || t.minutes > 360)
    return "Choose a duration of 1–360 minutes.";
  if (available < t.count)
    return `Only ${available} matching questions are available. Reduce the count or change filters.`;
  return null;
}
export function attemptKind(
  a: TestAttempt,
  tests: Test[],
): "Custom" | "PYQ" | "Mock" | "Other" {
  if (/^(practice_|test_bm_|test_targeted_|test_mistake_)/.test(a.testId))
    return "Custom";
  const type = tests.find((t) => t.id === a.testId)?.testType;
  if (type === "PYQ Paper") return "PYQ";
  if (type === "Full Mock" || type === "Institution Assessment") return "Mock";
  if (
    type === "Chapter Test" ||
    type === "Topic Test" ||
    type === "Part Test" ||
    type === "AI Booster"
  )
    return "Custom";
  return "Other";
}
export function mergePrepRecords(
  local: PrepRecord[],
  remote: PrepRecord[],
  uid: string,
) {
  const result = new Map<string, PrepRecord>();
  for (const r of [...remote, ...local])
    if (
      r.userId === uid &&
      (!result.has(r.id) || r.updatedAt >= result.get(r.id)!.updatedAt)
    )
      result.set(r.id, r);
  return [...result.values()];
}
