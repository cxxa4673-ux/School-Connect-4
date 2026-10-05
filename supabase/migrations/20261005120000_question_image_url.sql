-- ============================================================================
-- 20261005120000 — questions.image_url: text-only diagram/graph support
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
-- SAFE TO RUN ANYTIME: `ADD COLUMN IF NOT EXISTS` is idempotent.
-- ============================================================================

ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS image_url text;

NOTIFY pgrst, 'reload schema';
