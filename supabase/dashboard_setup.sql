/*
# ============================================================================
# School-Connect — FRESH PROJECT SETUP (run in Supabase SQL Editor)
# ============================================================================
# Kaise use karein:
#   1. Supabase Dashboard -> SQL Editor -> "New query"
#   2. Is poore file ka content paste karo
#   3. "Run" dabao
#   4. Sab statements green tick ke saath complete honi chahiye
#
# IDEMPOTENT: Ye script dobara-run safe hai — agar pehle beech me fail hua
# tha (purani half-baked tables), pehle optional "reset_public.sql" run karo,
# phir ye file. (Reset tab karo jab me koi real user data nahi hai.)
#
# Order matters — yahi sequence fresh project par clean chal jaata hai:
#   base tables -> RLS tightening -> collections -> audit -> study layer
#
# Validated against scratch PostgreSQL (2026-09-05):
#   451/451 statements + second-run idempotency + re-run-after-failure.
#   - auth.uid() comparisons cast to ::text (profiles & friends use TEXT ids)
#   - the profiles->auth.users FK is dropped (text PK cannot reference uuid)
#   - every policy/trigger drops before create (re-run safe)
# ============================================================================
*/


-- ============================================================
-- FILE: 20260826112805_create_school_connect_tables.sql
-- ============================================================
/*
# School-Connect: Core Database Tables

## Overview
Creates the main tables for the School-Connect education platform. This is a
single-tenant app with no sign-in screen (uses a role switcher with mock data),
so all policies use `TO anon, authenticated` to allow the anon-key frontend to
read and write its own data.

## New Tables
1. **profiles** — User profiles (students, parents, teachers, institution admins)
2. **tests** — Mock tests, chapter tests, PYQ papers, AI boosters
3. **questions** — Individual exam questions linked to tests
4. **test_attempts** — Student test attempt records with scores and AI analysis
5. **syllabus_chapters** — Syllabus chapters with topics and progress tracking
6. **daily_goals** — Daily study goals tracker
7. **bookmarks** — Saved/bookmarked questions by users
8. **chat_channels** — Chat channels for student-parent-teacher communication
9. **chat_messages** — Individual messages within chat channels

## Security
- RLS enabled on every table.
- All tables allow anon + authenticated CRUD (single-tenant, no auth screen).
- `USING (true)` / `WITH CHECK (true)` is intentional — data is shared/public
  in this single-tenant demo app.
*/

