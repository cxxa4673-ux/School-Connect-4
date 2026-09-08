/*
# School-Connect: questions_safe must not run as SECURITY DEFINER

Postgres 15+ views default to security_invoker = false, so they execute with
the view owner's privileges (linter: 0010_security_definer_view). Recreate
the view so it uses the querying user's permissions + RLS.

Safe columns only — answer keys stay off the client.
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
  tags
FROM public.questions;

GRANT SELECT ON public.questions_safe TO anon, authenticated;
