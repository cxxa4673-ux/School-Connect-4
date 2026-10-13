/*
# ============================================================================
# School-Connect DB SETUP — PART 3 of 4   (run parts 1 → 4 in order)
# Sirf ek baar. Success aane par agla part.
# ============================================================================
*/

-- ============================================================
-- FILE: 015_fix_security_linter.sql
-- ============================================================
/*
# School-Connect: Address Supabase database linter security warnings

Fixes:
- function_search_path_mutable on public.set_default_profile_role
- rls_policy_always_true on class_options, exam_options, questions, tests,
  syllabus_chapters, forum_threads, study_friends, study_groups
- public_bucket_allows_listing on avatars / doubt_images (drop broad SELECT)
- authenticated_security_definer_function_executable on toggle_message_reaction
  (keep GRANT to authenticated — callers must be signed-in; search_path already set)

Leaked-password protection is an Auth dashboard setting, not SQL.
*/

-- ------------------------------------------------------------
-- 1. Immutable search_path on the profile-role trigger function
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_default_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS NULL OR NEW.role = ''
     OR NEW.role NOT IN ('student','parent','teacher','institution_admin') THEN
    NEW.role := 'student';
  END IF;
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 2. Shared academic content — writes limited to teacher / institution_admin
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
CREATE POLICY "eo_insert_auth" ON exam_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "eo_update_auth" ON exam_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "eo_delete_auth" ON exam_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
CREATE POLICY "co_insert_auth" ON class_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "co_update_auth" ON class_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "co_delete_auth" ON class_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "question_delete_auth" ON questions;
CREATE POLICY "question_delete_auth" ON questions FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "test_insert_auth" ON tests;
DROP POLICY IF EXISTS "test_write_auth" ON tests;
DROP POLICY IF EXISTS "test_delete_auth" ON tests;
CREATE POLICY "test_insert_auth" ON tests FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "test_write_auth" ON tests FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "test_delete_auth" ON tests FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_delete_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_auth" ON syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "syllabus_write_auth" ON syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "syllabus_delete_auth" ON syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

-- ------------------------------------------------------------
-- 3. Forum — insert/update own row (authenticated only)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "forum_threads_insert_own" ON forum_threads;
DROP POLICY IF EXISTS "forum_threads_update" ON forum_threads;
CREATE POLICY "forum_threads_insert_own" ON forum_threads FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()::text);
CREATE POLICY "forum_threads_update" ON forum_threads FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 4. Friends — only participants can write
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "study_friends_write_either_side" ON study_friends;
DROP POLICY IF EXISTS "study_friends_update_either_side" ON study_friends;
CREATE POLICY "study_friends_write_either_side" ON study_friends FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()::text OR friend_id = auth.uid()::text);
CREATE POLICY "study_friends_update_either_side" ON study_friends FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text OR friend_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 5. Study groups — owner or listed member
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "study_groups_all" ON study_groups;
DROP POLICY IF EXISTS "study_groups_select" ON study_groups;
DROP POLICY IF EXISTS "study_groups_insert" ON study_groups;
DROP POLICY IF EXISTS "study_groups_update" ON study_groups;
DROP POLICY IF EXISTS "study_groups_delete" ON study_groups;
CREATE POLICY "study_groups_select" ON study_groups FOR SELECT
  TO anon, authenticated
  USING (true);
CREATE POLICY "study_groups_insert" ON study_groups FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid()::text);
CREATE POLICY "study_groups_update" ON study_groups FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR member_ids @> jsonb_build_array(auth.uid()::text)
  )
  WITH CHECK (
    user_id = auth.uid()::text
    OR member_ids @> jsonb_build_array(auth.uid()::text)
  );
