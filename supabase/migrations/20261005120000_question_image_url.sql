-- ============================================================================
-- 20261005120000 — questions.image_url: diagram/graph support students can read
-- ============================================================================
--
-- CONTEXT: the Admin Console's question bank form (and QuestionDraft) only
-- ever had text fields — questionText, 4 options, exam/subject/chapter/topic,
-- year/shiftOrSet/difficulty, explanation. Many real PYQs (JEE/NEET) depend on
-- a circuit diagram, graph or geometric figure that cannot be captured in
-- plain text. There was nowhere to attach one.
--
-- FIX: a single nullable `image_url` column. The admin pastes a link to an
-- already-hosted image (e.g. a "anyone with the link can view" Google Drive
-- file, or any public image URL) instead of uploading the binary itself —
-- this keeps the database light (no blobs) and the owner's own Drive stays
-- the source of truth for the actual file.
--
-- Google Drive's normal "Share" link
-- (https://drive.google.com/file/d/<ID>/view?usp=sharing) does not render
-- directly as an <img src>; the server-side normalizer in
-- src/server/platformContent.ts rewrites it to the direct-view form
-- (https://drive.google.com/uc?export=view&id=<ID>) before it is stored, so
-- the admin can paste the ordinary share link as-is.
--
-- WHY THIS IS MORE THAN `ADD COLUMN`
-- The browser never reads `questions` directly. Migration 004 revoked
-- table-level SELECT from anon/authenticated and granted back only the
-- non-answer columns, and `dataService`'s READ_VIEW_MAP points every
-- client-side question read at the `questions_safe` view (004 → 019 →
-- 20260912100002). A column that is not in THAT VIEW is therefore invisible on
-- every student surface no matter what any API route returns — Practice cards,
-- the CBT engine, results/review, Rapid Drill, Mistake Notebook, Bookmarks.
-- The figure is part of the question stem, not an answer, so it belongs in the
-- safe view. So this file does exactly what 019 did for `deleted_at`, in the
-- same order: add the column, grant SELECT on that one column (a
-- security_invoker view can only expose what the querying role may read), then
-- recreate the view — DROP + CREATE, because CREATE OR REPLACE VIEW cannot add
-- a column, and with the FULL final list because 20260912100002 is the
-- canonical definition of questions_safe that this file must not shrink.
--
-- SAFE TO RUN ANYTIME: `ADD COLUMN IF NOT EXISTS`, `DROP VIEW IF EXISTS` and a
-- plain `CREATE VIEW` are each re-runnable, and the view keeps
-- security_invoker = true so it never becomes a DEFINER bypass.
-- ============================================================================

ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS image_url text;

GRANT SELECT (image_url) ON public.questions TO anon, authenticated;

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
  deleted_at,
  image_url
FROM public.questions;

GRANT SELECT ON public.questions_safe TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
