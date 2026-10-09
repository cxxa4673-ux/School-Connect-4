-- ============================================================================
-- 20261008090000 — Retire the NEET "practice set" bank installed by mistake
-- ============================================================================
--
-- WHY
-- ---
-- The bundled bank `neet-ug-practice` ("NEET UG Practice – NCERT sets": 80
-- School-Connect NCERT-style questions plus 64 neet-cbt sample questions) was
-- installed into `tests` / `questions` as if it were NEET PYQ. Its two papers
-- carried year 2026 and the labels "School-Connect Practice Set 1" and
-- "Community Sample Set", so the PYQ Explorer showed a fake "2026 · 2 papers ·
-- 140 questions" section. The bank has been removed from the repo.
--
-- This migration soft-deletes the rows that install wrote, using the same
-- `deleted_at` convention as migration 009: nothing is hard-deleted, and a
-- later reinstall can revive them. It touches only the retired bank:
--   • the two retired test ids, and
--   • questions in the practice namespace (`neet-sc-*`, `neet-cbt-*`) that are
--     NEET UG rows with no author (bank rows are installed unattributed).
-- Attempts, bookmarks and every other user's content are left alone.
--
-- Idempotent. Safe to re-run.
-- ============================================================================

UPDATE public.tests
   SET deleted_at = now()
 WHERE id IN ('neet-practice-sc-set-1', 'neet-practice-community-sample')
   AND deleted_at IS NULL;

UPDATE public.questions
   SET deleted_at = now()
 WHERE deleted_at IS NULL
   AND exam_type = 'NEET UG'
   AND author_id IS NULL
   AND (
        test_id IN ('neet-practice-sc-set-1', 'neet-practice-community-sample')
     OR id LIKE 'neet-sc-%'
     OR id LIKE 'neet-cbt-%'
   );