CREATE POLICY "study_groups_delete" ON study_groups FOR DELETE
  TO authenticated
  USING (user_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 6. Public buckets: public URLs do not need a listing SELECT policy
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "Public avatar read" ON storage.objects;
DROP POLICY IF EXISTS "Public read doubt images" ON storage.objects;

-- ------------------------------------------------------------
-- 7. SECURITY DEFINER RPC remains callable by signed-in users on purpose
--    (channel members toggle reactions). search_path is already pinned.
-- ------------------------------------------------------------
REVOKE ALL ON FUNCTION public.toggle_message_reaction(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.toggle_message_reaction(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.toggle_message_reaction(text, text) TO authenticated;

-- ============================================================
-- FILE: 20260912100002_questions_safe_security_invoker.sql
--      (formerly 016_questions_safe_security_invoker.sql — renamed 2026-09-12;
--       version 016 was already recorded in supabase_migrations by
--       016_deep_audit_fixes.sql, which broke the Supabase migration runner
--       with a duplicate key on schema_migrations_pkey)
-- ============================================================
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
  tags,
  deleted_at
FROM public.questions;

-- security_invoker views need a column grant for EVERY column they expose.
GRANT SELECT (deleted_at) ON public.questions TO anon, authenticated;

GRANT SELECT ON public.questions_safe TO anon, authenticated;

-- ============================================================
-- FILE: 017_database_linter_performance_fixes.sql
-- ============================================================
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
(formerly 016_questions_safe_security_invoker.sql) —
apply those migrations too. This file is safe to run with or without them
(every policy is DROP-IF-EXISTS + re-CREATE).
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
-- 0029/leaked-password: see header. Security findings: migrations 015/016.;

-- ============================================================================
-- ADDED 2026-09-09 — the four most recent security/marking migrations that the
-- original dashboard_setup predated. Appended in dependency order (verified by
-- scripts/pg_check.mjs against PGlite/Postgres). 016_deep_audit_fixes closes the
-- C2/C3/H3/H5/H7/M6/M8/M12/M14/L2 RLS gates; 018_profiles_scoped_select_and_role_gate
-- is the 2026-09-09 HIGH finding #1 fix (scoped profiles SELECT + get_my_profile RPC
-- + INSERT role gate).
-- ============================================================================

-- ============================================================================
-- FILE: 20260912100001_parent_link_and_missing_columns.sql
--      (formerly 015_parent_link_and_missing_columns.sql — renamed 2026-09-12, see 20260912100002 header)
-- ============================================================================
/*
# School-Connect: parent-link columns + missing profile/attempt/question columns (Round 5)

## Why
Several app fields were in `WRITABLE_COLUMNS` but had NO database column, so any
upsert carrying them failed (silently — `upsertCollection` only console.warns):

- `profiles.sent_child_requests` / `profiles.incoming_child_requests`
  (parent↔child link requests never persisted, so linking could never complete)
- `test_attempts.user_school_connect_id`
  (the field `filterScopedAttempts` matches a parent's linked children on —
  without it the Parent Mirror is always empty in Supabase mode)
- `questions.author_id` / `questions.teacher_id`
  (teacher attribution + "Questions Curated" counts)
- Teacher/admin profile fields the app already writes:
  `subject`, `subjects`, `experience`, `department`, `designation`,
  `availability`, `attempt_year`, `relationship`, `notification_prefs`,
  `purchased_items`
- `institution_profile.enrolled_students` / `institution_profile.enrolled_teachers`
  (the real student and verified faculty rosters — previously only counters/bare IDs changed)

All idempotent (`IF NOT EXISTS`). Safe to run multiple times.

## Apply
Supabase Dashboard → SQL Editor → paste → Run.
Until applied, the server's `/api/parent-link/request` and `/api/parent-link/respond`
endpoints answer 503 honestly and the client falls back to clear in-app messaging
(nothing pretends to work).
*/

-- profiles: parent-link request queues
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS sent_child_requests jsonb DEFAULT '[]';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS incoming_child_requests jsonb DEFAULT '[]';

-- profiles: teacher/admin/student fields the client already sends
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subject text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subjects text[] DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS experience text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS department text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS designation text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS availability text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS attempt_year text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS relationship text;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notification_prefs jsonb DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS purchased_items text[] DEFAULT '{}';

-- test_attempts: author SC-ID for parent-mirror matching
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS user_school_connect_id text;

-- questions: teacher attribution
ALTER TABLE questions ADD COLUMN IF NOT EXISTS author_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS teacher_id text;

-- institution_profile: real student + verified faculty rosters
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS enrolled_students jsonb DEFAULT '[]';
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS enrolled_teachers jsonb DEFAULT '[]';


-- ============================================================================
-- FILE: 016_deep_audit_fixes.sql
-- ============================================================================
-- ============================================================
-- 016 — Deep-audit fixes (2026-09-08 problem list C/H/M/L).
--
--   C2  profiles.role is immutable to PostgREST clients (privilege
--       escalation: student -> teacher/admin). Service-role (backend)
--       keeps the ability to manage roles.
--   C3  tests UPDATE/DELETE, questions DELETE, syllabus writes are
--       scoped (were USING(true) for ANY authenticated user).
--   H3  anon SELECT on profiles shrinks to public directory columns
--       (was a world-readable PII dump: email/phone/IDs/requests).
--   H5  parents can read linked children's attempts; org staff can read
--       their institution's attempts (were invisible in Supabase mode).
--   H7  chat message INSERT requires channel membership; sender
--       name/role are stamped from the author's profile (was: any
--       authenticated user could inject + impersonate anywhere).
--   M6  channel participant_ids can only be shrunk by moderators/staff
--       (were: any member could add/remove anyone via UPDATE).
--   M8  tests SELECT is scoped: public + own + own-institution
--       (were: every test incl. drafts readable by everyone incl. anon).
--   M1  questions gain marks / negative_marks so /submit scores from
--       the DB scheme instead of the client-sent one.
--   M12 tests.questions embeds are scrubbed of answer-key fields
--       (were: full keys world-readable inside the public tests rows).
--   M14 audit_logs.actor_role is stamped from profiles on INSERT
--       (was: self-asserted by the writer).
--   L2  exam/class option writes are staff-only (were: any authed user).
--
-- Also adds test_attempts.user_school_connect_id (the app already writes
-- it; inserts failed without the column) + index for H5 matching.
-- ============================================================

-- ------------------------------------------------------------
-- 0. SCHEMA ADDITIONS (M1 scheme columns, H5 match column)
-- ------------------------------------------------------------
ALTER TABLE questions ADD COLUMN IF NOT EXISTS marks numeric NOT NULL DEFAULT 4;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS negative_marks numeric NOT NULL DEFAULT 1;
ALTER TABLE test_attempts ADD COLUMN IF NOT EXISTS user_school_connect_id text;
CREATE INDEX IF NOT EXISTS idx_test_attempts_user_sc_id ON test_attempts(user_school_connect_id);

-- ------------------------------------------------------------
-- C2 — lock profiles.role against client UPDATEs.
-- The app upserts whole profile objects (insert+update share one path),
-- so a column REVOKE would break onboarding inserts; a trigger that
-- restores OLD.role on every non-service-role UPDATE is exact.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lock_profile_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role' THEN
      RETURN NEW;
    END IF;
    NEW.role := OLD.role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_profile_role ON profiles;
CREATE TRIGGER trg_lock_profile_role
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.lock_profile_role();

-- ------------------------------------------------------------
-- C3a — tests UPDATE/DELETE: author or same-institution staff
-- (plus staff on legacy public bank rows that predate authorship).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_write_auth" ON tests;
DROP POLICY IF EXISTS "test_delete_auth" ON tests;

DROP POLICY IF EXISTS "test_update_scoped" ON tests;
CREATE POLICY "test_update_scoped" ON tests FOR UPDATE
  TO authenticated
  USING (
    author_id = auth.uid()::text
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  )
  WITH CHECK (
    author_id = auth.uid()::text
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

DROP POLICY IF EXISTS "test_delete_scoped" ON tests;
CREATE POLICY "test_delete_scoped" ON tests FOR DELETE
  TO authenticated
  USING (
    author_id = auth.uid()::text
    OR (
      (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

-- C3a (insert hardening): a test's author must be its creator.
DROP POLICY IF EXISTS "test_insert_auth" ON tests;
DROP POLICY IF EXISTS "test_insert_own" ON tests;
CREATE POLICY "test_insert_own" ON tests FOR INSERT
  TO authenticated
  WITH CHECK (author_id IS NULL OR author_id = auth.uid()::text);

-- ------------------------------------------------------------
-- C3b — questions DELETE: staff only.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_delete_auth" ON questions;
DROP POLICY IF EXISTS "question_delete_staff" ON questions;
CREATE POLICY "question_delete_staff" ON questions FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

-- ------------------------------------------------------------
-- C3c — syllabus_chapters writes: staff only (students track via
-- student_syllabus_records, a separate owner-scoped table).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_delete_auth" ON syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_insert_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "syllabus_update_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "syllabus_delete_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

-- ------------------------------------------------------------
-- H3 — anon profiles SELECT: public directory columns only.
-- Authenticated users keep full-row SELECT (link/mirror flows need it
-- and H4's accept path is now bound to the child's own session).
-- ------------------------------------------------------------
REVOKE ALL ON profiles FROM anon;
GRANT SELECT (id, school_connect_id, name, role, avatar, standard_class, institution_name)
  ON profiles TO anon;

-- ------------------------------------------------------------
-- H5 — parents read linked children's attempts; org staff read
-- their institution's attempts (owner SELECT from 003 stays).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "attempt_select_parent" ON test_attempts;
CREATE POLICY "attempt_select_parent" ON test_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()::text
        AND p.role = 'parent'
        AND (
          test_attempts.user_school_connect_id = ANY (p.linked_child_ids)
          OR test_attempts.user_id IN (
            SELECT c.id FROM profiles c WHERE c.school_connect_id = ANY (p.linked_child_ids)
          )
        )
    )
  );

DROP POLICY IF EXISTS "attempt_select_staff" ON test_attempts;
CREATE POLICY "attempt_select_staff" ON test_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles me
      WHERE me.id = auth.uid()::text
        AND me.role IN ('teacher', 'institution_admin')
        AND me.institution_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM profiles stu
          WHERE stu.id = test_attempts.user_id
            AND stu.institution_id = me.institution_id
        )
    )
  );

