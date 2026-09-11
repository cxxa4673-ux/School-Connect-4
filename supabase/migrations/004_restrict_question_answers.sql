/*
# School-Connect: Restrict Question Answer Columns (anti-cheating)

## Why
The `questions` table stores the answer key (correct_option_index,
numerical_answer, explanation, formula_used, key_concept). With the earlier
permissive RLS policies, an `anon`/`authenticated` client could `select(*)`
the whole row during a live CBT attempt, letting a student read the answer key
from the Network tab before submitting.

## What this does
- REVOKE the anon/authenticated read on the answer columns that must never reach
  the browser during a test.
- Grant SELECT only on the non-answer columns to anon/authenticated (needed to
  render the question stem + options).
- The full row (incl. answers) is only accessible to the service_role (server),
  which is used by the server-side evaluation endpoint (/api/tests/:id/submit).

## Enable
Run this on your Supabase project. The app's server endpoints then fetch and
evaluate answers server-side; the client only ever sees safe fields.

NOTE: For column-level privileges Postgres uses GRANT/REVOKE on the table plus
column-level privileges. The simplest robust approach for Supabase is a VIEW that
exposes only safe columns and pointing the client at that view; this migration
also demonstrates that pattern.
*/

-- 0. Revoke broad anonymous/authenticated select on the answer-bearing table.
REVOKE SELECT ON questions FROM anon, authenticated;

-- 1. Re-grant SELECT only on the non-answer columns (question stem + options etc.)
GRANT SELECT (id, test_id, subject, chapter, topic, exam_type, year, shift_or_set,
              question_text, question_type, options, difficulty, tags)
      ON questions TO anon, authenticated;

-- 2. Keep INSERT/UPDATE/DELETE on questions for authenticated authors (curation).
GRANT INSERT, UPDATE, DELETE ON questions TO authenticated;

-- 3. Create a safe view that the client uses to list questions during a test.
--    It NEVER exposes answer columns.
--    (DROP first: later migrations 016/019 recreate this view with extra
--     columns, and CREATE OR REPLACE VIEW cannot drop columns on re-run.)
DROP VIEW IF EXISTS public.questions_safe;
CREATE OR REPLACE VIEW public.questions_safe AS
  SELECT id, test_id, subject, chapter, topic, exam_type, year, shift_or_set,
         question_text, question_type, options, difficulty, tags
  FROM public.questions;

-- 4. Allow anon/authenticated to read the safe view.
GRANT SELECT ON public.questions_safe TO anon, authenticated;

-- 5. NOTE: The service_role key (server-side only) still has full row access to
--    `questions`, which the server uses to evaluate submissions. Never expose the
--    service_role key to the browser.
