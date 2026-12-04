import type { SupabaseClient } from "@supabase/supabase-js";
import { parsePracticeQuestionIds } from "../lib/practiceRequest";
import { normalizeIndices } from "../lib/multiCorrect";

export class PaperError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const ANSWER_KEY_COLUMNS =
  "id,test_id,subject,chapter,topic,question_text,question_type,exam_type,year,options,correct_option_index,correct_option_indices,numerical_answer,numerical_tolerance,explanation,difficulty,formula_used,key_concept";
/**
 * Same read without the `multi_correct` array column, for a deploy that has not
 * run the multi-correct migration yet. Without this ladder the whole paper load
 * fails with "column correct_option_indices does not exist" and NO test could
 * be scored until the operator applies the migration — a much worse outcome
 * than scoring a legacy multi-correct row from its scalar `correct_option_index`
 * (the migration backfills the array from that same column).
 */
export const ANSWER_KEY_COLUMNS_LEGACY = ANSWER_KEY_COLUMNS.replace(",correct_option_indices", "");

/**
 * Is this row's answer key complete enough to score?
 * Exported so the checker and any future admin "paper is scorable" preflight
 * share one definition.
 */
export function questionHasScorableAnswerKey(q: any): boolean {
  const optionCount = q?.options?.length || 0;
  if (q?.question_type === "numerical") {
    return typeof q.numerical_answer === "number" && Number.isFinite(q.numerical_answer);
  }
  if (q?.question_type === "multi_correct") {
    const key = normalizeIndices(q.correct_option_indices ?? q.correctOptionIndices);
    if (key.length) return key.every((i) => i < optionCount) && optionCount >= 2;
    // Legacy row / pre-migration deploy: fall through to the scalar key.
  }
  return (
    Number.isInteger(q?.correct_option_index) &&
    q.correct_option_index >= 0 &&
    q.correct_option_index < optionCount
  );
}
/** Stored teacher selections are authoritative. Never use browser-supplied IDs for official papers. */
export function storedQuestionIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0) return null; // legacy test_id relationship
  const ids = value.map((q) => (typeof q === "string" ? q : q?.id));
  if (
    ids.some((id) => typeof id !== "string" || !id.trim()) ||
    new Set(ids).size !== ids.length ||
    ids.length > 1000
  ) {
    throw new PaperError(
      409,
      "INVALID_PAPER",
      "The saved question selection is invalid. Ask the author to republish this test.",
    );
  }
  return ids;
}
export function canReadPaper(
  paper: any,
  uid: string,
  institutionId?: string | null,
): boolean {
  if (!paper || paper.deleted_at) return false;
  return (
    (paper.is_public === true && !paper.institution_id) ||
    paper.author_id === uid ||
    Boolean(institutionId && paper.institution_id === institutionId)
  );
}