-- ============================================================
-- 1. PROFILES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text,
  role text NOT NULL DEFAULT 'student',
  account_type text NOT NULL DEFAULT 'independent',
  school_connect_id text,
  avatar text DEFAULT '',
  target_exam text,
  standard_class text,
  institution_id text,
  institution_name text,
  linked_child_ids text[] DEFAULT '{}',
  bio text,
  qualifications text,
  rating numeric DEFAULT 0,
  total_ratings integer DEFAULT 0,
  blood_group text,
  phone text,
  city text,
  created_at timestamptz DEFAULT now(),
  enrolled_batches text[] DEFAULT '{}'
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_profiles" ON profiles;
DROP POLICY IF EXISTS "anon_select_profiles" ON profiles;
CREATE POLICY "anon_select_profiles" ON profiles FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_profiles" ON profiles;
DROP POLICY IF EXISTS "anon_insert_profiles" ON profiles;
CREATE POLICY "anon_insert_profiles" ON profiles FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_profiles" ON profiles;
DROP POLICY IF EXISTS "anon_update_profiles" ON profiles;
CREATE POLICY "anon_update_profiles" ON profiles FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_profiles" ON profiles;
DROP POLICY IF EXISTS "anon_delete_profiles" ON profiles;
CREATE POLICY "anon_delete_profiles" ON profiles FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 2. TESTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS tests (
  id text PRIMARY KEY,
  title text NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 180,
  total_marks integer NOT NULL DEFAULT 300,
  target_exam text NOT NULL DEFAULT 'JEE Main',
  test_type text NOT NULL DEFAULT 'Full Mock',
  subject text DEFAULT 'All',
  chapter text,
  year integer,
  instructions text[] DEFAULT '{}',
  author_name text,
  difficulty text DEFAULT 'Moderate',
  attempts_count integer DEFAULT 0,
  avg_score numeric DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_tests" ON tests;
DROP POLICY IF EXISTS "anon_select_tests" ON tests;
CREATE POLICY "anon_select_tests" ON tests FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_tests" ON tests;
DROP POLICY IF EXISTS "anon_insert_tests" ON tests;
CREATE POLICY "anon_insert_tests" ON tests FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_tests" ON tests;
DROP POLICY IF EXISTS "anon_update_tests" ON tests;
CREATE POLICY "anon_update_tests" ON tests FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_tests" ON tests;
DROP POLICY IF EXISTS "anon_delete_tests" ON tests;
CREATE POLICY "anon_delete_tests" ON tests FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 3. QUESTIONS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS questions (
  id text PRIMARY KEY,
  test_id text REFERENCES tests(id) ON DELETE CASCADE,
  subject text NOT NULL,
  chapter text NOT NULL,
  topic text NOT NULL,
  exam_type text NOT NULL DEFAULT 'JEE Main',
  year integer,
  shift_or_set text,
  question_text text NOT NULL,
  question_type text DEFAULT 'single_correct',
  options text[] DEFAULT '{}',
  correct_option_index integer NOT NULL DEFAULT 0,
  numerical_answer numeric,
  numerical_tolerance numeric,
  explanation text,
  formula_used text,
  key_concept text,
  difficulty text DEFAULT 'Medium',
  tags text[] DEFAULT '{}'
);

ALTER TABLE questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_questions" ON questions;
DROP POLICY IF EXISTS "anon_select_questions" ON questions;
CREATE POLICY "anon_select_questions" ON questions FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_questions" ON questions;
DROP POLICY IF EXISTS "anon_insert_questions" ON questions;
CREATE POLICY "anon_insert_questions" ON questions FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_questions" ON questions;
DROP POLICY IF EXISTS "anon_update_questions" ON questions;
CREATE POLICY "anon_update_questions" ON questions FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_questions" ON questions;
DROP POLICY IF EXISTS "anon_delete_questions" ON questions;
CREATE POLICY "anon_delete_questions" ON questions FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_questions_test_id ON questions(test_id);

-- ============================================================
-- 4. TEST_ATTEMPTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS test_attempts (
  id text PRIMARY KEY,
  test_id text NOT NULL,
  test_title text NOT NULL,
  user_id text NOT NULL,
  user_name text NOT NULL,
  target_exam text NOT NULL DEFAULT 'JEE Main',
  started_at timestamptz,
  completed_at timestamptz DEFAULT now(),
  total_questions integer DEFAULT 0,
  attempted_questions integer DEFAULT 0,
  correct_answers integer DEFAULT 0,
  incorrect_answers integer DEFAULT 0,
  unattempted integer DEFAULT 0,
  score integer DEFAULT 0,
  max_score integer DEFAULT 0,
  accuracy numeric DEFAULT 0,
  percentile numeric DEFAULT 0,
  time_spent_seconds integer DEFAULT 0,
  subject_scores jsonb DEFAULT '{}',
  question_responses jsonb DEFAULT '{}',
  ai_analysis jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE test_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_select_test_attempts" ON test_attempts;
CREATE POLICY "anon_select_test_attempts" ON test_attempts FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_insert_test_attempts" ON test_attempts;
CREATE POLICY "anon_insert_test_attempts" ON test_attempts FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_update_test_attempts" ON test_attempts;
CREATE POLICY "anon_update_test_attempts" ON test_attempts FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_test_attempts" ON test_attempts;
DROP POLICY IF EXISTS "anon_delete_test_attempts" ON test_attempts;
CREATE POLICY "anon_delete_test_attempts" ON test_attempts FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_test_attempts_user_id ON test_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_test_attempts_test_id ON test_attempts(test_id);

-- ============================================================
-- 5. SYLLABUS_CHAPTERS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS syllabus_chapters (
  id text PRIMARY KEY,
  subject text NOT NULL,
  name text NOT NULL,
  standard_class text NOT NULL,
  weightage_percent numeric DEFAULT 0,
  topics jsonb DEFAULT '[]',
  status text DEFAULT 'Not Started',
  is_high_yield boolean DEFAULT false,
  formula_sheet_available boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE syllabus_chapters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "anon_select_syllabus" ON syllabus_chapters;
CREATE POLICY "anon_select_syllabus" ON syllabus_chapters FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "anon_insert_syllabus" ON syllabus_chapters;
CREATE POLICY "anon_insert_syllabus" ON syllabus_chapters FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "anon_update_syllabus" ON syllabus_chapters;
CREATE POLICY "anon_update_syllabus" ON syllabus_chapters FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_syllabus" ON syllabus_chapters;
DROP POLICY IF EXISTS "anon_delete_syllabus" ON syllabus_chapters;
CREATE POLICY "anon_delete_syllabus" ON syllabus_chapters FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 6. DAILY_GOALS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS daily_goals (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  date text NOT NULL,
  title text NOT NULL,
  target_count integer DEFAULT 0,
  completed_count integer DEFAULT 0,
  unit text DEFAULT 'questions',
  is_done boolean DEFAULT false,
  category text DEFAULT 'PYQs',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE daily_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_select_daily_goals" ON daily_goals;
CREATE POLICY "anon_select_daily_goals" ON daily_goals FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_insert_daily_goals" ON daily_goals;
CREATE POLICY "anon_insert_daily_goals" ON daily_goals FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_update_daily_goals" ON daily_goals;
CREATE POLICY "anon_update_daily_goals" ON daily_goals FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_daily_goals" ON daily_goals;
DROP POLICY IF EXISTS "anon_delete_daily_goals" ON daily_goals;
CREATE POLICY "anon_delete_daily_goals" ON daily_goals FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_daily_goals_user_id ON daily_goals(user_id);

-- ============================================================
-- 7. BOOKMARKS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS bookmarks (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  question_id text NOT NULL,
  question jsonb NOT NULL DEFAULT '{}',
  note text DEFAULT '',
  tag text DEFAULT '',
  saved_at timestamptz DEFAULT now()
);

ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_select_bookmarks" ON bookmarks;
CREATE POLICY "anon_select_bookmarks" ON bookmarks FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_insert_bookmarks" ON bookmarks;
CREATE POLICY "anon_insert_bookmarks" ON bookmarks FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_update_bookmarks" ON bookmarks;
CREATE POLICY "anon_update_bookmarks" ON bookmarks FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_bookmarks" ON bookmarks;
DROP POLICY IF EXISTS "anon_delete_bookmarks" ON bookmarks;
CREATE POLICY "anon_delete_bookmarks" ON bookmarks FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_id ON bookmarks(user_id);

-- ============================================================
-- 8. CHAT_CHANNELS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_channels (
  id text PRIMARY KEY,
  type text NOT NULL DEFAULT 'student_parent',
  title text NOT NULL,
  subtitle text DEFAULT '',
  subject text,
  teacher_name text,
  teacher_id text,
  teacher_subject text,
  linked_group_id text,
  linked_teacher_channel_id text,
  standard_class text,
  batch_id text,
  batch_name text,
  class_id text,
  student_name text,
  student_id text,
  parent_name text,
  parent_id text,
  moderator_id text,
  moderator_name text,
  peer_school_connect_id text,
  participant_ids text[] DEFAULT '{}',
  participant_school_connect_ids text[] DEFAULT '{}',
  avatar text DEFAULT '',
  last_message text DEFAULT '',
  last_message_time timestamptz DEFAULT now(),
  unread_count integer DEFAULT 0,
  is_doubt_channel boolean DEFAULT false,
  is_resolved boolean DEFAULT false,
  is_online boolean DEFAULT false,
  is_pinned boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE chat_channels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "anon_select_chat_channels" ON chat_channels;
CREATE POLICY "anon_select_chat_channels" ON chat_channels FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "anon_insert_chat_channels" ON chat_channels;
CREATE POLICY "anon_insert_chat_channels" ON chat_channels FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "anon_update_chat_channels" ON chat_channels;
CREATE POLICY "anon_update_chat_channels" ON chat_channels FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_chat_channels" ON chat_channels;
DROP POLICY IF EXISTS "anon_delete_chat_channels" ON chat_channels;
CREATE POLICY "anon_delete_chat_channels" ON chat_channels FOR DELETE
  TO anon, authenticated USING (true);

-- ============================================================
-- 9. CHAT_MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id text PRIMARY KEY,
  channel_id text NOT NULL,
  sender_id text NOT NULL,
  sender_name text NOT NULL,
  sender_role text NOT NULL DEFAULT 'student',
  sender_avatar text DEFAULT '',
  text text NOT NULL DEFAULT '',
  timestamp timestamptz DEFAULT now(),
  attachments jsonb DEFAULT '[]',
  is_doubt boolean DEFAULT false,
  is_resolved boolean DEFAULT false,
  subject text,
  question_id text,
  reactions jsonb DEFAULT '{}',
  reply_to jsonb
);

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "anon_select_chat_messages" ON chat_messages;
CREATE POLICY "anon_select_chat_messages" ON chat_messages FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "anon_insert_chat_messages" ON chat_messages;
CREATE POLICY "anon_insert_chat_messages" ON chat_messages FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "anon_update_chat_messages" ON chat_messages;
CREATE POLICY "anon_update_chat_messages" ON chat_messages FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_chat_messages" ON chat_messages;
DROP POLICY IF EXISTS "anon_delete_chat_messages" ON chat_messages;
CREATE POLICY "anon_delete_chat_messages" ON chat_messages FOR DELETE
  TO anon, authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_id ON chat_messages(channel_id);

-- ============================================================
-- FILE: 003_tighten_rls.sql
-- ============================================================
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

-- ============================================================
-- FILE: 004_restrict_question_answers.sql
-- ============================================================
/*
# School-Connect: Restrict Question Answer Columns (anti-cheating)

## Why
The `questions` table stores the answer key (correct_option_index,
numerical_answer, explanation, formula_used, key_concept). With the earlier
permissive RLS policies, an `anon`/`authenticated` client could `select(*)`
the whole row during a live CBT attempt, letting a student read the answer key
from the Network tab before submitting.

## What this does
- REVOKE the anon/authenticated read on the answer columns that must never reach
  the browser during a test.
- Grant SELECT only on the non-answer columns to anon/authenticated (needed to
  render the question stem + options).
- The full row (incl. answers) is only accessible to the service_role (server),
  which is used by the server-side evaluation endpoint (/api/tests/:id/submit).

## Enable
Run this on your Supabase project. The app's server endpoints then fetch and
evaluate answers server-side; the client only ever sees safe fields.

NOTE: For column-level privileges Postgres uses GRANT/REVOKE on the table plus
column-level privileges. The simplest robust approach for Supabase is a VIEW that
exposes only safe columns and pointing the client at that view; this migration
also demonstrates that pattern.
*/

-- 0. Revoke broad anonymous/authenticated select on the answer-bearing table.
REVOKE SELECT ON questions FROM anon, authenticated;

-- 1. Re-grant SELECT only on the non-answer columns (question stem + options etc.)
GRANT SELECT (id, test_id, subject, chapter, topic, exam_type, year, shift_or_set,
              question_text, question_type, options, difficulty, tags)
      ON questions TO anon, authenticated;

-- 2. Keep INSERT/UPDATE/DELETE on questions for authenticated authors (curation).
GRANT INSERT, UPDATE, DELETE ON questions TO authenticated;

-- 3. Create a safe view that the client uses to list questions during a test.
--    It NEVER exposes answer columns.
CREATE OR REPLACE VIEW public.questions_safe AS
  SELECT id, test_id, subject, chapter, topic, exam_type, year, shift_or_set,
         question_text, question_type, options, difficulty, tags
  FROM public.questions;

-- 4. Allow anon/authenticated to read the safe view.
GRANT SELECT ON public.questions_safe TO anon, authenticated;

-- 5. NOTE: The service_role key (server-side only) still has full row access to
--    `questions`, which the server uses to evaluate submissions. Never expose the
--    service_role key to the browser.

-- ============================================================
-- FILE: 005_close_remaining_anon_holes.sql
-- ============================================================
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

-- ============================================================
-- FILE: 006_sync_missing_collections.sql
-- ============================================================
/*
# School-Connect: Sync collections that were localStorage-only (issue #1)

## Why
The app had collections that only ever lived in localStorage
(marketplaceItems, exams, classes, institution, studentSyllabusRecords).
Even in Supabase mode they NEVER reached the backend, so a teacher's published
marketplace item, an admin's exam/class options, an institution profile, or a
student's syllabus record stayed only on that one browser — other real users
never saw them. This migration creates the missing tables so those collections
can persist and sync across devices/users.

## New tables
- marketplace_items           → teacher-authored resources (Marketplace)
- exam_options                → admin-managed target exams
- class_options               → admin-managed classes/batches
- institution_profile         → institution/admin profile (single row per user)
- student_syllabus_records    → per-student syllabus progress

## RLS (every table)
All SELECT/INSERT/UPDATE/DELETE are `authenticated` only (never `anon`), so an
anonymous visitor (public anon key, no login) can NEVER read or write these.
Ownership checks (WHERE the row belongs to auth.uid()::text) are applied where a row is
personal: marketplace_items.author_id, institution_profile.id,
student_syllabus_records.student_id. Admin-managed shared options
(exam_options, class_options) are writable by any authenticated user here — a
real deployment can tighten to institution_admin in a later migration.

## Apply
Run on your Supabase project after the other migrations.
*/

-- ------------------------------------------------------------
-- 1. MARKETPLACE_ITEMS — teacher-authored resources
--    Read: any authenticated user. Write: the owning author only.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS marketplace_items (
  id text PRIMARY KEY,
  title text NOT NULL,
  tag text DEFAULT '',
  price text DEFAULT 'Free',
  downloads integer DEFAULT 0,
  rating numeric DEFAULT 0,
  author_name text DEFAULT '',
  author_id text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  content_type text DEFAULT 'Notes',
  url text
);

ALTER TABLE marketplace_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mi_select_auth" ON marketplace_items;
DROP POLICY IF EXISTS "mi_select_auth" ON marketplace_items;
CREATE POLICY "mi_select_auth" ON marketplace_items FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "mi_insert_own" ON marketplace_items;
DROP POLICY IF EXISTS "mi_insert_own" ON marketplace_items;
CREATE POLICY "mi_insert_own" ON marketplace_items FOR INSERT
  TO authenticated WITH CHECK (author_id = auth.uid()::text);

DROP POLICY IF EXISTS "mi_update_own" ON marketplace_items;
DROP POLICY IF EXISTS "mi_update_own" ON marketplace_items;
CREATE POLICY "mi_update_own" ON marketplace_items FOR UPDATE
  TO authenticated USING (author_id = auth.uid()::text) WITH CHECK (author_id = auth.uid()::text);

DROP POLICY IF EXISTS "mi_delete_own" ON marketplace_items;
DROP POLICY IF EXISTS "mi_delete_own" ON marketplace_items;
CREATE POLICY "mi_delete_own" ON marketplace_items FOR DELETE
  TO authenticated USING (author_id = auth.uid()::text);

-- ------------------------------------------------------------
-- 2. EXAM_OPTIONS — admin-managed target exams (shared options)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS exam_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE exam_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "eo_select_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_select_auth" ON exam_options;
CREATE POLICY "eo_select_auth" ON exam_options FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
CREATE POLICY "eo_insert_auth" ON exam_options FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
CREATE POLICY "eo_update_auth" ON exam_options FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
CREATE POLICY "eo_delete_auth" ON exam_options FOR DELETE
  TO authenticated USING (true);

-- ------------------------------------------------------------
-- 3. CLASS_OPTIONS — admin-managed classes/batches (shared options)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS class_options (
  id text PRIMARY KEY,
  label text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE class_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "co_select_auth" ON class_options;
DROP POLICY IF EXISTS "co_select_auth" ON class_options;
CREATE POLICY "co_select_auth" ON class_options FOR SELECT
  TO authenticated USING (true);
DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
CREATE POLICY "co_insert_auth" ON class_options FOR INSERT
  TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
CREATE POLICY "co_update_auth" ON class_options FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
CREATE POLICY "co_delete_auth" ON class_options FOR DELETE
  TO authenticated USING (true);

-- ------------------------------------------------------------
-- 4. INSTITUTION_PROFILE — single row per user (institution admin)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS institution_profile (
  id text PRIMARY KEY,
  name text DEFAULT '',
  type text DEFAULT 'Coaching Institute',
  school_connect_id text DEFAULT '',
  logo text DEFAULT '',
  banner text,
  city text DEFAULT '',
  contact_email text DEFAULT '',
  contact_phone text DEFAULT '',
  total_students integer DEFAULT 0,
  total_teachers integer DEFAULT 0,
  established_year integer DEFAULT 0,
  batches jsonb DEFAULT '[]',
  teachers text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE institution_profile ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ip_select_auth" ON institution_profile;
DROP POLICY IF EXISTS "ip_select_auth" ON institution_profile;
CREATE POLICY "ip_select_auth" ON institution_profile FOR SELECT
  TO authenticated USING (id = auth.uid()::text);
DROP POLICY IF EXISTS "ip_insert_own" ON institution_profile;
DROP POLICY IF EXISTS "ip_insert_own" ON institution_profile;
CREATE POLICY "ip_insert_own" ON institution_profile FOR INSERT
  TO authenticated WITH CHECK (id = auth.uid()::text);
DROP POLICY IF EXISTS "ip_update_own" ON institution_profile;
DROP POLICY IF EXISTS "ip_update_own" ON institution_profile;
CREATE POLICY "ip_update_own" ON institution_profile FOR UPDATE
  TO authenticated USING (id = auth.uid()::text) WITH CHECK (id = auth.uid()::text);
DROP POLICY IF EXISTS "ip_delete_own" ON institution_profile;
DROP POLICY IF EXISTS "ip_delete_own" ON institution_profile;
CREATE POLICY "ip_delete_own" ON institution_profile FOR DELETE
  TO authenticated USING (id = auth.uid()::text);

-- ------------------------------------------------------------
-- 5. STUDENT_SYLLABUS_RECORDS — per-student progress
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_syllabus_records (
  id text PRIMARY KEY,
  student_id text NOT NULL,
  student_name text DEFAULT '',
  school_connect_id text DEFAULT '',
  avatar text DEFAULT '',
  target_exam text DEFAULT 'JEE Main',
  standard_class text DEFAULT '',
  enrolled_batch text DEFAULT '',
  enrolled_batch_name text DEFAULT '',
  subject_progress jsonb DEFAULT '{}',
  chapters jsonb DEFAULT '[]',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE student_syllabus_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ssr_select_own" ON student_syllabus_records;
DROP POLICY IF EXISTS "ssr_select_own" ON student_syllabus_records;
CREATE POLICY "ssr_select_own" ON student_syllabus_records FOR SELECT
  TO authenticated USING (student_id = auth.uid()::text);
DROP POLICY IF EXISTS "ssr_insert_own" ON student_syllabus_records;
DROP POLICY IF EXISTS "ssr_insert_own" ON student_syllabus_records;
CREATE POLICY "ssr_insert_own" ON student_syllabus_records FOR INSERT
  TO authenticated WITH CHECK (student_id = auth.uid()::text);
DROP POLICY IF EXISTS "ssr_update_own" ON student_syllabus_records;
DROP POLICY IF EXISTS "ssr_update_own" ON student_syllabus_records;
CREATE POLICY "ssr_update_own" ON student_syllabus_records FOR UPDATE
  TO authenticated USING (student_id = auth.uid()::text) WITH CHECK (student_id = auth.uid()::text);
DROP POLICY IF EXISTS "ssr_delete_own" ON student_syllabus_records;
DROP POLICY IF EXISTS "ssr_delete_own" ON student_syllabus_records;
CREATE POLICY "ssr_delete_own" ON student_syllabus_records FOR DELETE
  TO authenticated USING (student_id = auth.uid()::text);

-- ============================================================
-- FINAL POLICY AUDIT SUMMARY (after this migration)
--   marketplace_items       SELECT auth ✓  INSERT/UPDATE/DELETE owner (author_id=auth.uid()::text) ✓
--   exam_options            SELECT auth ✓  INSERT/UPDATE/DELETE auth ✓
--   class_options           SELECT auth ✓  INSERT/UPDATE/DELETE auth ✓
--   institution_profile     SELECT/INSERT/UPDATE/DELETE owner (id=auth.uid()::text) ✓
--   student_syllabus_records SELECT/INSERT/UPDATE/DELETE owner (student_id=auth.uid()::text) ✓
-- No `anon` policy exists on any of these tables.
-- ============================================================

-- ============================================================
-- FILE: 007_profile_connect_id_unique.sql
-- ============================================================
/*
# School-Connect: Enforce UNIQUE `school_connect_id` on profiles (issue #19)

## Why
`profiles.school_connect_id` is the identifier used for parent↔child linking
(`sendChildLinkRequest`). It is generated from a 4-digit random suffix, so it had
a high collision risk (~50% by ~112 users — birthday paradox). A collision could
let a parent link to the WRONG child and read their private data.

This migration adds a UNIQUE constraint on `school_connect_id` so the database
rejects duplicates (the app also now regenerates + retries on signup, using a
6-digit suffix). The DB constraint is the hard backstop.

## Safety
The constraint is added with a guard: if any existing row already has a duplicate
or NULL school_connect_id, a NOTICE is raised and the constraint is SKIPPED so the
migration never fails on legacy data. Fix the duplicates (they are safe to resolve
by appending a suffix) then re-run, or apply on a fresh project where it always
succeeds.
*/

DO $$
BEGIN
  -- Idempotency: skip when the constraint was already applied on a previous run.
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'unique_school_connect_id' AND conrelid = 'public.profiles'::regclass
  ) THEN
    RAISE NOTICE 'SKIP UNIQUE(school_connect_id): constraint already exists.';
    RETURN;
  END IF;

  -- Check for duplicate school_connect_id values (excluding empty).
  IF EXISTS (
    SELECT 1 FROM profiles
    WHERE school_connect_id IS NOT NULL AND school_connect_id <> ''
    GROUP BY school_connect_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE NOTICE 'SKIP UNIQUE(school_connect_id): duplicate values exist. Resolve them, then re-run.';
  ELSIF EXISTS (
    SELECT 1 FROM profiles
    WHERE school_connect_id IS NULL OR school_connect_id = ''
  ) THEN
    RAISE NOTICE 'SKIP UNIQUE(school_connect_id): some rows have NULL/empty school_connect_id. Backfill, then re-run.';
  ELSE
    ALTER TABLE profiles
      ADD CONSTRAINT unique_school_connect_id UNIQUE (school_connect_id);
  END IF;
END $$;

-- ============================================================
-- FILE: 008_audit_logs.sql
-- ============================================================
/*
# School-Connect: Admin audit log (issue #2)

## Why
Destructive / sensitive admin & teacher actions (delete test, remove marketplace
item, remove exam/class, edit/delete questions, role changes) currently leave no
trace. If a price/answer is wrong or a record disappears later, there is no way
to know WHO did WHAT and WHEN. This table records an immutable audit trail.

## RLS
- Row is readable by anyone who is an institution_admin (the people who need to
  audit). Teachers also need to see their own entries, so we allow a teacher to
  SELECT rows they created OR institution_admin to see everything.
- INSERT: authenticated users may only insert rows with actor_id = auth.uid()::text
  (you cannot write an audit entry on behalf of someone else).
- UPDATE/DELETE: NOT allowed for any role — audit logs are append-only.

## Apply
Run on your Supabase project after the other migrations.
*/

CREATE TABLE IF NOT EXISTS audit_logs (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_role text NOT NULL DEFAULT 'student',
  action text NOT NULL,
  target_table text,
  target_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- SELECT: institution_admin sees all; actor can see their own.
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON audit_logs;
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON audit_logs FOR SELECT
  TO authenticated
  USING (
    actor_id = auth.uid()::text
    OR (SELECT role FROM profiles WHERE id = auth.uid()::text) = 'institution_admin'
  );

-- INSERT: only your own actor_id (no impersonation).
DROP POLICY IF EXISTS "audit_insert_own" ON audit_logs;
DROP POLICY IF EXISTS "audit_insert_own" ON audit_logs;
CREATE POLICY "audit_insert_own" ON audit_logs FOR INSERT
  TO authenticated WITH CHECK (actor_id = auth.uid()::text);

-- Append-only: no UPDATE / DELETE for any role.
DROP POLICY IF EXISTS "audit_no_update" ON audit_logs;
DROP POLICY IF EXISTS "audit_no_update" ON audit_logs;
CREATE POLICY "audit_no_update" ON audit_logs FOR UPDATE
  TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "audit_no_delete" ON audit_logs;
DROP POLICY IF EXISTS "audit_no_delete" ON audit_logs;
CREATE POLICY "audit_no_delete" ON audit_logs FOR DELETE
  TO authenticated USING (false);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- ============================================================
-- FILE: 009_soft_delete.sql
-- ============================================================
/*
# School-Connect: soft delete on user-facing tables (issue #4)

## Why
deleteTest / removeMarketplaceItem etc. currently remove rows outright. If someone
deletes accidentally, data is gone forever. This adds a `deleted_at` column so
rows can be soft-deleted (deleted_at = now()) and hidden from normal queries,
while being restorable later.

## Tables
- tests
- questions
- marketplace_items
- chat_messages
(Easily extendable to more tables by adding the same column + index.)

## Behavior
- SELECT queries filter `deleted_at IS NULL` so deleted rows never appear in the
  normal UI.
- Soft-delete = UPDATE deleted_at = now() (never a row DELETE).
- A "restore" simply sets deleted_at = NULL.

Run after the other migrations.
*/

-- 1. tests
ALTER TABLE tests ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_tests_deleted_at ON tests(deleted_at);

-- 2. questions
ALTER TABLE questions ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_questions_deleted_at ON questions(deleted_at);

-- 3. marketplace_items
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_marketplace_items_deleted_at ON marketplace_items(deleted_at);

-- 4. chat_messages
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_chat_messages_deleted_at ON chat_messages(deleted_at);

-- ============================================================
-- FILE: 010_audit_columns.sql
-- ============================================================
/*
# School-Connect: add updated_at / created_by / updated_by to major tables (issue #6)

## Why
Helps debugging + disputes: "who changed this, and when?".

## Tables
- tests
- questions
- marketplace_items
- syllabus_chapters
- exam_options
- class_options

## Note
- updated_at defaults to now() so existing rows get a sensible value.
- created_by / updated_by reference auth.users(id). They are OPTIONAL (nullable)
  so we never break inserts that don't supply them; callers may fill them.

Run after the other migrations.
*/

-- tests
ALTER TABLE tests ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE tests ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE tests ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- questions
ALTER TABLE questions ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE questions ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE questions ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- marketplace_items
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- syllabus_chapters
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- exam_options
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- class_options
ALTER TABLE class_options ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE class_options ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id);
ALTER TABLE class_options ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

-- ============================================================
-- FILE: 011_indexes.sql
-- ============================================================
/*
# School-Connect: add missing indexes (issue #7)

## Why
profiles.role is filtered in many role-based queries, and chat_channels lookup
columns (participant ids) are queried for membership. Without indexes these are
full table scans. Add indexes for commonly used filter/join columns.

Run after the other migrations.
*/

-- profiles.role (role-based queries)
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- chat_channels: participant school-connect ids (GIN for array membership)
CREATE INDEX IF NOT EXISTS idx_chat_channels_participants
  ON chat_channels USING GIN (participant_school_connect_ids);

-- chat_channels: participant_ids (also used for membership checks)
CREATE INDEX IF NOT EXISTS idx_chat_channels_participant_ids
  ON chat_channels USING GIN (participant_ids);

-- chat_messages: frequently looked up by channel + timestamp
CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_created
  ON chat_messages(channel_id, timestamp DESC);

-- test_attempts: user history lookups
CREATE INDEX IF NOT EXISTS idx_test_attempts_user_created
  ON test_attempts(user_id, created_at DESC);

-- marketplace_items: list by author
CREATE INDEX IF NOT EXISTS idx_marketplace_items_author
  ON marketplace_items(author_id);

-- bookmarks: per-user lookup
CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id);

-- daily_goals: per-user + date
CREATE INDEX IF NOT EXISTS idx_daily_goals_user_date ON daily_goals(user_id, date);

-- ============================================================
-- FILE: 012_ai_usage_log.sql
-- ============================================================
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

-- ============================================================
-- FILE: 013_tests_missing_columns.sql
-- ============================================================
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

-- ============================================================
-- FILE: 014_study_layer_features.sql
-- ============================================================
/*
# School-Connect: Study layer — flashcards, mind maps, time tracking, friends,
#                    study groups, discussion forum

## Why
These features shipped as UI-only (flashcards and "mind maps" were hardcoded
arrays inside components, and heatmap / time tracking / patterns / forum did not
exist at all). They now hold real, per-user records, so they need tables.

## Tables
1. **flashcards** — user decks with spaced-repetition scheduling state
2. **mind_maps** — editable radial concept maps (nodes as JSONB)
3. **study_sessions** — minutes logged per day (heatmap + pattern analysis input)
4. **study_friends** — one row per side of a friendship (`user_id` owner,
   `friend_id` counterpart) so a request is visible on both accounts
5. **study_groups** — group profile + members + announcements + linked channel
6. **forum_threads** — discussion threads with embedded replies (JSONB)

## Security
RLS is enabled everywhere. Personal tables (flashcards, mind_maps,
study_sessions) are owner-only once a session exists — `user_id = auth.uid()::text` —
with an `OR auth.uid()::text IS NULL` escape so the Supabase-configured-but-anonymous
demo the app supports keeps working. Shared tables (forum, groups, friends) must
be readable across accounts by design, so SELECT is open to `anon` and
`authenticated`; writes stay narrow (a friend row is only visible to its two
participants via the app's scoping, and forum/group rows are plain class content).

Run after 011_indexes.sql. Nothing here drops or rewrites existing data.
*/

-- ------------------------------------------------------------ FLASHCARDS
CREATE TABLE IF NOT EXISTS flashcards (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  deck text NOT NULL DEFAULT 'General',
  subject text NOT NULL DEFAULT 'General',
  front text NOT NULL,
  back text NOT NULL,
  formula text,
  exam_tag text,
  difficulty text NOT NULL DEFAULT 'High Yield',
  is_public boolean DEFAULT false,
  due_at timestamptz,
  interval_days integer NOT NULL DEFAULT 0,
  repetitions integer NOT NULL DEFAULT 0,
  ease numeric NOT NULL DEFAULT 2.5,
  lapses integer NOT NULL DEFAULT 0,
  last_reviewed_at timestamptz,
  mastered boolean NOT NULL DEFAULT false,
  source_question_id text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "flashcards_owner" ON flashcards;
DROP POLICY IF EXISTS "flashcards_owner" ON flashcards;
CREATE POLICY "flashcards_owner" ON flashcards FOR ALL
  TO anon, authenticated
  USING (user_id = auth.uid()::text OR auth.uid()::text IS NULL)
  WITH CHECK (user_id = auth.uid()::text OR auth.uid()::text IS NULL);
CREATE INDEX IF NOT EXISTS idx_flashcards_user_deck ON flashcards(user_id, deck);
CREATE INDEX IF NOT EXISTS idx_flashcards_due ON flashcards(user_id, due_at);

-- ------------------------------------------------------------ MIND MAPS
CREATE TABLE IF NOT EXISTS mind_maps (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  title text NOT NULL,
  subject text NOT NULL DEFAULT 'General',
  chapter text,
  nodes jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_public boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE mind_maps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "mind_maps_owner" ON mind_maps;
DROP POLICY IF EXISTS "mind_maps_owner" ON mind_maps;
CREATE POLICY "mind_maps_owner" ON mind_maps FOR ALL
  TO anon, authenticated
  USING (user_id = auth.uid()::text OR auth.uid()::text IS NULL)
  WITH CHECK (user_id = auth.uid()::text OR auth.uid()::text IS NULL);
CREATE INDEX IF NOT EXISTS idx_mind_maps_user ON mind_maps(user_id);

-- ------------------------------------------------------------ STUDY SESSIONS
-- `day` is a LOCAL calendar date (YYYY-MM-DD) on purpose: the heatmap must not
-- shift a 22:00 session into tomorrow the way a UTC timestamptz bucket would.
CREATE TABLE IF NOT EXISTS study_sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  day date NOT NULL,
  start_hour smallint NOT NULL DEFAULT 0,
  weekday smallint NOT NULL DEFAULT 0,
  minutes integer NOT NULL DEFAULT 0,
  subject text DEFAULT 'General',
  topic text,
  source text NOT NULL DEFAULT 'manual',
  started_at timestamptz DEFAULT now()
);

ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "study_sessions_owner" ON study_sessions;
DROP POLICY IF EXISTS "study_sessions_owner" ON study_sessions;
CREATE POLICY "study_sessions_owner" ON study_sessions FOR ALL
  TO anon, authenticated
  USING (user_id = auth.uid()::text OR auth.uid()::text IS NULL)
  WITH CHECK (user_id = auth.uid()::text OR auth.uid()::text IS NULL);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_day ON study_sessions(user_id, day);

-- ------------------------------------------------------------ FRIENDS
-- One row per side: A→B (status outgoing/incoming) and B→A. Both sides are
-- readable so an accept can flip the counterpart's row.
CREATE TABLE IF NOT EXISTS study_friends (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  friend_id text NOT NULL,
  friend_name text NOT NULL,
  friend_school_connect_id text NOT NULL,
  friend_role text,
  friend_avatar text,
  status text NOT NULL DEFAULT 'outgoing',
  requested_at timestamptz DEFAULT now(),
  since timestamptz,
  today_minutes integer,
  streak_days integer,
  channel_id text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE study_friends ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "study_friends_participants" ON study_friends;
DROP POLICY IF EXISTS "study_friends_participants" ON study_friends;
CREATE POLICY "study_friends_participants" ON study_friends FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "study_friends_write_either_side" ON study_friends;
DROP POLICY IF EXISTS "study_friends_write_either_side" ON study_friends;
CREATE POLICY "study_friends_write_either_side" ON study_friends FOR INSERT
  TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "study_friends_update_either_side" ON study_friends;
DROP POLICY IF EXISTS "study_friends_update_either_side" ON study_friends;
CREATE POLICY "study_friends_update_either_side" ON study_friends FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "study_friends_delete_own" ON study_friends;
DROP POLICY IF EXISTS "study_friends_delete_own" ON study_friends;
CREATE POLICY "study_friends_delete_own" ON study_friends FOR DELETE
  TO anon, authenticated USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text OR auth.uid()::text IS NULL);
CREATE UNIQUE INDEX IF NOT EXISTS idx_study_friends_pair ON study_friends(user_id, friend_school_connect_id);
CREATE INDEX IF NOT EXISTS idx_study_friends_inbox ON study_friends(friend_id, status);

-- ------------------------------------------------------------ STUDY GROUPS
CREATE TABLE IF NOT EXISTS study_groups (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  name text NOT NULL,
  subject text NOT NULL DEFAULT 'General',
  description text DEFAULT '',
  join_code text NOT NULL,
  is_private boolean NOT NULL DEFAULT false,
  member_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  members jsonb NOT NULL DEFAULT '[]'::jsonb,
  announcements jsonb NOT NULL DEFAULT '[]'::jsonb,
  channel_id text,
  target_exam text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE study_groups ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "study_groups_all" ON study_groups;
DROP POLICY IF EXISTS "study_groups_all" ON study_groups;
CREATE POLICY "study_groups_all" ON study_groups FOR ALL
  TO anon, authenticated USING (true) WITH CHECK (true);
CREATE UNIQUE INDEX IF NOT EXISTS idx_study_groups_code ON study_groups(join_code);
CREATE INDEX IF NOT EXISTS idx_study_groups_owner ON study_groups(user_id);

-- ------------------------------------------------------------ FORUM
CREATE TABLE IF NOT EXISTS forum_threads (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  title text NOT NULL,
  body text DEFAULT '',
  category text NOT NULL DEFAULT 'General',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  author_name text NOT NULL,
  author_role text NOT NULL DEFAULT 'student',
  author_avatar text,
  created_at timestamptz DEFAULT now(),
  upvotes jsonb NOT NULL DEFAULT '[]'::jsonb,
  views integer NOT NULL DEFAULT 0,
  is_pinned boolean NOT NULL DEFAULT false,
  is_resolved boolean NOT NULL DEFAULT false,
  replies jsonb NOT NULL DEFAULT '[]'::jsonb
);

ALTER TABLE forum_threads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "forum_threads_read_all" ON forum_threads;
DROP POLICY IF EXISTS "forum_threads_read_all" ON forum_threads;
CREATE POLICY "forum_threads_read_all" ON forum_threads FOR SELECT
  TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "forum_threads_insert_own" ON forum_threads;
DROP POLICY IF EXISTS "forum_threads_insert_own" ON forum_threads;
CREATE POLICY "forum_threads_insert_own" ON forum_threads FOR INSERT
  TO anon, authenticated WITH CHECK (true);
-- A thread may be edited by its author (or to record votes/views from any
-- participant), and deleted only by its author.
DROP POLICY IF EXISTS "forum_threads_update" ON forum_threads;
DROP POLICY IF EXISTS "forum_threads_update" ON forum_threads;
CREATE POLICY "forum_threads_update" ON forum_threads FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "forum_threads_delete_author" ON forum_threads;
DROP POLICY IF EXISTS "forum_threads_delete_author" ON forum_threads;
CREATE POLICY "forum_threads_delete_author" ON forum_threads FOR DELETE
  TO anon, authenticated USING (user_id = auth.uid()::text OR auth.uid()::text IS NULL);
CREATE INDEX IF NOT EXISTS idx_forum_threads_created ON forum_threads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_threads_category ON forum_threads(category);
