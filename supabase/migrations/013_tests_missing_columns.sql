/*
# School-Connect: add the `tests` columns the app actually writes (A4)

## Why
`src/services/dataService.ts` maps the app's `Test` shape onto the `tests` table,
but four fields the app depends on had no column at all:

  - questions        (the full question array the CBT engine renders)
  - author_id        (ownership: who wrote the test / who may delete it)
  - institution_id   (org scoping in `filterScopedTests`)
  - is_public        (shared vs. institution-private)

Because the columns did not exist, those fields were silently dropped on every
write and came back as `undefined` on every read. Two user-visible breakages:

  1. `CBTTestEngine` crashed on `activeTest.questions.forEach(...)` for any test
     loaded from the backend.
  2. `filterScopedTests` needs `author_id` / `is_public`, so every DB test was
     filtered out and real users saw an empty Test Series.

## What this does
Adds the four columns (idempotent), backfills existing rows so the previously
shared question bank stays visible, and indexes the two scoping columns.

## Apply
Run on your Supabase project after `012_ai_usage_log.sql`.
*/

-- 1. The question payload. Stored as JSONB so the CBT engine gets the exact array
--    it wrote back. Answer columns inside it are still protected for the browser
--    by migration 004's `questions_safe` view / column grants on the `questions`
--    table; the server-side scoring endpoint reads the authoritative key from
--    `questions`, not from this copy.
ALTER TABLE tests ADD COLUMN IF NOT EXISTS questions jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Ownership + scoping.
ALTER TABLE tests ADD COLUMN IF NOT EXISTS author_id text;
ALTER TABLE tests ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE tests ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;

-- 3. Backfill: rows written before this migration were readable by everyone
--    (migration 003 keeps `tests` anon-readable) and had no recorded author, so
--    treat them as public/shared rather than silently hiding them.
UPDATE tests SET is_public = true WHERE author_id IS NULL AND institution_id IS NULL;

-- 4. Scoping lookups (`filterScopedTests` / getScopedQueryFilter).
CREATE INDEX IF NOT EXISTS idx_tests_author_id ON tests(author_id);
CREATE INDEX IF NOT EXISTS idx_tests_institution_id ON tests(institution_id);
