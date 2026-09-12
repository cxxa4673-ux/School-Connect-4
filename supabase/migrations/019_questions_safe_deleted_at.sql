/*
# School-Connect: expose `deleted_at` through the questions_safe view

## The bug this fixes
Migration 009 added soft delete (`deleted_at`) to `questions`, and the client
hides those rows with `deleted_at IS NULL` on every question read
(src/services/dataService.ts, SOFT_DELETE_TABLES).

But the client does not read `questions` — it reads the `questions_safe` view
(migrations 004 + 016), which only lists the 13 safe question columns. Asking a
view for a column it does not have fails the WHOLE request, not just the filter:

    column questions_safe.deleted_at does not exist

PostgREST surfaced that as the app's sync banner
("Sync issue: questions …") and the question bank came back empty.

## What this does
1. Adds `deleted_at` to `questions` if migration 009 has not run yet (no-op
   otherwise), so this file is safe on its own.
2. GRANTs SELECT on that ONE extra column. `questions_safe` is
   `security_invoker = true` (migration 20260912100002, formerly 016), so the
   querying role needs a column grant for every column the view exposes —
   without this GRANT the recreated view would fail with "permission denied"
   instead.
3. Recreates the view with `deleted_at` at the end of the column list.
   (20260912100002 carries the same 14-column definition and runs after this
   file, so the final view is identical either way.)

The answer-key columns (correct_option_index, numerical_answer,
numerical_tolerance, explanation, formula_used, key_concept) stay OUT of the
view — `deleted_at` is a timestamp and leaks nothing about the answers.

## Client behaviour with and without this file
The client also degrades gracefully: if a read comes back with a missing
`deleted_at` column it refetches without the filter and remembers that. So the
app stops erroring even before this migration is applied — but until it is,
soft-deleted questions are NOT hidden on the client. Apply it.
*/

-- 1. Soft-delete column (idempotent; migration 009 normally owns this).
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_questions_deleted_at ON public.questions(deleted_at);

-- 2. Column-level read grant, so the security_invoker view can expose it.
GRANT SELECT (deleted_at) ON public.questions TO anon, authenticated;

-- 3. Recreate the safe view with the new column.
DROP VIEW IF EXISTS public.questions_safe;

CREATE VIEW public.questions_safe
WITH (security_invoker = true)
AS
SELECT
  id,
  test_id,
  subject,
  chapter,
  topic,
  exam_type,
  year,
  shift_or_set,
  question_text,
  question_type,
  options,
  difficulty,
  tags,
  deleted_at
FROM public.questions;

GRANT SELECT ON public.questions_safe TO anon, authenticated;
