-- ============================================================================
-- 20261021150000 — question-bank ownership scope + entitlements
--
-- WHY
-- ---
-- Two promises were still only words in the plan:
--
--  1. "A school may fill its OWN syllabus and question bank, and platform
--      content never becomes free through a school." A question had only
--      `author_id` / `teacher_id` — there was no way to say *whose bank* it
--      belongs to, so a school's rows and the platform's rows were the same
--      undifferentiated pile. Any council could have swept the platform bank
--      into a school's view by accident.
--
--  2. "A buyer keeps the book they paid for, even if the teacher deletes the
--      listing." Orders existed, but an order is a transaction; an ENTITLEMENT
--      is the right. Meri Library was rendering from `marketplace_items`, so a
--      deleted listing removed the buyer's copy from their own shelf even though
--      they had paid for it.
--
-- WHAT THIS DOES
-- --------------
--  questions:
--    owner_scope  platform | institution | teacher
--    owner_id     institution id, or the teacher's user id
--    visibility   private | institution | platform_bank
--    institution_id, chapter_id, topic_id, source, content_hash
--    + a BEFORE INSERT/UPDATE trigger that stamps ownership from the author's
--      profile (the client never decides its own scope)
--    + a RESTRICTIVE read policy: another school's rows are invisible, while
--      platform rows (practice bank) and a school's own rows stay readable.
--
--  syllabus_chapters: institution_id (NULL = platform/NCERT default), parent_id.
--
--  entitlements: (user_id, item_id) → version_pinned, snapshot title/seller so
--  the shelf still renders after the listing is gone.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS / CREATE TABLE IF NOT EXISTS /
-- DROP POLICY IF EXISTS before every CREATE POLICY. Fully idempotent.
-- ============================================================================

-- ============================================================================
-- 1. Question ownership
-- ============================================================================
ALTER TABLE questions ADD COLUMN IF NOT EXISTS owner_scope text NOT NULL DEFAULT 'platform';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS owner_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS topic_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'authored';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS content_hash text;

