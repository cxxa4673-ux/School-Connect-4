-- ============================================================================
-- 031 — tests / questions: staff writes become AUTHOR-OR-INSTITUTION scoped
--       (audit finding S-1, 2026-09-19)
--
-- WHY
--- -----
-- `tests` and `questions` had accumulated two generations of write policies.
-- Migration 016 added correctly scoped ones (author OR same-institution staff),
-- but 022 later RE-created the older role-only policies on top of them:
--
--   tests:     "test_write_auth"  (UPDATE) USING (role IN (teacher, institution_admin))
--              "test_delete_auth" (DELETE) same
--   questions: "question_update_staff" / "question_delete_auth" — same, and
--              016's "question_delete_staff" (also role-only) was never dropped.
--
-- RLS policies are permissive and OR-combined, so a single role-only policy
-- defeats every scoped one on the same table: ANY signed-in teacher or admin
-- of ANY school could UPDATE or DELETE any test or any question row in the
-- whole database — including another institution's papers. The client-side
-- guards (`updateTest`/`deleteTest`/`ownsQuestion`) only cover honest UI use;
-- a direct REST call with the anon key + any session bypassed them entirely.
--
-- WHAT THIS DOES
-- --------------
--   1. Drops every role-only UPDATE/DELETE policy on tests + questions (and
--      016's superseded scoped pair, so each table ends with exactly one
--      UPDATE and one DELETE policy — easy to audit in pg_policies).
--   2. Recreates them scoped: the row's author may always touch their own
--      content; staff additionally cover (a) rows stamped with their own
--      institution and (b) for tests, the legacy public-bank rows that predate
--      authorship (author_id IS NULL AND is_public) — the exact carve-out 016
--      established, so seeded papers stay maintainable.
--   3. questions rows carry no institution column; admin reach is therefore
--      derived through the parent test (tests.institution_id), never guessed.
--
-- NOT touched: INSERT policies (staff-only role checks stay), SELECT policies,
-- the questions_safe view, and every other table. The app already stamps
-- authorId/teacherId/institutionId on every write (createTest/addNewQuestion),
-- so honest flows keep working; only cross-tenant writes start failing — loudly,
-- via an RLS rejection, which is the point.
-- ============================================================================

BEGIN;

-- ------------------------------------------------------------
-- tests — one UPDATE + one DELETE policy, both scoped.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_write_auth"     ON public.tests;
DROP POLICY IF EXISTS "test_delete_auth"    ON public.tests;
DROP POLICY IF EXISTS "test_update_scoped"  ON public.tests;
DROP POLICY IF EXISTS "test_delete_scoped"  ON public.tests;

CREATE POLICY "test_update_scoped" ON public.tests FOR UPDATE
  TO authenticated
  USING (
    author_id = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id =
          (SELECT p2.institution_id FROM public.profiles p2
            WHERE p2.id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  )
  WITH CHECK (
    author_id = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id =
          (SELECT p2.institution_id FROM public.profiles p2
            WHERE p2.id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

CREATE POLICY "test_delete_scoped" ON public.tests FOR DELETE
  TO authenticated
  USING (
    author_id = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id =
          (SELECT p2.institution_id FROM public.profiles p2
            WHERE p2.id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

-- ------------------------------------------------------------
-- questions — author (current author_id, legacy teacher_id) or staff whose
-- institution owns the parent test. Role-only UPDATE/DELETE policies die here.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_update_staff" ON public.questions;
DROP POLICY IF EXISTS "question_delete_auth" ON public.questions;
DROP POLICY IF EXISTS "question_delete_staff" ON public.questions;
-- Apne hi naam bhi drop karo, warna dobara run karne par
-- `42710: policy "question_update_scoped" ... already exists` aata hai.
DROP POLICY IF EXISTS "question_update_scoped" ON public.questions;
DROP POLICY IF EXISTS "question_delete_scoped" ON public.questions;

CREATE POLICY "question_update_scoped" ON public.questions FOR UPDATE
  TO authenticated
  USING (
    COALESCE(author_id, teacher_id) = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND test_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND t.institution_id IS NOT NULL
          AND t.institution_id =
            (SELECT p2.institution_id FROM public.profiles p2
              WHERE p2.id = (select auth.uid())::text)
      )
    )
  )
  WITH CHECK (
    COALESCE(author_id, teacher_id) = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND test_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND t.institution_id IS NOT NULL
          AND t.institution_id =
            (SELECT p2.institution_id FROM public.profiles p2
              WHERE p2.id = (select auth.uid())::text)
      )
    )
  );

CREATE POLICY "question_delete_scoped" ON public.questions FOR DELETE
  TO authenticated
  USING (
    COALESCE(author_id, teacher_id) = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND test_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND t.institution_id IS NOT NULL
          AND t.institution_id =
            (SELECT p2.institution_id FROM public.profiles p2
              WHERE p2.id = (select auth.uid())::text)
      )
    )
  );

-- Soft-delete is an UPDATE on questions/tests — the scoped UPDATE policy above
-- covers it, so `deleteQuestion()` (which flips deleted_at via the base table
-- when the view path is unavailable) keeps working for the rightful owner.

COMMIT;

-- --------------------------------------------------------------------------
-- Verification (run by hand in the SQL editor after applying):
--
--   SELECT policyname, tablename, cmd FROM pg_policies
--    WHERE tablename IN ('tests','questions') AND cmd <> 'SELECT'
--    ORDER BY tablename, cmd;
--
-- Expect EXACTLY: questions: question_insert_staff (INSERT),
-- question_update_scoped, question_delete_scoped; tests: test_insert_auth +
-- test_insert_own (INSERT), test_update_scoped, test_delete_scoped. No
-- role-only UPDATE/DELETE rows left anywhere.
-- --------------------------------------------------------------------------