export async function loadScorablePaper(
  db: SupabaseClient,
  publicReader: SupabaseClient | null,
  input: {
    testId: string;
    userId: string;
    questionIds?: unknown;
    title?: string;
  },
) {
  const custom = /^practice_[0-9a-f-]{36}$/i.test(input.testId);
  let ids: string[] | null = null;
  let meta: any;
  if (custom) {
    ids = parsePracticeQuestionIds(input.questionIds);
    if (!ids)
      throw new PaperError(
        400,
        "INVALID_PRACTICE",
        "Choose 1–200 unique question IDs.",
      );
    if (!publicReader)
      throw new PaperError(
        503,
        "PRACTICE_UNAVAILABLE",
        "Public question access is not configured for custom drills.",
      );
    const { data: visible, error } = await publicReader
      .from("questions_safe")
      .select("id,test_id")
      .in("id", ids)
      .is("deleted_at", null);
    if (error || visible?.length !== ids.length)
      throw new PaperError(
        403,
        "PRACTICE_NOT_AVAILABLE",
        "Some selected questions are not available in the public practice bank.",
      );
    // Safe-view access alone must not turn an institution/private paper into a public custom drill.
    const sourceIds = [
      ...new Set((visible || []).map((q) => q.test_id).filter(Boolean)),
    ];
    if (sourceIds.length) {
      let { data: sources, error: sourceError } = await db
        .from("tests")
        .select("id,is_public,institution_id,deleted_at,scheduled_at")
        .in("id", sourceIds);
      if (sourceError && /scheduled_at/i.test(String(sourceError.message || ""))) {
        ({ data: sources, error: sourceError } = await db
          .from("tests")
          .select("id,is_public,institution_id,deleted_at")
          .in("id", sourceIds) as any);
      }
      const nowMs = Date.now();
      if (
        sourceError ||
        sources?.length !== sourceIds.length ||
        sources.some((t: any) => {
          const sched = Date.parse(String(t.scheduled_at || ""));
          return (
            t.is_public !== true ||
            t.institution_id ||
            t.deleted_at ||
            (Number.isFinite(sched) && sched > nowMs)
          );
        })
      ) {
        throw new PaperError(
          403,
          "PRACTICE_NOT_AVAILABLE",
          "Private or scheduled-paper questions cannot be used in public custom drills.",
        );
      }
    }
    meta = {
      title: input.title || "Custom practice",
      marks_per_question: 4,
      negative_marks: 1,
    };
  } else {
    // `max_attempts` / `scheduled_at` may be absent on legacy schemas. Retry
    // without optional columns so existing deployments stay scorable.
    const META_COLUMNS =
      "id,title,target_exam,duration_minutes,marks_per_question,negative_marks,questions,is_public,author_id,institution_id,deleted_at,max_attempts,scheduled_at";
    const META_COLUMNS_LEGACY =
      "id,title,target_exam,duration_minutes,marks_per_question,negative_marks,questions,is_public,author_id,institution_id,deleted_at";
    const readMeta = (columns: string) =>
      db.from("tests").select(columns).eq("id", input.testId).maybeSingle();
    let { data, error } = (await readMeta(META_COLUMNS)) as { data: any; error: any };
    if (error && /max_attempts|scheduled_at/i.test(String(error.message || ""))) {
      ({ data, error } = await readMeta(META_COLUMNS_LEGACY));
    }
    if (error)
      throw new PaperError(
        503,
        "PAPER_UNAVAILABLE",
        "The test could not be loaded. No marks were recorded.",
      );
    if (!data || data.deleted_at)
      throw new PaperError(
        404,
        "TEST_NOT_FOUND",
        "This test is no longer available.",
      );
    meta = data;
    let institutionId: string | null = null;
    if (data.institution_id) {
      const profile = await db
        .from("profiles")
        .select("institution_id")
        .eq("id", input.userId)
        .maybeSingle();
      if (profile.error)
        throw new PaperError(
          503,
          "PROFILE_UNAVAILABLE",
          "Your test access could not be verified. Please retry.",
        );
      institutionId = profile.data?.institution_id;
    }
    if (!canReadPaper(data, input.userId, institutionId))
      throw new PaperError(
        403,
        "TEST_FORBIDDEN",
        "This test is not assigned to your account.",
      );
    // SECURITY (anti-cheat embargo): block non-authors from submitting before
    // `scheduled_at` to harvest answer keys & explanations early.
    const scheduledAtMs = Date.parse(String(data.scheduled_at || ""));
    if (
      data.author_id !== input.userId &&
      Number.isFinite(scheduledAtMs) &&
      scheduledAtMs > Date.now()
    ) {
      throw new PaperError(
        409,
        "PAPER_LOCKED",
        "This paper opens at its scheduled time.",
      );
    }
    ids = storedQuestionIds(data.questions);
  }
  // Read the key with the multi-correct column; retry once without it on a
  // deploy that predates the migration (see ANSWER_KEY_COLUMNS_LEGACY).
  const runKeyQuery = async (columns: string) => {
    const query = db.from("questions").select(columns).is("deleted_at", null);
    return ids ? await query.in("id", ids) : await query.eq("test_id", input.testId);
  };
  let { data: rows, error } = await runKeyQuery(ANSWER_KEY_COLUMNS);
  if (error && /correct_option_indices/i.test(String((error as { message?: string })?.message || ""))) {
    ({ data: rows, error } = await runKeyQuery(ANSWER_KEY_COLUMNS_LEGACY));
  }
  // PostgREST's generated types cannot describe a column that only exists after
  // the multi-correct migration, so the row shape is asserted here (the columns
  // are consumed by name, exactly like the SQL above).
  const keyRows = (rows || []) as unknown as Record<string, any>[];
  const rowsAny = keyRows;
  if (error)
    throw new PaperError(
      503,
      "ANSWER_KEY_UNAVAILABLE",
      "The answer key could not be read. Your answers have not been scored.",
    );
  if (!rowsAny.length || (ids && rowsAny.length !== ids.length))
    throw new PaperError(
      409,
      "INCOMPLETE_PAPER",
      "Some questions are missing. Ask the author to update the paper; this attempt has not been scored.",
    );
  const byId = new Map(rowsAny.map((q) => [q.id, q]));
  const questions: any[] = ids ? ids.map((id) => byId.get(id)!) : rowsAny;
  if (custom && new Set(questions.map((q) => q.exam_type)).size !== 1)
    throw new PaperError(
      400,
      "INVALID_PRACTICE",
      "Choose questions from one exam.",
    );
  if (questions.some((q) => !questionHasScorableAnswerKey(q))) {
    throw new PaperError(
      409,
      "ANSWER_KEY_INCOMPLETE",
      "A question has no valid answer key. The author must fix it before scoring.",
    );
  }
  if (custom) meta.target_exam = questions[0].exam_type;
  return { custom, meta, questions };
}
