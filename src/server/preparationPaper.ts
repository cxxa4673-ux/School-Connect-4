import type { SupabaseClient } from "@supabase/supabase-js";
import { parsePracticeQuestionIds } from "../lib/practiceRequest";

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
  "id,test_id,subject,chapter,topic,question_text,question_type,exam_type,year,options,correct_option_index,numerical_answer,numerical_tolerance,explanation,difficulty,formula_used,key_concept";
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
      const { data: sources, error: sourceError } = await db
        .from("tests")
        .select("id,is_public,institution_id,deleted_at")
        .in("id", sourceIds);
      if (
        sourceError ||
        sources?.length !== sourceIds.length ||
        sources.some(
          (t) => t.is_public !== true || t.institution_id || t.deleted_at,
        )
      ) {
        throw new PaperError(
          403,
          "PRACTICE_NOT_AVAILABLE",
          "Private-paper questions cannot be used in public custom drills.",
        );
      }
    }
    meta = {
      title: input.title || "Custom practice",
      marks_per_question: 4,
      negative_marks: 1,
    };
  } else {
    const { data, error } = await db
      .from("tests")
      .select(
        "id,title,target_exam,duration_minutes,marks_per_question,negative_marks,questions,is_public,author_id,institution_id,deleted_at",
      )
      .eq("id", input.testId)
      .maybeSingle();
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
    ids = storedQuestionIds(data.questions);
  }
  const query = db
    .from("questions")
    .select(ANSWER_KEY_COLUMNS)
    .is("deleted_at", null);
  const { data: rows, error } = ids
    ? await query.in("id", ids)
    : await query.eq("test_id", input.testId);
  if (error)
    throw new PaperError(
      503,
      "ANSWER_KEY_UNAVAILABLE",
      "The answer key could not be read. Your answers have not been scored.",
    );
  if (!rows?.length || (ids && rows.length !== ids.length))
    throw new PaperError(
      409,
      "INCOMPLETE_PAPER",
      "Some questions are missing. Ask the author to update the paper; this attempt has not been scored.",
    );
  const byId = new Map(rows.map((q) => [q.id, q]));
  const questions = ids ? ids.map((id) => byId.get(id)!) : rows;
  if (custom && new Set(questions.map((q) => q.exam_type)).size !== 1)
    throw new PaperError(
      400,
      "INVALID_PRACTICE",
      "Choose questions from one exam.",
    );
  if (
    questions.some((q) =>
      q.question_type === "numerical"
        ? typeof q.numerical_answer !== "number" ||
          !Number.isFinite(q.numerical_answer)
        : !Number.isInteger(q.correct_option_index) ||
          q.correct_option_index < 0 ||
          q.correct_option_index >= (q.options?.length || 0),
    )
  ) {
    throw new PaperError(
      409,
      "ANSWER_KEY_INCOMPLETE",
      "A question has no valid answer key. The author must fix it before scoring.",
    );
  }
  if (custom) meta.target_exam = questions[0].exam_type;
  return { custom, meta, questions };
}
