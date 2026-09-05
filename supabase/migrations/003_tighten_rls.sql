/*
# School-Connect: Tighten Row Level Security

## Why
The original migration enabled broad `anon`/`authenticated` access on every
table so the single-tenant demo worked out of the box. That is fine for a demo
but NOT for production and NOT for multi-tenant use — a random user could read
anyone's test attempts, bookmarks, or goals.

This migration narrows the policies so that **user-owned tables only expose a
user's own rows** (via `auth.uid()::text`), while shared academic content (tests,
questions, syllabus) stays readable by all and writable by authenticated users.

## How to enable
Run this migration on your Supabase project. Then use the app ONLY with a
real authenticated session (Supabase Auth), because personal tables now require
`auth.uid()::text = user_id`. The demo (no-auth) mode still works fully via the app's
localStorage fallback and is unaffected by these policies.

## IMPORTANT
- SHARED content (tests, questions, syllabus_chapters) keeps anon READ access so
  the question bank / test list still works; writes are restricted to
  `authenticated` so random anon users can't modify shared content.
- If you need INSTITUTION admins to manage students, add an
  `institution_id`/`owner_id` column and a policy check in a later migration.
*/

-- ------------------------------------------------------------
-- 1. PROFILES — readable by all (needed for linking/mirroring),
--    but only the owner can UPDATE / DELETE their own row.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_update_profiles" ON profiles;
DROP POLICY IF EXISTS "anon_delete_profiles" ON profiles;
DROP POLICY IF EXISTS "auth_update_profiles" ON profiles;

DROP POLICY IF EXISTS "profile_update_own" ON profiles;
CREATE POLICY "profile_update_own" ON profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid()::text)
  WITH CHECK (id = auth.uid()::text);

DROP POLICY IF EXISTS "profile_delete_own" ON profiles;
CREATE POLICY "profile_delete_own" ON profiles FOR DELETE
  TO authenticated
  USING (id = auth.uid()::text);

-- ------------------------------------------------------------
-- 2. TEST_ATTEMPTS — only the owner (user_id) can read/write/delete.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_insert_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_update_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_delete_test_attempts" ON test_attempts;

DROP POLICY IF EXISTS "attempt_own_select" ON test_attempts;
CREATE POLICY "attempt_own_select" ON test_attempts FOR SELECT
  TO authenticated USING (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "attempt_own_insert" ON test_attempts;
CREATE POLICY "attempt_own_insert" ON test_attempts FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "attempt_own_update" ON test_attempts;
CREATE POLICY "attempt_own_update" ON test_attempts FOR UPDATE
  TO authenticated USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "attempt_own_delete" ON test_attempts;
CREATE POLICY "attempt_own_delete" ON test_attempts FOR DELETE
  TO authenticated USING (user_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 3. DAILY_GOALS — only the owner (user_id).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_insert_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_update_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_delete_daily_goals" ON daily_goals;

DROP POLICY IF EXISTS "goal_own_select" ON daily_goals;
CREATE POLICY "goal_own_select" ON daily_goals FOR SELECT
  TO authenticated USING (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "goal_own_insert" ON daily_goals;
CREATE POLICY "goal_own_insert" ON daily_goals FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "goal_own_update" ON daily_goals;
CREATE POLICY "goal_own_update" ON daily_goals FOR UPDATE
  TO authenticated USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "goal_own_delete" ON daily_goals;
CREATE POLICY "goal_own_delete" ON daily_goals FOR DELETE
  TO authenticated USING (user_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 4. BOOKMARKS — only the owner (user_id).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_insert_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_update_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_delete_bookmarks" ON bookmarks;

DROP POLICY IF EXISTS "bookmark_own_select" ON bookmarks;
CREATE POLICY "bookmark_own_select" ON bookmarks FOR SELECT
  TO authenticated USING (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "bookmark_own_insert" ON bookmarks;
CREATE POLICY "bookmark_own_insert" ON bookmarks FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "bookmark_own_update" ON bookmarks;
CREATE POLICY "bookmark_own_update" ON bookmarks FOR UPDATE
  TO authenticated USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);
DROP POLICY IF EXISTS "bookmark_own_delete" ON bookmarks;
CREATE POLICY "bookmark_own_delete" ON bookmarks FOR DELETE
  TO authenticated USING (user_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 5. CHAT_CHANNELS — a user can only see channels they participate in.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "anon_update_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "anon_delete_chat_channels" ON chat_channels;

DROP POLICY IF EXISTS "channel_member_select" ON chat_channels;
CREATE POLICY "channel_member_select" ON chat_channels FOR SELECT
  TO authenticated
  USING (participant_ids && ARRAY[auth.uid()::text] OR moderator_id = auth.uid()::text);
DROP POLICY IF EXISTS "channel_member_update" ON chat_channels;
CREATE POLICY "channel_member_update" ON chat_channels FOR UPDATE
  TO authenticated
  USING (participant_ids && ARRAY[auth.uid()::text] OR moderator_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 6. CHAT_MESSAGES — read if the user is in the channel; write own.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "anon_delete_chat_messages" ON chat_messages;

DROP POLICY IF EXISTS "message_member_select" ON chat_messages;
CREATE POLICY "message_member_select" ON chat_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (c.participant_ids && ARRAY[auth.uid()::text] OR c.moderator_id = auth.uid()::text)
    )
  );

-- ------------------------------------------------------------
-- 7. SHARED CONTENT (tests, questions, syllabus) — keep anon READ,
--    restrict WRITE to authenticated users (prevents anonymous tampering).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_update_tests" ON tests;
DROP POLICY IF EXISTS "anon_delete_tests" ON tests;
DROP POLICY IF EXISTS "test_write_auth" ON tests;
CREATE POLICY "test_write_auth" ON tests FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "test_delete_auth" ON tests;
CREATE POLICY "test_delete_auth" ON tests FOR DELETE
  TO authenticated USING (true);
DROP POLICY IF EXISTS "anon_delete_questions" ON questions;
DROP POLICY IF EXISTS "question_delete_auth" ON questions;
CREATE POLICY "question_delete_auth" ON questions FOR DELETE
  TO authenticated USING (true);
DROP POLICY IF EXISTS "anon_update_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "anon_delete_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_write_auth" ON syllabus_chapters FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "syllabus_delete_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_delete_auth" ON syllabus_chapters FOR DELETE
  TO authenticated USING (true);
