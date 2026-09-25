/*
# ============================================================================
# School-Connect DB SETUP — PART 4 of 4   (run parts 1 → 4 in order)
# Sirf ek baar. Success aane par agla part.
# ============================================================================
*/

-- ============================================================
-- FILE: 021_staff_institution_scoping.sql
-- ============================================================
-- Denormalises `institution_id` onto test_attempts, chat_channels and
-- student_syllabus_records so the CLIENT-side staff filters in
-- src/lib/userScope.ts (filterScopedAttempts / filterScopedChannels /
-- filterScopedSyllabusRecords) can match the database rule instead of
-- degrading to "show every non-demo row".
--
-- BUGFIX 2026-09-11: the original backfill joined `profiles m ON m.id =
-- c.moderator_id`, which references the UPDATE target inside a JOIN's ON
-- clause. Postgres rejects that with:
--     invalid reference to FROM-clause entry for table "c"
-- which aborted this whole file (the SQL editor runs it as one transaction),
-- so it never applied anywhere. Rewritten below as a sub-select.
--
-- NOTE: this section used to be MISSING from dashboard_setup.sql entirely,
-- which is why every project built from this script silently shipped without
-- these columns. If you already ran 024_backfill_missing_columns.sql you do
-- not need this — both are idempotent and produce the same result.
-- ============================================================

ALTER TABLE test_attempts
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE chat_channels
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE student_syllabus_records
  ADD COLUMN IF NOT EXISTS institution_id text;

COMMENT ON COLUMN test_attempts.institution_id IS
  'Institution of the attempt''s author, denormalised for client-side staff scoping. NULL = independent student (no school).';
COMMENT ON COLUMN chat_channels.institution_id IS
  'Owning institution of the channel, denormalised for client-side staff scoping. NULL = not a school channel (peer DM / doubt thread).';
COMMENT ON COLUMN student_syllabus_records.institution_id IS
  'Institution of the student, denormalised for client-side staff scoping. NULL = independent student (no school).';

UPDATE test_attempts a
   SET institution_id = p.institution_id
  FROM profiles p
 WHERE p.id = a.user_id
   AND a.institution_id IS DISTINCT FROM p.institution_id;

UPDATE chat_channels c
   SET institution_id = v.institution_id
  FROM (
    SELECT ch.id,
           COALESCE(t.institution_id, m.institution_id) AS institution_id
      FROM chat_channels ch
      LEFT JOIN profiles t ON t.id = ch.teacher_id
      LEFT JOIN profiles m ON m.id = ch.moderator_id
  ) v
 WHERE v.id = c.id
   AND c.institution_id IS DISTINCT FROM v.institution_id;

UPDATE student_syllabus_records s
   SET institution_id = p.institution_id
  FROM profiles p
 WHERE p.id = s.student_id
   AND s.institution_id IS DISTINCT FROM p.institution_id;

CREATE OR REPLACE FUNCTION public.stamp_attempt_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.user_id;
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

-- FIXED by migration 030. This used to read
--     FROM profiles t
--     FULL JOIN profiles m ON m.id = NEW.moderator_id
--    WHERE (NEW.teacher_id IS NOT NULL AND t.id = NEW.teacher_id)
--       OR (NEW.teacher_id IS NULL AND m.id = NEW.moderator_id);
-- Inside plpgsql `NEW.moderator_id` is a PARAMETER, not a column of `profiles t`,
-- so that ON clause named only one relation: the FULL JOIN had no joinable
-- condition at all. The first five executions of a plpgsql statement use a
-- custom plan (nested loop, legal, but it stamped a moderator's channel with a
-- random teacher's school); from the sixth, the generic plan raises
--     ERROR: FULL JOIN is only supported with merge-joinable or hash-joinable
--            join conditions
-- which pinned the "Sync issue: chats" banner and switched chat persistence off.
-- Two primary-key scalar sub-queries express the same rule with no join to plan.
CREATE OR REPLACE FUNCTION public.stamp_channel_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  -- Owning school of a channel: the assigned teacher's, else the moderator's.
  -- NULL is a real answer — a peer DM / doubt thread belongs to no school.
  SELECT COALESCE(
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.teacher_id),
           (SELECT p.institution_id FROM profiles p WHERE p.id = NEW.moderator_id)
         )
    INTO v_inst;
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.stamp_syllabus_institution()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.student_id;
  NEW.institution_id := v_inst;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_attempt_institution ON test_attempts;
CREATE TRIGGER trg_stamp_attempt_institution
  BEFORE INSERT OR UPDATE OF user_id ON test_attempts
  FOR EACH ROW EXECUTE FUNCTION public.stamp_attempt_institution();

DROP TRIGGER IF EXISTS trg_stamp_channel_institution ON chat_channels;
CREATE TRIGGER trg_stamp_channel_institution
  BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.stamp_channel_institution();

DROP TRIGGER IF EXISTS trg_stamp_syllabus_institution ON student_syllabus_records;
CREATE TRIGGER trg_stamp_syllabus_institution
  BEFORE INSERT OR UPDATE OF student_id ON student_syllabus_records
  FOR EACH ROW EXECUTE FUNCTION public.stamp_syllabus_institution();

CREATE INDEX IF NOT EXISTS idx_test_attempts_institution
  ON test_attempts (institution_id)
  WHERE institution_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_chat_channels_institution
  ON chat_channels (institution_id)
  WHERE institution_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_syllabus_records_institution
  ON student_syllabus_records (institution_id)
  WHERE institution_id IS NOT NULL;



-- ============================================================================
-- FILE: 022_clear_security_performance_advisories.sql
-- ============================================================================
-- Advisory snapshot 2026-09-11: Security + Performance dono advisors ke
-- saare findings ka consolidated fix (yani 015/016/017 ke equivalent + 0029
-- ka invoker-conversion + search_path = '' pin). Deep-audit sections ke
-- bare auth.uid() policies ke liye niche EXTRA polish subsection hai.
-- ============================================================================
-- ============================================================================
-- FILE: 022_clear_security_performance_advisories.sql
-- ============================================================================
-- School-Connect: Security Advisor + Performance Advisor — sabhi findings fix
-- (advisory snapshot 2026-09-11)
--
-- Kaise use karein:
--   1. Supabase Dashboard -> SQL Editor -> "New query"
--   2. Is poore file ka content paste karo aur "Run" dabao
--   3. Sab statements green tick ke saath complete honi chahiye
--   4. Advisors page par "Rerun" dabao — dono advisories clean ho jaayengi
--
-- IDEMPOTENT: dobara-run safe hai. Har policy DROP IF EXISTS ke baad hi
-- banti hai, isliye ye script chahe DB ki purani state (pre-015) ho ya
-- aadhi apply hui ho, dono me safe hai.
--
-- Ye file kya-kya fix karti hai:
--
-- SECURITY (lint number ke saath):
--   0011 function_search_path_mutable          -> set_default_profile_role()
--       me search_path = '' pin kiya (Supabase ka recommended fix)
--   0024 rls_policy_always_true (15 policies)  -> class_options, exam_options,
--       questions, tests, syllabus_chapters, forum_threads, study_friends,
--       study_groups ke always-true write policies ab owner/staff check
--       ke saath bane
--   0025 public_bucket_allows_listing          -> avatars + doubt_images
--       buckets ke broad SELECT policies drop
--   0029 authenticated_security_definer_function_executable
--       -> toggle_message_reaction ab SECURITY INVOKER hai. RLS policy +
--       trigger ensure karte hain ki channel ke members sirf `reactions`
--       column update kar sakte hain (sender apna message edit kar sakta hai)
--   auth_leaked_password_protection            -> SQL se nahi, dashboard ka
--       Auth setting hai (niche instructions)
--
-- PERFORMANCE:
--   0003 auth_rls_initplan (43 policies)       -> har flagged policy me
--       auth.uid() ab `(select auth.uid())` wrapped hai (planner ise ek
--       InitPlan me evaluate karta hai, row-per-row nahi)
--   0009 duplicate_index                       -> bookmarks(user_id) ka
--       duplicate index idx_bookmarks_user drop
--
-- Behavior change NONE hai (sirf linter/planner-level fixes) EXCEPT:
--   * shared academic content (tests/questions/syllabus/exam/class options)
--     ki write ab sirf teacher/institution_admin kar sakte hain (pehle koi
--     bhi authenticated user — advisory me yahi security hole tha)
--   * toggle_message_reaction ka privilege model ab invoker + column-guard
--     se enforced hai (pehle SECURITY DEFINER bypass tha)
-- ============================================================================


-- ============================================================================
-- 1. [0011] set_default_profile_role — search_path pin
--    (trigger body sirf NEW.role touch karti hai, koi object reference nahi,
--     isliye empty search_path bilkul safe hai)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_default_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS NULL OR NEW.role = ''
     OR NEW.role NOT IN ('student','parent','teacher','institution_admin') THEN
    NEW.role := 'student';
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. [0024] Always-true write policies -> staff/owner checks
--    Saath hi auth.uid() wrapped hai taaki [0003] me ye policies
--    dobara flag na hon.
-- ============================================================================

-- 2.1 EXAM_OPTIONS — sirf teacher/institution_admin likh sakte hain
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
CREATE POLICY "eo_insert_auth" ON exam_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "eo_update_auth" ON exam_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "eo_delete_auth" ON exam_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- 2.2 CLASS_OPTIONS — sirf teacher/institution_admin likh sakte hain
DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
CREATE POLICY "co_insert_auth" ON class_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "co_update_auth" ON class_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "co_delete_auth" ON class_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- 2.3 QUESTIONS — DELETE sirf staff
DROP POLICY IF EXISTS "question_delete_auth" ON questions;
CREATE POLICY "question_delete_auth" ON questions FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- 2.4 TESTS — write sirf staff
DROP POLICY IF EXISTS "test_insert_auth" ON tests;
DROP POLICY IF EXISTS "test_write_auth" ON tests;
DROP POLICY IF EXISTS "test_delete_auth" ON tests;
CREATE POLICY "test_insert_auth" ON tests FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "test_write_auth" ON tests FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "test_delete_auth" ON tests FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- 2.5 SYLLABUS_CHAPTERS — write sirf staff
DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_delete_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_auth" ON syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "syllabus_write_auth" ON syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );
CREATE POLICY "syllabus_delete_auth" ON syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher','institution_admin')
  );

