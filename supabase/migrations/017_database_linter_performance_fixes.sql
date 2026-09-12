-- ============================================================================
/*
# School-Connect: Database linter — performance findings (2026-09-08 run)

The 18:29 UTC performance-advisor report flagged:
- 0003_auth_rls_initplan (43 findings): RLS policies call `auth.uid()` directly
  in USING/WITH CHECK, so the JWT is re-read once per row. Wrapping every
  call as `(select auth.uid())` turns it into an uncorrelated subquery that
  the planner hoists into an InitPlan evaluated once per statement.
- 0009_duplicate_index: idx_bookmarks_user duplicates idx_bookmarks_user_id.
- 0001_unindexed_foreign_keys (12 findings): the created_by/updated_by FK
  columns added in 010 have no covering index.

This migration re-creates every policy that references auth.uid() — the 43
flagged ones PLUS the 20 that 015_fix_security_linter.sql introduced (same
bare-call shape, so the next advisor run would flag those too). Semantics are
unchanged in every case: only the planner behaviour differs.

NOT changed here (deliberate):
- 0005_unused_index (23 INFO findings) — project decision: keep the indexes.
  Several back hot/cold paths (e.g. idx_questions_test_id serves the
  questions.test_id ON DELETE CASCADE) and the advisor window has no traffic
  evidence either way for freshly-shipped features.
- 0029 toggle_message_reaction stays SECURITY DEFINER + executable by
  authenticated (015 §7): RLS only lets the message SENDER update a row, but
  any channel participant may toggle reactions. The function validates
  membership and only touches `reactions`; per Supabase docs this is the
  "intentional" case (Option 3) — suppress/dismiss the finding for that
  object in the dashboard if you want a zero-finding view.
- Leaked-password protection (18:15 UTC report) is an Auth dashboard setting
  (Authentication → Security), not SQL.

The 18:15 UTC security findings (0011 search_path, 0024 always-true RLS,
0025 public bucket listing, 0028/0029, view privilege) are fixed by
015_fix_security_linter.sql + 20260912100002_questions_safe_security_invoker.sql
(formerly 016_questions_safe_security_invoker.sql) — apply those migrations
too. This file is safe to run with or without them (every policy is
DROP-IF-EXISTS + re-CREATE).
*/

-- ============================================================
-- 1. RLS policies — wrap auth.uid() in (select ...) [lint 0003]
-- ============================================================

-- ------------------------------------------------------------
-- 1.1 PROFILES — profile_insert_own, profile_update_own, profile_delete_own (3 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "profile_insert_own" ON profiles;
CREATE POLICY "profile_insert_own" ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = (select auth.uid())::text);

DROP POLICY IF EXISTS "profile_update_own" ON profiles;
CREATE POLICY "profile_update_own" ON profiles FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid())::text)
  WITH CHECK (id = (select auth.uid())::text);

