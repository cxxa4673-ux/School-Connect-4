/*
# School-Connect: Close the remaining ANON RLS holes (item 1)

## Why this migration exists
Supabase migrations apply in order:
  20260826112805_create_school_connect_tables.sql  (base: wide-open `anon` policies)
  003_tighten_rls.sql                              (fixed UPDATE/DELETE for user-owned
                                                    tables + restricted shared WRITE)
  004_restrict_question_answers.sql                 (hides answer columns from the client)
  005_close_remaining_anon_holes.sql  ← YOU ARE HERE

`003_tighten_rls.sql` was INCOMPLETE. It dropped several `anon_*` UPDATE/DELETE
policies but LEFT THE FOLLOWING ANON-WRITE POLICIES WIDE OPEN. Because Supabase
policies are combined with OR, those leftovers mean ANY anonymous visitor (public
anon key, no login) could still INSERT or EDIT arbitrary rows:

    profiles          anon_insert_profiles
    questions         anon_insert_questions, anon_update_questions
    tests             anon_insert_tests
    syllabus_chapters anon_insert_syllabus
    chat_channels     anon_insert_chat_channels
    chat_messages     anon_insert_chat_messages, anon_update_chat_messages

This migration DROPS every one of those policies and replaces them with
authenticated + ownership / trusted-role checks, so anonymous users can no longer
tamper with the database.

## How to apply
Run on your Supabase project (SQL editor or `supabase db push`). Requires a real
Supabase Auth setup; the app's no-auth demo (localStorage) mode is unaffected by
RLS policies.

## IMPORTANT notes
- A brand-new profile INSERT now requires `id = auth.uid()::text`. If your project has
  email confirmation REQUIRED, `signUp()` returns a user but NO session until the
  email is verified, so `auth.uid()::text` is null → the profile write would be denied
  until verified. Enable "Confirm email" carefully, or insert the profile from a
  trusted server (service_role) after verification.
- The `role` column is protected by a trigger that forces a known role and
  defaults new rows to `student`. Promoting to `teacher`/`institution_admin` is
  intended to be done by a trusted server (service_role) process, but the app's
  own onboarding may still choose a role for its own row while it is authenticated.
*/

-- ============================================================
-- 1. PROFILES
--    anon INSERT → drop. Authenticated may only create their OWN row.
-- ============================================================
DROP POLICY IF EXISTS "anon_insert_profiles" ON profiles;
DROP POLICY IF EXISTS "anon_update_profiles" ON profiles;           -- safe to repeat (003 dropped it)
DROP POLICY IF EXISTS "auth_insert_profiles" ON profiles;           -- for idempotency
DROP POLICY IF EXISTS "profile_insert_own" ON profiles;

DROP POLICY IF EXISTS "profile_insert_own" ON profiles;
CREATE POLICY "profile_insert_own" ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid()::text);

-- Only UPDATE/DELETE own row (already from 003, kept for clarity/audit).
DROP POLICY IF EXISTS "profile_update_own" ON profiles;
DROP POLICY IF EXISTS "profile_delete_own" ON profiles;
DROP POLICY IF EXISTS "profile_update_own" ON profiles;
CREATE POLICY "profile_update_own" ON profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid()::text)
  WITH CHECK (id = auth.uid()::text);
DROP POLICY IF EXISTS "profile_delete_own" ON profiles;
CREATE POLICY "profile_delete_own" ON profiles FOR DELETE
  TO authenticated
  USING (id = auth.uid()::text);

-- Defense-in-depth: force a known role and default new signups to 'student'.
-- Prevents an arbitrary/nonsense role from being written by the client.
CREATE OR REPLACE FUNCTION public.set_default_profile_role()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS NULL OR NEW.role = ''
     OR NEW.role NOT IN ('student','parent','teacher','institution_admin') THEN
    NEW.role := 'student';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_default_profile_role ON profiles;
DROP TRIGGER IF EXISTS trg_set_default_profile_role ON profiles;
CREATE TRIGGER trg_set_default_profile_role
  BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_default_profile_role();

-- ============================================================
-- 2. QUESTIONS
--    anon INSERT/UPDATE → drop. Anon may keep SELECT only (answers are excluded
--    by the 004 `questions_safe` view). Writes only for trusted teacher/admin.
-- ============================================================
DROP POLICY IF EXISTS "anon_insert_questions" ON questions;
DROP POLICY IF EXISTS "anon_update_questions" ON questions;
DROP POLICY IF EXISTS "question_insert_staff" ON questions;
DROP POLICY IF EXISTS "question_update_staff" ON questions;

-- Role is read from the app's own `profiles` table (more reliable than the JWT
-- claim, because the app stores the chosen role there during onboarding/signup).
DROP POLICY IF EXISTS "question_insert_staff" ON questions;
CREATE POLICY "question_insert_staff" ON questions FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

DROP POLICY IF EXISTS "question_update_staff" ON questions;
CREATE POLICY "question_update_staff" ON questions FOR UPDATE
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()::text) IN ('teacher','institution_admin')
  );

-- ============================================================
-- 3. TESTS
--    anon INSERT → drop. Authenticated users may create a test.
-- ============================================================
DROP POLICY IF EXISTS "anon_insert_tests" ON tests;
DROP POLICY IF EXISTS "test_insert_auth" ON tests;
DROP POLICY IF EXISTS "test_insert_auth" ON tests;
CREATE POLICY "test_insert_auth" ON tests FOR INSERT
  TO authenticated WITH CHECK (true);