-- 2.6 FORUM_THREADS — insert/update sirf apni hi row (authenticated)
DROP POLICY IF EXISTS "forum_threads_insert_own" ON forum_threads;
DROP POLICY IF EXISTS "forum_threads_update" ON forum_threads;
CREATE POLICY "forum_threads_insert_own" ON forum_threads FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text);
CREATE POLICY "forum_threads_update" ON forum_threads FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

-- 2.7 STUDY_FRIENDS — write sirf participants
DROP POLICY IF EXISTS "study_friends_write_either_side" ON study_friends;
DROP POLICY IF EXISTS "study_friends_update_either_side" ON study_friends;
CREATE POLICY "study_friends_write_either_side" ON study_friends FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text);
CREATE POLICY "study_friends_update_either_side" ON study_friends FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text);

-- 2.8 STUDY_GROUPS — "ALL" always-true policy ko per-command policies me
--    toda: public read + owner/member write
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
  WITH CHECK (user_id = (select auth.uid())::text);
CREATE POLICY "study_groups_update" ON study_groups FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text OR member_ids @> jsonb_build_array((select auth.uid())::text))
  WITH CHECK (user_id = (select auth.uid())::text OR member_ids @> jsonb_build_array((select auth.uid())::text));
CREATE POLICY "study_groups_delete" ON study_groups FOR DELETE
  TO authenticated
  USING (user_id = (select auth.uid())::text);


-- ============================================================================
-- 3. [0003] Auth RLS InitPlan — baaki sabhi flagged policies me
--    auth.uid() -> (select auth.uid()) wrapper
-- ============================================================================

-- 3.1 PROFILES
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

-- 3.2 TEST_ATTEMPTS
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

-- 3.3 DAILY_GOALS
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

-- 3.4 BOOKMARKS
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

-- 3.5 CHAT_CHANNELS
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

-- 3.6 CHAT_MESSAGES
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

-- 3.7 QUESTIONS (staff write policies — 005 se aayi thi, ab wrapped)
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

-- 3.8 MARKETPLACE_ITEMS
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

-- 3.9 INSTITUTION_PROFILE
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

-- 3.10 STUDENT_SYLLABUS_RECORDS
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

-- 3.11 AUDIT_LOGS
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

-- 3.12 AI_USAGE_LOG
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

-- 3.13 FLASHCARDS
DROP POLICY IF EXISTS "flashcards_owner" ON flashcards;
CREATE POLICY "flashcards_owner" ON flashcards FOR ALL
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL)
  WITH CHECK (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- 3.14 MIND_MAPS
DROP POLICY IF EXISTS "mind_maps_owner" ON mind_maps;
CREATE POLICY "mind_maps_owner" ON mind_maps FOR ALL
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL)
  WITH CHECK (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- 3.15 STUDY_SESSIONS
DROP POLICY IF EXISTS "study_sessions_owner" ON study_sessions;
CREATE POLICY "study_sessions_owner" ON study_sessions FOR ALL
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL)
  WITH CHECK (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- 3.16 STUDY_FRIENDS — delete (own side)
DROP POLICY IF EXISTS "study_friends_delete_own" ON study_friends;
CREATE POLICY "study_friends_delete_own" ON study_friends FOR DELETE
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR friend_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);

-- 3.17 FORUM_THREADS — delete (author)
DROP POLICY IF EXISTS "forum_threads_delete_author" ON forum_threads;
CREATE POLICY "forum_threads_delete_author" ON forum_threads FOR DELETE
  TO anon, authenticated
  USING (user_id = (select auth.uid())::text OR (select auth.uid())::text IS NULL);


-- ============================================================================
-- 4. [0029] toggle_message_reaction — SECURITY DEFINER -> SECURITY INVOKER
--
--    Pehle: authenticated role ek SECURITY DEFINER function call kar sakta
--    tha (linter warning). Ab function INVOKER hai — matlab har query RLS ke
--    under chalti hai — aur neeche diye policy + trigger guarantee karte hain
--    ki channel ke members SIRF `reactions` column change kar sakte hain.
--    (Message bhejne wala apna message edit kar sakta hai, pehle ki tarah.)
--
--    Client call bilkul same rehti hai: supabase.rpc('toggle_message_reaction',
--    { p_message_id, p_emoji }) — koi app-code change ki zaroorat nahi.
-- ============================================================================

-- 4.1 Function — ab SECURITY INVOKER, search_path pinned, refs qualified
CREATE OR REPLACE FUNCTION public.toggle_message_reaction(p_message_id text, p_emoji text)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_channel_id text;
  v_reactions jsonb;
  v_cur jsonb;
  v_user text := auth.uid()::text;
  v_arr text[] := '{}';
  v_has boolean := false;
  e text;
BEGIN
  IF v_user IS NULL OR v_user = '' THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT channel_id INTO v_channel_id FROM public.chat_messages WHERE id = p_message_id;
  IF v_channel_id IS NULL THEN
    RETURN; -- no such message; nothing to do
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.chat_channels c
    WHERE c.id = v_channel_id
      AND (c.participant_ids && ARRAY[v_user] OR c.moderator_id = v_user)
  ) THEN
    RAISE EXCEPTION 'not_channel_participant';
  END IF;

  SELECT COALESCE(reactions, '{}'::jsonb) INTO v_reactions
  FROM public.chat_messages WHERE id = p_message_id;

  v_cur := COALESCE(v_reactions -> p_emoji, '[]'::jsonb);
  FOR e IN SELECT jsonb_array_elements_text(v_cur) LOOP
    v_arr := v_arr || e;
    IF e = v_user THEN v_has := true; END IF;
  END LOOP;

  IF v_has THEN
    v_arr := array_remove(v_arr, v_user);
  ELSE
    v_arr := v_arr || v_user;
  END IF;

  IF array_length(v_arr, 1) > 0 THEN
    v_reactions := jsonb_set(v_reactions, ARRAY[p_emoji], to_jsonb(v_arr));
  ELSE
    v_reactions := v_reactions - p_emoji;
  END IF;

  UPDATE public.chat_messages SET reactions = v_reactions WHERE id = p_message_id;
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_message_reaction(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.toggle_message_reaction(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.toggle_message_reaction(text, text) TO authenticated;

-- 4.2 RLS policy — channel members UPDATE kar sakte hain (reaction toggle ke liye)
DROP POLICY IF EXISTS "message_update_reactions" ON chat_messages;
CREATE POLICY "message_update_reactions" ON chat_messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (c.participant_ids && ARRAY[(select auth.uid())::text] OR c.moderator_id = (select auth.uid())::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (c.participant_ids && ARRAY[(select auth.uid())::text] OR c.moderator_id = (select auth.uid())::text)
    )
  );

-- 4.3 Trigger — non-sender sirf `reactions` badal sakta hai;
--    sender (apna message) aur service_role exempt hain.
CREATE OR REPLACE FUNCTION public.enforce_chat_messages_reactions_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF OLD.sender_id = auth.uid()::text THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - 'reactions') IS DISTINCT FROM (to_jsonb(OLD) - 'reactions') THEN
    RAISE EXCEPTION 'only_reactions_may_be_updated';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chat_messages_reactions_only ON chat_messages;
CREATE TRIGGER trg_chat_messages_reactions_only
  BEFORE UPDATE ON chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_chat_messages_reactions_only();


-- ============================================================================
-- 5. [0025] Public buckets — broad SELECT (listing) policies drop
--
--    Public bucket ka object URL access ke liye SELECT policy ki zaroorat
--    nahi hoti; broad SELECT sirf kisi ko bhi saare files LIST karne deta
--    hai. Uploads/delete server ke through (service_role) hi hote hain,
--    aur service_role RLS bypass karta hai — app par koi asar nahi.
-- ============================================================================
DROP POLICY IF EXISTS "Public avatar read" ON storage.objects;
DROP POLICY IF EXISTS "Public read doubt images" ON storage.objects;


-- ============================================================================
-- 6. [0009] Duplicate index on bookmarks(user_id)
--    idx_bookmarks_user vs idx_bookmarks_user_id — dono identical hain.
--    Purana (idx_bookmarks_user_id) rakha, duplicate drop.
-- ============================================================================
DROP INDEX IF EXISTS idx_bookmarks_user;


-- ============================================================================
-- 7. Leaked Password Protection — SQL nahi, Auth dashboard setting hai
--
--    Supabase Dashboard -> Authentication -> Security (या Settings ->
--    Auth -> Password Strength) me "Leaked password protection"
--    (HaveIBeenPwned check) ko ENABLE karo. Ye advisory ka last item
--    wahi se clear hota hai.
-- ============================================================================


-- ============================================================================
-- 8. Verification (optional) — run karke confirm karo
-- ============================================================================

-- 8.1 Ab koi always-true write policy nahi rehni chahiye (advisory wali tables par):
-- SELECT tablename, policyname, cmd
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND (qual ILIKE 'true' OR with_check ILIKE 'true')
--   AND cmd IN ('INSERT','UPDATE','DELETE','ALL')
-- ORDER BY tablename, policyname;
-- -- Expected: is list me ab class_options / exam_options / forum_threads /
-- -- questions / study_friends / study_groups / syllabus_chapters / tests
-- -- NAHI aani chahiye.