-- ------------------------------------------------------------
-- H7 — message INSERT requires channel membership; sender identity
-- is stamped from the author's profile row (kills impersonation).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "message_insert_own" ON chat_messages;
DROP POLICY IF EXISTS "message_insert_member" ON chat_messages;
CREATE POLICY "message_insert_member" ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (c.participant_ids && ARRAY[auth.uid()::text] OR c.moderator_id = auth.uid()::text)
    )
  );

CREATE OR REPLACE FUNCTION public.stamp_message_sender()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  prof_name text;
  prof_role text;
BEGIN
  SELECT name, role INTO prof_name, prof_role FROM profiles WHERE id = NEW.sender_id;
  IF prof_name IS NOT NULL AND prof_name <> '' THEN
    NEW.sender_name := prof_name;
  END IF;
  IF prof_role IS NOT NULL AND prof_role <> '' THEN
    NEW.sender_role := prof_role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_message_sender ON chat_messages;
CREATE TRIGGER trg_stamp_message_sender
  BEFORE INSERT ON chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.stamp_message_sender();

-- ------------------------------------------------------------
-- M6 — participant_ids: members may add + remove THEMSELVES (leave);
-- removing anyone else needs moderator / staff / service-role.
-- Non-privileged removals are reverted column-wise so last-message
-- updates in the same write still land.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_channel_members()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  caller text := auth.uid()::text;
  caller_role text;
  removed_other boolean;
