/*
# School-Connect: AI token usage log + per-user daily cap (issue #9)

## Why
The existing per-IP request-count limit doesn't bound actual TOKEN usage. A user
could send very long prompts and inflate the bill while staying under the request
limit. This table records daily token usage per user so the server can enforce a
per-user daily token cap.

## RLS
- INSERT: any authenticated user may log their own usage (actor_id = auth.uid()::text).
- SELECT: only the owner (their own rows) or an institution_admin.
- UPDATE/DELETE: not allowed (append-only usage counters).

## Note
The migration GRANTs are not strictly required if the table already allows
authenticated INSERT via RLS — the app writes with the authenticated user's JWT.
Run after other migrations.
*/

CREATE TABLE IF NOT EXISTS ai_usage_log (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  date text NOT NULL,          -- YYYY-MM-DD (server-side derived)
  tokens_used integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_usage_log ENABLE ROW LEVEL SECURITY;

-- INSERT: own user_id only (no impersonating another user's usage).
DROP POLICY IF EXISTS "ai_usage_insert_own" ON ai_usage_log;
DROP POLICY IF EXISTS "ai_usage_insert_own" ON ai_usage_log;
CREATE POLICY "ai_usage_insert_own" ON ai_usage_log FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid()::text);

-- SELECT: owner or institution_admin.
DROP POLICY IF EXISTS "ai_usage_select_own_or_admin" ON ai_usage_log;
DROP POLICY IF EXISTS "ai_usage_select_own_or_admin" ON ai_usage_log;
CREATE POLICY "ai_usage_select_own_or_admin" ON ai_usage_log FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR (SELECT role FROM profiles WHERE id = auth.uid()::text) = 'institution_admin'
  );

-- Append-only: no UPDATE / DELETE.
DROP POLICY IF EXISTS "ai_usage_no_update" ON ai_usage_log;
DROP POLICY IF EXISTS "ai_usage_no_update" ON ai_usage_log;
CREATE POLICY "ai_usage_no_update" ON ai_usage_log FOR UPDATE
  TO authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "ai_usage_no_delete" ON ai_usage_log;
DROP POLICY IF EXISTS "ai_usage_no_delete" ON ai_usage_log;
CREATE POLICY "ai_usage_no_delete" ON ai_usage_log FOR DELETE
  TO authenticated USING (false);

CREATE INDEX IF NOT EXISTS idx_ai_usage_user_date ON ai_usage_log(user_id, date);