-- 8.2 Functions ke search_path ab pinned hain:
-- SELECT proname, prosecdef, proconfig
-- FROM pg_proc
-- WHERE proname IN ('set_default_profile_role','toggle_message_reaction','enforce_chat_messages_reactions_only');

-- 8.3 bookmarks par sirf ek user_id index hona chahiye:
-- SELECT indexname FROM pg_indexes
-- WHERE tablename = 'bookmarks' AND indexdef ILIKE '%user_id%';



-- ============================================================================
-- FILE: 022_clear_security_performance_advisories.sql  (polish for deep-audit)
-- ============================================================================
-- Oopar wale 022 section ke baad ye EXTRA polish sirf is combined file ke liye
-- hai: deep-audit sections (20260912100001_parent_link, 016_deep_audit_fixes,
-- 021_staff_institution_scoping) ne kuch policies bare `auth.uid()` ke saath
-- banayi thin aur kuch trigger functions bina pinned search_path ke. Wo
-- advisor ke 0003/0011 checks me dobara aa jaate — isliye yahan unhe wrapped
-- (initplan) aur pinned search_path ke saath recreate kiya gaya hai.
-- Semantics bilkul same hain; sirf planner/linter behavior behtar hua hai.
--
-- NOTE (0029, jaan-boojh kar chhoda gaya): get_my_profile SECURITY DEFINER +
-- authenticated-executable hai kyunki column-level GRANTs ke under apni
-- full row padhne ka yahi safe tareeqa hai. Is ek finding ko dashboard me
-- dismiss karna optional hai.
-- ============================================================================

-- ------------------------------------------------------------
-- P1. Deep-audit trigger functions — search_path pin + qualified refs
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lock_profile_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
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

CREATE OR REPLACE FUNCTION public.stamp_message_sender()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  prof_name text;
  prof_role text;
BEGIN
  SELECT name, role INTO prof_name, prof_role FROM public.profiles WHERE id = NEW.sender_id;
  IF prof_name IS NOT NULL AND prof_name <> '' THEN
    NEW.sender_name := prof_name;
  END IF;
  IF prof_role IS NOT NULL AND prof_role <> '' THEN
    NEW.sender_role := prof_role;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_channel_members()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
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
  SELECT role INTO caller_role FROM public.profiles WHERE id = caller;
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

CREATE OR REPLACE FUNCTION public.stamp_audit_actor()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  prof_role text;
BEGIN
  SELECT role INTO prof_role FROM public.profiles WHERE id = NEW.actor_id;
  NEW.actor_role := COALESCE(prof_role, NEW.actor_role, 'student');
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- P2. Deep-audit policies — auth.uid() wrapped in (select ...)
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_update_scoped" ON tests;
CREATE POLICY "test_update_scoped" ON tests FOR UPDATE
  TO authenticated
  USING (
    author_id = (select auth.uid())::text
    OR (
      (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  )
  WITH CHECK (
    author_id = (select auth.uid())::text
    OR (
      (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

DROP POLICY IF EXISTS "test_delete_scoped" ON tests;
CREATE POLICY "test_delete_scoped" ON tests FOR DELETE
  TO authenticated
  USING (
    author_id = (select auth.uid())::text
    OR (
      (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id = (SELECT institution_id FROM profiles WHERE id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

DROP POLICY IF EXISTS "test_insert_own" ON tests;
CREATE POLICY "test_insert_own" ON tests FOR INSERT
  TO authenticated
  WITH CHECK (author_id IS NULL OR author_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "question_delete_staff" ON questions;
CREATE POLICY "question_delete_staff" ON questions FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "syllabus_insert_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "syllabus_update_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "syllabus_delete_staff" ON syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "attempt_select_parent" ON test_attempts;
CREATE POLICY "attempt_select_parent" ON test_attempts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = (select auth.uid())::text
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
      WHERE me.id = (select auth.uid())::text
        AND me.role IN ('teacher', 'institution_admin')
        AND me.institution_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM profiles stu
          WHERE stu.id = test_attempts.user_id
            AND stu.institution_id = me.institution_id
        )
    )
  );

DROP POLICY IF EXISTS "message_insert_member" ON chat_messages;
CREATE POLICY "message_insert_member" ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (c.participant_ids && ARRAY[(select auth.uid())::text] OR c.moderator_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "test_select_scoped" ON tests;
CREATE POLICY "test_select_scoped" ON tests FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      is_public = true
      OR author_id = (select auth.uid())::text
      OR (
        institution_id IS NOT NULL
        AND institution_id = (SELECT institution_id FROM profiles WHERE id = (select auth.uid())::text)
      )
    )
  );

DROP POLICY IF EXISTS "eo_insert_staff" ON exam_options;
CREATE POLICY "eo_insert_staff" ON exam_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "eo_update_staff" ON exam_options;
CREATE POLICY "eo_update_staff" ON exam_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "eo_delete_staff" ON exam_options;
CREATE POLICY "eo_delete_staff" ON exam_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "co_insert_staff" ON class_options;
CREATE POLICY "co_insert_staff" ON class_options FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "co_update_staff" ON class_options;
CREATE POLICY "co_update_staff" ON class_options FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );

DROP POLICY IF EXISTS "co_delete_staff" ON class_options;
CREATE POLICY "co_delete_staff" ON class_options FOR DELETE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
  );



-- ============================================================================
-- FILE: 023_chat_delivery_guard.sql
-- ============================================================================
-- Idempotent re-apply of migration 20260908120000 (chat columns + Realtime
-- publication) plus public.chat_delivery_health(), which GET /api/chat/health
-- and `npm run check:chat` read. Mirrored here so a FRESH project (this file)
-- gets the same state as one that ran every migration in order.
-- ============================================================================
/*
# 023 — Chat delivery guard (idempotent) + a health check you can actually run

Numbered 023 rather than 022 because `022_clear_security_performance_advisories.sql`
already owns that slot on main. It does NOT touch `supabase_realtime`, so this
file's catalog-guarded publication step is still the thing that enables live
delivery on a project where 20260908120000 was never applied.

## Why this file exists
`20260908120000_chat_realtime_and_columns.sql` added the columns the chat client
sends on every write (`chat_messages.sent_at_iso / is_edited / is_deleted`,
`chat_channels.last_read_at`) and put `chat_channels` / `chat_messages` into the
`supabase_realtime` publication. When a project is missing that migration:

  * every chat write used to be rejected for the unknown column (the client now
    survives this — see `parseMissingColumn` in src/services/dataService.ts — but
    it degrades to the older schema), and
  * **live delivery is off**: an open client hears nothing, and the conversation
    only appears via the 5 s / 20 s fallback poll or a reload.

Answering "is it applied?" used to mean clicking through three dashboards. This
migration makes it ONE query.

## Safety
Everything here is `IF NOT EXISTS` / catalog-guarded, so it is safe to paste into
Supabase → SQL Editor as many times as you like, on a fresh project or a live one.
No data is touched, no policy is loosened.
*/

-- ---------------------------------------------------------------------------
-- 1. The columns the client round-trips.
-- ---------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.chat_channels
  ADD COLUMN IF NOT EXISTS last_read_at timestamptz;

ALTER TABLE IF EXISTS public.chat_messages
  ADD COLUMN IF NOT EXISTS sent_at_iso timestamptz,
  ADD COLUMN IF NOT EXISTS is_edited boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------
-- 2. Realtime publication membership.
--
-- Decided FROM THE CATALOG rather than by "run the ALTER and catch the error":
-- the old DO block caught duplicate_object/undefined_object, but Postgres raises
-- `undefined_table` (42P01) for a missing table, which slipped past that handler
-- and aborted the whole script.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_table text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'SKIP publication: supabase_realtime does not exist on this cluster (not a Supabase project?).';
    RETURN;
  END IF;

  FOREACH v_table IN ARRAY ARRAY['chat_channels', 'chat_messages'] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE NOTICE 'SKIP publication for %: table does not exist yet (run 20260826112805_create_school_connect_tables.sql).', v_table;
    ELSIF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      RAISE NOTICE 'ADDED public.% to the supabase_realtime publication.', v_table;
    ELSE
      RAISE NOTICE 'OK: public.% is already published for Realtime.', v_table;
    END IF;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 3. chat_delivery_health() — the one-query answer.
--
-- Returns structural booleans only: no rows, no user data, no secrets. That is
-- what makes it safe to expose to `anon`, and what lets
-- GET /api/chat/health on the app's own server report a verdict.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_delivery_health()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v jsonb;
  fixes text[] := '{}';
BEGIN
  SELECT jsonb_build_object(
    -- tables
    'table_chat_channels',   to_regclass('public.chat_channels')   IS NOT NULL,
    'table_chat_messages',   to_regclass('public.chat_messages')   IS NOT NULL,
    -- columns the client writes on every row
    'col_chat_channels_last_read_at', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_channels') AND a.attname = 'last_read_at' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    'col_chat_messages_sent_at_iso', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_messages') AND a.attname = 'sent_at_iso' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    'col_chat_messages_is_edited', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_messages') AND a.attname = 'is_edited' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    'col_chat_messages_is_deleted', EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = to_regclass('public.chat_messages') AND a.attname = 'is_deleted' AND a.attnum > 0 AND NOT a.attisdropped
    ),
    -- live delivery
    'published_chat_channels', EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_channels'
    ),
    'published_chat_messages', EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
    ),
    -- security that the write path depends on
    'rls_chat_channels', COALESCE((
      SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.chat_channels')
    ), false),
    'rls_chat_messages', COALESCE((
      SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = to_regclass('public.chat_messages')
    ), false),
    'policy_channel_member_insert', EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'chat_channels' AND policyname = 'channel_member_insert'
    ),
    'policy_message_insert', EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'chat_messages' AND policyname IN ('message_insert_member', 'message_insert_own')
    ),
    'fn_toggle_message_reaction', to_regprocedure('public.toggle_message_reaction(text,text)') IS NOT NULL,
    -- a DM is addressed by school_connect_id: without this constraint two
    -- accounts can hold the same ID and `limit 1` picks a stranger.
    'unique_school_connect_id', EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'unique_school_connect_id' AND conrelid = to_regclass('public.profiles')
    )
  ) INTO v;

  IF v->>'table_chat_messages' = 'false' THEN
    fixes := fixes || 'Run supabase/migrations/20260826112805_create_school_connect_tables.sql — the chat tables do not exist.';
  END IF;
  IF v->>'col_chat_messages_sent_at_iso' = 'false'
     OR v->>'col_chat_messages_is_edited' = 'false'
     OR v->>'col_chat_messages_is_deleted' = 'false'
     OR v->>'col_chat_channels_last_read_at' = 'false' THEN
    fixes := fixes || 'Re-run THIS file (023) — the chat columns from migration 20260908120000 are missing, so writes degrade to the old schema.';
  END IF;
  IF v->>'published_chat_messages' = 'false' OR v->>'published_chat_channels' = 'false' THEN
    fixes := fixes || 'Re-run THIS file (023) — the chat tables are not in the supabase_realtime publication, so an open device gets no live updates (the app falls back to polling every 5s).';
  END IF;
  IF v->>'rls_chat_channels' = 'false' OR v->>'rls_chat_messages' = 'false' THEN
    fixes := fixes || 'Row Level Security is OFF on a chat table — every conversation would be readable by every account. Apply supabase/migrations/003_tighten_rls.sql + 017_database_linter_performance_fixes.sql.';
  END IF;
  IF v->>'policy_channel_member_insert' = 'false' THEN
    fixes := fixes || 'chat_channels is missing channel_member_insert (005/017) — a new conversation cannot be created by its sender.';
  END IF;
  IF v->>'fn_toggle_message_reaction' = 'false' THEN
    fixes := fixes || 'toggle_message_reaction() is missing (20260908120000) — reactions across two accounts cannot persist.';
  END IF;
  IF v->>'unique_school_connect_id' = 'false' THEN
    fixes := fixes || 'profiles.school_connect_id has no UNIQUE constraint (007) — two accounts can share an ID, and "connect by ID" can open a chat with a stranger.';
  END IF;

  RETURN jsonb_build_object(
    'ok', (SELECT count(*) = 0 FROM unnest(fixes) AS f),
    'checkedAt', now(),
    'checks', v,
    'fixes', COALESCE((SELECT jsonb_agg(f) FROM unnest(fixes) AS f), '[]'::jsonb)
  );
