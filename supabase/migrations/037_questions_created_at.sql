-- ============================================================================
-- 037 — `questions.created_at`: the column the API has always claimed to have
--
-- WHY
-- ---
-- Every other content table (tests, marketplace_items, store_*) carries
-- `created_at`. `questions` never did: the base table (dashboard_setup.sql)
-- stops at `tags`, and migration 010 only added `updated_at` / `created_by`.
--
-- Meanwhile the platform-admin question bank reads it:
--
--   src/server/platformContent.ts
--     db.from('questions').select('…,created_at,…')
--       .order('created_at', { ascending: false })
--
-- `.order()` is applied to EVERY fallback attempt in that route — including the
-- `select('*')` one — so on a correctly-migrated project the whole ladder died
-- with `42703: column questions.created_at does not exist` and the owner's
-- question bank answered `500 Bank load nahi hua`. Adding questions worked;
-- listing them never did. The response body also promises `createdAt` for each
-- row, which was therefore always an empty string.
--
-- WHAT
-- ----
-- Add the column with a `now()` default, backfill existing rows from
-- `updated_at` (010 gave every pre-existing row a value), and index it because
-- the bank list is ordered by it.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS + a NULL-only backfill +
-- CREATE INDEX IF NOT EXISTS. Fully re-runnable, no data loss, no policy change.
-- ============================================================================

ALTER TABLE questions ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

UPDATE questions
   SET created_at = COALESCE(updated_at, now())
 WHERE created_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions(created_at DESC);
