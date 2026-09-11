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
