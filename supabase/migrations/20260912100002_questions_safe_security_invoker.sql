/*
# School-Connect: questions_safe must not run as SECURITY DEFINER

Postgres 15+ views default to security_invoker = false, so they execute with
the view owner's privileges (linter: 0010_security_definer_view). Recreate
the view so it uses the querying user's permissions + RLS.

Safe columns only — answer keys stay off the client.

## Renamed 2026-09-12 (was 016_questions_safe_security_invoker.sql)
`016` was already recorded in supabase_migrations by
016_deep_audit_fixes.sql, so keeping this file at version 016 would make the
Supabase migration runner abort with a duplicate-key on schema_migrations_pkey
and nothing after it would ever apply. It now runs LAST in the chain (after
20260908120000), and because 019_questions_safe_deleted_at.sql recreates the
same view, this file carries the FULL column list (019's 13 safe columns +
deleted_at) so it remains the canonical, final definition of questions_safe.
*/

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

-- security_invoker views need a column grant for EVERY column they expose.
GRANT SELECT (deleted_at) ON public.questions TO anon, authenticated;

GRANT SELECT ON public.questions_safe TO anon, authenticated;
