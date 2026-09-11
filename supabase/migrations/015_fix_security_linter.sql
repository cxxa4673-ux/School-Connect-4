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