END $$;

COMMENT ON FUNCTION public.chat_delivery_health() IS
  'Read-only structural check for chat delivery (columns, realtime publication, RLS, ID uniqueness). Returns booleans + fix hints only — never row data.';

-- The app's own GET /api/chat/health calls this with the anon key, and a
-- developer calls it from the SQL editor; neither needs more than EXECUTE.
REVOKE ALL ON FUNCTION public.chat_delivery_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.chat_delivery_health() TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Run it
-- ---------------------------------------------------------------------------
-- select * from chat_delivery_health();               -- pretty-printed json
-- select (chat_delivery_health() ->> 'ok')::bool as chat_delivery_ready;



-- ============================================================================
-- FILE: 024_backfill_missing_columns.sql  (storage bucket portion)
-- ============================================================================
-- Voice notes, images, videos and PDFs go through POST /api/uploads
-- (server.ts), which writes to this bucket with the SERVICE ROLE key and hands
-- the client a time-boxed signed URL. No earlier file created the bucket, so on
-- a project built from this script every attachment failed with
-- "Bucket not found" while the message itself saved fine.
--
-- It stays PRIVATE on purpose: /api/uploads/signed re-issues short-lived URLs,
-- so a permanent public bucket would make every past upload enumerable.
--
-- NOTE: this section used to be MISSING from dashboard_setup.sql entirely —
-- exactly the gap that hid migrations 020 and 021 for weeks. If you already ran
-- 024_backfill_missing_columns.sql you do not need this; it is idempotent.
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('uploads', 'uploads', false)
    ON CONFLICT (id) DO NOTHING;
  ELSE
    RAISE NOTICE 'storage.buckets not present (not a Supabase project?) — skipping bucket creation.';
  END IF;
END $$;



-- ============================================================================
-- FILE: 025_voice_calls.sql
-- ============================================================================
-- Inlined verbatim from supabase/migrations/025_voice_calls.sql so a fresh
-- project is never missing it — the same omission that hid 020 and 021. Keep
-- the two in sync; running both is safe (everything is IF NOT EXISTS).
-- ============================================================================

-- ============================================================================
-- 025 — Voice / video call tables  (OPTIONAL — READ FIRST)
--
-- ⚠️  IMPORTANT: NO APPLICATION CODE READS OR WRITES THESE TABLES YET.
-- ----------------------------------------------------------------------------
-- This migration exists because the schema question was asked ("are the
-- `calls` / VC tables built?"). The honest answer on 2026-09-11 was NO — and
-- the reason matters: there is no calling feature in this codebase at all.
--
-- What exists today in src/components/chat/DoubtChatSystem.tsx:
--   * the 📞 / 🎥 header buttons set local React state (`activeCall`) and show a
--     "Video calls / Audio calls aren't available yet" panel. No network call,
--     no WebRTC, no persistence.
--   * "Voice" in this app means VOICE NOTES — a MediaRecorder blob uploaded to
--     the `uploads` storage bucket and stored as a `chat_messages.attachments`
--     jsonb entry (type: 'audio'). That path needs NO new table; it already
--     works off `chat_messages` + the `uploads` bucket (see migration 024 §6).
--
-- So: DO NOT run this file expecting calls to start working. It is the schema
-- you will need when the WebRTC feature is built. Running it is harmless
-- (additive only, RLS on, nothing else reads it) but it changes no behaviour.
-- If you are not building calls yet, you can delete this file.
--
-- WHY THREE TABLES AND NOT ONE
-- ----------------------------
-- The one-row-per-conversation mistake is already documented as a known
-- limitation for chat (docs/CHAT_DELIVERY_2026-09-11.md §4.1): `unread_count`,
-- `is_online` and `last_message` live on a single shared `chat_channels` row,
-- so two devices fight last-write-wins over the same cosmetic fields. Per-viewer
-- state must have its own rows. The same rule applies to calls — whether *I*
-- accepted a call is not something anyone else should overwrite — so:
--
--   calls            → one row per call session (shared facts: when, how long)
--   call_participants→ one row PER USER per call (per-viewer state)
--   call_signals     → WebRTC offer / answer / ICE candidates (ephemeral)
--
-- CONVENTIONS FOLLOWED (same as the rest of this repo)
--   * `text` primary keys minted by the client (see src/lib/localId.ts)
--   * `timestamptz` for every instant
--   * RLS enabled, `TO authenticated`, membership resolved via `auth.uid()::text`
--   * tables added to the `supabase_realtime` publication so the callee's open
--     client rings WITHOUT polling (this is the same lesson as migration
--     20260908120000: a table outside the publication is invisible live)
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. calls — one row per call session
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS calls (
  id                text PRIMARY KEY,
  -- The conversation this call belongs to; NULL if you ever add standalone
  -- calls that are not tied to a chat thread.
  channel_id        text REFERENCES chat_channels (id) ON DELETE CASCADE,
  -- 'audio' | 'video'
  kind              text NOT NULL DEFAULT 'audio',
  -- 'ringing' | 'active' | 'ended' | 'missed' | 'declined' | 'failed'
  status            text NOT NULL DEFAULT 'ringing',
  caller_id         text NOT NULL,
  -- Denormalised for the history list so it renders without joining profiles.
  caller_name       text DEFAULT '',
  -- Owning school, NULL for peer/independent calls — same semantics as
  -- chat_channels.institution_id, so staff views can scope call history too.
  institution_id    text,
  created_at        timestamptz DEFAULT now(),
  -- First participant to accept; NULL while still ringing.
  answered_at       timestamptz,
  ended_at          timestamptz,
  -- Wall-clock length, filled on end. NULL while in flight.
  duration_seconds  integer,
  -- 'completed' | 'caller_hangup' | 'callee_declined' | 'no_answer' | 'error'
  end_reason        text
);

ALTER TABLE calls ENABLE ROW LEVEL SECURITY;

-- Indexes: the call-history list filters by channel and by school, and the
-- "am I being rung right now?" query filters status + recency.
CREATE INDEX IF NOT EXISTS idx_calls_channel_id  ON calls (channel_id);
CREATE INDEX IF NOT EXISTS idx_calls_caller_id   ON calls (caller_id);
CREATE INDEX IF NOT EXISTS idx_calls_institution ON calls (institution_id)
  WHERE institution_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_calls_status_created ON calls (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls (created_at DESC);

COMMENT ON TABLE calls IS
  'Voice/video call sessions. No application code reads this yet — see the header of migration 025.';


-- ----------------------------------------------------------------------------
-- 2. call_participants — per-user state (the table chat_channels is missing)
-- ----------------------------------------------------------------------------
-- One row per user per call. This is where "did *I* accept, when did *I* join"
-- lives, so two devices never overwrite each other's view of the same call.
CREATE TABLE IF NOT EXISTS call_participants (
  id          text PRIMARY KEY,
  call_id     text NOT NULL REFERENCES calls (id) ON DELETE CASCADE,
  user_id     text NOT NULL,
  user_name   text DEFAULT '',
  user_role   text DEFAULT 'student',
  -- 'caller' | 'callee'
  role        text NOT NULL DEFAULT 'callee',
  -- 'invited' | 'ringing' | 'joined' | 'left' | 'declined' | 'missed'
  state       text NOT NULL DEFAULT 'invited',
  -- Media capability the client negotiated — drives the "mic off / camera off"
  -- indicators without a second source of truth.
  is_muted    boolean NOT NULL DEFAULT false,
  is_video_on boolean NOT NULL DEFAULT false,
  joined_at   timestamptz,
  left_at     timestamptz,
  created_at  timestamptz DEFAULT now(),
  -- One row per user per call: a duplicate would let a client create two
  -- conflicting states for the same person.
  CONSTRAINT call_participants_unique UNIQUE (call_id, user_id)
);

ALTER TABLE call_participants ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_call_participants_call  ON call_participants (call_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_user  ON call_participants (user_id);
-- "Ring the phone for everyone this user has an unanswered invite on."
CREATE INDEX IF NOT EXISTS idx_call_participants_inbox
  ON call_participants (user_id, state)
  WHERE state IN ('invited', 'ringing');

COMMENT ON TABLE call_participants IS
  'Per-user call state. Separate from `calls` on purpose: shared-row per-viewer state causes last-write-wins races (see docs/CHAT_DELIVERY_2026-09-11.md §4.1).';


-- ----------------------------------------------------------------------------
-- 3. call_signals — WebRTC offer / answer / ICE relay
-- ----------------------------------------------------------------------------
-- Peers cannot dial each other directly; they exchange SDP and ICE candidates
-- through the server. Rows are short-lived — delete them once the call ends.
CREATE TABLE IF NOT EXISTS call_signals (
  id            text PRIMARY KEY,
  call_id       text NOT NULL REFERENCES calls (id) ON DELETE CASCADE,
  from_user_id  text NOT NULL,
  -- NULL = broadcast to every other participant in the call.
  to_user_id    text,
  -- 'offer' | 'answer' | 'ice-candidate' | 'hangup' | 'renegotiate'
  kind          text NOT NULL,
  payload       jsonb NOT NULL DEFAULT '{}',
  created_at    timestamptz DEFAULT now()
);

ALTER TABLE call_signals ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_call_signals_call ON call_signals (call_id, created_at);
-- The callee polls/subscribes: "signals addressed to me, in order".
CREATE INDEX IF NOT EXISTS idx_call_signals_inbox
  ON call_signals (to_user_id, created_at)
  WHERE to_user_id IS NOT NULL;

COMMENT ON TABLE call_signals IS
  'WebRTC signalling relay (SDP offer/answer + ICE candidates). Ephemeral — clean up after a call ends.';


-- ============================================================================
-- ROW LEVEL SECURITY
--
-- Rule in one line: you can only ever touch a call YOU are part of.
-- Membership is resolved through `call_participants`, EXCEPT for the INSERT
-- that creates a call and its first participants — at that moment no
-- participant row exists yet, so the caller is taken from `caller_id` and the
-- participant rows from `user_id`.
--
-- Every policy is scoped `TO authenticated`; `anon` gets nothing.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- calls
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_member_select" ON calls;
CREATE POLICY "call_member_select" ON calls FOR SELECT
  TO authenticated
  USING (
    caller_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = auth.uid()::text
    )
  );

-- Anyone authenticated may start a call, but only as themselves.
DROP POLICY IF EXISTS "call_insert_as_caller" ON calls;
CREATE POLICY "call_insert_as_caller" ON calls FOR INSERT
  TO authenticated
  WITH CHECK (caller_id = auth.uid()::text);

-- Only participants may change a call (accepting, ending, renaming).
-- WITH CHECK mirrors USING so a participant cannot hand the call to someone else.
DROP POLICY IF EXISTS "call_member_update" ON calls;
CREATE POLICY "call_member_update" ON calls FOR UPDATE
  TO authenticated
  USING (
    caller_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = auth.uid()::text
    )
  )
  WITH CHECK (
    caller_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = auth.uid()::text
    )
  );

