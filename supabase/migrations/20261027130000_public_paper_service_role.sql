-- ============================================================================
-- FILE: 20261027130000_public_paper_service_role.sql
-- ============================================================================
-- Two halves of one flow were broken by later migrations, and
-- `npm run test:embargo-db` was red because of it.
--
-- 1. THE PUBLIC START ROUTE COULD NEVER FETCH A PAPER.
--    `POST /api/tests/:testId/start` is public by design (a shared link must
--    open a paper for a visitor who is not signed in). Migration 20261013100000
--    deliberately revoked direct anon EXECUTE on `test_paper()` and told the
--    route to call it "with its private service-role client". But the function
--    body (20261020110000) starts with
--        IF caller_id IS NULL OR caller_id = '' THEN RAISE 'not_signed_in'
--    and a service-role call has no `auth.uid()` — so every signed-out start
--    ended in 503 PAPER_UNAVAILABLE. The grant said service_role may execute it;
--    the body refused. This replaces the body with the SAME rules plus the one
--    honest exception: a service-role caller is the server, which has already
--    applied the public/schedule checks before asking.
--
--    Safety: the exception keys off `request.jwt.claim.role`, which PostgREST
--    sets from the verified key — a browser cannot set it. Anon still has no
--    EXECUTE on this function, and an authenticated caller still goes through
--    the unchanged visibility/embargo rules.
--
-- 2. SIGNED-OUT PUBLIC TEST BROWSING LOST ITS VIEW GRANT.
--    Migration 045 exists precisely because 043 broke anonymous browsing; it
--    granted `tests_readable` (security_invoker, so the anon RLS policy and the
--    column grants still apply) to anon. Migration 20261020110000 recreated the
--    view and re-issued `REVOKE ALL ... FROM anon` with only `authenticated`
--    granted back, so an anonymous visitor got "permission denied for view
--    tests_readable" while the policy underneath still allowed the rows.
--    Public papers are the product; the grant comes back.
--
-- Both statements are idempotent and additive: nothing existing is dropped,
-- no column changes, and re-running is a no-op.
-- ============================================================================

-- The view is `security_invoker`, so anon needs column grants on the base table
-- for EVERY column the view selects. 045's anon grant predates the class/status
-- columns added later, which is why the view still said "permission denied for
-- table tests" even after it was granted back. Same list as `authenticated`;
-- the paper column (`tests.questions`) stays out for everyone.
--
-- Guarded per column on purpose: a project that has not run
-- 20261020110000 yet has neither the column nor a view that selects it, and an
-- unconditional GRANT would fail that whole paste with
-- `42703 column "standard_class" does not exist`.
DO $$
DECLARE
  col text;
BEGIN
  FOREACH col IN ARRAY ARRAY[
    'standard_class', 'class_level', 'batch_ids', 'status',
    'closes_at', 'max_attempts', 'audience_note'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'tests' AND column_name = col
    ) THEN
      EXECUTE format('GRANT SELECT (%I) ON public.tests TO anon', col);
    END IF;
  END LOOP;
END $$;

GRANT SELECT ON public.tests_readable TO anon;

CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (select auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
  -- The server's own client (see server.ts `/api/tests/:testId/start`). It
  -- carries no end-user identity, and PostgREST derives every signal below from
  -- the key it verified — a browser cannot forge any of them.
  --
  -- All three forms are checked because PostgREST has shipped more than one:
  -- older versions set a `request.jwt.claim.<name>` GUC per claim, newer ones set
  -- only the `request.jwt.claims` JSON, and every version issues `SET LOCAL ROLE
  -- service_role`. Depending on just the first would have looked fixed in a
  -- harness and stayed broken on a current Supabase project.
  is_server boolean :=
    coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
    OR coalesce(current_setting('role', true), '') = 'service_role'
    OR coalesce(
         (nullif(current_setting('request.jwt.claims', true), '')::jsonb) ->> 'role',
         ''
       ) = 'service_role';
BEGIN
  IF (caller_id IS NULL OR caller_id = '') AND NOT is_server THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;

  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  -- Wahi visibility jo policy `test_select_scoped` me hai.
  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Draft: sirf author aur campus staff. Student ko "publish nahi hua" milta hai.
  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;

  -- Closed: attempt band. Staff preview kar sakte hain.
  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  -- Embargo: sirf student par lagta hai, paper banane walon par nahi.
  IF t.scheduled_at IS NOT NULL
     AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
