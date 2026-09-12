-- ============================================================
-- 20260912100003 — M1: test-level marking scheme columns.
-- (was 017_test_marking_scheme.sql; renamed 2026-09-12 because version 017
--  is already recorded in supabase_migrations by
--  017_database_linter_performance_fixes.sql — a second file at 017 made the
--  Supabase migration runner abort on schema_migrations_pkey. Changes are
--  additive columns only, so running LAST in the chain is safe.)
--
-- The app authors the scheme per TEST (marksPerQuestion / negativeMarks on
-- the Test object); /submit now scores from the DB instead of trusting the
-- request, so the scheme needs authoritative columns on `tests`.
-- (Per-question marks / negative_marks from 016 stay for future mixed papers;
-- submit uses the test-level scheme for every question today.)
-- ============================================================

ALTER TABLE tests ADD COLUMN IF NOT EXISTS marks_per_question numeric NOT NULL DEFAULT 4;
ALTER TABLE tests ADD COLUMN IF NOT EXISTS negative_marks numeric NOT NULL DEFAULT 1;