BEGIN
  IF NEW.participant_ids IS NOT DISTINCT FROM OLD.participant_ids THEN
    RETURN NEW;
  END IF;
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  SELECT role INTO caller_role FROM profiles WHERE id = caller;
  IF caller_role IN ('teacher', 'institution_admin') OR caller = OLD.moderator_id OR caller = OLD.teacher_id THEN
    RETURN NEW;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM unnest(COALESCE(OLD.participant_ids, '{}')) old_id
    WHERE old_id IS DISTINCT FROM caller
      AND NOT (COALESCE(NEW.participant_ids, '{}') @> ARRAY[old_id])
  ) INTO removed_other;
  IF removed_other THEN
    NEW.participant_ids := OLD.participant_ids;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_channel_members ON chat_channels;
CREATE TRIGGER trg_guard_channel_members
  BEFORE UPDATE ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.guard_channel_members();

-- ------------------------------------------------------------
-- M8 — tests SELECT: public + own + own-institution (+ never
-- soft-deleted). Replaces the world-readable USING(true).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_tests" ON tests;
DROP POLICY IF EXISTS "anon_select_tests_public" ON tests;
CREATE POLICY "anon_select_tests_public" ON tests FOR SELECT
  TO anon
  USING (is_public = true AND deleted_at IS NULL);

DROP POLICY IF EXISTS "test_select_scoped" ON tests;
CREATE POLICY "test_select_scoped" ON tests FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      is_public = true
      OR author_id = auth.uid()::text
      OR (
        institution_id IS NOT NULL
        AND institution_id = (SELECT institution_id FROM profiles WHERE id = auth.uid()::text)
      )
    )
  );