-- Deliberately NO DELETE policy: `call_signals` and `call_participants` cascade
-- from this row, and a client that can delete a call can silently erase another
-- participant's history. Expire old calls from a scheduled job instead.

-- ----------------------------------------------------------------------------
-- call_participants
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_participant_select" ON call_participants;
CREATE POLICY "call_participant_select" ON call_participants FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = call_participants.call_id
         AND p.user_id = auth.uid()::text
    )
  );

-- Add yourself to a call, or add a peer to a call you are already in.
-- The caller seeding the first rows is covered by the first branch.
DROP POLICY IF EXISTS "call_participant_insert" ON call_participants;
CREATE POLICY "call_participant_insert" ON call_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM calls c
       WHERE c.id = call_participants.call_id
         AND c.caller_id = auth.uid()::text
    )
  );

-- You may only ever edit YOUR OWN participant row — mute, video, join/leave,
-- decline. This is the whole point of splitting this out of `calls`: my state
-- is mine, and no peer's write can clobber it.
DROP POLICY IF EXISTS "call_participant_update_own" ON call_participants;
CREATE POLICY "call_participant_update_own" ON call_participants FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- call_signals
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_signal_select" ON call_signals;
CREATE POLICY "call_signal_select" ON call_signals FOR SELECT
  TO authenticated
  USING (
    -- signals I sent…
    from_user_id = auth.uid()::text
    -- …signals addressed to me…
    OR to_user_id = auth.uid()::text
    -- …or broadcast signals inside a call I belong to.
    OR (
      to_user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM call_participants p
         WHERE p.call_id = call_signals.call_id
           AND p.user_id = auth.uid()::text
      )
    )
  );

-- Only send signals as yourself, and only inside a call you belong to.
DROP POLICY IF EXISTS "call_signal_insert" ON call_signals;
CREATE POLICY "call_signal_insert" ON call_signals FOR INSERT
  TO authenticated
  WITH CHECK (
    from_user_id = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM call_participants p
       WHERE p.call_id = call_signals.call_id
         AND p.user_id = auth.uid()::text
    )
  );

-- Signals are immutable: a renegotiation is a new row, never an edit of an old
-- one. No UPDATE / DELETE policy is defined on purpose.


-- ============================================================================
-- Realtime
--
-- This is the single most important block in this file. Without it the callee's
-- open client never hears the ring — they only discover the call on the next
-- poll or reload, which reads as "calls are broken". Same root cause as
-- migration 20260908120000 fixed for chat_messages.
--
-- Guarded so the file can run on a project where the publication (or the
-- tables) does not exist yet without aborting.
-- ============================================================================
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['calls', 'call_participants', 'call_signals'] LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    EXCEPTION
      WHEN duplicate_object THEN NULL;  -- already published
      WHEN undefined_object THEN NULL;  -- publication missing (non-Supabase Postgres)
      WHEN undefined_table   THEN NULL;  -- table missing
    END;
  END LOOP;
END $$;


-- ============================================================================
-- Housekeeping — call_signals is unbounded and its rows are worthless after a
-- call ends. Run this from a cron / pg_cron job (e.g. hourly):
--
--   DELETE FROM call_signals
--    WHERE created_at < now() - interval '24 hours';
--
--   DELETE FROM calls
--    WHERE ended_at IS NOT NULL
--      AND ended_at < now() - interval '90 days';   -- cascades participants + signals
--
-- Until that job exists, `call_signals` grows forever. It is cheap per row, but
-- it is not free and it is all post-call garbage.
-- ============================================================================



