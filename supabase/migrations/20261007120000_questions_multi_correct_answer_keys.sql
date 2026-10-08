-- ============================================================================
-- 20261007120000 — questions: multi-correct (WBJEE Category III) answer keys
-- ============================================================================
--
-- WHY
-- ---
-- WBJEE's paper has three categories. Category III questions may have ONE OR
-- MORE correct options; the bank audit found 251 of them (2013–2025) that could
-- not be installed because the app only knew `single_correct`
-- (data/wbjee-pyq/AUDIT-REPORT.md §"Skipped: 251 multiple-correct questions").
--
-- The scalar `correct_option_index` cannot express a set. Rather than replace it
-- (which would break every existing reader, the NOT NULL constraint and the
-- `questions_safe` contract), a second column carries the set:
--
--   correct_option_indices integer[]   -- NULL for every non-multi question
--
-- `correct_option_index` stays populated for multi_correct rows too and always
-- holds the FIRST correct option, so:
--   • single-answer code paths (analytics, review screens, older deploys) keep
--     working unchanged,
--   • a deployment that has not run this migration can still score/exercise a
--     Category III question from the scalar key (the app's read paths fall back
--     to it on purpose — see src/lib/multiCorrect.ts#resolveCorrectIndices).
--
-- WHAT COUNTS AS CORRECT (scoring lives in the app, this is only storage):
--   all correct options ticked          → full marks
--   a subset of the correct options     → partial (full × ticked / total)
--   any wrong option ticked             → 0 (Category III has NO negative marks)
--   nothing ticked                      → 0 (unattempted)
--
-- NOT EXPOSED TO THE CLIENT
-- -------------------------
-- `questions_safe` (migration 004) selects an explicit column list, so this new
-- answer-key column is NOT added to it — the browser still learns the key only
-- from /api/pyq/check or after /api/tests/:id/submit has scored an attempt.
--
-- SAFE TO RUN ANYTIME: idempotent (ADD COLUMN IF NOT EXISTS, a guarded UPDATE
-- that matches nothing on a second run, and a DROP/ADD constraint pair).
-- ============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS correct_option_indices integer[];

COMMENT ON COLUMN public.questions.correct_option_indices IS
  'multi_correct (WBJEE Category III) answer key: unique 0-based option indices, ascending. NULL for every other question type; correct_option_index mirrors the first entry.';

-- Legacy/importer rows that were already tagged multi_correct before this
-- column existed (or were written by a client that only knew the scalar key):
-- seed the set from the scalar so the two can never disagree.
UPDATE public.questions
   SET correct_option_indices = ARRAY[correct_option_index]
 WHERE question_type = 'multi_correct'
   AND correct_option_indices IS NULL
   AND correct_option_index BETWEEN 0 AND 3;

-- Canonical storage: 1–4 real option indices. (Uniqueness + ordering are
-- enforced by src/lib/multiCorrect.ts#normalizeIndices on every write — a
-- CHECK constraint cannot run a DISTINCT subquery.)
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_correct_option_indices_valid;
ALTER TABLE public.questions
  ADD CONSTRAINT questions_correct_option_indices_valid
  CHECK (
    correct_option_indices IS NULL
    OR (
      coalesce(array_length(correct_option_indices, 1), 0) BETWEEN 1 AND 4
      AND correct_option_indices <@ ARRAY[0, 1, 2, 3]
    )
  );

NOTIFY pgrst, 'reload schema';