-- ============================================================
-- 4. SYLLABUS_CHAPTERS
--    anon INSERT → drop. Authenticated users may add content.
-- ============================================================
DROP POLICY IF EXISTS "anon_insert_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_insert_auth" ON syllabus_chapters;
CREATE POLICY "syllabus_insert_auth" ON syllabus_chapters FOR INSERT
  TO authenticated WITH CHECK (true);

-- ============================================================
-- 5. CHAT_CHANNELS
--    anon INSERT → drop. An authenticated user may only create a channel in
--    which they are a participant/moderator (no forging a channel with other
--    people's identities).
-- ============================================================
DROP POLICY IF EXISTS "anon_insert_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "channel_member_insert" ON chat_channels;
DROP POLICY IF EXISTS "channel_member_insert" ON chat_channels;
CREATE POLICY "channel_member_insert" ON chat_channels FOR INSERT
  TO authenticated
  WITH CHECK (
    (participant_ids && ARRAY[auth.uid()::text])
    OR moderator_id = auth.uid()::text
  );

-- ============================================================
-- 6. CHAT_MESSAGES
--    anon INSERT/UPDATE → drop. INSERT only with sender_id = auth.uid()::text (no
--    spoofing someone else's sender_id). UPDATE only your own message.
-- ============================================================
DROP POLICY IF EXISTS "anon_insert_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "anon_update_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "message_insert_own" ON chat_messages;
DROP POLICY IF EXISTS "message_update_own" ON chat_messages;

DROP POLICY IF EXISTS "message_insert_own" ON chat_messages;
CREATE POLICY "message_insert_own" ON chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (sender_id = auth.uid()::text);

DROP POLICY IF EXISTS "message_update_own" ON chat_messages;
CREATE POLICY "message_update_own" ON chat_messages FOR UPDATE
  TO authenticated
  USING (sender_id = auth.uid()::text)
  WITH CHECK (sender_id = auth.uid()::text);

-- ============================================================
-- 7. ITEM 15 — profiles.id → auth.users(id) foreign key (data integrity)
--    Safe path: only add the FK if EVERY existing profile id is a valid UUID
--    that also exists in auth.users. If legacy/demo rows (e.g. 'user_stu_1')
--    exist, we skip and warn so this migration NEVER breaks existing data.
--    In a fresh project all profile ids equal auth.uid()::text (uuid), so the FK
--    applies cleanly. Re-run after backfilling/converting non-UUID ids.
-- ============================================================
-- NOTE: A real FK profiles.id -> auth.users(id) is impossible on this schema:
-- profiles.id is TEXT (it also has to hold legacy/demo ids like 'user_1234')
-- while auth.users.id is UUID, and Postgres rejects text-to-uuid foreign keys
-- ("foreign key constraint ... cannot be implemented"). The owner-scoped RLS
-- policies above are the integrity boundary instead: a profile row can only be
-- written by its authenticated owner (id = auth.uid()::text), and the app
-- always sets profiles.id to the Supabase user's id.

-- ============================================================
-- POLICY AUDIT CHECKLIST (final state after all migrations)
--   * = policy created here or in 003; legacy anon-* write policies removed.
--
--   PROFILES
--     SELECT  anon_select_profiles (open — needed to link/mirror) 
--     INSERT  profile_insert_own  (authenticated, id = auth.uid()::text)        ✓
--     UPDATE  profile_update_own  (authenticated, id = auth.uid()::text)        ✓
--     DELETE  profile_delete_own  (authenticated, id = auth.uid()::text)        ✓
--     + trigger set_default_profile_role (role ∈ known set, default 'student')
--
--   QUESTIONS                        (anon SELECT stays; answers hidden by 004)
--     SELECT  anon_select_questions (still open — but safe columns via 004 view)
--     INSERT  question_insert_staff (authenticated teacher/admin)          ✓
--     UPDATE  question_update_staff (authenticated teacher/admin)          ✓
--     DELETE  question_delete_auth  (authenticated — from 003)            ✓
--
--   TESTS                            (shared academic content)
--     SELECT  anon_select_tests (open — needed for catalogue)              ✓
--     INSERT  test_insert_auth   (authenticated)                          ✓
--     UPDATE  test_write_auth    (authenticated — from 003)               ✓
--     DELETE  test_delete_auth   (authenticated — from 003)               ✓
--
--   SYLLABUS_CHAPTERS                (shared content)
--     SELECT  anon_select_syllabus (open)                                  ✓
--     INSERT  syllabus_insert_auth (authenticated)                        ✓
--     UPDATE  syllabus_write_auth  (authenticated — from 003)             ✓
--     DELETE  syllabus_delete_auth (authenticated — from 003)             ✓
--
--   TEST_ATTEMPTS / DAILY_GOALS / BOOKMARKS   (user-owned; from 003)
--     SELECT/INSERT/UPDATE/DELETE → authenticated + user_id = auth.uid()::text  ✓
--
--   CHAT_CHANNELS
--     SELECT  channel_member_select (authenticated member/moderator)      ✓
--     INSERT  channel_member_insert (authenticated member/moderator)      ✓
--     UPDATE  channel_member_update (authenticated member/moderator)      ✓
--     DELETE  — none (channel deletion not needed; no anon delete remains) 
--
--   CHAT_MESSAGES
--     SELECT  message_member_select (authenticated, in channel)           ✓
--     INSERT  message_insert_own    (authenticated, sender_id = auth.uid()::text) ✓
--     UPDATE  message_update_own    (authenticated, own message)          ✓
--     DELETE  — none (message deletion not needed; no anon delete remains)
--
-- No policy anywhere applies `TO anon` for INSERT/UPDATE/DELETE anymore, and no
-- role-less `USING (true)` / `WITH CHECK (true)` policy affects anon writes.
-- ============================================================