-- ============================================================================
-- FILE: 027_profiles_write_grants.sql
-- ============================================================================
-- ============================================================================
-- 027 — Let a signed-in client WRITE its own `profiles` row again, without
--       re-opening the column lockdown migration 018 put in place
--
-- THE SYMPTOM (production console, 2026-09-12)
-- --------------------------------------------
--     ⚠️ Sync issue: profiles — permission denied for table profiles
--     [dataService] Upsert to profiles rejected: permission denied for table profiles
--     [prefs] Failed to sync from server: Object
--
--     …repeated on every profile save and on every boot. Profile edits stayed in
--     localStorage only, cross-device preferences never synced, and — because the
--     very first write of a brand-new account is an upsert too — a signed-up user
--     could end up with NO `profiles` row at all while the UI looked fine.
--
-- THE CAUSE (verified against a real PostgreSQL 18, see docs/…PERMISSION_DENIED)
-- ----------------------------------------------------------------------------
-- Migration 018 hardened `profiles` against a full-table dump:
--
--     REVOKE SELECT ON profiles FROM anon;
--     REVOKE SELECT ON profiles FROM authenticated;
--     GRANT SELECT (id, name, role, school_connect_id, avatar, standard_class,
--                   institution_id, institution_name, linked_child_ids)
--       ON profiles TO anon, authenticated;
--
-- An upsert READS every column it writes: `ON CONFLICT (id) DO UPDATE SET
-- email = excluded.email` is a SELECT on `email`, so Postgres wants SELECT
-- privilege on it and refuses the whole statement for the first column the role
-- may not read. Measured on PostgreSQL 18 against exactly the grants above:
--
--     INSERT … ON CONFLICT (id) DO UPDATE SET name = excluded.name        → OK
--     INSERT … ON CONFLICT (id) DO UPDATE SET name = …, email = excl.email → 42501
--     INSERT INTO profiles (id, name, email, phone, preferences) …        → OK
--     UPDATE profiles SET email = …, preferences = … WHERE id = …         → OK
--     SELECT email FROM profiles                                          → 42501
--
-- A profile payload always carries `email` (and usually phone / city / bio /
-- preferences / purchased_items …), none of them in the granted set, so
-- `supabase-js`'s `.upsert(…, { onConflict: 'id' })` could never succeed — it died
-- with `42501 permission denied for table profiles` even though INSERT and UPDATE
-- were both granted and every RLS policy was satisfied. Migration 004 left
-- `questions` in the same shape for the same reason (the answer key), which is why
-- a teacher's question-bank edits failed identically.
--
-- The `[prefs]` line is the read side of the same lockdown: `select('preferences')`
-- asks for a column that is not in the granted set. What did NOT fail is the tell
-- — `update({ preferences })` and `update({ name })` need no SELECT and send no
-- RETURNING, and they both went through.
--
-- THE FIX
-- -------
-- The client no longer sends `ON CONFLICT` to these two tables. It writes
-- "UPDATE … WHERE id = …, and INSERT when nothing matched" — statements that need
-- only INSERT / UPDATE, never SELECT. See `UPSERT_BLOCKED_TABLES` +
-- `writeRowWithoutUpsert()` in src/services/dataService.ts, and
-- `readServerPreferences()` in src/lib/preferences.ts (own-row reads go through
-- `get_my_profile()`, which 018 already added).
--
-- ⚠️  DO NOT "fix" the banner with
--        GRANT SELECT ON profiles TO authenticated;
--    It makes an old cached bundle work again, and it also hands every signed-in
--    user everybody's email, phone, city, bio and child-link requests through a
--    one-line PostgREST call — the exact HIGH finding 018 closed. Narrowing the
--    SELECT *policy* to `id = auth.uid()` is not a workaround either:
--    `attempt_select_parent`, `attempt_select_staff` and the friends/directory
--    lookups all read OTHER people's `profiles` rows from inside their own USING
--    clauses, so an own-row-only policy would silently break parent linking and
--    every teacher's view of their own school's attempts.
--
-- WHAT THIS FILE DOES
-- -------------------
--   1. Re-asserts the INSERT / UPDATE / DELETE grants the new client path needs
--      (idempotent; repairs a project where someone ran a blanket REVOKE).
--   2. Re-asserts `get_my_profile()` (018), which the preferences sync now reads
--      through.
--   3. Prints the effective privilege state as NOTICEs, so the next person who
--      sees a sync banner can tell a missing grant from a missing migration in
--      one look — and counts auth users left without a profile row by this bug.
--
-- Safe to run more than once, and safe on a project that is missing one of the
-- tables (it reports and skips instead of aborting). Additive only: no policy is
-- dropped, no column is widened, no grant is taken away.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Own full-row read (re-asserted from migration 018). SECURITY DEFINER, so
--    the column grants do not limit it — but the WHERE clause pins it to the
--    caller's own row, so it can never return anybody else's.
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
-- 2. Write grants the client path needs (table-level, all columns) + a report of
--    the resulting privilege state.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_table        text;
  v_locked       boolean;
  v_writable     boolean;
  v_orphans      integer := 0;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['profiles', 'questions'] LOOP
    IF to_regclass('public.' || v_table) IS NULL THEN
      RAISE NOTICE '%: table does not exist — skipped. Apply the base migration first.', v_table;
      CONTINUE;
    END IF;

    EXECUTE format(
      'GRANT INSERT, UPDATE, DELETE ON public.%I TO authenticated', v_table);

    EXECUTE format(
      'SELECT has_table_privilege(''authenticated'', ''public.%I'', ''SELECT'')', v_table)
      INTO v_locked;
    EXECUTE format(
      'SELECT has_table_privilege(''authenticated'', ''public.%I'', ''INSERT'')
         AND has_table_privilege(''authenticated'', ''public.%I'', ''UPDATE'')',
      v_table, v_table)
      INTO v_writable;

    IF v_locked THEN
      RAISE NOTICE
        '%: authenticated HAS unrestricted SELECT, so .upsert() would work — but that is wider '
        'than migration % intends (profiles: everybody''s private columns; questions: the answer '
        'key during a live test). Re-run 018 / 004+016 if this project should be locked down.',
        v_table, CASE v_table WHEN 'profiles' THEN '018' ELSE '004' END;
    ELSE
      RAISE NOTICE
        '%: SELECT is narrowed to specific columns for authenticated (the lockdown is in place). '
        'Clients must NOT use .upsert() on it — ON CONFLICT DO UPDATE reads every column it writes, '
        'so the first ungranted one in the payload is a 42501. src/services/dataService.ts writes '
        'it with UPDATE-then-INSERT instead, which needs no SELECT at all.',
        v_table;
    END IF;

    IF NOT v_writable THEN
      RAISE WARNING
        '%: authenticated STILL has no INSERT/UPDATE after the GRANT above — writes cannot work. '
        'Check that the role exists and that this migration ran as the table owner.', v_table;
    END IF;
  END LOOP;

  -- Cross-device settings live in profiles.preferences (migration 020).
  IF to_regclass('public.profiles') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'preferences'
  ) THEN
    RAISE NOTICE
      'profiles.preferences is missing — apply 020_profile_preferences.sql or cross-device '
      'theme/font/language settings will stay device-local.';
  END IF;

  -- Accounts whose FIRST profile write was rejected by the ON CONFLICT rule had
  -- no row created at all. They self-heal on their next sign-in (the client
  -- inserts the row), but it is worth knowing how many there are — and an
  -- institution_admin among them needs an operator, because migration 018's
  -- trg_enforce_profile_role_gate refuses to let a client mint that role.
  BEGIN
    SELECT count(*) INTO v_orphans
      FROM auth.users u
     WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id::text);
    IF v_orphans > 0 THEN
      RAISE NOTICE
        'profiles: % auth user(s) have no profiles row (their first write was rejected). They are '
        'recreated on next sign-in. List them with: SELECT u.id, u.email, '
        'u.raw_user_meta_data->>''role'' AS role FROM auth.users u WHERE NOT EXISTS '
        '(SELECT 1 FROM public.profiles p WHERE p.id = u.id::text);',
        v_orphans;
    END IF;
  EXCEPTION
    WHEN insufficient_privilege OR undefined_table OR undefined_column THEN
      RAISE NOTICE
        'profiles: could not read auth.users to count accounts with no profile row '
        '(needs a role that can read the auth schema).';
  END;

  RAISE NOTICE 'profiles/questions write path checked.';
END;
$$;


-- ============================================================================
-- FILE: 20260919090000_chat_membership_lockdown.sql
-- ============================================================================
-- A sender id alone is not permission to inject into a guessed channel id.
-- Keep message creation/author edits behind the same explicit
-- participant-or-moderator boundary used for transcript reads.
DROP POLICY IF EXISTS "message_insert_own" ON public.chat_messages;
DROP POLICY IF EXISTS "message_insert_member" ON public.chat_messages;
CREATE POLICY "message_insert_member" ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.participant_ids && ARRAY[(select auth.uid())::text]
          OR c.moderator_id = (select auth.uid())::text
        )
    )
  );

DROP POLICY IF EXISTS "message_update_own" ON public.chat_messages;
CREATE POLICY "message_update_own" ON public.chat_messages
  FOR UPDATE TO authenticated
  USING (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.participant_ids && ARRAY[(select auth.uid())::text]
          OR c.moderator_id = (select auth.uid())::text
        )
    )
  )
  WITH CHECK (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.participant_ids && ARRAY[(select auth.uid())::text]
          OR c.moderator_id = (select auth.uid())::text
        )
    )
  );


-- 20260919100000: atomic study-group membership and lookup indexes.
-- Joining cannot be an upsert: INSERT is owner-only and UPDATE requires
-- existing membership. Atomically add only the caller; never trust a supplied
-- roster, owner id, name or role. Also update an already-created group chat.
CREATE OR REPLACE FUNCTION public.join_study_group(p_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  caller text := auth.uid()::text;
  g public.study_groups%ROWTYPE;
  member jsonb;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in to join a group'; END IF;
  SELECT * INTO g FROM public.study_groups
    WHERE upper(join_code) = upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No group with that code'; END IF;
  SELECT jsonb_build_object('id', id, 'name', name, 'avatar', avatar, 'role', role)
    INTO member FROM public.profiles WHERE id = caller;
  IF member IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF NOT g.member_ids @> jsonb_build_array(caller) THEN
    UPDATE public.study_groups SET
      member_ids = member_ids || jsonb_build_array(caller),
      members = members || jsonb_build_array(member)
      WHERE id = g.id RETURNING * INTO g;
  END IF;
  UPDATE public.chat_channels SET participant_ids = array_append(participant_ids, caller)
    WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id)
      -- channel_id is editable data, not authority to join an arbitrary chat.
      AND type = 'class_group' AND class_id = g.id AND moderator_id = g.user_id
      AND NOT (coalesce(participant_ids, ARRAY[]::text[]) @> ARRAY[caller]);
  RETURN to_jsonb(g);
END;
$$;
REVOKE ALL ON FUNCTION public.join_study_group(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_study_group(text) TO authenticated;

-- History and percentile queries filter on these fields.
CREATE INDEX IF NOT EXISTS idx_test_attempts_test_score ON public.test_attempts(test_id, score);
CREATE INDEX IF NOT EXISTS idx_profiles_directory_role_name ON public.profiles(role, name);


-- ============================================================
-- FILE: 031_tighten_staff_write_scoping.sql
-- ============================================================
-- ============================================================================
-- 031 — tests / questions write scoping (S-1): drop the role-only UPDATE/
--         DELETE policies 022 re-created on top of 016's scoped ones, and
--         recreate them author-or-institution scoped. See
--         supabase/migrations/031_tighten_staff_write_scoping.sql for the full
--         rationale. Idempotent: safe to re-run after a partial application.
-- ============================================================================

-- ------------------------------------------------------------
-- tests — one UPDATE + one DELETE policy, both scoped.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_write_auth"     ON public.tests;
DROP POLICY IF EXISTS "test_delete_auth"    ON public.tests;
DROP POLICY IF EXISTS "test_update_scoped"  ON public.tests;
DROP POLICY IF EXISTS "test_delete_scoped"  ON public.tests;

CREATE POLICY "test_update_scoped" ON public.tests FOR UPDATE
  TO authenticated
  USING (
    author_id = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id =
          (SELECT p2.institution_id FROM public.profiles p2
            WHERE p2.id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  )
  WITH CHECK (
    author_id = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id =
          (SELECT p2.institution_id FROM public.profiles p2
            WHERE p2.id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

CREATE POLICY "test_delete_scoped" ON public.tests FOR DELETE
  TO authenticated
  USING (
    author_id = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND (
        (institution_id IS NOT NULL AND institution_id =
          (SELECT p2.institution_id FROM public.profiles p2
            WHERE p2.id = (select auth.uid())::text))
        OR (is_public = true AND author_id IS NULL)
      )
    )
  );

-- ------------------------------------------------------------
-- questions — author (current author_id, legacy teacher_id) or staff whose
-- institution owns the parent test. Role-only UPDATE/DELETE policies die here.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_update_staff" ON public.questions;
DROP POLICY IF EXISTS "question_delete_auth" ON public.questions;
DROP POLICY IF EXISTS "question_delete_staff" ON public.questions;

CREATE POLICY "question_update_scoped" ON public.questions FOR UPDATE
  TO authenticated
  USING (
    COALESCE(author_id, teacher_id) = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND test_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND t.institution_id IS NOT NULL
          AND t.institution_id =
            (SELECT p2.institution_id FROM public.profiles p2
              WHERE p2.id = (select auth.uid())::text)
      )
    )
  )
  WITH CHECK (
    COALESCE(author_id, teacher_id) = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND test_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND t.institution_id IS NOT NULL
          AND t.institution_id =
            (SELECT p2.institution_id FROM public.profiles p2
              WHERE p2.id = (select auth.uid())::text)
      )
    )
  );