-- ------------------------------------------------------------
-- L2 — exam/class option writes: staff only (reads stay open).
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_insert_staff" ON exam_options;
CREATE POLICY "eo_insert_staff" ON exam_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "eo_update_staff" ON exam_options;
CREATE POLICY "eo_update_staff" ON exam_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "eo_delete_staff" ON exam_options;
CREATE POLICY "eo_delete_staff" ON exam_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
DROP POLICY IF EXISTS "co_insert_staff" ON class_options;
CREATE POLICY "co_insert_staff" ON class_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "co_update_staff" ON class_options;
CREATE POLICY "co_update_staff" ON class_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );
DROP POLICY IF EXISTS "co_delete_staff" ON class_options;
CREATE POLICY "co_delete_staff" ON class_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher', 'institution_admin')
  );

-- ------------------------------------------------------------
-- M14 — audit_logs.actor_role comes from profiles, not the writer.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_audit_actor()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  prof_role text;
BEGIN
  SELECT role INTO prof_role FROM profiles WHERE id = NEW.actor_id;
  NEW.actor_role := COALESCE(prof_role, NEW.actor_role, 'student');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_audit_actor ON audit_logs;
CREATE TRIGGER trg_stamp_audit_actor
  BEFORE INSERT ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.stamp_audit_actor();

-- ------------------------------------------------------------
-- M12 — scrub answer-key fields out of existing tests.questions
-- embeds (the app now strips them before every write too).
-- ------------------------------------------------------------
UPDATE tests
SET questions = (
  SELECT COALESCE(
    jsonb_agg(
      q
      - 'correctOptionIndex' - 'correct_option_index'
      - 'numericalAnswer' - 'numerical_answer'
      - 'numericalTolerance' - 'numerical_tolerance'
      - 'explanation'
      - 'formulaUsed' - 'formula_used'
      - 'keyConcept' - 'key_concept'
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(tests.questions) AS q
)
WHERE jsonb_typeof(questions) = 'array' AND questions <> '[]'::jsonb;


-- ============================================================================
-- FILE: 20260912100003_test_marking_scheme.sql
--      (formerly 017_test_marking_scheme.sql — renamed 2026-09-12, see 20260912100002 header)
-- ============================================================================
-- ============================================================
-- 017 — M1: test-level marking scheme columns.
--
-- The app authors the scheme per TEST (marksPerQuestion / negativeMarks on
-- the Test object); /submit now scores from the DB instead of trusting the
-- request, so the scheme needs authoritative columns on `tests`.
-- (Per-question marks / negative_marks from 016 stay for future mixed papers;
-- submit uses the test-level scheme for every question today.)
-- ============================================================

ALTER TABLE tests ADD COLUMN IF NOT EXISTS marks_per_question numeric NOT NULL DEFAULT 4;
ALTER TABLE tests ADD COLUMN IF NOT EXISTS negative_marks numeric NOT NULL DEFAULT 1;


-- ============================================================================
-- FILE: 018_profiles_scoped_select_and_role_gate.sql
-- ============================================================================
-- ============================================================================
-- 018 — Close the authenticated half of the profiles dump + harden the role gate
--
-- Security scan 2026-09-09:
--   HIGH #1  The base migration's `anon_select_profiles` policy was the ONLY
--            SELECT policy on `profiles` and targeted BOTH anon and
--            authenticated with `USING (true)`. Migration 016 only REVOKE'd
--            the anon columns, so `authenticated` still had full-column SELECT
--            on EVERY profile row (email / phone / city / bio / requests …) via
--            Supabase's default privileges. Any signed-in user could dump the
--            whole table with a direct PostgREST call. The client only ever
--            needs other users' directory columns (src/services/dataService.ts
--            findProfileBySchoolConnectId) or its own full row (authService).
--   C2-gap   profiles.role is locked only on UPDATE (016 lock_profile_role).
--            A client could still become institution_admin by INSERTing a fresh
--            row, or DELETEing its own row and re-INSERTing as institution_admin
--            (profile_insert_own + profile_delete_own both allow it), which
--            re-opens the privilege-escalation C2 was meant to close.
--
-- Design:
--   * Row-level: one "directory" SELECT policy (anon + authenticated) with
--     USING(true) — row visibility is wide (directory browsing) but the column
--     GRANTs below are the actual gate.
--   * Column-level: revoke only the table-level SELECT from anon + authenticated
--     and grant back exactly the columns that non-owner flows and RLS/trigger
--     subqueries need:
--        id, name, role, school_connect_id, avatar, standard_class,
--        institution_id, institution_name, linked_child_ids
--     email / phone / city / bio / qualifications / blood_group /
--     sent_child_requests / incoming_child_requests / purchased_items / … stay
--     OUT of every cross-row read.
--     UPDATE / INSERT / DELETE grants on profiles are NOT touched, so the
--     client can keep editing its own row (profile_update_own) exactly as
--     before; only cross-row SELECT is narrowed. The staff-gating policy
--     subqueries that read profiles (role / institution_id / linked_child_ids /
--     school_connect_id / name — see 005/008/012/015/016/017) are all satisfied
--     by this column set, so those policies keep working under authenticated.
--   * Own full-row reads go through get_my_profile() — a SECURITY DEFINER
--     function pinned to id = auth.uid(), so column grants do not limit it but
--     the WHERE clause lets it return only the caller's own row.
--   * Role gate: a non-service-role client may never INSERT a profile whose
--     role is 'institution_admin' (closes the delete+reinsert escalation and
--     the user_metadata-driven insert). UPDATE stays immutable via 016's
--     lock_profile_role trigger; this mirrors that trigger's JWT-role check so
--     the two match exactly (service_role writes the row; clients never do).
--
-- NOTE: institution_admin / teacher / parent / student remain legitimate roles.
-- institution_admin is simply not SELF-assignable from a client request; it is
-- granted by an operator through the service role (dashboard / backend), exactly
-- as UPDATE already required.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Row-level SELECT: replace the over-broad all-rows policy.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_profiles" ON profiles;
DROP POLICY IF EXISTS "profile_select_dir"    ON profiles;
CREATE POLICY "profile_select_dir" ON profiles FOR SELECT
  TO anon, authenticated
  USING (true);

-- ----------------------------------------------------------------------------
-- 2. Column-level lockdown (this is the real gate for cross-row reads).
-- ----------------------------------------------------------------------------
REVOKE SELECT ON profiles FROM anon;
REVOKE SELECT ON profiles FROM authenticated;

GRANT SELECT (
  id, name, role, school_connect_id, avatar,
  standard_class, institution_id, institution_name, linked_child_ids
) ON profiles TO anon, authenticated;

-- service_role bypasses RLS but keep the explicit grant for clarity/parity.
GRANT SELECT ON profiles TO service_role;

-- ----------------------------------------------------------------------------
-- 3. Own full-row read via a SECURITY DEFINER function (returns own row only).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_jsonb(p)
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid())::text
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_profile() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Role gate on INSERT: non-service-role clients cannot mint an
--    institution_admin profile (the escape hatch around the 016 UPDATE lock).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_role_gate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') <> 'service_role'
     AND NEW.role = 'institution_admin' THEN
    RAISE EXCEPTION 'institution_admin is assigned by an operator, not self-served.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_role_gate ON profiles;
