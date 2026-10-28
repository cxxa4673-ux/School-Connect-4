-- ============================================================================
-- 20261028143602 — Fix signed-out public test start (audit round 4)
-- ============================================================================
-- `server.ts` `/api/tests/:id/start` is public by design: it checks public
-- scope and schedule on metadata with the anon client, then calls
-- `test_paper()` with the SERVER-ONLY service-role client.
--
-- Migration `20261020110000_cbt_audience` rewrote `test_paper()` to hard-fail
-- with `not_signed_in` whenever `auth.uid()` is NULL — which is ALWAYS true for
-- a service-role call (no `sub` claim) — and revoked anon SELECT on
-- `tests_readable` (added by migration 045 for signed-out browsing). Together
-- those two changes broke the documented signed-out flow, and
-- `npm run test:embargo-db` had been failing since then.
--
-- Restoring the view grant is safe: `tests` has an anon RLS policy exposing
-- ONLY `is_public AND NOT deleted` rows, and `tests_readable` is
-- `security_invoker = true`, so anon still sees public metadata only — never
-- the `questions` paper column (not in anon's column grants).
--
-- The service-role branch re-applies the same public + schedule + status
-- contract the HTTP route already enforces, in the DB as a second line of
-- defence. Direct anon EXECUTE on `test_paper()` stays revoked.
-- ============================================================================

GRANT SELECT ON public.tests_readable TO anon;

-- `tests_readable` is security_invoker, so the invoking role also needs the
-- columns the view reads. `20261020110000` added seven audience columns to the
-- view but granted them only to `authenticated`; without these, anon's SELECT
-- on the view dies with "permission denied for table tests". RLS still limits
-- anon to `is_public AND NOT deleted` rows, so no private row is exposed.
GRANT SELECT (
  standard_class, class_level, batch_ids, status,
  closes_at, max_attempts, audience_note
) ON public.tests TO anon;

CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (SELECT auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
BEGIN
  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF caller_id IS NULL OR caller_id = '' THEN
    -- Only the server's private service-role client may fetch a paper for a
    -- signed-out visitor. Anon cannot execute this function at all (grants).
    IF jwt_role IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
    END IF;
    IF NOT (coalesce(t.is_public, false) AND t.institution_id IS NULL) THEN
      RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
    END IF;
    IF coalesce(t.status, 'published') <> 'published' THEN
      RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
    END IF;
    IF t.closes_at IS NOT NULL AND t.closes_at < now() THEN
      RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
    END IF;
    IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now() THEN
      RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        USING ERRCODE = '42501';
    END IF;
    IF jsonb_typeof(t.questions) = 'array' AND jsonb_array_length(t.questions) = 0 THEN
      RETURN NULL;
    END IF;
    RETURN coalesce(t.questions, '[]'::jsonb);
  END IF;

  -- Signed-in path: unchanged visibility / lifecycle / embargo rules.
  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;
  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  IF NOT (coalesce(t.is_public, false) OR t.author_id = caller_id
          OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;
  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;
  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;
  IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;
  IF coalesce(t.status, 'published') <> 'draft'
     AND jsonb_typeof(t.questions) = 'array'
     AND jsonb_array_length(t.questions) = 0 AND NOT is_staff THEN
    RETURN NULL;
  END IF;
  RETURN coalesce(t.questions, '[]'::jsonb);
END
$fn$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';