CREATE POLICY "question_delete_scoped" ON public.questions FOR DELETE
  TO authenticated
  USING (
    COALESCE(author_id, teacher_id) = (select auth.uid())::text
    OR (
      (SELECT p.role FROM public.profiles p
        WHERE p.id = (select auth.uid())::text) IN ('teacher', 'institution_admin')
      AND test_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.tests t
        WHERE t.id = questions.test_id
          AND t.institution_id IS NOT NULL
          AND t.institution_id =
            (SELECT p2.institution_id FROM public.profiles p2
              WHERE p2.id = (select auth.uid())::text)
      )
    )
  );

-- Soft-delete is an UPDATE on questions/tests — the scoped UPDATE policy above
-- covers it, so `deleteQuestion()` (which flips deleted_at via the base table
-- when the view path is unavailable) keeps working for the rightful owner.



-- --------------------------------------------------------------------------
-- Verification (run by hand in the SQL editor after applying):
--
--   SELECT policyname, tablename, cmd FROM pg_policies
--    WHERE tablename IN ('tests','questions') AND cmd <> 'SELECT'
--    ORDER BY tablename, cmd;
--
-- Expect EXACTLY: questions: question_insert_staff (INSERT),
-- question_update_scoped, question_delete_scoped; tests: test_insert_auth +
-- test_insert_own (INSERT), test_update_scoped, test_delete_scoped. No
-- role-only UPDATE/DELETE rows left anywhere.
-- --------------------------------------------------------------------------

-- ============================================================================
-- FILE: 20260920090000_preparation_records.sql
-- ============================================================================
-- Account-owned preparation state. Collections use tombstones inside data so
-- a late/offline client cannot resurrect a deleted collection on hydration.
CREATE TABLE IF NOT EXISTS public.preparation_records (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('practice','stages','collection','template','reading','goal')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS preparation_records_owner_kind ON public.preparation_records(user_id, kind);
ALTER TABLE public.preparation_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.preparation_records FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.preparation_records TO authenticated;
DROP POLICY IF EXISTS preparation_owner ON public.preparation_records;
CREATE POLICY preparation_owner ON public.preparation_records FOR ALL TO authenticated
  USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);

ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS series_title text;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;

-- ============================================================================
-- FILE: 20260920100000_preparation_sync_guard.sql
-- ============================================================================
-- Idempotent, owner-scoped conflict guard. Does not reset users or seed content.
-- A stale offline tab must not overwrite a newer collection tombstone or page.
CREATE OR REPLACE FUNCTION public.guard_preparation_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.kind IS DISTINCT FROM OLD.kind THEN
    RAISE EXCEPTION 'Preparation owner and kind cannot change' USING ERRCODE = '23514';
  END IF;
  -- Preserve the first checked answer per question/day, including cross-device retries.
  IF OLD.kind = 'practice' OR OLD.updated_at >= NEW.updated_at THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_preparation_update() FROM PUBLIC;
DROP TRIGGER IF EXISTS preparation_update_guard ON public.preparation_records;
CREATE TRIGGER preparation_update_guard BEFORE UPDATE ON public.preparation_records
  FOR EACH ROW EXECUTE FUNCTION public.guard_preparation_update();
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20260920120000_auth_users_role_column.sql
-- ============================================================================
-- ============================================================================
-- 20260920120000 — Show the account role in the Supabase dashboard Users list
--
-- The dashboard's Authentication > Users table renders `auth.users`, which has
-- no role of its own — the app's role lives in public.profiles.role (chosen at
-- signup, sent as user metadata). This migration adds `role` directly to
-- auth.users so it appears in the dashboard's "All columns" dropdown, and
-- keeps it in sync with profiles so the two never diverge.
--
-- Sync paths (deliberately narrow — mirrors the 016/018 security model):
--   1. Sign-up: the app sends `role` in user metadata (options.data.role).
--      A BEFORE INSERT trigger on auth.users copies it to the new row.
--      'institution_admin' is NEVER self-served at sign-up (018 role gate) —
--      unknown values fall back to 'student'.
--   2. Operator change: profiles.role is locked against clients (016
--      lock_profile_role / 018 role gate), so the ONLY way it changes is a
--      service-role write (dashboard SQL / backend). An AFTER trigger on
--      profiles mirrors those changes back to auth.users.
--   3. Backfill: existing auth users get their role from profiles (one-off).
--
-- NOT mirrored on auth.users UPDATE: clients may edit their own user metadata
-- via the auth API (updateUser). Mirroring metadata->role there would let a
-- client self-promote, re-opening exactly the escalation 016/018 close.
-- To change an existing user's role, update profiles.role with the service
-- role:  UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. The column (idempotent: constraint added separately so a partially
--    applied earlier run still converges).
-- ----------------------------------------------------------------------------
ALTER TABLE auth.users
  ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student';

ALTER TABLE auth.users DROP CONSTRAINT IF EXISTS auth_users_role_valid;
ALTER TABLE auth.users ADD CONSTRAINT auth_users_role_valid
  CHECK (role IN ('student','parent','teacher','institution_admin'));

COMMENT ON COLUMN auth.users.role IS
  'Account role, mirrored from public.profiles.role for the dashboard Users '
  'list. Keep in sync via the trg_user_role_from_metadata / '
  'trg_sync_user_role_from_profile triggers — operators change roles on '
  'public.profiles (service role), not here.';

-- ----------------------------------------------------------------------------
-- 2. Sign-up: stamp role from user metadata.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_user_role_from_metadata()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  v_role := NEW.raw_user_meta_data->>'role';
  IF v_role IN ('student','parent','teacher') THEN
    NEW.role := v_role;
  ELSE
    -- Missing / unknown metadata, or 'institution_admin' — the latter is
    -- granted by an operator via profiles (018 role gate), never self-served.
    NEW.role := 'student';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_role_from_metadata() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_user_role_from_metadata() FROM anon;
REVOKE ALL ON FUNCTION public.set_user_role_from_metadata() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.set_user_role_from_metadata() TO service_role;

DROP TRIGGER IF EXISTS trg_user_role_from_metadata ON auth.users;
CREATE TRIGGER trg_user_role_from_metadata
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.set_user_role_from_metadata();

-- ----------------------------------------------------------------------------
-- 3. Operator role changes on profiles mirror back to auth.users.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_user_role_from_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role IN ('student','parent','teacher','institution_admin') THEN
    UPDATE auth.users
       SET role = NEW.role
     WHERE id::text = NEW.id
       AND role IS DISTINCT FROM NEW.role;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_user_role_from_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_user_role_from_profile() FROM anon;
REVOKE ALL ON FUNCTION public.sync_user_role_from_profile() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.sync_user_role_from_profile() TO service_role;

DROP TRIGGER IF EXISTS trg_sync_user_role_from_profile ON public.profiles;
CREATE TRIGGER trg_sync_user_role_from_profile
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_user_role_from_profile();

-- ----------------------------------------------------------------------------
-- 4. One-off backfill for accounts that predate the column.
--    (Local demo profile ids like 'user_stu_1' never match a uuid — the
--    join is a no-op for them.)
-- ----------------------------------------------------------------------------
UPDATE auth.users u
   SET role = p.role
  FROM public.profiles p
 WHERE u.id::text = p.id
   AND p.role IN ('student','parent','teacher','institution_admin')
   AND u.role IS DISTINCT FROM p.role;

-- ----------------------------------------------------------------------------
-- 5. Privilege hygiene: the dashboard edit path is service-role only; the
--    client roles must not be able to touch auth.users at all. (No-op on a
--    stock project, where they already hold none of these — kept so a
--    mis-GRANTed setup can never grant a client self-promotion.)
-- ----------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON auth.users FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- Verification (run by hand in the SQL editor after applying):
--
--   SELECT email, role FROM auth.users ORDER BY created_at;
--   SELECT u.email, u.role, p.role
--     FROM auth.users u JOIN public.profiles p ON p.id = u.id::text
--    WHERE u.role IS DISTINCT FROM p.role;   -- expect: 0 rows
--
-- Dashboard: Authentication > Users > "All columns" dropdown -> tick "role".
-- --------------------------------------------------------------------------

-- ============================================================================
-- FILE: 20260923090000_preparation_kinds_session_reset_note.sql
-- ============================================================================
-- PYQ chapter flow (ExamGoal-parity): practice-session resume, progress
-- resets and per-question notes persist as preparation_records rows.
-- The original CHECK listed six kinds; extend it with three more.
ALTER TABLE public.preparation_records
  DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','stages','collection','template','reading','goal','session','reset','note'));