DROP POLICY IF EXISTS "profile_delete_own" ON profiles;
CREATE POLICY "profile_delete_own" ON profiles FOR DELETE
  TO authenticated
  USING (id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.2 TEST_ATTEMPTS — attempt_own_select, attempt_own_insert, attempt_own_update, attempt_own_delete (4 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "attempt_own_select" ON test_attempts;
CREATE POLICY "attempt_own_select" ON test_attempts FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "attempt_own_insert" ON test_attempts;
CREATE POLICY "attempt_own_insert" ON test_attempts FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "attempt_own_update" ON test_attempts;
CREATE POLICY "attempt_own_update" ON test_attempts FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "attempt_own_delete" ON test_attempts;
CREATE POLICY "attempt_own_delete" ON test_attempts FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.3 DAILY_GOALS — goal_own_select, goal_own_insert, goal_own_update, goal_own_delete (4 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "goal_own_select" ON daily_goals;
CREATE POLICY "goal_own_select" ON daily_goals FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "goal_own_insert" ON daily_goals;
CREATE POLICY "goal_own_insert" ON daily_goals FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "goal_own_update" ON daily_goals;
CREATE POLICY "goal_own_update" ON daily_goals FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "goal_own_delete" ON daily_goals;
CREATE POLICY "goal_own_delete" ON daily_goals FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.4 BOOKMARKS — bookmark_own_select, bookmark_own_insert, bookmark_own_update, bookmark_own_delete (4 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "bookmark_own_select" ON bookmarks;
CREATE POLICY "bookmark_own_select" ON bookmarks FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "bookmark_own_insert" ON bookmarks;
CREATE POLICY "bookmark_own_insert" ON bookmarks FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "bookmark_own_update" ON bookmarks;
CREATE POLICY "bookmark_own_update" ON bookmarks FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "bookmark_own_delete" ON bookmarks;
CREATE POLICY "bookmark_own_delete" ON bookmarks FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.5 CHAT_CHANNELS — channel_member_select, channel_member_update, channel_member_insert (3 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "channel_member_select" ON chat_channels;
CREATE POLICY "channel_member_select" ON chat_channels FOR SELECT
  TO authenticated
  USING (participant_ids && ARRAY[(select auth.uid())::text] OR moderator_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "channel_member_update" ON chat_channels;
CREATE POLICY "channel_member_update" ON chat_channels FOR UPDATE
  TO authenticated
  USING (participant_ids && ARRAY[(select auth.uid())::text] OR moderator_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "channel_member_insert" ON chat_channels;
CREATE POLICY "channel_member_insert" ON chat_channels FOR INSERT
  TO authenticated
  WITH CHECK ((participant_ids && ARRAY[(select auth.uid())::text]) OR moderator_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.6 CHAT_MESSAGES — message_member_select, message_insert_own, message_update_own (3 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "message_member_select" ON chat_messages;
CREATE POLICY "message_member_select" ON chat_messages FOR SELECT
  TO authenticated
  USING (EXISTS ( SELECT 1 FROM chat_channels c WHERE c.id = chat_messages.channel_id AND (c.participant_ids && ARRAY[(select auth.uid())::text] OR c.moderator_id = (select auth.uid())::text) ));

DROP POLICY IF EXISTS "message_insert_own" ON chat_messages;
CREATE POLICY "message_insert_own" ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (sender_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "message_update_own" ON chat_messages;
CREATE POLICY "message_update_own" ON chat_messages FOR UPDATE
  TO authenticated
  USING (sender_id = (select auth.uid())::text)
  WITH CHECK (sender_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.7 QUESTIONS — question_insert_staff, question_update_staff, question_delete_auth (2 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_insert_staff" ON questions;
CREATE POLICY "question_insert_staff" ON questions FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "question_update_staff" ON questions;
CREATE POLICY "question_update_staff" ON questions FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "question_delete_auth" ON questions;
CREATE POLICY "question_delete_auth" ON questions FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- ------------------------------------------------------------
-- 1.8 MARKETPLACE_ITEMS — mi_insert_own, mi_update_own, mi_delete_own (3 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "mi_insert_own" ON marketplace_items;
CREATE POLICY "mi_insert_own" ON marketplace_items FOR INSERT
  TO authenticated
  WITH CHECK (author_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "mi_update_own" ON marketplace_items;
CREATE POLICY "mi_update_own" ON marketplace_items FOR UPDATE
  TO authenticated
  USING (author_id = (select auth.uid())::text)
  WITH CHECK (author_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "mi_delete_own" ON marketplace_items;
CREATE POLICY "mi_delete_own" ON marketplace_items FOR DELETE
  TO authenticated
  USING (author_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.9 INSTITUTION_PROFILE — ip_select_auth, ip_insert_own, ip_update_own, ip_delete_own (4 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "ip_select_auth" ON institution_profile;
CREATE POLICY "ip_select_auth" ON institution_profile FOR SELECT
  TO authenticated
  USING (id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ip_insert_own" ON institution_profile;
CREATE POLICY "ip_insert_own" ON institution_profile FOR INSERT
  TO authenticated
  WITH CHECK (id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ip_update_own" ON institution_profile;
CREATE POLICY "ip_update_own" ON institution_profile FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid())::text)
  WITH CHECK (id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ip_delete_own" ON institution_profile;
CREATE POLICY "ip_delete_own" ON institution_profile FOR DELETE
  TO authenticated
  USING (id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.10 STUDENT_SYLLABUS_RECORDS — ssr_select_own, ssr_insert_own, ssr_update_own, ssr_delete_own (4 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "ssr_select_own" ON student_syllabus_records;
CREATE POLICY "ssr_select_own" ON student_syllabus_records FOR SELECT
  TO authenticated
  USING (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_insert_own" ON student_syllabus_records;
CREATE POLICY "ssr_insert_own" ON student_syllabus_records FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_update_own" ON student_syllabus_records;
CREATE POLICY "ssr_update_own" ON student_syllabus_records FOR UPDATE
  TO authenticated
  USING (student_id = (select auth.uid())::text)
  WITH CHECK (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_delete_own" ON student_syllabus_records;
CREATE POLICY "ssr_delete_own" ON student_syllabus_records FOR DELETE
  TO authenticated
  USING (student_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.11 AUDIT_LOGS — audit_insert_own, audit_select_admin_or_own (2 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "audit_insert_own" ON audit_logs;
CREATE POLICY "audit_insert_own" ON audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "audit_select_admin_or_own" ON audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON audit_logs FOR SELECT
  TO authenticated
  USING (
    actor_id = (select auth.uid())::text OR (SELECT role FROM profiles WHERE id = (select auth.uid())::text) = 'institution_admin'
  );

-- ------------------------------------------------------------
-- 1.12 AI_USAGE_LOG — ai_usage_insert_own, ai_usage_select_own_or_admin (2 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "ai_usage_insert_own" ON ai_usage_log;
CREATE POLICY "ai_usage_insert_own" ON ai_usage_log FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ai_usage_select_own_or_admin" ON ai_usage_log;
CREATE POLICY "ai_usage_select_own_or_admin" ON ai_usage_log FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())::text OR (SELECT role FROM profiles WHERE id = (select auth.uid())::text) = 'institution_admin'
  );

-- ------------------------------------------------------------
-- 1.13 FLASHCARDS — flashcards_owner (1 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "flashcards_owner" ON flashcards;
CREATE POLICY "flashcards_owner" ON flashcards FOR ALL
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL)
  WITH CHECK (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- ------------------------------------------------------------
-- 1.14 MIND_MAPS — mind_maps_owner (1 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "mind_maps_owner" ON mind_maps;
CREATE POLICY "mind_maps_owner" ON mind_maps FOR ALL
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL)
  WITH CHECK (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- ------------------------------------------------------------
-- 1.15 STUDY_SESSIONS — study_sessions_owner (1 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "study_sessions_owner" ON study_sessions;
CREATE POLICY "study_sessions_owner" ON study_sessions FOR ALL
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL)
  WITH CHECK (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- ------------------------------------------------------------
-- 1.16 STUDY_FRIENDS — study_friends_delete_own, study_friends_write_either_side, study_friends_update_either_side (1 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "study_friends_delete_own" ON study_friends;
CREATE POLICY "study_friends_delete_own" ON study_friends FOR DELETE
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

DROP POLICY IF EXISTS "study_friends_write_either_side" ON study_friends;
CREATE POLICY "study_friends_write_either_side" ON study_friends FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "study_friends_update_either_side" ON study_friends;
CREATE POLICY "study_friends_update_either_side" ON study_friends FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.17 STUDY_GROUPS — study_groups_insert, study_groups_update, study_groups_delete (added by 015 — same lint, rewritten so the next run stays clean)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "study_groups_insert" ON study_groups;
CREATE POLICY "study_groups_insert" ON study_groups FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "study_groups_update" ON study_groups;
CREATE POLICY "study_groups_update" ON study_groups FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text OR member_ids @> jsonb_build_array((select auth.uid())::text))
  WITH CHECK (user_id = (select auth.uid())::text OR member_ids @> jsonb_build_array((select auth.uid())::text));

DROP POLICY IF EXISTS "study_groups_delete" ON study_groups;
CREATE POLICY "study_groups_delete" ON study_groups FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- ------------------------------------------------------------
-- 1.18 FORUM_THREADS — forum_threads_insert_own, forum_threads_update, forum_threads_delete_author (1 flagged in the 2026-09-08 report)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "forum_threads_insert_own" ON forum_threads;
CREATE POLICY "forum_threads_insert_own" ON forum_threads FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "forum_threads_update" ON forum_threads;
CREATE POLICY "forum_threads_update" ON forum_threads FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "forum_threads_delete_author" ON forum_threads;
CREATE POLICY "forum_threads_delete_author" ON forum_threads FOR DELETE
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- ------------------------------------------------------------
-- 1.19 EXAM_OPTIONS — eo_insert_auth, eo_update_auth, eo_delete_auth (added by 015 — same lint, rewritten so the next run stays clean)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
CREATE POLICY "eo_insert_auth" ON exam_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
CREATE POLICY "eo_update_auth" ON exam_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
CREATE POLICY "eo_delete_auth" ON exam_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- ------------------------------------------------------------
-- 1.20 CLASS_OPTIONS — co_insert_auth, co_update_auth, co_delete_auth (added by 015 — same lint, rewritten so the next run stays clean)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
CREATE POLICY "co_insert_auth" ON class_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "co_update_auth" ON class_options;
CREATE POLICY "co_update_auth" ON class_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
CREATE POLICY "co_delete_auth" ON class_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- ------------------------------------------------------------
-- 1.21 TESTS — test_insert_auth, test_write_auth, test_delete_auth (added by 015 — same lint, rewritten so the next run stays clean)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_insert_auth" ON tests;
CREATE POLICY "test_insert_auth" ON tests FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "test_write_auth" ON tests;
CREATE POLICY "test_write_auth" ON tests FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "test_delete_auth" ON tests;
CREATE POLICY "test_delete_auth" ON tests FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- ------------------------------------------------------------
-- 1.22 SYLLABUS_CHAPTERS — syllabus_insert_auth, syllabus_write_auth, syllabus_delete_auth (added by 015 — same lint, rewritten so the next run stays clean)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_auth" ON syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "syllabus_write_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_write_auth" ON syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "syllabus_delete_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_delete_auth" ON syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- ============================================================
-- 2. Duplicate index on bookmarks(user_id) [lint 0009]
-- ============================================================
-- idx_bookmarks_user (011_indexes.sql) and idx_bookmarks_user_id (base
-- migration) are byte-for-byte identical indexes on bookmarks(user_id).
-- Keep idx_bookmarks_user_id; drop the later duplicate.
DROP INDEX IF EXISTS idx_bookmarks_user;

-- ============================================================
-- 3. Covering indexes for created_by/updated_by FKs [lint 0001]
-- ============================================================
-- 010_audit_columns.sql added nullable created_by/updated_by uuid columns
-- referencing auth.users(id) on the six shared-content tables. The advisor
-- reports each FK without a covering index; add them (12 indexes).

CREATE INDEX IF NOT EXISTS idx_tests_created_by ON tests(created_by);
CREATE INDEX IF NOT EXISTS idx_tests_updated_by ON tests(updated_by);

CREATE INDEX IF NOT EXISTS idx_questions_created_by ON questions(created_by);
CREATE INDEX IF NOT EXISTS idx_questions_updated_by ON questions(updated_by);

CREATE INDEX IF NOT EXISTS idx_marketplace_items_created_by ON marketplace_items(created_by);
CREATE INDEX IF NOT EXISTS idx_marketplace_items_updated_by ON marketplace_items(updated_by);

CREATE INDEX IF NOT EXISTS idx_syllabus_chapters_created_by ON syllabus_chapters(created_by);
CREATE INDEX IF NOT EXISTS idx_syllabus_chapters_updated_by ON syllabus_chapters(updated_by);

CREATE INDEX IF NOT EXISTS idx_exam_options_created_by ON exam_options(created_by);
CREATE INDEX IF NOT EXISTS idx_exam_options_updated_by ON exam_options(updated_by);

CREATE INDEX IF NOT EXISTS idx_class_options_created_by ON class_options(created_by);
CREATE INDEX IF NOT EXISTS idx_class_options_updated_by ON class_options(updated_by);

-- ============================================================
-- 4. Intentionally NOT changed (see header)
-- ============================================================
-- 0005 unused_index: no indexes dropped (project decision).
-- 0029/leaked-password: see header. Security findings: migrations 015/016.