CREATE TRIGGER trg_enforce_profile_role_gate
  BEFORE INSERT ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_role_gate();


-- ============================================================================
-- FILE: 019_questions_safe_deleted_at.sql
-- ============================================================================
-- School-Connect: expose `deleted_at` through the questions_safe view
--
-- Migration 009 added soft delete to `questions` and the client hides those
-- rows with `deleted_at IS NULL`. But the client reads the `questions_safe`
-- view (004 + 016), which did not expose that column, so every question fetch
-- failed with "column questions_safe.deleted_at does not exist" (the app's
-- "Sync issue: questions" banner). `deleted_at` is a timestamp — adding it to
-- the view leaks nothing about the answer key, which stays excluded.
-- ============================================================================

-- 1. Soft-delete column (idempotent; migration 009 normally owns this).
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_questions_deleted_at ON public.questions(deleted_at);

-- 2. Column-level read grant, so the security_invoker view can expose it.
GRANT SELECT (deleted_at) ON public.questions TO anon, authenticated;

-- 3. Recreate the safe view with the new column.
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
  tags,
  deleted_at
FROM public.questions;

GRANT SELECT ON public.questions_safe TO anon, authenticated;



-- ============================================================
-- FILE: 020_profile_preferences.sql
-- ============================================================
-- Cross-device user preferences. src/lib/preferences.ts syncs theme /
-- font-size / language / notification and study prefs to `profiles.preferences`.
-- Own-row access needs no new policy: `profile_update_own` (003/017) already
-- restricts UPDATE to id = auth.uid(), and `get_my_profile()` (018) returns the
-- full own row.
-- ============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS preferences jsonb;