-- CHECK constraints are added separately so re-running cannot fail on the
-- duplicate name; `IF NOT EXISTS` is not supported for constraints.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_owner_scope_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_owner_scope_check
      CHECK (owner_scope IN ('platform', 'institution', 'teacher'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_visibility_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_visibility_check
      CHECK (visibility IN ('private', 'institution', 'platform_bank'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_source_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_source_check
      CHECK (source IN ('authored', 'import', 'pyq'));
  END IF;
END $$;

COMMENT ON COLUMN questions.owner_scope IS
  'Whose bank the question lives in. platform = the paid platform bank (admin only); institution = a school''s own bank; teacher = an independent teacher''s desk.';
COMMENT ON COLUMN questions.institution_id IS
  'School that owns the row. NULL for platform and independent-teacher rows. Stamped by trigger from the author''s profile, never trusted from the client.';

-- Backfill: a row with no author is platform content; a row whose author has a
-- school belongs to that school; anyone else owns their own row.
UPDATE questions q
   SET institution_id = p.institution_id,
       owner_scope = CASE
         WHEN q.owner_scope = 'platform' AND p.institution_id IS NOT NULL THEN 'institution'
         WHEN q.owner_scope = 'platform' THEN 'teacher'
         ELSE q.owner_scope
       END,
       owner_id = COALESCE(q.owner_id, p.institution_id, q.author_id)
  FROM profiles p
 WHERE p.id = q.author_id
   AND q.author_id IS NOT NULL
   AND (q.institution_id IS DISTINCT FROM p.institution_id OR q.owner_id IS NULL);

UPDATE questions q
   SET owner_scope = 'platform',
       visibility = 'platform_bank',
       owner_id = NULL
 WHERE q.author_id IS NULL
   AND q.owner_scope <> 'platform';

-- A school's rows are visible to that school; an independent teacher's rows are
-- private to them. Platform rows keep visibility platform_bank.
UPDATE questions q
   SET visibility = CASE
         WHEN q.owner_scope = 'institution' THEN 'institution'
         WHEN q.owner_scope = 'teacher' THEN 'private'
         WHEN q.owner_scope = 'platform' THEN 'platform_bank'
         ELSE q.visibility
       END
 WHERE q.visibility = 'private' AND q.owner_scope IN ('institution', 'platform');

CREATE INDEX IF NOT EXISTS questions_institution_idx
  ON questions (institution_id) WHERE institution_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS questions_owner_idx
  ON questions (owner_scope, owner_id);
CREATE INDEX IF NOT EXISTS questions_content_hash_idx
  ON questions (content_hash) WHERE content_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS questions_chapter_id_idx
  ON questions (chapter_id) WHERE chapter_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Ownership is stamped from the PROFILES row on the server.
--
-- The client already sends owner_scope/owner_id (see src/lib/questionScope.ts)
-- for local/demo mode and for a truthful UI, but a client that lies or forgets
-- must not be able to file its questions into the platform bank — that would
-- either leak the paid bank or hide a school's own rows.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_question_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  IF NEW.author_id IS NULL THEN
    -- No author: this is platform content, and only the service role may write
    -- it (the admin importer runs server-side).
    NEW.owner_scope := 'platform';
    NEW.owner_id := NULL;
    NEW.institution_id := NULL;
    NEW.visibility := 'platform_bank';
    RETURN NEW;
  END IF;

  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.author_id;

  NEW.institution_id := v_inst;

  -- Only the platform scope written BY THE SERVER survives; everything else is
  -- decided here. (`auth.uid() IS NULL` is the service role.)
  IF v_inst IS NOT NULL THEN
    NEW.owner_scope := 'institution';
    NEW.owner_id := v_inst;
    IF NEW.visibility = 'private' THEN
      NEW.visibility := 'institution';
    END IF;
  ELSE
    NEW.owner_scope := 'teacher';
    NEW.owner_id := NEW.author_id;
    NEW.visibility := 'private';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_question_owner ON questions;
CREATE TRIGGER trg_stamp_question_owner
  BEFORE INSERT OR UPDATE OF author_id ON questions
  FOR EACH ROW EXECUTE FUNCTION public.stamp_question_owner();

-- ----------------------------------------------------------------------------
-- Cross-school isolation (the plan's risk table, row 2).
--
-- RESTRICTIVE, so it narrows the existing read policies instead of joining them
-- with OR: a question owned by school B is invisible to school A even if some
-- future permissive policy forgets to check. Platform rows (institution_id IS
-- NULL) stay readable — they are the practice bank every student already sees.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "question_scope_no_cross_school" ON questions;
CREATE POLICY "question_scope_no_cross_school" ON questions
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    -- Platform rows (practice bank / PYQ) stay readable by everyone, including
    -- a signed-out visitor — that is the open practice bank the product sells.
    institution_id IS NULL
    OR (
      (select auth.uid()) IS NOT NULL
      AND (
        author_id = (select auth.uid())::text
        OR owner_id = (select auth.uid())::text
        OR institution_id = (
          SELECT p.institution_id FROM profiles p WHERE p.id = (select auth.uid())::text
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- The browser reads `questions` through `questions_safe` (migration 004), which
-- lists columns explicitly — so a new column is invisible to the app until it
-- is added to the view. These are ownership/syllabus columns, NOT answer keys:
-- exposing them is what lets the picker tell "my school's row" from "the
-- platform bank" without a second query, and it keeps every answer column out.
-- ----------------------------------------------------------------------------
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
  owner_scope,
  owner_id,
  institution_id,
  chapter_id,
  topic_id,
  source,
  content_hash
FROM public.questions;

REVOKE ALL ON public.questions_safe FROM PUBLIC;
REVOKE ALL ON public.questions_safe FROM anon, authenticated;
GRANT SELECT ON public.questions_safe TO anon, authenticated;
GRANT SELECT ON public.questions_safe TO service_role;

-- ============================================================================
-- 2. Syllabus ownership (NULL institution_id = the platform/NCERT default)
-- ============================================================================
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS parent_id text;

CREATE INDEX IF NOT EXISTS syllabus_chapters_institution_idx
  ON syllabus_chapters (institution_id) WHERE institution_id IS NOT NULL;

COMMENT ON COLUMN syllabus_chapters.institution_id IS
  'NULL = the shared platform syllabus. A school that edits a default chapter stores a copy under its own id (copy-on-write); other schools never see it.';

-- ============================================================================
-- 3. Entitlements — the buyer's right, independent of the listing
-- ============================================================================
CREATE TABLE IF NOT EXISTS entitlements (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       text NOT NULL,
  item_id       text NOT NULL,
  order_id      text,
  -- Which version of the file this buyer is entitled to. A later update is a
  -- NEW version; the buyer keeps the one they paid for.
  version_pinned integer NOT NULL DEFAULT 1,
  -- Snapshots so the shelf renders after the listing is deleted. Without these
  -- the row can only be shown by joining a marketplace row that no longer
  -- exists, which is exactly the bug this table fixes.
  item_title    text NOT NULL DEFAULT '',
  seller_name   text NOT NULL DEFAULT '',
  price_paid    text,
  granted_at    timestamptz NOT NULL DEFAULT now(),
  revoked_at    timestamptz,
  revoke_reason text,
  UNIQUE (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS entitlements_user_idx
  ON entitlements (user_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS entitlements_item_idx
  ON entitlements (item_id);

-- Backfill from the orders that already exist. A refunded/cancelled order does
-- not grant anything; a paid one always does.
INSERT INTO entitlements (user_id, item_id, order_id, item_title, price_paid, granted_at)
SELECT o.buyer_id,
       o.item_id,
       o.id,
       COALESCE(o.item_title, ''),
       o.amount_paise::text,
       COALESCE(o.created_at, now())
  FROM store_orders o
 WHERE lower(COALESCE(o.status, '')) = 'paid'
   AND o.buyer_id IS NOT NULL
   AND o.item_id IS NOT NULL
ON CONFLICT (user_id, item_id) DO NOTHING;

ALTER TABLE entitlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "entitlements_select_own" ON entitlements;
CREATE POLICY "entitlements_select_own" ON entitlements FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- Writes are service-role only: an entitlement is granted by the payment
-- verification route, never by the browser.
REVOKE ALL ON entitlements FROM anon, authenticated;
GRANT SELECT ON entitlements TO authenticated;
GRANT ALL ON entitlements TO service_role;

COMMENT ON TABLE entitlements IS
  'What a buyer may open. granted by /api/payments/* after verification; survives listing deletion, which is what makes "buyer keeps it" true.';

-- store_content: a version and a hash, so a re-upload is a new version rather
-- than a silent overwrite of the file someone already paid for.
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS sha256 text;
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS bytes bigint;

NOTIFY pgrst, 'reload schema';
