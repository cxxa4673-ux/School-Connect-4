-- ============================================================================
-- 20261028154842 — Empty published bank paper: log-free row guard
-- ============================================================================
-- WHY THIS EXISTS (regression, 2026-10-28 15:46 UTC):
-- Round 4 deleted the whole #2 subsystem (log table + `zz_reject_empty_bank_paper`
-- trigger + `sc_reject_empty_bank_paper`) on the promise that protection would
-- live in code only (`installBank()` preflight + `src/lib/emptyPaper.ts`).
-- That promise needs the fix DEPLOYED. The live site still runs `main`, and
-- 149 published 0-question bank papers were re-upserted within two hours of the
-- guard being dropped (`tests = 149`, `questions = 0`, all `question_count = 0`,
-- `updated_at` 15:46–15:47 UTC). Students can reach such a paper as a 0-question
-- CBT, which is exactly the defect the guard was blocking, so the row-level
-- defence is restored HERE at the only place every writer must pass.
--
-- What is deliberately NOT restored: `empty_paper_rejections`. Nothing is
-- logged, no table is created, no WHO-columns are captured — deleting #2 was an
-- explicit instruction and it stands. The trigger just skips the bad row (like
-- before) and emits a `RAISE WARNING` so the deployer's Postgres log shows it.
--
-- Scope: the four bundled bank namespaces (`jee-eg-`, `neet-pyq-`, `pyq-jee-`,
-- `wbjee-`) — the only writers that ever produced the shells. Drafts are never
-- touched (a teacher may build a paper one question at a time), and an
-- already-empty row stays writable so a legacy shell can be fixed or deleted.
--
-- Revert (if the guard is ever unwanted):
--   DROP TRIGGER IF EXISTS zz_guard_empty_bank_paper ON public.tests;
--   DROP FUNCTION IF EXISTS public.sc_guard_empty_bank_paper();
--
-- Idempotent.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sc_guard_empty_bank_paper()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  -- A teacher may legitimately build a paper one question at a time.
  IF coalesce(NEW.status, 'published') = 'draft' THEN RETURN NEW; END IF;
  -- Only the bundled bank namespaces produced the empty shells.
  IF NOT (NEW.id LIKE 'jee-eg-%' OR NEW.id LIKE 'neet-pyq-%'
          OR NEW.id LIKE 'pyq-jee-%' OR NEW.id LIKE 'wbjee-%') THEN
    RETURN NEW;
  END IF;
  -- Order matters: `sync_test_question_count` is an alphabetically earlier
  -- BEFORE trigger, so `question_count` is already recomputed from the embedded
  -- paper by the time this runs (trigger name `zz_…` sorts last on purpose).
  IF coalesce(NEW.question_count, 0) > 0 THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.questions) IS DISTINCT FROM 'array'
     OR jsonb_array_length(NEW.questions) > 0 THEN
    RETURN NEW;
  END IF;
  -- Already an empty shell (legacy row): keep it writable so it can be fixed
  -- to a draft or deleted instead of being frozen in place.
  IF TG_OP = 'UPDATE'
     AND coalesce(OLD.question_count, 0) = 0
     AND jsonb_typeof(OLD.questions) = 'array'
     AND jsonb_array_length(OLD.questions) = 0 THEN
    RETURN NEW;
  END IF;

  -- No log table, no trace row: the deployer's Postgres log is the only trail.
  RAISE WARNING '[empty-paper] skipped % of empty bank paper % — no questions attached',
    TG_OP, NEW.id;
  -- Skip ONLY this row. A bulk upsert still installs its real papers.
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS zz_guard_empty_bank_paper ON public.tests;
CREATE TRIGGER zz_guard_empty_bank_paper
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sc_guard_empty_bank_paper();

-- Clean any shell that landed while the guard was absent (2026-10-28 15:46).
-- Scoped DELETE of bundled-bank ids only — never a whole-table wipe.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

NOTIFY pgrst, 'reload schema';