-- ============================================================================
-- BOOK STORE (2026-09-24) — koi bhi teacher/admin apni book bech sake
-- ============================================================================
-- Design: paisa hamesha integer "paise" me (₹299 = 29900). Order → entitlement
-- (student ko access) → review (sirf kharidne wala rating de sakta hai) →
-- payout (seller ki earning, platform commission ke baad).
--
-- Gateway abhi manual/offline hai (UPI/cash par seller panel se "Payment
-- received" mark). Jab Razorpay/Stripe add hoga to sirf `gateway`/
-- `gateway_order_id`/`gateway_payment_id` bharne honge — table same rahegi.
-- ============================================================================

CREATE TABLE IF NOT EXISTS store_orders (
  id text PRIMARY KEY,
  item_id text NOT NULL,
  item_title text DEFAULT '',
  buyer_id text NOT NULL,
  buyer_name text DEFAULT '',
  seller_id text NOT NULL,
  amount_paise integer NOT NULL DEFAULT 0,
  currency text DEFAULT 'INR',
  status text NOT NULL DEFAULT 'pending',
  gateway text DEFAULT 'manual',
  gateway_order_id text,
  gateway_payment_id text,
  platform_fee_paise integer NOT NULL DEFAULT 0,
  seller_earning_paise integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Purane projects par bhi columns add ho jayein (idempotent).
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS item_title text DEFAULT '';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS buyer_name text DEFAULT '';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS currency text DEFAULT 'INR';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS gateway text DEFAULT 'manual';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS gateway_order_id text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS gateway_payment_id text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS platform_fee_paise integer DEFAULT 0;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS seller_earning_paise integer DEFAULT 0;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS store_orders_buyer_idx ON store_orders (buyer_id);
CREATE INDEX IF NOT EXISTS store_orders_seller_idx ON store_orders (seller_id);
CREATE INDEX IF NOT EXISTS store_orders_item_idx ON store_orders (item_id);

CREATE TABLE IF NOT EXISTS store_reviews (
  id text PRIMARY KEY,
  item_id text NOT NULL,
  order_id text NOT NULL,
  user_id text NOT NULL,
  user_name text DEFAULT '',
  rating integer NOT NULL DEFAULT 5,
  text text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE store_reviews ADD COLUMN IF NOT EXISTS user_name text DEFAULT '';
ALTER TABLE store_reviews ADD COLUMN IF NOT EXISTS text text;

CREATE INDEX IF NOT EXISTS store_reviews_item_idx ON store_reviews (item_id);

CREATE TABLE IF NOT EXISTS store_payouts (
  id text PRIMARY KEY,
  seller_id text NOT NULL,
  amount_paise integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  period_from timestamptz,
  period_to timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS store_payouts_seller_idx ON store_payouts (seller_id);

ALTER TABLE store_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_payouts ENABLE ROW LEVEL SECURITY;

-- Price text se "free hai ya nahi" — sirf isi faisle ke liye (₹299 -> 299,
-- 'Free'/'' -> 0). Rupaye-paise ka poora hisaab app me integer paise me hota
-- hai; ye function sirf itna batata hai ki item free hai ya paid.
CREATE OR REPLACE FUNCTION sc_price_paise(p text) RETURNS integer
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p IS NULL THEN 0
    WHEN lower(btrim(p)) IN ('', 'free', '0', '₹0', 'rs 0', 'rs.0') THEN 0
    ELSE COALESCE(
      NULLIF(regexp_replace(p, '[^0-9]', '', 'g'), '')::bigint,
      0
    )::integer
  END;
$$;

-- Orders: sirf apne (buyer) ya apni bikri (seller) dikhte hain.
DROP POLICY IF EXISTS "so_select_own" ON store_orders;
CREATE POLICY "so_select_own" ON store_orders FOR SELECT
  TO authenticated USING (buyer_id = auth.uid()::text OR seller_id = auth.uid()::text);

-- SECURITY (2026-09-25): buyer join kar sakta hai, par **paid khud nahi bana
-- sakta**. Pehle insert me sirf buyer_id check hota tha aur update me buyer ko
-- chhoot thi — matlab student browser console se apna order 'paid' kar leta aur
-- usko bina paise ke book mil jati (+ seller ki kamai jhoothi ban jati).
-- Ab: client sirf 'pending'/'created' order bana sakta hai; 'paid' sirf tab
-- jab item waqai free ho (price 0/Free). Baaki 'paid' sirf server (service
-- role) se ya seller ke offline settle se aata hai.
DROP POLICY IF EXISTS "so_insert_buyer" ON store_orders;
CREATE POLICY "so_insert_buyer" ON store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()::text
    AND (
      status IN ('pending', 'created')
      OR (
        status = 'paid'
        AND amount_paise = 0
        AND COALESCE(
          (SELECT sc_price_paise(m.price) FROM marketplace_items m WHERE m.id = item_id),
          0
        ) = 0
      )
    )
  );

-- Status update sirf bechne wale ka haq hai (offline/UPI settle, ya cancel).
-- Buyer ki taraf ka 'paid' server route se hota hai: gateway verify
-- (/api/payments/razorpay/verify) ya seller ka mark-paid — dono service role
-- se likhte hain, isliye buyer ko UPDATE ki zarurat hi nahi.
DROP POLICY IF EXISTS "so_update_parties" ON store_orders;
DROP POLICY IF EXISTS "so_update_seller" ON store_orders;
CREATE POLICY "so_update_seller" ON store_orders FOR UPDATE
  TO authenticated USING (seller_id = auth.uid()::text)
  WITH CHECK (seller_id = auth.uid()::text);

-- Reviews: sab padh sakte hain (store par rating dikhti hai), par likhne ke
-- liye us item ka **paid order** hona chahiye — warna koi bhi kisi bhi book par
-- jhoothi 1-star/5-star barsa sakta tha (fake rating + review bombing).
DROP POLICY IF EXISTS "sr_select_all" ON store_reviews;
CREATE POLICY "sr_select_all" ON store_reviews FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "sr_insert_own" ON store_reviews;
CREATE POLICY "sr_insert_own" ON store_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM store_orders o
      WHERE o.item_id = store_reviews.item_id
        AND o.buyer_id = auth.uid()::text
        AND o.status = 'paid'
    )
  );

-- Item par average rating + kitni ratings — ye aggregate server par banta hai
-- (neeche trigger), client se nahi likha jata. Isse koi author apni hi rating
-- badha kar nahi dikha sakta.
CREATE OR REPLACE FUNCTION sc_sync_item_rating() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target text := COALESCE(NEW.item_id, OLD.item_id);
BEGIN
  UPDATE marketplace_items m
     SET rating = COALESCE(
           (SELECT ROUND(AVG(r.rating)::numeric, 2) FROM store_reviews r WHERE r.item_id = target),
           0
         ),
         total_ratings = (SELECT COUNT(*)::integer FROM store_reviews r WHERE r.item_id = target)
   WHERE m.id = target;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_store_reviews_sync ON store_reviews;
CREATE TRIGGER trg_store_reviews_sync
  AFTER INSERT OR UPDATE OR DELETE ON store_reviews
  FOR EACH ROW EXECUTE FUNCTION sc_sync_item_rating();

-- ---------------------------------------------------------------------------
-- PAID/SCHOOL CONTENT (2026-09-25) — file ka asli URL yahan rehta hai.
--
-- Pehle paid book ka PDF link `marketplace_items.url` me tha, aur wo row har
-- signed-in user ko dikhti hai (store catalog) — matlab bina kharide bhi link
-- mil jata tha. Ab paid material ka URL is table me hai, aur RLS sirf unhe
-- deta hai jinhone kharida, ya jinka wo material hai, ya us school ka ho.
-- FREE items ka URL listing me hi rehta hai (use chhupane ka koi matlab nahi).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS store_content (
  item_id text PRIMARY KEY,
  url text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE store_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sc_select_entitled" ON store_content;
CREATE POLICY "sc_select_entitled" ON store_content FOR SELECT
  TO authenticated USING (
    -- Kharidne wala (paise de chuka)
    EXISTS (
      SELECT 1 FROM store_orders o
      WHERE o.item_id = store_content.item_id
        AND o.buyer_id = auth.uid()::text
        AND o.status = 'paid'
    )
    -- Ya material jiska hai (author / seller)
    OR EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
    -- Ya us school ka (school-scoped material)
    OR EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND m.audience = 'school'
        AND m.school_id IS NOT NULL
        AND m.school_id = (SELECT p.institution_id FROM profiles p WHERE p.id = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "sc_insert_author" ON store_content;
CREATE POLICY "sc_insert_author" ON store_content FOR INSERT
  TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "sc_update_author" ON store_content;
CREATE POLICY "sc_update_author" ON store_content FOR UPDATE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  ) WITH CHECK (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "sc_delete_author" ON store_content;
CREATE POLICY "sc_delete_author" ON store_content FOR DELETE
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = auth.uid()::text OR m.seller_id = auth.uid()::text)
    )
  );

-- Payouts: seller apna record dekh sakta hai; banata admin/payout process hai.
DROP POLICY IF EXISTS "sp_select_own" ON store_payouts;
CREATE POLICY "sp_select_own" ON store_payouts FOR SELECT
  TO authenticated USING (seller_id = auth.uid()::text);

-- Claim sirf apni asli kamai tak: paid orders ki earning minus jo pending
-- claims ho chuki hain. Pehle koi bhi seller manmaani rakam claim kar sakta tha
-- (chahe ek bhi book na biki ho).
DROP POLICY IF EXISTS "sp_insert_own" ON store_payouts;
CREATE POLICY "sp_insert_own" ON store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()::text
    AND amount_paise > 0
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM store_orders o
          WHERE o.seller_id = auth.uid()::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = auth.uid()::text AND p.status = 'pending'),
        0
      ),
      0
    )
  );
