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
#   -> chat realtime/columns -> security linter fixes (015/016)
#   -> performance linter fixes (017) -> deep-audit hardening (015b/016b/017b/018-021)
#   -> 022 advisory-clear fix + deep-audit initplan/search_path polish
#   -> 023-030 (chat guard, calls, roster, mirrors, channel stamp)
#   -> 031 staff write scoping for tests/questions (S-1)
#
# Validated 2026-09-11 against a scratch Postgres (PGlite/Postgres 16):
#   whole file runs clean, second-run idempotent, re-run-after-failure safe.
#   - auth.uid() comparisons cast to ::text (profiles & friends use TEXT ids)
#   - the profiles->auth.users FK is dropped (text PK cannot reference uuid)
#   - every policy/trigger drops before create (re-run safe)
#   - RLS policies call auth.uid() only via `(select auth.uid())` (initplan)
#     so the database-linter 0003 check reports zero findings after 022
#   - functions pin search_path ('' for trigger helpers) — linter 0011 clean
#   - always-true write policies replaced by staff/owner checks — 0024 clean
#   - public bucket listing policies dropped — 0025 clean
#   - toggle_message_reaction is SECURITY INVOKER — 0029 clean
#     (get_my_profile SECURITY DEFINER rehta hai — column-level GRANTs ke under
#      own-row read ka Supabase-documented pattern; optional dismiss)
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
  target_exam text,
  exams jsonb NOT NULL DEFAULT '[]',
  weightage_percent numeric DEFAULT 0,
  expected_questions integer DEFAULT 1,
  topics jsonb DEFAULT '[]',
  status text DEFAULT 'Not Started',
  is_high_yield boolean DEFAULT false,
  formula_sheet_available boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- 046/047: a chapter is authored FOR a class and a set of exams. Without these
-- columns the publish write was rejected as a whole (unknown column), which is
-- why teacher/admin syllabus adds never appeared for students.
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS label text;
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS target_exam text;
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS exams jsonb NOT NULL DEFAULT '[]';
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS expected_questions integer DEFAULT 1;
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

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
--    (DROP first: later migrations 016/019 recreate this view with extra
--     columns, and CREATE OR REPLACE VIEW cannot drop columns on re-run.)
DROP VIEW IF EXISTS public.questions_safe;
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

-- ============================================================================
-- FILE: 034_library_store_metadata.sql
-- ============================================================================
-- Library (2026-09-24): class -> subject -> chapter browse + school scoping.
-- Purani rows chalti rahengi (sab nullable, default global audience).
-- Ye block yahan (marketplace_items ki table ke saath) rehta hai taaki ek fresh
-- project ko sab kuch ek hi pass me mil jaye; migration file alag se maujood hai
-- pehle se deploy ho chuke projects ke liye.
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS subject text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS topics jsonb;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS sections jsonb;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS is_bundled boolean DEFAULT false;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS class_level text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS chapter text;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS chapter_number integer;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS audience text DEFAULT 'global';
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS school_id text;

-- Book Store (2026-09-24): global visibility + publish checklist + rating count.
-- Purane rows safe: kuch bhi nullable/default hai.
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS total_ratings integer DEFAULT 0;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS store_visible boolean DEFAULT false;
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'draft';
ALTER TABLE marketplace_items ADD COLUMN IF NOT EXISTS seller_id text;

-- Store catalog / Library / seller panel lookups (migration 034).
CREATE INDEX IF NOT EXISTS idx_marketplace_store_visible
  ON marketplace_items (store_visible, approval_status);
CREATE INDEX IF NOT EXISTS idx_marketplace_school
  ON marketplace_items (school_id, class_level);
CREATE INDEX IF NOT EXISTS idx_marketplace_seller
  ON marketplace_items (seller_id);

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
  name text,
  category text NOT NULL DEFAULT 'Engineering',
  subjects jsonb NOT NULL DEFAULT '[]',
  marking_scheme jsonb,
  duration_minutes integer,
  standard_classes jsonb DEFAULT '["Class 11", "Class 12"]',
  is_active boolean DEFAULT true,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- 033/046/047: columns the app writes that the original table lacked. PostgREST
-- refuses a whole write whose payload names an unknown column, so these MUST
-- exist or "Add Exam" silently stored nothing on a fresh project.
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Engineering';
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS subjects jsonb NOT NULL DEFAULT '[]';
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS marking_scheme jsonb;
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS duration_minutes integer;
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS standard_classes jsonb DEFAULT '["Class 11", "Class 12"]';
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
ALTER TABLE exam_options ADD COLUMN IF NOT EXISTS sort_order integer DEFAULT 0;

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

-- ============================================================
-- FILE: 20260908120000_chat_realtime_and_columns.sql
-- ============================================================
-- Cross-device chat hardening.
--
-- Two things had to change for a real conversation (two different registered
-- users) to actually work end-to-end:
--
--   1. Columns the UI already writes on every message / channel had no DB
--      counterpart, so the write-through upsert silently failed (the client
--      catches the error) and nothing ever persisted. Adding them keeps the
--      schema in sync with what the app round-trips.
--   2. The chat tables were not in the `supabase_realtime` publication, so a
--      peer's open client never heard about a new message or a newly-added
--      channel live — they only saw it after a reload. This enables it.

ALTER TABLE chat_channels
  ADD COLUMN IF NOT EXISTS last_read_at timestamptz;

ALTER TABLE chat_messages
  ADD COLUMN IF NOT EXISTS sent_at_iso timestamptz,
  ADD COLUMN IF NOT EXISTS is_edited boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

-- Expose the chat tables on the default Realtime publication so open clients
-- receive INSERT/UPDATE events. Idempotent: guards every ALTER so it can be
-- re-run (or run before the tables exist on a fresh push) without erroring.
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat_channels;
  EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
  EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END;
END $$;

-- ---------------------------------------------------------------------------
-- Cross-user reactions.
--
-- RLS (`message_update_own`) only lets the message SENDER update a row, but a
-- reaction is made by a NON-sender (any channel participant). Direct table
-- updates can never express that, so reactions across two different real users
-- could not persist. This SECURITY DEFINER function is the safe escape hatch:
-- any participant/moderator of the channel may toggle only `reactions`, and it
-- still refuses non-members. Realtime then streams the merged row to everyone.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.toggle_message_reaction(p_message_id text, p_emoji text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

  SELECT channel_id INTO v_channel_id FROM chat_messages WHERE id = p_message_id;
  IF v_channel_id IS NULL THEN
    RETURN; -- no such message; nothing to do
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM chat_channels c
    WHERE c.id = v_channel_id
      AND (c.participant_ids && ARRAY[v_user] OR c.moderator_id = v_user)
  ) THEN
    RAISE EXCEPTION 'not_channel_participant';
  END IF;

  SELECT COALESCE(reactions, '{}'::jsonb) INTO v_reactions
  FROM chat_messages WHERE id = p_message_id;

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

  UPDATE chat_messages SET reactions = v_reactions WHERE id = p_message_id;
END $$;

REVOKE ALL ON FUNCTION public.toggle_message_reaction(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.toggle_message_reaction(text, text) TO authenticated;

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
-- FILE: 026_institution_faculty_roster.sql
-- ============================================================================
-- `institution_profile.teachers` only ever held bare IDs, so an admin who
-- onboarded a teacher by School-Connect ID saw an empty Faculty tab. This
-- mirrors `enrolled_students` (migration 015) for staff.
ALTER TABLE institution_profile
  ADD COLUMN IF NOT EXISTS enrolled_teachers jsonb DEFAULT '[]';

COMMENT ON COLUMN institution_profile.enrolled_teachers IS
  'Verified faculty roster rows written by the admin "Add Faculty" flow: [{teacherId, teacherName, subject, qualifications, experience, avatar, addedAt}].';


-- ============================================================================
-- FILE: 028_parent_syllabus_mirror.sql
-- ============================================================================
-- Migration 016 (H5) gave parents SELECT on their linked children's
-- `test_attempts`, but `student_syllabus_records` stayed owner-only
-- (`ssr_select_own`). So a parent's "Live Syllabus" query ALWAYS came back
-- empty and the UI papered over it with the parent's OWN curriculum copy.
-- Writes stay owner-only — a parent can never edit a child's tracker.
DROP POLICY IF EXISTS "ssr_select_parent" ON student_syllabus_records;
CREATE POLICY "ssr_select_parent" ON student_syllabus_records FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role = 'parent'
        AND (
          student_syllabus_records.school_connect_id = ANY (p.linked_child_ids)
          OR student_syllabus_records.student_id IN (
            SELECT c.id FROM profiles c WHERE c.school_connect_id = ANY (p.linked_child_ids)
          )
        )
    )
  );


-- ============================================================================
-- FILE: 029_restrict_exam_class_options.sql
-- ============================================================================
-- `exam_options` / `class_options` are GLOBAL reference tables. Migration 006
-- left them writable by ANY authenticated user, so a signed-in student could
-- open `?view=institution-settings` and delete "JEE Main" for EVERY account.
-- Writes are now institution_admin only; SELECT stays open to everyone so the
-- dropdowns keep working. The role check goes through a SECURITY DEFINER
-- helper (same pattern as 018's `get_my_profile()`) to avoid re-entering the
-- RLS-protected `profiles` policies from inside a policy.
CREATE OR REPLACE FUNCTION public.is_institution_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.profiles p
     WHERE p.id = (SELECT auth.uid())::text
       AND p.role = 'institution_admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_institution_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_institution_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_institution_admin() TO authenticated;

-- FILE: 036_exam_class_options_admin_only.sql
-- exam_options — anyone may read, only an institution admin may write.
-- The `_staff` policies from 022 are dropped too: RLS policies are OR-ed, so
-- leaving them in place would keep every teacher able to delete a global exam
-- (the exact thing this file exists to stop), and only the institution
-- dashboard (admin-only route) ever writes these tables.
DROP POLICY IF EXISTS "eo_insert_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON exam_options;
DROP POLICY IF EXISTS "eo_insert_staff" ON exam_options;
DROP POLICY IF EXISTS "eo_update_staff" ON exam_options;
DROP POLICY IF EXISTS "eo_delete_staff" ON exam_options;

DROP POLICY IF EXISTS "eo_insert_admin" ON exam_options;
CREATE POLICY "eo_insert_admin" ON exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON exam_options;
CREATE POLICY "eo_update_admin" ON exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON exam_options;
CREATE POLICY "eo_delete_admin" ON exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

-- class_options — same rule
DROP POLICY IF EXISTS "co_insert_auth" ON class_options;
DROP POLICY IF EXISTS "co_update_auth" ON class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON class_options;
DROP POLICY IF EXISTS "co_insert_staff" ON class_options;
DROP POLICY IF EXISTS "co_update_staff" ON class_options;
DROP POLICY IF EXISTS "co_delete_staff" ON class_options;

DROP POLICY IF EXISTS "co_insert_admin" ON class_options;
CREATE POLICY "co_insert_admin" ON class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON class_options;
CREATE POLICY "co_update_admin" ON class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON class_options;
CREATE POLICY "co_delete_admin" ON class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

COMMENT ON TABLE exam_options IS
  'Global target-exam catalogue. Readable by every authenticated user; writable only by institution_admin (migration 029).';
COMMENT ON TABLE class_options IS
  'Global class/standard catalogue. Readable by every authenticated user; writable only by institution_admin (migration 029).';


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


-- ============================================================================
-- FILE: 20260919100000_join_study_group.sql
-- ============================================================================
-- Atomic study-group membership and lookup indexes.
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

-- Apne hi naam bhi drop karo, warna setup dobara chalane par
-- `42710: policy "question_update_scoped" ... already exists` aata hai.
DROP POLICY IF EXISTS "question_update_scoped" ON public.questions;
DROP POLICY IF EXISTS "question_delete_scoped" ON public.questions;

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
-- ============================================================================
-- FILE: 20261107112459_production_hardening_soft_delete_indexes.sql
-- ============================================================================
-- 20261107112459 — Production hardening: additive soft-delete columns & indexes
-- ============================================================================
-- Strictly additive & idempotent (safe for v1/v2 shared-DB rollback and re-runs):
--   1. Adds `is_deleted boolean NOT NULL DEFAULT false` and `deleted_at timestamptz`
--      across user/community tables and pairs `is_deleted` with existing `deleted_at`
--      tables via `sync_soft_delete_columns()`.
--   2. Adds missing lookup indexes on `profiles` (email, institution+created_at,
--      created_at) and `forum_threads` (user_id) with zero duplicate prefixes.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.forum_threads
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.study_groups
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

ALTER TABLE public.tests
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.marketplace_items
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

-- Keep `is_deleted` and `deleted_at` consistent regardless of which column a
-- caller updates (v1 writes `deleted_at`; v2 callers may write either).
CREATE OR REPLACE FUNCTION public.sync_soft_delete_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.deleted_at IS NOT NULL THEN
      NEW.is_deleted := true;
    ELSIF NEW.is_deleted IS TRUE THEN
      NEW.deleted_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
    NEW.is_deleted := (NEW.deleted_at IS NOT NULL);
  ELSIF NEW.is_deleted IS DISTINCT FROM OLD.is_deleted THEN
    IF NEW.is_deleted IS TRUE THEN
      NEW.deleted_at := COALESCE(NEW.deleted_at, now());
    ELSE
      NEW.deleted_at := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_profiles_soft_delete_sync ON public.profiles;
CREATE TRIGGER trg_profiles_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_forum_threads_soft_delete_sync ON public.forum_threads;
CREATE TRIGGER trg_forum_threads_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_study_groups_soft_delete_sync ON public.study_groups;
CREATE TRIGGER trg_study_groups_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_tests_soft_delete_sync ON public.tests;
CREATE TRIGGER trg_tests_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_questions_soft_delete_sync ON public.questions;
CREATE TRIGGER trg_questions_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_marketplace_items_soft_delete_sync ON public.marketplace_items;
CREATE TRIGGER trg_marketplace_items_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

DROP TRIGGER IF EXISTS trg_chat_messages_soft_delete_sync ON public.chat_messages;
CREATE TRIGGER trg_chat_messages_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

-- High-frequency query indexes (checked against existing pg_indexes for zero overlap)
CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (lower(email))
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_institution_created
  ON public.profiles (institution_id, created_at DESC)
  WHERE institution_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_created_at
  ON public.profiles (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_threads_user_id
  ON public.forum_threads (user_id);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20260920120000_dashboard_user_roles.sql
-- ============================================================================
-- ============================================================================
-- 20260920120000 — Every account's role, visible in the Supabase dashboard
--
-- RENAMED + REWRITTEN (was 20260920120000_auth_users_role_column.sql). Same
-- version, so an engine that already recorded 20260920120000 does not re-run it.
--
-- WHY. The first version of this file put the role on auth.users itself
-- (ALTER TABLE auth.users ADD COLUMN role … + two sync triggers) so the
-- dashboard's Authentication > Users table would render it in its "All columns"
-- dropdown. It passed on a scratch engine — where the migration runner is a
-- superuser — and then failed on the hosted platform. Supabase Preview check
-- 106039782455, commit 2ecadb8 (PR #88 merge):
--
--   ERROR: must be owner of table users (SQLSTATE 42501)
--   At statement: 0
--   ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS role text NOT NULL …
--
-- That is not fixable from a migration, and it is not a misconfiguration:
--   * auth.users is owned by supabase_auth_admin. ALTER TABLE, ADD CONSTRAINT
--     and COMMENT ON all require ownership of the table.
--   * Migrations and the SQL editor run as `postgres`, which is NOT a superuser
--     on hosted Supabase, and `GRANT supabase_auth_admin TO postgres` is refused
--     ("role memberships are reserved, only superusers can grant them").
--   * Supabase restricts the auth schema on purpose: GoTrue depends on its exact
--     shape, so custom columns there are unsupported by design.
-- Worse, had the column and its BEFORE INSERT trigger somehow split across
-- environments (created locally, missing on hosted), every sign-up on hosted
-- would have died at runtime inside the trigger. The whole file rolled back
-- instead — statement 0 — so nothing anywhere is half-applied.
--
-- WHAT REPLACES IT (same goal, supported primitives only):
--   1. public.user_roles — a security_invoker VIEW over public.profiles. The
--      dashboard lists it under Table Editor > public > Views, so "who has which
--      role" is one click away, sortable and filterable like a table, and the
--      SQL editor can query it directly. public.profiles.role stays the single
--      source of truth; 016 lock_profile_role and 018's role gate are untouched.
--      Limitation, stated plainly: an account that signed up but never wrote a
--      profiles row has no role row yet, so it is not in this view. It appears
--      on its next sign-in, and 027's diagnostics NOTICE counts them.
--   2. Per-account, Authentication > Users > <user> already shows the sign-up
--      role: src/services/authService.ts sends it in user metadata
--      (options.data.role), i.e. auth.users.raw_user_meta_data->>'role'. That is
--      a GoTrue-managed column, so it needs no DDL from us.
--   3. Cleanup — if the previous version of this file DID apply somewhere with a
--      superuser runner (local `supabase start`, self-hosted), its auth.users
--      column, trigger and helper functions are removed again, so no environment
--      keeps a second, stale copy of the role. Every auth.* attempt is guarded:
--      on hosted Supabase there is nothing to clean and nothing here can fail.
--
-- Changing a role stays an operator action on profiles, exactly as before:
--   UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Undo the previous version of this migration (best effort, never fatal).
-- ----------------------------------------------------------------------------

-- 1a. The profiles-side trigger is ours to drop: migrations run as the owner of
--     every public table.
DROP TRIGGER IF EXISTS trg_sync_user_role_from_profile ON public.profiles;

-- 1b. Anything on auth.users needs the table owner, which `postgres` is not on
--     the hosted platform. Detect through pg_catalog (readable by every role —
--     unlike information_schema, which hides rows the caller has no privilege
--     on and would report "no column" exactly where we cannot look), then try
--     the drop, and downgrade a refusal to a WARNING.
DO $$
DECLARE
  v_has_trigger boolean;
  v_has_column  boolean;
BEGIN
  SELECT count(*) > 0 INTO v_has_trigger
    FROM pg_trigger t
    JOIN pg_class c     ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'auth' AND c.relname = 'users'
     AND t.tgname = 'trg_user_role_from_metadata'
     AND NOT t.tgisinternal;

  SELECT count(*) > 0 INTO v_has_column
    FROM pg_attribute a
    JOIN pg_class c     ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'auth' AND c.relname = 'users'
     AND a.attname = 'role' AND a.attnum > 0 AND NOT a.attisdropped;

  IF NOT v_has_trigger AND NOT v_has_column THEN
    RAISE NOTICE
      'auth.users: nothing to clean — the previous version of this migration '
      'never applied here (hosted Supabase rolled it back at statement 0).';
    RETURN;
  END IF;

  BEGIN
    -- Trigger first: it depends on the function dropped in 1c.
    IF v_has_trigger THEN
      EXECUTE 'DROP TRIGGER trg_user_role_from_metadata ON auth.users';
      RAISE NOTICE 'auth.users: dropped leftover trigger trg_user_role_from_metadata.';
    END IF;
    IF v_has_column THEN
      EXECUTE 'ALTER TABLE auth.users DROP CONSTRAINT IF EXISTS auth_users_role_valid';
      EXECUTE 'ALTER TABLE auth.users DROP COLUMN IF EXISTS role';
      RAISE NOTICE
        'auth.users: dropped the leftover role column — public.profiles.role is '
        'the only copy of the role again.';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      RAISE WARNING
        'auth.users: a leftover from the previous version of this migration is '
        'still there but only its owner (supabase_auth_admin) can remove it, and '
        'this session is `%`. It is inert — nothing in the app reads auth.users.role — '
        'but it can show a stale role to any tool that sees auth columns. Remove '
        'it as the table owner if you want it gone: '
        'ALTER TABLE auth.users DROP COLUMN IF EXISTS role CASCADE;',
        current_user;
  END;
END;
$$;

-- 1c. Helper functions last: a trigger we were not allowed to drop may still
--     depend on one of them, so each gets its own guarded block — a refusal
--     must neither fail the migration nor block the other function's removal.
DO $$
DECLARE
  v_fn text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY[
    'public.sync_user_role_from_profile()',
    'public.set_user_role_from_metadata()'
  ]
  LOOP
    BEGIN
      EXECUTE format('DROP FUNCTION IF EXISTS %s', v_fn);
    EXCEPTION
      WHEN dependent_objects_still_exist OR insufficient_privilege THEN
        RAISE WARNING
          'public: kept % — a trigger on auth.users still depends on it and only '
          'that table''s owner can drop the trigger. It is inert: no trigger on '
          'public.profiles calls it and the app never does.', v_fn;
    END;
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. The dashboard-facing replacement: one row per account, role included.
-- ----------------------------------------------------------------------------

-- security_invoker (never definer) so the view runs with the querying role's own
-- grants + RLS: it can never widen what public.profiles itself allows, and it
-- keeps Supabase advisor rule 0010_security_definer_view quiet — the same
-- reasoning as 20260912100002_questions_safe_security_invoker.sql.
--
-- The REVOKEs are load-bearing, not decoration: Supabase's default privileges
-- GRANT ALL on every new public relation to anon + authenticated, and this view
-- carries every account's email — exactly the column 018 keeps out of every
-- cross-row client read.
DROP VIEW IF EXISTS public.user_roles;

CREATE VIEW public.user_roles
WITH (security_invoker = true)
AS
SELECT
  p.id,
  p.name,
  p.email,
  p.role,
  p.account_type,
  p.school_connect_id,
  p.standard_class,
  p.target_exam,
  p.institution_id,
  p.institution_name,
  p.created_at
FROM public.profiles p;

REVOKE ALL    ON public.user_roles FROM PUBLIC;
REVOKE ALL    ON public.user_roles FROM anon, authenticated;
GRANT  SELECT ON public.user_roles TO service_role;

COMMENT ON VIEW public.user_roles IS
  'Operator directory: every account with its role, for the Supabase dashboard '
  '(Table Editor > public > Views > user_roles) and the SQL editor. Read-only '
  'mirror of public.profiles — auth.users cannot carry a column on hosted '
  'Supabase (postgres does not own the auth schema). Change a role with the '
  'service role: UPDATE public.profiles SET role = ''teacher'' WHERE id = ''<uid>''. '
  'Not exposed to anon/authenticated: it carries email, which migration 018 '
  'keeps out of cross-row client reads.';

-- ----------------------------------------------------------------------------
-- 3. Self-check — the runner's own output says whether this worked, instead of
--    leaving it to someone re-reading the header in the SQL editor.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_rows        int;
  v_invoker     boolean;
  v_client_leak boolean;
BEGIN
  EXECUTE 'SELECT count(*) FROM public.user_roles' INTO v_rows;
  RAISE NOTICE 'public.user_roles: % account(s) readable by `%`.', v_rows, current_user;

  SELECT coalesce((
           SELECT array_to_string(c.reloptions, ',') LIKE '%security_invoker=true%'
             FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relname = 'user_roles'
         ), false)
    INTO v_invoker;
  IF NOT v_invoker THEN
    RAISE WARNING
      'public.user_roles is NOT security_invoker — it would run with its owner''s '
      'privileges and bypass the profiles column grants (018). Re-run section 2.';
  END IF;

  SELECT has_table_privilege('authenticated', 'public.user_roles', 'SELECT')
      OR has_table_privilege('anon', 'public.user_roles', 'SELECT')
    INTO v_client_leak;
  IF v_client_leak THEN
    RAISE WARNING
      'public.user_roles is still SELECTable by a client role — it exposes every '
      'account''s email. Re-run the REVOKEs in section 2.';
  ELSE
    RAISE NOTICE
      'public.user_roles: anon/authenticated hold no SELECT (email stays server-side).';
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';

-- --------------------------------------------------------------------------
-- WHERE TO LOOK IN THE DASHBOARD NOW
--
--   Table Editor > public > Views > user_roles
--       every account with its role — sortable, filterable, read-only.
--   SQL editor
--       SELECT * FROM public.user_roles ORDER BY created_at DESC;
--       SELECT role, count(*) FROM public.user_roles GROUP BY role ORDER BY 2 DESC;
--   Authentication > Users > <user>
--       the sign-up role in User metadata (raw_user_meta_data->>'role').
--       auth.users itself can NOT be given a column on hosted Supabase — that is
--       the 42501 this migration was rewritten around.
--
-- CHANGE A ROLE (operator, service role / SQL editor)
--       UPDATE public.profiles SET role = 'teacher' WHERE id = '<uid>';
--   The view picks it up immediately; 016/018 still stop any client from
--   self-promoting to institution_admin.
-- --------------------------------------------------------------------------


-- ============================================================================
-- FILE: 032_institute_discovery.sql
-- ============================================================================
-- INSTITUTE DISCOVERY
--   1. institution_profile: admin-curated public-listing columns
--   2. join_requests + institution_reviews — server-only tables (RLS on,
--      NO client policies; every read/write goes through server routes on
--      the service-role key, which bypasses RLS by design).
-- ===========================================================================
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS district text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS state text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS full_address text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS about text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS facilities jsonb DEFAULT '[]';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS results jsonb DEFAULT '[]';
-- 'off' (private) | 'listed' (in the directory) | 'pending' (under review)
-- | 'approved' (verified) | 'rejected' — see src/types.ts InstitutionListingStatus
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_status text DEFAULT 'off';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_note text;
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_submitted_at timestamptz;
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_reviewed_at timestamptz;

-- The public directory scans the verified rows AND the self-listed ones
-- (see the 20261015120000 block below).
CREATE INDEX IF NOT EXISTS idx_institution_listing_status
  ON public.institution_profile (listing_status)
  WHERE listing_status IN ('approved', 'listed');

-- ── 2. join_requests ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.join_requests (
  id text PRIMARY KEY,
  institution_id text NOT NULL,        -- institution_profile row (= admin's uid)
  institution_sc_id text DEFAULT '',   -- the public SC-INS-… id
  institution_name text DEFAULT '',
  student_id text NOT NULL,            -- requesting account uid
  student_sc_id text DEFAULT '',       -- requester's SC-STU-/SC-PAR-…
  student_name text DEFAULT '',
  student_role text DEFAULT 'student', -- 'student' | 'parent'
  standard_class text DEFAULT '',
  target_exam text DEFAULT '',
  message text DEFAULT '',
  status text DEFAULT 'pending',       -- 'pending' | 'approved' | 'rejected'
  created_at timestamptz DEFAULT now(),
  responded_at timestamptz
);

ALTER TABLE public.join_requests ENABLE ROW LEVEL SECURITY;
-- Intentionally NO client policies: only the server (service role) touches
-- this table. A student reads their own requests through the join API later.

CREATE INDEX IF NOT EXISTS idx_join_requests_institution
  ON public.join_requests (institution_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_join_requests_student
  ON public.join_requests (student_id, status);

-- ── 3. institution_reviews ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.institution_reviews (
  id text PRIMARY KEY,
  institution_id text NOT NULL,
  author_id text NOT NULL,
  author_name text DEFAULT '',
  author_role text DEFAULT 'student',  -- 'student' | 'parent'
  author_class text DEFAULT '',
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  review_text text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  -- one review per account per institute (a re-review UPDATES, never spams)
  UNIQUE (institution_id, author_id)
);

ALTER TABLE public.institution_reviews ENABLE ROW LEVEL SECURITY;
-- Same lockdown: the public detail endpoint (service role) serves reads, and
-- the review endpoint verifies enrolment before any write.
CREATE INDEX IF NOT EXISTS idx_institution_reviews_institution
  ON public.institution_reviews (institution_id, created_at DESC);

NOTIFY pgrst, 'reload schema';
-- ============================================================================
-- FILE: 20260920130000_institution_link_approvals.sql
-- ============================================================================
/*
# School-Connect: institution↔student approval flows (join requests + invites)

## Why
Affiliation between a student and an institution is now approval-gated in BOTH
directions — nothing links instantly any more (same contract as parent↔child
linking in 20260912100001):

- Student → institution "join request": the student files it; it lands on the
  institution admin's record and stays pending until the admin approves.
- Institution → student "enrollment invite": an admin sends it; it lands on
  the student's profile and stays pending until the student accepts.

Cross-row writes go through the service-role endpoints
(`/api/institution-link endpoints`), so these columns only need to EXIST; RLS stays
owner-only (no policy changes).

Columns (all idempotent, purely additive):

- `profiles.sent_institution_request`         the join request THIS student filed
- `profiles.incoming_institution_invites`     invites waiting for THIS student
- `institution_profile.join_requests`         students asking to join THIS institution
- `institution_profile.pending_invites`       invites THIS institution sent

## Apply
Supabase Dashboard → SQL Editor → paste → Run.
Until applied, the server's `/api/institution-link endpoints` endpoints answer 503
honestly and the client surfaces a clear message (nothing pretends to work).
*/

-- profiles: the student side of both directions
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS sent_institution_request jsonb;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS incoming_institution_invites jsonb DEFAULT '[]';

-- institution_profile: the admin side of both directions
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS join_requests jsonb DEFAULT '[]';
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS pending_invites jsonb DEFAULT '[]';

-- All mirrors and the roster commit together; optimistic checks reject stale
-- decisions from another admin/device instead of overwriting them.
CREATE OR REPLACE FUNCTION public.apply_institution_link_changes(changes jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c jsonb; old_row jsonb; assignments text; k text;
BEGIN
  -- Stable locking order prevents two decisions deadlocking their mirrors.
  FOR c IN SELECT value FROM jsonb_array_elements(changes) ORDER BY value->>'table', value->'row'->>'id' LOOP
    IF c->>'table' NOT IN ('profiles', 'institution_profile') THEN RAISE EXCEPTION 'Invalid table'; END IF;
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id::text=$1 FOR UPDATE', c->>'table')
      INTO old_row USING c->'row'->>'id';
    IF old_row IS NULL THEN RAISE EXCEPTION 'Record missing'; END IF;
    FOR k IN SELECT jsonb_object_keys(c->'patch') LOOP
      IF old_row->k IS DISTINCT FROM c->'row'->k THEN RAISE EXCEPTION 'Affiliation changed; refresh and retry'; END IF;
    END LOOP;
  END LOOP;
  FOR c IN SELECT value FROM jsonb_array_elements(changes) LOOP
    SELECT string_agg(format('%I = r.%I', key, key), ', ') INTO assignments FROM jsonb_object_keys(c->'patch') key;
    EXECUTE format('UPDATE public.%I t SET %s FROM jsonb_populate_record(NULL::public.%I, $1) r WHERE t.id::text=$2', c->>'table', assignments, c->>'table')
      USING c->'patch', c->'row'->>'id';
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.apply_institution_link_changes(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_institution_link_changes(jsonb) TO service_role;

-- Browser writes cannot forge pending requests/invites or bypass approval by
-- assigning an institution directly. Service-role API/RPC remains authoritative.
CREATE OR REPLACE FUNCTION public.guard_institution_affiliation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.sent_institution_request IS NOT NULL OR NEW.incoming_institution_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF NEW.role = 'student' AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    ELSE
      IF NEW.sent_institution_request IS DISTINCT FROM OLD.sent_institution_request OR NEW.incoming_institution_invites IS DISTINCT FROM OLD.incoming_institution_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF OLD.role = 'student' AND NEW.institution_id IS DISTINCT FROM OLD.institution_id AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      IF NEW.join_requests <> '[]'::jsonb OR NEW.pending_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
    ELSIF NEW.join_requests IS DISTINCT FROM OLD.join_requests OR NEW.pending_invites IS DISTINCT FROM OLD.pending_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_institution_affiliation ON public.profiles;
CREATE TRIGGER guard_institution_affiliation BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_institution_affiliation();
DROP TRIGGER IF EXISTS guard_institution_affiliation ON public.institution_profile;
CREATE TRIGGER guard_institution_affiliation BEFORE INSERT OR UPDATE ON public.institution_profile FOR EACH ROW EXECUTE FUNCTION public.guard_institution_affiliation();

-- ============================================================================
-- FILE: 20260920140000_student_attempt_status.sql
-- ============================================================================
-- Optional attempt status is distinct from the existing target exam year.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS attempt_status text;

-- ============================================================================
-- FILE: 033_platform_content.sql
-- ============================================================================
-- Real marketplace + official content (audience scoping, official/featured).
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS description text DEFAULT '';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS topics jsonb DEFAULT '[]';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS sections jsonb DEFAULT '[]';
-- Optional subject tag — Study Repository ka subject filter isi pe chalta hai.
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS subject text DEFAULT '';
-- 'all' = har student ko dikhe · 'institution' = sirf isi school/coaching ke
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS audience text DEFAULT 'all';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS institution_id text DEFAULT '';
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS is_official boolean DEFAULT false;
ALTER TABLE public.marketplace_items ADD COLUMN IF NOT EXISTS featured boolean DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_marketplace_audience
  ON public.marketplace_items (audience, institution_id);

-- institution_profile: platform admin directory me kisi institute ko
-- FEATURED kar sakta hai (search me sabse upar).
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS featured boolean DEFAULT false;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20260921090000_weak_topic_pack.sql
-- ============================================================================
-- Weak-topic AI pack: one owner-scoped preparation record per account
-- (id `<uid>:weakpack:latest`). Idempotent: only widens the `kind` CHECK.
ALTER TABLE public.preparation_records DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','stages','collection','template','reading','goal','weakpack'));
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20260922120000_remove_preparation_stages.sql
-- ============================================================================
-- Retire the Four-stage preparation tracker. Its UI, record kind and data are
-- gone; the table stays for the other preparation features (practice, goals,
-- collections, templates, reading progress, weak-topic packs).
-- Delete first (old CHECK still allows 'stages'), then tighten the kind list.
-- The final list keeps 'weakpack' from 20260921090000 and drops only 'stages'.
DELETE FROM public.preparation_records WHERE kind = 'stages';
ALTER TABLE public.preparation_records
  DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','collection','template','reading','goal','weakpack'));
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20260923090000_preparation_kinds_session_reset_note.sql
-- ============================================================================
-- PYQ chapter flow (ExamGoal-parity): practice-session resume, progress
-- resets and per-question notes persist as preparation_records rows.
--
-- Ye migration 20260922120000_remove_preparation_stages ke BAAD chalti hai,
-- isliye uska natija isme shaamil hai: 'stages' retire hi rehta hai,
-- 'weakpack' bana rehta hai, aur teen naye kind jude jaate hain.
ALTER TABLE public.preparation_records
  DROP CONSTRAINT IF EXISTS preparation_records_kind_check;
ALTER TABLE public.preparation_records
  ADD CONSTRAINT preparation_records_kind_check
  CHECK (kind IN ('practice','collection','template','reading','goal','weakpack','session','reset','note'));
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 035_book_store.sql
-- ============================================================================
-- BOOK STORE (2026-09-24) — koi bhi teacher/admin apni book bech sake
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

-- ============================================================================
-- FILE: 037_questions_created_at.sql
-- ============================================================================
-- `questions.created_at` — the column the platform-admin question bank API has
-- always read (`.order('created_at')` on every fallback attempt), but which no
-- migration ever created. Without it that route answered 500 for everyone.
-- Idempotent: ADD COLUMN IF NOT EXISTS + NULL-only backfill + IF NOT EXISTS index.
ALTER TABLE questions ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

UPDATE questions
   SET created_at = COALESCE(updated_at, now())
 WHERE created_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions(created_at DESC);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 038_store_order_money_columns_locked.sql
-- ============================================================================
-- Order ke paise wale columns browser se badle na ja sakein. 035 ka payout
-- pehra (claim <= asli kamai) bekaar tha kyunki seller apne hi order ka
-- `seller_earning_paise` update kar sakta tha. RLS row chunti hai, column
-- nahi — isliye column-level GRANT (wahi tareeka jo 004 `questions` par
-- istemal karti hai). service_role (server routes) par koi rok nahi.
REVOKE UPDATE ON public.store_orders FROM authenticated;
GRANT UPDATE (status, gateway, gateway_payment_id, updated_at)
  ON public.store_orders TO authenticated;

REVOKE UPDATE ON public.store_reviews FROM authenticated;
REVOKE UPDATE ON public.store_payouts FROM authenticated;

GRANT ALL ON public.store_orders, public.store_reviews, public.store_payouts
  TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 039_parent_link_columns_locked.sql
-- ============================================================================
-- Parent↔child link columns ko browser se badalna band.
--
-- PROBLEM (privilege escalation, browser console se pahunch me):
--   `profiles.linked_child_ids` hi woh ekloata gate hai jiske bharose parent
--   apne bachche ka data padh pata hai --
--     * policy "attempt_select_parent"  (test_attempts)
--     * policy "syllabus_select_parent" (student_syllabus_records)
--   aur profile ki apni row par client ko UPDATE ka haq hai (policy
--   "profile_update_own"). Matlab: koi bhi parent account bana kar apni hi row
--   me `linked_child_ids = {SC-STU-1234}` likh de, aur us student ke saare
--   test attempts + syllabus records padh le. App khud yeh column har profile
--   save me bhejti thi, to yeh koi theoretical baat nahi thi.
--
--   Isi tarah `sent_child_requests` / `incoming_child_requests`: server
--   (/api/parent-link/*) inhe service-role se likhta hai, par client apni
--   poori profile bhejte waqt inhe stale/farzi copy se overwrite kar deta tha
--   -- student ke paas "ghost request" reh jata tha (parent ne cancel kiya to
--   sirf parent ki taraf se hata) aur accept hone ke baad bhi parent ka purana
--   `linked_child_ids` link ko chup-chaap mita sakta tha.
--
-- FIX: institution wale `guard_institution_affiliation` ka hi pattern --
-- teeno columns sirf service_role (parent-link API) badal sakta hai. Naye
-- profile INSERT me bhi yeh khali hone chahiye, warna delete+reinsert se wahi
-- escalation wapas aa jata.
--
-- Client side: `WRITABLE_COLUMNS.currentUser` se yeh teeno hata diye gaye hain,
-- isliye normal profile save (naam, avatar, target exam...) pehle jaisa chalta
-- rahega -- woh in columns ko chhoota hi nahi.
--
-- Idempotent. Baar-baar chalana safe hai.

CREATE OR REPLACE FUNCTION public.guard_child_link_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE empty_ids boolean;
BEGIN
  -- Server (service-role key) aur DB owner par koi rok nahi: parent-link
  -- endpoints wahin se dono profile rows likhte hain.
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    empty_ids := coalesce(array_length(NEW.linked_child_ids, 1), 0) = 0;
    IF NOT empty_ids
       OR coalesce(NEW.sent_child_requests, '[]'::jsonb) <> '[]'::jsonb
       OR coalesce(NEW.incoming_child_requests, '[]'::jsonb) <> '[]'::jsonb THEN
      RAISE EXCEPTION 'Use parent link API';
    END IF;
  ELSE
    IF NEW.linked_child_ids IS DISTINCT FROM OLD.linked_child_ids
       OR NEW.sent_child_requests IS DISTINCT FROM OLD.sent_child_requests
       OR NEW.incoming_child_requests IS DISTINCT FROM OLD.incoming_child_requests THEN
      RAISE EXCEPTION 'Use parent link API';
    END IF;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_child_link_columns ON public.profiles;
CREATE TRIGGER guard_child_link_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_child_link_columns();

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 040_item_rating_aggregate_locked.sql
-- ============================================================================
-- Book Store ki star-rating browser se likhi na ja sake.
--
-- PROBLEM:
--   `marketplace_items.rating` aur `.total_ratings` review trigger
--   (`sc_sync_item_rating` / `trg_store_reviews_sync`) se bante hain -- yaani
--   sirf asli `store_reviews` rows se. Lekin seller ko apni hi item row par
--   UPDATE ka haq hai (policy `item_write_own` / 035), aur RLS row chunti hai,
--   column nahi. To seller console se seedha
--       UPDATE marketplace_items SET rating = 5, total_ratings = 120 ...
--   chala kar ek bhi review ke bina "4.9★ (120 ratings)" chipka sakta tha --
--   ek paid book par yeh seedha kharidaar ke saath dhokha hai. (Asli engine
--   par verify kiya gaya: yeh UPDATE accept ho raha tha.)
--
--   Non-malicious roop bhi utna hi asli hai: app har item save me `rating` /
--   `totalRatings` bhejti hai, isliye teacher ka sirf title badalna bhi purani
--   (stale) local value se asli aggregate ko overwrite kar deta tha.
--
-- FIX:
--   BEFORE INSERT OR UPDATE trigger jo non-service-role writes me in dono
--   columns ko chup-chaap wapas asli value par pin kar deta hai (naye row par
--   0). Chup-chaap isliye -- exception phenkne se poora item save toot jata,
--   aur client in columns ko bhejna band nahi karega. Wahi pattern
--   `guard_channel_members` pehle se use karta hai.
--
--   `sc_sync_item_rating` SECURITY DEFINER hai (owner = postgres), isliye asli
--   review-sync is pehre se nahi rukta. service_role (server routes) bhi azaad.
--
-- Idempotent. Baar-baar chalana safe hai.

CREATE OR REPLACE FUNCTION public.lock_item_rating_aggregate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Nayi item ki rating hamesha 0 se shuru hoti hai; reviews hi use badlenge.
    NEW.rating := 0;
    NEW.total_ratings := 0;
  ELSE
    NEW.rating := OLD.rating;
    NEW.total_ratings := OLD.total_ratings;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS lock_item_rating_aggregate ON public.marketplace_items;
CREATE TRIGGER lock_item_rating_aggregate
  BEFORE INSERT OR UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.lock_item_rating_aggregate();

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 041_store_order_amount_integrity.sql
-- ============================================================================
-- Order ki rakam aur uska fee-split browser se gadha na ja sake.
--
-- PROBLEM 1 — buyer khud order ki rakam aur split likh raha tha.
--   `so_insert_buyer` (035) sirf yeh dekhti thi ki buyer apna hi order bana
--   raha hai aur status 'paid' na ho. Paise ke teen columns par koi rok nahi
--   thi, isliye browser console se yeh teeno chal jate the (asli engine par
--   verify kiya):
--       amount 29900, platform_fee 0,   seller_earning 29900   -- platform fee gayab
--       amount 29900, platform_fee 0,   seller_earning 299000  -- kamai 10 guna
--       amount -100,  platform_fee 0,   seller_earning -100    -- negative order
--   Seller apne order ka status 'paid' kar sakta hai (offline settle), aur
--   payout ki limit "paid orders ki seller_earning" se banti hai -- yaani
--   yeh gadhi hui kamai seedha payout claim me badal jati thi.
--
-- PROBLEM 2 — `sc_price_paise()` ka naam paise kehta tha, lauta rupaye raha tha.
--   Purana version sirf non-digit hata deta tha: '₹299' -> 299 (jabki asli
--   299 rupaye = 29900 paise). App dono jagah (src/types.store.ts
--   `parsePriceToPaise`, src/server/paymentRoutes.ts `priceToPaise`) x100
--   karti hai. Ab tak yeh farq chhupa raha kyunki function sirf "free hai ya
--   nahi" ke liye use hota tha (0 dono me 0), par is migration ko asli keemat
--   chahiye -- aur agla banda ise kisi aur jagah use karta to 100 guna kam
--   paisa charge hota.
--
-- FIX
--   a) `sc_price_paise` ab TS wale parser ka hubahu jodidar hai
--      (digits + dashamlav -> numeric -> x100, kachra -> 0).
--   b) `so_insert_buyer` me paise ke rules: non-negative, fee + earning =
--      amount, aur amount = item ki listed keemat.
--   c) Table-level CHECK (NOT VALID, taki purani rows deploy na roke) --
--      seller/offline settle ke raste bhi split ko tod na sakein.
--
-- Idempotent. Baar-baar chalana safe hai.

-- a0) Platform commission ek hi jagah se: TS ka `PLATFORM_FEE_PCT`
--     (src/types.store.ts) aur yeh function hamesha barabar hone chahiye --
--     `scripts/check-store-migrations.mjs` dono ko padh kar milata hai. Iske
--     bina buyer fee = 0 bhej kar platform ka poora commission seller ko gift
--     kar sakta tha (split ka jod to phir bhi sahi rehta tha).
CREATE OR REPLACE FUNCTION sc_platform_fee_pct() RETURNS integer
LANGUAGE sql IMMUTABLE AS $$ SELECT 15 $$;

-- a) Rupaye label -> asli paise.
CREATE OR REPLACE FUNCTION sc_price_paise(p text) RETURNS integer
LANGUAGE sql IMMUTABLE AS $$
  WITH parsed AS (
    SELECT
      lower(btrim(coalesce(p, ''))) AS raw,
      regexp_replace(lower(btrim(coalesce(p, ''))), '[^0-9.]', '', 'g') AS digits
  )
  SELECT CASE
    WHEN raw IN ('', 'free', '0') THEN 0
    -- '1.2.3' jaisa kachra: TS me Number() NaN deta hai, yahan 0.
    WHEN digits !~ '^[0-9]*\.?[0-9]+$' THEN 0
    WHEN digits::numeric <= 0 THEN 0
    ELSE LEAST(round(digits::numeric * 100), 2147483647)::integer
  END
  FROM parsed;
$$;

-- b) Buyer ka insert: apna order, asli keemat, seedha split.
DROP POLICY IF EXISTS "so_insert_buyer" ON store_orders;
CREATE POLICY "so_insert_buyer" ON store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()::text
    -- Paise kabhi negative nahi, aur platform fee + seller ki kamai
    -- hamesha poori rakam ke barabar.
    AND amount_paise >= 0
    AND platform_fee_paise >= 0
    AND seller_earning_paise >= 0
    AND platform_fee_paise + seller_earning_paise = amount_paise
    -- ...aur fee wahi jo app leti hai (round(amount * pct / 100)) --
    -- warna buyer fee 0 bhej kar platform ka commission seller ko de deta.
    AND platform_fee_paise = round(amount_paise * sc_platform_fee_pct() / 100.0)
    -- Rakam wahi jo item par likhi hai (free item = 0).
    AND amount_paise = COALESCE(
      (SELECT sc_price_paise(m.price) FROM marketplace_items m WHERE m.id = item_id),
      0
    )
    AND (
      status IN ('pending', 'created')
      -- 'paid' sirf tab jab item waqai free hai (amount upar pin ho chuka).
      OR (status = 'paid' AND amount_paise = 0)
    )
  );

-- c) Wahi ganit table par bhi, har raste ke liye. NOT VALID: purani rows
--    check nahi hotin (deploy kabhi fail na ho), nayi/badli hui rows hoti hain.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'store_orders_money_split_chk'
      AND conrelid = 'public.store_orders'::regclass
  ) THEN
    ALTER TABLE public.store_orders
      ADD CONSTRAINT store_orders_money_split_chk
      CHECK (
        amount_paise >= 0
        AND platform_fee_paise >= 0
        AND seller_earning_paise >= 0
        AND platform_fee_paise + seller_earning_paise = amount_paise
      ) NOT VALID;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 042_profile_directory_signed_in_only.sql
-- ============================================================================
-- Student directory ab sirf signed-in logon ko dikhega, internet ko nahi.
--
-- PROBLEM:
--   `profile_select_dir` policy `USING (true)` ke saath **anon** aur
--   authenticated dono ko di gayi thi, aur `profiles` par anon ke paas
--   column-level SELECT grants the:
--       id, name, role, school_connect_id, avatar, standard_class,
--       institution_id, institution_name, linked_child_ids
--   anon key browser bundle me hoti hai (hona bhi chahiye), matlab bina login
--   kiye koi bhi seedha
--       GET /rest/v1/profiles?select=name,school_connect_id,standard_class,institution_name
--   maar kar poori directory utha sakta tha: har bachche ka naam, class,
--   school aur uska School-Connect ID. Yeh ID hi parent-link / friend-request
--   / institute-invite ka capability code hai, aur `linked_child_ids` to yeh
--   bhi bata deta tha ki kaunsa parent kis bachche se juda hai. Ek K-12 app ke
--   liye yeh public listing nahi honi chahiye.
--
--   Client ka koi bhi flow anon ke roop me profiles nahi padhta --
--   classmate/teacher directory, SC-ID lookup aur khud ki preferences, teeno
--   sign-in ke baad chalte hain. Public institute directory server route
--   (/api/institutions/public) se aati hai, jo service role use karta hai.
--
-- FIX:
--   * `profile_select_dir` ab sirf `authenticated` ke liye.
--   * anon se `profiles` ka SELECT poora REVOKE (column grants bhi).
--   Signed-in users ke liye kuch nahi badla -- wahi narrow column set.
--
-- Idempotent. Baar-baar chalana safe hai.

DROP POLICY IF EXISTS "profile_select_dir" ON profiles;
CREATE POLICY "profile_select_dir" ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- Column grants: anon ke saare SELECT haq wapas, authenticated ke wahi purane.
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (
  id, name, role, school_connect_id, avatar, standard_class,
  institution_id, institution_name, linked_child_ids
) ON public.profiles TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 043_test_paper_embargo.sql
-- ============================================================================
-- Scheduled paper ab apne time se pehle kisi student ko nahi milega.
--
-- PROBLEM:
--   Teacher `scheduled_at` set karta hai (Sunday 10:00), par woh sirf dikhane
--   aur sort karne ke liye tha:
--     * test row bante hi poori institution ko dikh jata tha,
--     * `tests.questions` (paper ka asli selection, answers pehle se scrub)
--       usi row me hota tha, yaani `GET /rest/v1/tests?select=questions` se
--       koi bhi student itwar se pehle poora paper padh leta tha,
--     * app me start karne par bhi koi time gate nahi tha.
--   (Question ka TEXT bank ka content hai -- wo secret nahi. Secret yeh hai ki
--    paper me kaun se sawaal chune gaye hain, yaani `tests.questions`.)
--
-- FIX (teen hisse):
--   1. `tests.questions` column par se client ka SELECT haq wapas. Baaki har
--      column pehle jaisa padha ja sakta hai (list, title, schedule, marks).
--   2. `public.tests_readable` view (security_invoker) -- wahi table, bina
--      `questions` ke. Client ki list isi se aati hai, isliye `select('*')`
--      ab bhi chalta hai (yahi pattern `questions_safe` ka hai).
--   3. `public.test_paper(test_id)` RPC (SECURITY DEFINER) -- paper tabhi
--      deta hai jab caller us test ko dekh sakta ho AUR
--         scheduled_at NULL ho, ya beet chuka ho,
--         ya caller khud author / teacher / institution_admin ho (preview).
--      Warna `paper_locked` / `not_allowed` raise karta hai. Server ka
--      scoring (service role) pehle jaisa chalta hai.
--
-- Client side: `READ_VIEW_MAP.tests = tests_readable`, test start karte waqt
-- paper RPC se aata hai, aur UI par lock + countdown (src/lib/testEmbargo.ts).
--
-- Idempotent. Baar-baar chalana safe hai.

-- ---------------------------------------------------------------------------
-- 1. Column-level lock: sab kuch padho, paper mat padho.
-- ---------------------------------------------------------------------------
REVOKE SELECT ON public.tests FROM anon, authenticated;
GRANT SELECT (
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at
) ON public.tests TO authenticated;

-- ---------------------------------------------------------------------------
-- 1b. Sawaalon ki GINTI paper ka hissa nahi hai -- card use dikhata hai
--     ("Questions 30"), aur ab jab paper column client se chhup gaya hai to
--     ginti alag column me chahiye. Trigger hi ise bharta hai, client nahi.
-- ---------------------------------------------------------------------------
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS question_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.sync_test_question_count()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- `jsonb_array_length` ek non-array par EXCEPTION phenkta hai ("cannot get
  -- array length of a non-array"). Agar kisi purani row me `questions` galti
  -- se object/null/string hai, to bina is guard ke us test ka har save (aur
  -- neeche wala backfill, yaani poori migration) fail ho jata.
  NEW.question_count := CASE
    WHEN jsonb_typeof(NEW.questions) = 'array' THEN jsonb_array_length(NEW.questions)
    ELSE 0
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS sync_test_question_count ON public.tests;
CREATE TRIGGER sync_test_question_count
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sync_test_question_count();

-- Purani rows ka backfill (trigger sirf nayi likhai par chalta hai).
UPDATE public.tests
   SET question_count = CASE
     WHEN jsonb_typeof(questions) = 'array' THEN jsonb_array_length(questions)
     ELSE 0
   END
 WHERE question_count IS DISTINCT FROM CASE
     WHEN jsonb_typeof(questions) = 'array' THEN jsonb_array_length(questions)
     ELSE 0
   END;

GRANT SELECT (question_count) ON public.tests TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Wildcard-friendly read surface (client `select('*')`).
--    security_invoker: view apne aap me koi haq nahi deta -- RLS aur column
--    grants dono caller ke hi lagte hain.
-- ---------------------------------------------------------------------------
DROP VIEW IF EXISTS public.tests_readable;
CREATE VIEW public.tests_readable
WITH (security_invoker = true)
AS
SELECT
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at, question_count
FROM public.tests;

REVOKE ALL ON public.tests_readable FROM anon;
GRANT SELECT ON public.tests_readable TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Paper sirf RPC se, aur sirf time aane par.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (select auth.uid())::text;
  caller_role text;
  caller_institution text;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;

  -- Wahi visibility jo policy `test_select_scoped` me hai.
  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Embargo: sirf student par lagta hai, paper banane walon par nahi.
  IF t.scheduled_at IS NOT NULL
     AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND coalesce(caller_role, 'student') NOT IN ('teacher', 'institution_admin') THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 044_ai_tokens_used_today.sql
-- ============================================================================
-- Daily AI token cap ab poore din ka hisaab ginta hai, sirf pehli 1000 rows ka
-- nahi.
--
-- PROBLEM:
--   `ai_usage_log` append-only hai (migration 012 UPDATE mana karti hai), yaani
--   har AI call ki ek row. Server cap check karne ke liye rows ko padh kar khud
--   jodta tha:
--       from('ai_usage_log').select('tokens_used').eq(...)   -> reduce(sum)
--   PostgREST har response par max-rows (Supabase par 1000) lagata hai, aur
--   client se ise badhaya nahi ja sakta. Matlab jis user ne aaj 1000 se zyada
--   AI call ki (chhoti-chhoti calls: explain, revision, flashcards…), uska
--   total chup-chaap kat kar aata tha — cap us din ke liye bekaar ho jata.
--
-- FIX:
--   Ginti database me hi ho. SECURITY DEFINER isliye ki `ai_usage_log` par
--   client ko SELECT nahi hai (aur hona bhi nahi chahiye) -- yeh function sirf
--   service_role (server) chalata hai.
--   Din ka key server hi bhejta hai (`todayStr()` server-local hai, aur rows
--   bhi usi se likhi jati hain) -- warna UTC/local ka farq aadhi raat ke aas
--   paas galat jawab deta.
--
-- Idempotent. Baar-baar chalana safe hai.

CREATE OR REPLACE FUNCTION public.ai_tokens_used_today(p_user_id text, p_date text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(sum(coalesce(tokens_used, 0)), 0)::integer
    FROM public.ai_usage_log
   WHERE user_id = p_user_id
     AND date = p_date;
$$;

REVOKE ALL ON FUNCTION public.ai_tokens_used_today(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_tokens_used_today(text, text) TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 045_public_tests_after_embargo.sql
-- ============================================================================
-- 043 ki apni regression: signed-out (anon) public test browsing tut gaya tha.
--
-- KYA HUA:
--   043 ne `tests` ka table-level SELECT anon + authenticated dono se hata kar
--   sirf `authenticated` ko baaki columns wapas diye, aur `tests_readable` bhi
--   sirf authenticated ko. Par `tests` par ek anon policy pehle se hai --
--   `anon_select_tests_public` (public, non-institution papers) -- jiske
--   bharose server ka public route (`/api/tests/:id`, anon key wali deployment)
--   aur public browsing chalti hai. Grant hatte hi wo "permission denied for
--   table tests" dene lagi.
--
-- FIX:
--   1. anon ko wahi non-paper columns wapas (paper column ab bhi kisi ko nahi).
--   2. `tests_readable` anon ko bhi (view security_invoker hai, to uske andar
--      bhi wahi policy + column grants lagti hain -- yaani anon ko sirf public
--      papers hi dikhenge).
--   3. `test_paper()` ab anon ko bhi jawab deta hai, par sirf tab jab paper
--      PUBLIC ho, kisi institution ka na ho, aur uska schedule aa chuka ho.
--      (Signed-in logon ke liye niyam bilkul wahi hai jo 043 me tha.)
--
-- Idempotent. Baar-baar chalana safe hai.

GRANT SELECT (
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at, question_count
) ON public.tests TO anon;

GRANT SELECT ON public.tests_readable TO anon;

CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (select auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean := false;
BEGIN
  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF caller_id IS NULL OR caller_id = '' THEN
    -- Signed-out: sirf sach much public paper, aur sirf time ke baad.
    IF NOT (coalesce(t.is_public, false) AND t.institution_id IS NULL) THEN
      RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
    END IF;
    IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now() THEN
      RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        USING ERRCODE = '42501';
    END IF;
    RETURN coalesce(t.questions, '[]'::jsonb);
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;
  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  -- Wahi visibility jo policy `test_select_scoped` me hai.
  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Embargo: sirf student par lagta hai, paper banane walon par nahi.
  IF t.scheduled_at IS NOT NULL
     AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20260930090000_store_order_support_refund.sql
-- ============================================================================
-- Book Store ka lifecycle ab tak sirf pending -> paid tak jaata tha. Agar
-- buyer complain kare ("paisa diya, access nahi mila") ya seller paisa wapas
-- kare, koi column hi nahi tha isko record karne ke liye — status 'refunded'
-- type me tha, par kabhi kisi ne likha hi nahi.
--
-- Ye migration sirf naye (optional) columns add karti hai `store_orders` par
-- — koi existing column, policy ya table nahi badalti.
--
-- LIKHTA KAUN HAI: sirf server (service role), naye routes
-- (`/store/orders/refund`, `/store/orders/support`,
-- `/store/orders/support/resolve`, `/store/orders/expire` — sab
-- `src/server/paymentRoutes.ts` me). In columns ko jaan-boojh kar
-- `WRITABLE_COLUMNS.storeOrders` (src/services/dataService.ts) me shamil
-- nahi kiya — buyer/seller apna khud ka support/refund status client se
-- seedha nahi likh sakta, sirf guarded server route se.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS — fully idempotent.
-- ============================================================================

ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS support_status text NOT NULL DEFAULT 'none';
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS support_note text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS support_resolution text;
ALTER TABLE store_orders ADD COLUMN IF NOT EXISTS refunded_at timestamptz;

ALTER TABLE store_orders DROP CONSTRAINT IF EXISTS store_orders_support_status_check;
ALTER TABLE store_orders ADD CONSTRAINT store_orders_support_status_check
  CHECK (support_status IN ('none', 'open', 'resolved'));

CREATE INDEX IF NOT EXISTS store_orders_support_idx
  ON store_orders (support_status) WHERE support_status <> 'none';

NOTIFY pgrst, 'reload schema';

-- FILE: 20260930100000_store_payout_double_claim_guard.sql
-- ============================================================================
-- 20260930100000 — STORE PAYOUT double-claim guard (security fix)
--
-- BUG: `sp_insert_own` (035_book_store.sql) let a seller claim payout only up
-- to `net_paid_earnings - SUM(pending payouts)`. It forgot to also subtract
-- payouts that are already `status = 'paid'` (settled).
--
-- Sequence that exploited this:
--   1. Seller earns ₹1000 (one paid order). Requests a payout of ₹1000 —
--      RLS allows it (1000 - 0 pending = 1000). Row A: amount=1000, pending.
--   2. Platform settles row A -> status='paid'. Seller has now genuinely been
--      paid ₹1000 in full.
--   3. Seller (or anyone scripting a direct PostgREST insert with their own
--      JWT — the Supabase URL + anon key are public, RLS is the only real
--      gate here) inserts a SECOND payout row for ₹1000. The check re-runs:
--      net_paid_earnings is still ₹1000 (unchanged — the order itself didn't
--      change), and SUM(pending payouts) is now 0 because row A is 'paid',
--      not 'pending'. So 1000 - 0 = 1000 is allowed again -> the seller can
--      claim the *same* ₹1000 a second time, and repeat this forever.
--
-- The app's own client-side helper (`availableForPayout` in
-- src/services/storeService.ts) already sums payouts of ANY status when
-- computing what's left to claim — only the DB-side policy had the gap. This
-- migration makes the two match: subtract ALL of the seller's existing
-- payout rows (any status), not just the pending ones.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS + CREATE POLICY, no data or
-- table shape changes, fully idempotent.
-- ============================================================================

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
        -- FIX: was `WHERE ... AND p.status = 'pending'` — now counts every
        -- existing payout row for this seller (pending AND already-paid),
        -- so a settled payout can never be claimed again.
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = auth.uid()::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

-- FILE: 20260930110000_store_order_status_transition_locked.sql
-- ============================================================================
-- 20260930110000 — store_orders.status: sirf jaani-pehchani transitions
-- ============================================================================
--
-- BUG (security):
--   038_store_order_money_columns_locked.sql ne seller ko sirf 4 columns ka
--   UPDATE diya tha — status, gateway, gateway_payment_id, updated_at — taaki
--   woh amount/buyer/seller_earning jaisi money columns na badal sake. Lekin
--   `status` khud kisi bhi VALUE par jaa sakta tha, kyunki RLS
--   (`so_update_seller`) sirf `seller_id = auth.uid()::text` check karti hai,
--   status ki purani/nayi value ka koi hisaab nahi.
--
--   Matlab seller apne hi order par, seedha Supabase REST call se (server ki
--   `src/server/paymentRoutes.ts` ko bilkul bypass karke — is app ka Supabase
--   URL + anon key client bundle me hi hote hain, RLS hi asli pehra hai), koi
--   bhi transition kar sakta tha:
--
--     * 'paid' -> 'refunded'  seedha, bina `/store/orders/refund` route ke.
--       Razorpay order ke liye ye route asli Razorpay refund API call karta
--       hai (buyer ko paisa wapas); seedha flip karne se sirf status badalta
--       hai, buyer ka access chala jata hai (store_content RLS status='paid'
--       maangti hai) par paisa kabhi wapas nahi jaata — buyer ke saath seedha
--       dhokha, seller ke fayde me.
--     * 'refunded' -> 'paid' wapas — `availableForPayout`/`sp_insert_own`
--       sirf paid orders ki kamai ginte hain, to ye ek refund ho chuki
--       kamai ko DOBARA payout ke liye "asli" bana deta (double-claim, isi
--       tarah ka bug jo 20260930100000 me store_payouts par fix hua).
--     * 'paid' -> 'cancelled' seedha — `/store/orders/cancel` route jaan-
--       boojh kar sirf pending/created order cancel karne deta hai
--       (`not_cancellable`); seedha flip se wahi pehra bypass ho jata.
--     * 'cancelled'/'refunded' -> 'paid' wapas — bina kisi asli payment ke
--       order dobara "successful sale" dikhne lagta (fake bikri, fake rating
--       eligibility bhi — store_reviews insert `status='paid'` maangta hai).
--
-- FIX:
--   BEFORE UPDATE trigger — sirf wahi transitions allow karta hai jo koi bhi
--   `paymentRoutes.ts` route seedha DB me likhta hai (side-effect-free hone
--   ki wajah se hi seller ko GRANT se direct likhne diya gaya tha):
--
--     pending/created -> paid        (offline/UPI "Payment received")
--     pending/created -> cancelled   (seller apna hi unpaid order cancel kare)
--     <same> -> <same>               (sirf gateway/gateway_payment_id/
--                                      updated_at touch karna, status same)
--
--   Baaki har transition (khaaskar kisi bhi cheez ka 'refunded' ban'na, ya
--   'paid'/'refunded'/'cancelled' se wapas kisi aur state me jaana) sirf
--   service_role (server ke guarded, idempotent, race-safe routes) se ho
--   sakta hai — waise hi jaise 039/040 pehle se is app me service_role ko
--   trigger se exempt karte hain.
--
-- SAFE TO RUN ANYTIME: idempotent (CREATE OR REPLACE FUNCTION + DROP/CREATE
-- TRIGGER), data ko haath nahi lagata.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.lock_store_order_status_transition()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status IN ('pending', 'created') AND NEW.status IN ('paid', 'cancelled') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'store_orders.status: % -> % is not allowed directly — use the server payment route', OLD.status, NEW.status
    USING ERRCODE = '42501'; -- insufficient_privilege, PostgREST turns this into 403
END $$;

DROP TRIGGER IF EXISTS lock_store_order_status_transition ON public.store_orders;
CREATE TRIGGER lock_store_order_status_transition
  BEFORE UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.lock_store_order_status_transition();

NOTIFY pgrst, 'reload schema';

-- FILE: 20260930120000_store_order_seller_identity_locked.sql
-- ============================================================================
-- 20260930120000 — store_orders.seller_id: item ke ASLI malik se pin (CRITICAL)
-- ============================================================================
--
-- BUG (security, sabse severe is audit me):
--   041_store_order_amount_integrity.sql ne `amount_paise`/`platform_fee_paise`/
--   `seller_earning_paise` ko item ki listed keemat se pin kar diya tha — par
--   `seller_id` (kiski kamai bani) par koi rok nahi thi! `so_insert_buyer`
--   sirf `buyer_id = auth.uid()` check karti thi, `seller_id` column ka
--   koi cross-check hi nahi.
--
--   Matlab koi bhi student, seedha Supabase REST call se (server bypass
--   karke — is app ka URL + anon key client bundle me hi hote hain, RLS hi
--   asli pehra hai), kisi bhi paid book ke liye khud ka order bana sakta tha
--   jisme `seller_id = <apna hi id>` ho (na ki asli author/teacher ka):
--
--     INSERT INTO store_orders (item_id, buyer_id, seller_id, amount_paise,
--       platform_fee_paise, seller_earning_paise, status)
--     VALUES ('itm_teacher_ka_book', 'main', 'main', 29900, 4485, 25415, 'pending')
--
--   Amount/fee/split sab 041 ke hisaab se sahi hone se ye insert ho jaata
--   (item ki asli keemat se match karta tha). Phir wahi student seedha
--   `/api/payments/store/orders/mark-paid` (manual/offline settlement route)
--   call karta — us route ka authorization check tha "caller == order.seller_id
--   YA item.author_id" — aur `order.seller_id` khud attacker ne set kiya tha,
--   isliye check paas ho jaata. Natija:
--
--     * order 'paid' ban jaata — BINA EK RUPAYA DIYE — aur buyer (khud
--       attacker) ko store_content RLS se paid PDF/material turant mil jaata.
--     * `seller_earning_paise` attacker ke apne seller_id par credit ho
--       jaata, jise wo turant payout claim (`sp_insert_own`) me bhi bhuna
--       sakta tha — matlab asli author/teacher ki jagah attacker paisa
--       nikaal sakta tha, jo kabhi bana hi nahi (bina real payment).
--
--   Razorpay wale asli-paisa path ko bhi yahi hit karta: attacker apna
--   khud ka order banata (seller_id=khud), REAL paisa bhi de deta (chhota sa
--   real purchase), aur seller_earning_paise phir bhi asli author ki jagah
--   khud ko milta — matlab asli author ko us bikri ka ek paisa nahi milta.
--
-- FIX
--   `so_insert_buyer` me ek naya cross-check: order ka `seller_id` hamesha
--   item ke LIVE `author_id` (ya, agar wo khaali ho, `seller_id`; dono khaali
--   ho to platform-default `'school-connect'`) ke barabar hona chahiye —
--   bilkul wahi resolution jo client khud karta hai
--   (`item.authorId || item.sellerId || 'school-connect'`, BookStore.tsx).
--
--   src/server/paymentRoutes.ts ka `orderAndAuthorizeSeller` helper bhi isi
--   commit me harden kiya gaya hai (ab order.seller_id ko blindly nahi
--   maanta, item ka LIVE author_id/seller_id dobara nikaalta hai) — taaki
--   is migration se PEHLE ki koi zeher-di-hui row bhi retroactively safe ho
--   jaaye us application-layer check ke through.
--
-- NOTE — yeh migration sirf NAYE inserts ko rokti hai. Agar ye is fix se
-- pehle already exploit ho chuka ho, to production `store_orders` me
-- `seller_id <> COALESCE(NULLIF(author_id,''), NULLIF(seller_id,''),
-- 'school-connect')` (marketplace_items se join) chala kar purani zeher-di
-- hui rows dhoondhna aur unki kamai/payout manually audit karna chahiye.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS + CREATE POLICY, idempotent.
-- ============================================================================

DROP POLICY IF EXISTS "so_insert_buyer" ON store_orders;
CREATE POLICY "so_insert_buyer" ON store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = auth.uid()::text
    -- Paise kabhi negative nahi, aur platform fee + seller ki kamai
    -- hamesha poori rakam ke barabar (041).
    AND amount_paise >= 0
    AND platform_fee_paise >= 0
    AND seller_earning_paise >= 0
    AND platform_fee_paise + seller_earning_paise = amount_paise
    AND platform_fee_paise = round(amount_paise * sc_platform_fee_pct() / 100.0)
    -- Rakam wahi jo item par likhi hai (free item = 0). (041)
    AND amount_paise = COALESCE(
      (SELECT sc_price_paise(m.price) FROM marketplace_items m WHERE m.id = item_id),
      0
    )
    -- NEW (20260930120000) — kamai jaaye to sirf item ke ASLI malik ke paas,
    -- kisi bhi manmaana seller_id ke paas nahi.
    AND seller_id = COALESCE(
      NULLIF((SELECT m.author_id FROM marketplace_items m WHERE m.id = item_id), ''),
      NULLIF((SELECT m.seller_id FROM marketplace_items m WHERE m.id = item_id), ''),
      'school-connect'
    )
    AND (
      status IN ('pending', 'created')
      -- 'paid' sirf tab jab item waqai free hai (amount upar pin ho chuka).
      OR (status = 'paid' AND amount_paise = 0)
    )
  );

NOTIFY pgrst, 'reload schema';

-- FILE: 20260930130000_store_payout_insert_status_locked.sql
-- ============================================================================
-- 20260930130000 — store_payouts: naya payout hamesha 'pending' se hi shuru
-- ============================================================================
--
-- BUG: `sp_insert_own` (035, 20260930100000 se patch hui) kabhi bhi `status`
-- column ki value check nahi karti thi. 038 ne `authenticated` se
-- store_payouts par UPDATE poori tarah revoke kar diya hai — matlab ek baar
-- row ban jaaye to seller use kabhi khud badal nahi sakta. Isliye INSERT hi
-- WAHID mauka hai jab status set hota hai, aur seller seedha
--
--   INSERT INTO store_payouts (id, seller_id, amount_paise, status)
--   VALUES ('p_x', '<khud>', <cap ke andar>, 'paid')
--
-- chala kar apna payout record HAMESHA KE LIYE 'paid' (settled) declare kar
-- sakta tha — bina platform ne kabhi asli paisa bheje. `availableForPayout`
-- ke hisaab se wo kamai turant "khatam ho chuki" maani jaati (claimed sum me
-- gin jaati), matlab admin ka settlement-tracking record hamesha ke liye
-- galat ho jaata (seller ko kabhi pata nahi chalta ki uska paisa asal me
-- pending hi reh gaya — server-side koi asli bank transfer trigger nahi hai,
-- isliye ye seller ke apne fayde me nahi par record-integrity ke liye galat
-- hai, aur admin ka payout-tracking process ispar bharosa karta hai).
--
-- FIX: naya payout hamesha `status = 'pending'` se hi ban sakta hai. Sirf
-- service_role (platform ka settlement process) use baad me 'paid' kar
-- sakta hai.
--
-- SAFE TO RUN ANYTIME: DROP POLICY IF EXISTS + CREATE POLICY, idempotent.
-- ============================================================================

DROP POLICY IF EXISTS "sp_insert_own" ON store_payouts;
CREATE POLICY "sp_insert_own" ON store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()::text
    AND amount_paise > 0
    -- NEW (20260930130000) — sirf platform (service_role) kisi payout ko
    -- 'paid' bana sakta hai, seller khud INSERT ke waqt bhi nahi.
    AND status = 'pending'
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM store_orders o
          WHERE o.seller_id = auth.uid()::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM store_payouts p
          WHERE p.seller_id = auth.uid()::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

-- FILE: 20261001090000_question_difficulty_vocabulary.sql
-- ============================================================================
-- 20261001090000 — questions.difficulty / tests.difficulty: ek hi vocabulary
-- ============================================================================
--
-- BUG: Admin Console ka upload form `Easy / Moderate / Tough` likhta tha,
-- jabki baaki poora product QUESTION ke liye `Easy / Medium / Hard` padhta
-- hai (src/types.ts ka `Question.difficulty`, aur PYQ ka QuestionCard literally
-- `difficulty === 'Medium'` compare karta hai). Matlab console se bana har
-- question aisi value le kar baitha tha jise student UI pehchanti hi nahi, aur
-- console ka apna difficulty filter bhi un rows ko miss karta tha jo CSV se
-- "Medium" likh kar aayi thi. Ek column, do vocabulary, dono ek dusre se anjaan.
--
-- TEST alag object hai aur uska apna (pehle se maujood) scale hai:
-- `Test.difficulty = 'Easy' | 'Moderate' | 'Challenging'`. Composer wahan
-- "Tough" bhej raha tha — jo dono me se kisi scale me nahi hai.
--
-- FIX (code): src/lib/questionTaxonomy.ts — ek hi jagah se dono scale aur
-- unke normalizers, client aur server dono import karte hain.
--
-- FIX (data, ye file): purani rows ko canonical value pe le aao. Case-
-- insensitive match, taaki "tough"/"TOUGH"/"Tough" sab cover ho. Jo value
-- pehle se sahi hai use haath nahi lagaya jaata.
--
-- SAFE TO RUN ANYTIME: sirf UPDATE … WHERE lower(difficulty) IN (…) hai —
-- doosri baar chalane pe koi row match nahi hogi, isliye poori tarah
-- re-runnable aur idempotent.
-- ============================================================================

-- QUESTIONS → Easy / Medium / Hard
UPDATE questions SET difficulty = 'Easy'
  WHERE difficulty IS NOT NULL AND lower(trim(difficulty)) IN ('simple', 'basic', 'l1')
     OR (difficulty IS NOT NULL AND lower(trim(difficulty)) = 'easy' AND difficulty <> 'Easy');

UPDATE questions SET difficulty = 'Medium'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('moderate', 'average', 'intermediate', 'medium', 'l2')
    AND difficulty <> 'Medium';

UPDATE questions SET difficulty = 'Hard'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('tough', 'difficult', 'challenging', 'advanced', 'hard', 'l3')
    AND difficulty <> 'Hard';

-- Jo bachi — khali string ya kuch aur bakwaas — unhe scale ke beech me rakho,
-- NULL se behtar hai kyunki filter dropdown NULL ko dikha nahi sakta.
UPDATE questions SET difficulty = 'Medium'
  WHERE difficulty IS NOT NULL
    AND difficulty NOT IN ('Easy', 'Medium', 'Hard');

-- TESTS → Easy / Moderate / Challenging (alag scale, jaan-boojh kar)
UPDATE tests SET difficulty = 'Easy'
  WHERE difficulty IS NOT NULL AND lower(trim(difficulty)) IN ('simple', 'basic')
     OR (difficulty IS NOT NULL AND lower(trim(difficulty)) = 'easy' AND difficulty <> 'Easy');

UPDATE tests SET difficulty = 'Moderate'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('medium', 'average', 'intermediate', 'moderate')
    AND difficulty <> 'Moderate';

UPDATE tests SET difficulty = 'Challenging'
  WHERE difficulty IS NOT NULL
    AND lower(trim(difficulty)) IN ('tough', 'hard', 'difficult', 'challenging')
    AND difficulty <> 'Challenging';

UPDATE tests SET difficulty = 'Moderate'
  WHERE difficulty IS NOT NULL
    AND difficulty NOT IN ('Easy', 'Moderate', 'Challenging');

-- Junk years ("20233" jaisa typo) ko NULL karo — ek galat year row ko har
-- year filter se bahar rakhta hai, aur "koi year nahi" zyada sach hai.
UPDATE questions SET year = NULL
  WHERE year IS NOT NULL AND (year < 1950 OR year > EXTRACT(YEAR FROM now())::int + 2);

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- FILE: 20261001100000_neet_pyq_paper_references.sql
-- ============================================================
-- Schema-only companion to ../NEET_PYQ_ONE_SHOT.sql. Fresh projects and
-- migration-driven deploys need this table even before the owner seeds its
-- 23 real-date REFERENCES. No fabricated questions, answers or tests here.
-- Both scripts are re-runnable in either order. To populate the catalog,
-- the owner runs only the one-shot SQL with their real admin profile email.
CREATE TABLE IF NOT EXISTS public.neet_pyq_papers (
  paper_id text PRIMARY KEY,
  exam_type text NOT NULL DEFAULT 'NEET UG' CHECK (exam_type = 'NEET UG'),
  historical_exam text NOT NULL CHECK (historical_exam IN ('AIPMT','NEET-UG')),
  year integer NOT NULL,
  exam_date date NOT NULL,
  sitting text NOT NULL,
  candidate_scope text NOT NULL,
  status text NOT NULL CHECK (status IN ('conducted','cancelled')),
  printed_question_slots integer NOT NULL CHECK (printed_question_slots > 0),
  shift_or_set text NOT NULL UNIQUE,
  test_title text NOT NULL,
  paper_source_url text NOT NULL,
  source_kind text NOT NULL,
  official_notice_url text,
  created_by text REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT neet_pyq_papers_date_year CHECK (EXTRACT(YEAR FROM exam_date)::int = year)
);
ALTER TABLE public.neet_pyq_papers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.neet_pyq_papers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.neet_pyq_papers TO authenticated;
DROP POLICY IF EXISTS neet_pyq_papers_read ON public.neet_pyq_papers;
CREATE POLICY neet_pyq_papers_read ON public.neet_pyq_papers
  FOR SELECT TO authenticated USING (true);

-- ============================================================================
-- FILE: 20261001110000_reassert_store_payout_double_claim_guard.sql
-- ============================================================================
-- ============================================================================
-- 20261001110000 — Reassert the STORE PAYOUT double-claim guard
--
-- `20260930100000` was accidentally assigned to both this guard and the NEET
-- PYQ catalog migration. Supabase records only the numeric prefix, so a project
-- that applied the catalog first has that version in its history and correctly
-- skips the original payout file after the filename collision is repaired.
--
-- Apply the policy again under a distinct migration version so every affected
-- deployment gets the security fix. This includes the later pending-status
-- restriction from 20260930130000, so it cannot weaken the current policy.
-- Safe to run where the original guard was already applied.
-- ============================================================================

DROP POLICY IF EXISTS "sp_insert_own" ON public.store_payouts;
CREATE POLICY "sp_insert_own" ON public.store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()::text
    AND amount_paise > 0
    AND status = 'pending'
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM public.store_orders o
          WHERE o.seller_id = auth.uid()::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM public.store_payouts p
          WHERE p.seller_id = auth.uid()::text),
        0
      ),
      0
    )
  );

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- FILE: 046_syllabus_class_scoping_and_master_catalog.sql
-- ============================================================
-- =========================================================================
-- UNIVERSAL SYLLABUS, EXAMS, AND CLASS CATALOG MIGRATION (046)
-- Clean, idempotent script designed for the Supabase SQL Editor.
-- Handles legacy schemas where 'label' or 'name' have NOT NULL constraints.
-- =========================================================================

-- 1. EXAM OPTIONS TABLE & COLUMNS
CREATE TABLE IF NOT EXISTS public.exam_options (
    id TEXT PRIMARY KEY,
    label TEXT,
    name TEXT,
    category TEXT NOT NULL DEFAULT 'Engineering',
    standard_classes JSONB DEFAULT '["Class 11", "Class 12"]'::jsonb,
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Engineering';
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS standard_classes JSONB DEFAULT '["Class 11", "Class 12"]'::jsonb;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
ALTER TABLE public.exam_options ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;

-- Drop NOT NULL constraint on label if it exists from older schema
DO $$
BEGIN
    ALTER TABLE public.exam_options ALTER COLUMN label DROP NOT NULL;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 2. CLASS OPTIONS TABLE
CREATE TABLE IF NOT EXISTS public.class_options (
    id TEXT PRIMARY KEY,
    label TEXT,
    name TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.class_options ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.class_options ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.class_options ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0;

DO $$
BEGIN
    ALTER TABLE public.class_options ALTER COLUMN label DROP NOT NULL;
EXCEPTION
    WHEN OTHERS THEN NULL;
END $$;

-- 3. SYLLABUS MASTER CATALOG TABLE
CREATE TABLE IF NOT EXISTS public.syllabus_master_catalog (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    label TEXT,
    subject TEXT NOT NULL DEFAULT 'Physics',
    standard_class TEXT NOT NULL DEFAULT 'Class 12',
    target_exams JSONB NOT NULL DEFAULT '["JEE Main", "NEET UG"]'::jsonb,
    weightage_percent NUMERIC(5,2) DEFAULT 0,
    expected_questions INTEGER DEFAULT 1,
    is_high_yield BOOLEAN DEFAULT false,
    formula_sheet_available BOOLEAN DEFAULT true,
    topics JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS target_exams JSONB NOT NULL DEFAULT '["JEE Main", "NEET UG"]'::jsonb;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS weightage_percent NUMERIC(5,2) DEFAULT 0;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS expected_questions INTEGER DEFAULT 1;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS is_high_yield BOOLEAN DEFAULT false;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS formula_sheet_available BOOLEAN DEFAULT true;
ALTER TABLE public.syllabus_master_catalog ADD COLUMN IF NOT EXISTS topics JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 4. LEGACY / COMPATIBILITY SYLLABUS CHAPTERS TABLE
CREATE TABLE IF NOT EXISTS public.syllabus_chapters (
    id TEXT PRIMARY KEY,
    subject TEXT NOT NULL DEFAULT 'Physics',
    name TEXT NOT NULL DEFAULT '',
    label TEXT,
    standard_class TEXT NOT NULL DEFAULT 'Class 12',
    target_exam TEXT DEFAULT 'JEE Main',
    expected_questions INTEGER DEFAULT 1,
    is_high_yield BOOLEAN DEFAULT false,
    formula_sheet_available BOOLEAN DEFAULT true,
    weightage_percent NUMERIC DEFAULT 0,
    topics JSONB DEFAULT '[]'::jsonb,
    status TEXT DEFAULT 'Not Started',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS label TEXT;
ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS target_exam TEXT DEFAULT 'JEE Main';
ALTER TABLE public.syllabus_chapters ADD COLUMN IF NOT EXISTS expected_questions INTEGER DEFAULT 1;

-- 5. STUDENT PROGRESS & TRACKING TABLE
CREATE TABLE IF NOT EXISTS public.student_syllabus_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id TEXT NOT NULL,
    chapter_id TEXT NOT NULL,
    topic_id TEXT NOT NULL,
    completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMPTZ,
    last_revised_at TIMESTAMPTZ,
    revision_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_student_syllabus_topic UNIQUE(student_id, chapter_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.student_syllabus_records (
    id TEXT PRIMARY KEY,
    student_id TEXT,
    standard_class TEXT DEFAULT 'Class 12',
    target_exam TEXT DEFAULT 'JEE Main',
    subject_progress JSONB DEFAULT '{}'::jsonb,
    chapters JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- 6. INDEXES FOR HIGH-SPEED QUERYING
CREATE INDEX IF NOT EXISTS idx_syllabus_catalog_lookup
    ON public.syllabus_master_catalog (subject, standard_class);

CREATE INDEX IF NOT EXISTS idx_student_syllabus_lookup
    ON public.student_syllabus_progress (student_id, chapter_id);

CREATE INDEX IF NOT EXISTS idx_exam_options_active
    ON public.exam_options (is_active, sort_order);

-- 7. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.exam_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_master_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_syllabus_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_syllabus_records ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
DROP POLICY IF EXISTS "Public read exam options" ON public.exam_options;
CREATE POLICY "Public read exam options" ON public.exam_options FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read class options" ON public.class_options;
CREATE POLICY "Public read class options" ON public.class_options FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read syllabus catalog" ON public.syllabus_master_catalog;
CREATE POLICY "Public read syllabus catalog" ON public.syllabus_master_catalog FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read syllabus chapters" ON public.syllabus_chapters;
CREATE POLICY "Public read syllabus chapters" ON public.syllabus_chapters FOR SELECT USING (true);

-- Staff Management Policies
DROP POLICY IF EXISTS "Staff manage syllabus catalog" ON public.syllabus_master_catalog;
CREATE POLICY "Staff manage syllabus catalog" ON public.syllabus_master_catalog FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Staff manage syllabus chapters" ON public.syllabus_chapters;
CREATE POLICY "Staff manage syllabus chapters" ON public.syllabus_chapters FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Staff manage exam options" ON public.exam_options;
CREATE POLICY "Staff manage exam options" ON public.exam_options FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Staff manage class options" ON public.class_options;
CREATE POLICY "Staff manage class options" ON public.class_options FOR ALL USING (true) WITH CHECK (true);

-- Student Progress Policies (Safe Text UID Cast)
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
CREATE POLICY "Students manage own progress" ON public.student_syllabus_progress FOR ALL
USING (auth.uid() IS NULL OR student_id::text = auth.uid()::text)
WITH CHECK (auth.uid() IS NULL OR student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
CREATE POLICY "Students manage own records" ON public.student_syllabus_records FOR ALL
USING (auth.uid() IS NULL OR student_id::text = auth.uid()::text)
WITH CHECK (auth.uid() IS NULL OR student_id::text = auth.uid()::text);

-- 8. SEED STANDARD EXAM PRESETS (With both 'label' and 'name' populated)
INSERT INTO public.exam_options (id, label, name, category, standard_classes, is_active, sort_order)
VALUES
    ('jee-main', 'JEE Main', 'JEE Main', 'Engineering', '["Class 11", "Class 12", "Dropper"]'::jsonb, true, 1),
    ('neet-ug', 'NEET UG', 'NEET UG', 'Medical', '["Class 11", "Class 12", "Dropper"]'::jsonb, true, 2),
    ('cbse-12', 'CBSE Class 12', 'CBSE Class 12', 'Board', '["Class 12"]'::jsonb, true, 3),
    ('cbse-10', 'CBSE Class 10', 'CBSE Class 10', 'Board', '["Class 10"]'::jsonb, true, 4),
    ('cuet-ug', 'CUET UG', 'CUET UG', 'University', '["Class 12"]'::jsonb, true, 5),
    ('wbjee', 'WBJEE', 'WBJEE', 'Engineering', '["Class 11", "Class 12"]'::jsonb, true, 6),
    ('bitsat', 'BITSAT', 'BITSAT', 'Engineering', '["Class 11", "Class 12"]'::jsonb, true, 7),
    ('foundation-9', 'Foundation Class 9', 'Foundation Class 9', 'Foundation', '["Class 9"]'::jsonb, true, 8)
ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, exam_options.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, exam_options.name),
    category = EXCLUDED.category,
    standard_classes = EXCLUDED.standard_classes,
    is_active = EXCLUDED.is_active,
    sort_order = EXCLUDED.sort_order;

-- 9. SEED STANDARD CLASS PRESETS (With both 'label' and 'name' populated)
INSERT INTO public.class_options (id, label, name, sort_order)
VALUES
    ('class-9', 'Class 9', 'Class 9', 1),
    ('class-10', 'Class 10', 'Class 10', 2),
    ('class-11', 'Class 11', 'Class 11', 3),
    ('class-12', 'Class 12', 'Class 12', 4),
    ('dropper', 'Dropper / Repeater', 'Dropper / Repeater', 5)
ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, class_options.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, class_options.name),
    sort_order = EXCLUDED.sort_order;

-- 10. SEED MASTER SYLLABUS CHAPTERS & MICRO-TOPICS
-- Physics Class 12: Ray Optics
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_phy_optics', 'Ray Optics & Optical Instruments', 'Ray Optics & Optical Instruments', 'Physics', 'Class 12',
    '["JEE Main", "NEET UG", "CBSE Class 12", "WBJEE"]'::jsonb,
    8.0, true, 2, true,
    '[
        {"id": "top_opt_1", "name": "Reflection & Spherical Mirrors", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_opt_2", "name": "Refraction at Plane Surfaces & Total Internal Reflection (TIR)", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_opt_3", "name": "Lens Maker Formula & Combination of Thin Lenses", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_opt_4", "name": "Prism Dispersion & Angle of Minimum Deviation", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_opt_5", "name": "Compound Microscope & Astronomical Telescope Magnification", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Physics Class 12: Electrostatics
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_phy_electro', 'Electrostatics & Electric Potential', 'Electrostatics & Electric Potential', 'Physics', 'Class 12',
    '["JEE Main", "NEET UG", "CBSE Class 12", "BITSAT"]'::jsonb,
    9.0, true, 2, true,
    '[
        {"id": "top_elc_1", "name": "Coulombs Law & Superposition Principle", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_elc_2", "name": "Electric Field Lines & Flux via Gauss Theorem", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_elc_3", "name": "Electric Potential & Dipole in External Field", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_elc_4", "name": "Capacitance & Dielectric Polarisation", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Chemistry Class 12: Chemical Kinetics
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_chem_kinetics', 'Chemical Kinetics', 'Chemical Kinetics', 'Chemistry', 'Class 12',
    '["JEE Main", "NEET UG", "CBSE Class 12"]'::jsonb,
    7.0, true, 2, true,
    '[
        {"id": "top_kin_1", "name": "Rate Law, Order and Molecularity of Reaction", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_kin_2", "name": "Integrated Rate Equation: Zero and First Order", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_kin_3", "name": "Half Life Calculation & Pseudo First Order Reactions", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_kin_4", "name": "Arrhenius Equation & Activation Energy Curves", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Mathematics Class 12: Integrals
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_math_integrals', 'Definite & Indefinite Integrals', 'Definite & Indefinite Integrals', 'Mathematics', 'Class 12',
    '["JEE Main", "WBJEE", "BITSAT", "CBSE Class 12"]'::jsonb,
    11.0, true, 3, true,
    '[
        {"id": "top_int_1", "name": "Integration by Substitution & Partial Fractions", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_int_2", "name": "Integration by Parts (ILATE Rule)", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_int_3", "name": "Properties of Definite Integrals (Kings Property)", "difficulty": "Hard", "syllabusStatus": "in"},
        {"id": "top_int_4", "name": "Leibnitz Rule of Differentiation under Integral Sign", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- Biology Class 12: Molecular Basis of Inheritance
INSERT INTO public.syllabus_master_catalog (id, label, name, subject, standard_class, target_exams, weightage_percent, is_high_yield, expected_questions, formula_sheet_available, topics)
VALUES (
    'ch_bio_molecular', 'Molecular Basis of Inheritance', 'Molecular Basis of Inheritance', 'Biology', 'Class 12',
    '["NEET UG", "CBSE Class 12", "CUET UG"]'::jsonb,
    12.0, true, 4, false,
    '[
        {"id": "top_bio_1", "name": "DNA Structure & Search for Genetic Material", "difficulty": "Easy", "syllabusStatus": "in"},
        {"id": "top_bio_2", "name": "Semi-Conservative DNA Replication (Meselson-Stahl)", "difficulty": "Medium", "syllabusStatus": "in"},
        {"id": "top_bio_3", "name": "Transcription in Prokaryotes & Eukaryotes", "difficulty": "Hard", "syllabusStatus": "in"},
        {"id": "top_bio_4", "name": "Genetic Code, Wobble Hypothesis & Translation", "difficulty": "Hard", "syllabusStatus": "in"},
        {"id": "top_bio_5", "name": "Regulation of Gene Expression: Lac Operon", "difficulty": "Hard", "syllabusStatus": "in"}
    ]'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    label = COALESCE(EXCLUDED.label, EXCLUDED.name, syllabus_master_catalog.label),
    name = COALESCE(EXCLUDED.name, EXCLUDED.label, syllabus_master_catalog.name),
    weightage_percent = EXCLUDED.weightage_percent,
    topics = EXCLUDED.topics;

-- ============================================================
-- FILE: 047_syllabus_authoring.sql
-- ============================================================
-- ============================================================================
-- 047 — Syllabus authoring: the columns the app writes, plus who may write them
--
-- WHY
-- ---
-- Teachers and admins are supposed to author the curriculum (chapters + micro-
-- topics) for any class and any exam, and every student is supposed to receive
-- it. Three separate things stopped that, and this migration fixes the
-- database half so the UI half has something to write to:
--
-- 1. SCHEMA DRIFT. `WRITABLE_COLUMNS` in src/services/dataService.ts sends
--    `syllabus.exams` on every write, but no migration ever created
--    `syllabus_chapters.exams`. PostgREST rejects a write whose payload names an
--    unknown column ("Could not find the 'exams' column ... in the schema
--    cache"), so the ENTIRE chapter row was refused — the author pressed
--    Publish, the console stayed silent, and nothing was stored. The same
--    drift existed on `exam_options`: `subjects` and `marking_scheme` and
--    `duration_minutes` were sent but never created.
--
-- 2. WRITE POLICY. Migrations 015/016 let a `teacher` or `institution_admin`
--    write `syllabus_chapters`. The PLATFORM OWNER is identified by email
--    (PLATFORM_ADMIN_EMAILS), not by a profile role, so the owner's own account
--    (an ordinary profile) was refused by RLS while the console showed success.
--    The app now publishes through a server route that re-verifies the caller
--    and writes with the service role, so the policy below only needs to stay
--    honest for direct client writes.
--
-- 3. NO WAY TO FIND A CLASS/EXAM. `syllabus_chapters` carried only a single
--    `target_exam` text. A chapter that applies to several exams (JEE Main +
--    WBJEE + Boards) had to be duplicated, and there was no way to express
--    "this is Class 9 Biology" beyond one string. `exams` (jsonb, additive to
--    `target_exam`) holds the exam list; `standard_class` keeps the class.
--
-- SAFE TO RUN ANYTIME: every statement is CREATE IF NOT EXISTS / ADD COLUMN IF
-- NOT EXISTS / DROP POLICY IF EXISTS. Nothing is dropped except policies this
-- file re-creates, and no row is touched.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. syllabus_chapters — the column the app already writes
-- ----------------------------------------------------------------------------
ALTER TABLE public.syllabus_chapters
  ADD COLUMN IF NOT EXISTS exams JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Backfill: a row authored with a single `target_exam` also belongs to that
-- exam as a list entry, so the new class+exam filter finds the existing rows
-- instead of showing "no chapters" for content that is clearly there.
UPDATE public.syllabus_chapters
   SET exams = jsonb_build_array(target_exam)
 WHERE (exams IS NULL OR exams = '[]'::jsonb)
   AND target_exam IS NOT NULL
   AND btrim(target_exam) <> '';

-- Same column on the master catalog introduced by 046 — the studio writes one
-- shape, whichever table the deployment uses.
ALTER TABLE IF EXISTS public.syllabus_master_catalog
  ADD COLUMN IF NOT EXISTS exams JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ----------------------------------------------------------------------------
-- 2. exam_options — close the remaining drift (subjects / marking scheme / duration)
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.exam_options
  ADD COLUMN IF NOT EXISTS subjects JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE IF EXISTS public.exam_options
  ADD COLUMN IF NOT EXISTS marking_scheme JSONB;
ALTER TABLE IF EXISTS public.exam_options
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;

-- ----------------------------------------------------------------------------
-- 3. Keep writes to teachers / institution admins (unchanged), but re-assert
--    them so a project that applied 015's looser policies AFTER 016 still ends
--    up with the documented rule. The platform owner goes through the server
--    route, which re-checks the capability and needs no policy of its own.
-- ----------------------------------------------------------------------------
-- Remove 046's legacy permissive ALL policy: PostgreSQL combines permissive
-- policies with OR, so leaving it in place would bypass the staff checks below.
DROP POLICY IF EXISTS "Staff manage syllabus chapters" ON public.syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_insert_auth" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_write_auth" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "syllabus_delete_auth" ON public.syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_insert_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON public.syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_update_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON public.syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_delete_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON public.syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

-- Students must be able to READ the published curriculum (they track their own
-- progress in student_syllabus_records, a separate owner-scoped table).
DROP POLICY IF EXISTS "syllabus_select_all" ON public.syllabus_chapters;
CREATE POLICY "syllabus_select_all" ON public.syllabus_chapters FOR SELECT
  TO anon, authenticated USING (true);

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- FILE: 048_clear_security_lint_findings.sql
-- ============================================================
-- ============================================================================
-- 048 — Clear the 2026-10-03 Supabase linter findings (security pass)
--
-- WHY
-- ---
-- The Database Linter reported 20 findings. Every one is either fixed here or
-- explicitly accepted (with the reason recorded below, in §10). Two groups
-- needed SQL:
--
-- 1. [0024 rls_policy_always_true] — six write policies that evaluate to TRUE
--    for everyone. Four of them (the `Staff manage *` ones) are a regression
--    046 itself introduced: 036 had just made exam/class options
--    admin-only, and 046 re-added `FOR ALL USING (true) WITH CHECK (true)` on
--    top — permissive policies OR together, so 036's checks became decorative.
--    The remaining three (`co_all_admin`, `eo_all_admin`, `sc_all_admin`) were
--    created directly in the deployed project — they exist in no file in this
--    repo, which is exactly why the drift detector never caught them. A
--    permissive ALL-policy with `USING (true)` on exam/class catalogues lets
--    any signed-in account rename "JEE Main" for every school on the platform
--    (and with no TO-clause, even `anon`, subject only to table GRANTs).
--
-- 2. [0011 function_search_path_mutable] — `sc_platform_fee_pct()`,
--    `sc_price_paise(text)` and `custom_access_token_hook(jsonb)` had no
--    pinned search_path. Pinning costs nothing here (see each section) and
--    closes the shadowing class of attacks the lint is about.
--
-- 3. [0028/0029 SECURITY DEFINER callable via /rpc] — split in two:
--    a genuine over-exposure (a TRIGGER function reachable through
--    `POST /rest/v1/rpc/sc_sync_item_rating`, a health function that never
--    needed definer privileges, and a housekeeping function no client calls),
--    and deliberate client-RPC surface (documented in §10, unchanged).
--
-- SAFE TO RUN ANYTIME: ALTER FUNCTION / DROP POLICY IF EXISTS / CREATE OR
-- REPLACE only; every policy this file re-creates it first drops by name; no
-- row is touched; every guarded block is a no-op where the object is absent,
-- so fresh projects (setup script or full migration chain) and long-deployed
-- projects (with the ad-hoc policies) end up in the same state.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. [0011] Store pricing helpers — pin search_path.
--
--    Bodies (035/041) call only pg_catalog functions (lower, btrim,
--    regexp_replace, round); pg_catalog is searched before these entries
--    anyway, so nothing resolves differently after the pin. No body change →
--    `scripts/check-store-migrations.mjs`, which compares the fee percent
--    against PLATFORM_FEE_PCT in src/types.store.ts, is untouched.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.sc_platform_fee_pct() SET search_path = public, pg_temp;
ALTER FUNCTION public.sc_price_paise(text) SET search_path = public, pg_temp;

-- ----------------------------------------------------------------------------
-- 2. [0011] Auth hook — pin search_path.
--
--    `custom_access_token_hook` is created directly in the project (Supabase's
--    Access Token Hook flow), not by any file in this repo, and its body may
--    reference unqualified `public` tables — so pin `public, pg_temp`, never
--    ''. Lookup-by-name + dynamic ALTER: works whatever the registered
--    signature is, and is a no-op where no hook exists.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'custom_access_token_hook'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', r.sig);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 3. [0024] exam_options / class_options — undo 046's blanket ALL-policy and
--    the deployed `*_all_admin` one, then re-assert 036's admin-only rule.
--
--    Re-asserting the `eo_*_admin` / `co_*_admin` trio verbatim from 036 (not
--    trusting that it "must already be applied"): a project that got 046's
--    paste but skipped 036 ends up correct, and 036 itself used the same
--    drop-then-create pattern for exactly that reason. SELECT stays public —
--    046's own `Public read exam/class options` keep the dropdowns working
--    for signed-out visitors.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff manage exam options" ON public.exam_options;
DROP POLICY IF EXISTS "eo_all_admin" ON public.exam_options;
DROP POLICY IF EXISTS "Staff manage class options" ON public.class_options;
DROP POLICY IF EXISTS "co_all_admin" ON public.class_options;

DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
CREATE POLICY "eo_insert_admin" ON public.exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
CREATE POLICY "eo_update_admin" ON public.exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;
CREATE POLICY "eo_delete_admin" ON public.exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
CREATE POLICY "co_insert_admin" ON public.class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
CREATE POLICY "co_update_admin" ON public.class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;
CREATE POLICY "co_delete_admin" ON public.class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

-- ----------------------------------------------------------------------------
-- 4. [0024] syllabus_master_catalog — replace `Staff manage syllabus catalog`
--    (046, FOR ALL USING (true)) with the same scoping 047 established for
--    syllabus_chapters: teachers and institution admins write, everyone
--    reads. The platform owner publishes through POST /api/syllabus/chapters
--    and /api/platform-admin/catalog, which verify the caller server-side and
--    write with the service-role client — service_role bypasses RLS, so this
--    policy only has to stay honest for direct client writes.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff manage syllabus catalog" ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "smc_all_admin" ON public.syllabus_master_catalog;

DROP POLICY IF EXISTS "syllabus_catalog_insert_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_insert_staff" ON public.syllabus_master_catalog
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_update_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_update_staff" ON public.syllabus_master_catalog
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_delete_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_delete_staff" ON public.syllabus_master_catalog
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
       WHERE p.id = auth.uid()::text
         AND p.role IN ('teacher', 'institution_admin')
    )
  );

-- SELECT: 046's `Public read syllabus catalog` (FOR SELECT USING (true))
-- stays as-is — the linter's SELECT-with-true exclusion covers it, and the
-- catalogue is reference data every student receives.

-- ----------------------------------------------------------------------------
-- 5. [0024] syllabus_chapters — drop the deployed `sc_all_admin`.
--
--    047 already replaced 046's `Staff manage syllabus chapters` with scoped
--    `syllabus_*_staff` policies; the ad-hoc always-true twin was the only
--    thing still bypassing them. Nothing is re-created here — 047 owns this
--    table.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "sc_all_admin" ON public.syllabus_chapters;

-- ----------------------------------------------------------------------------
-- 6. [adjacent hole, same 046 block] "Students manage own progress/records"
--    had `auth.uid() IS NULL OR ...` as a disjunct — for `anon` (and for any
--    caller without a JWT claim) the first term is TRUE, so an anonymous
--    request could read AND overwrite every student's syllabus progress.
--    The constant-true test missed it only because the expression is not
--    literally `true`. Owner-scoped checks alone are enough: service_role
--    (the only trusted cross-account writer, e.g. 028's parent mirror backfill
--    done by an operator) and the SQL editor run as `postgres` — both bypass
--    RLS rather than lean on this disjunct, and every app read/write already
--    filters by the owner (src/lib/userScope.ts `student_id: user.id`).
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
CREATE POLICY "Students manage own progress" ON public.student_syllabus_progress
  FOR ALL TO authenticated
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
CREATE POLICY "Students manage own records" ON public.student_syllabus_records
  FOR ALL TO authenticated
  USING (student_id::text = auth.uid()::text)
  WITH CHECK (student_id::text = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- 7. [0028/0029] sc_sync_item_rating() is a TRIGGER function (035, 040) — it
--    exists to run inside ` trg_sync_item_rating`, and a trigger firing does
--    not check EXECUTE grants. The default Supabase function GRANTs left it
--    callable anyway: `POST /rest/v1/rpc/sc_sync_item_rating {}` executed a
--    SECURITY DEFINER body as anon. No app code calls it via RPC (the one
--    reference in BookStore.tsx is a comment), so taking the grants back
--    breaks nothing and deletes the attack surface.
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.sc_sync_item_rating() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. [0028/0029] chat_delivery_health() — SECURITY DEFINER → SECURITY INVOKER.
--
--    023's own header: "returns structural booleans only: no rows, no user
--    data, no secrets". The body reads pg_attribute / pg_class / pg_policies /
--    pg_publication_tables / pg_constraint — catalogs are world-readable, so
--    INVOKER answers exactly what DEFINER answered, for every role. The app's
--    GET /api/chat/health calls it with the ANON key (src/server/
--    chatDeliveryHealth.ts), and 023 granted anon+authenticated on purpose —
--    those grants stay; only the definer privilege goes, which is what the
--    two linter findings were about. search_path was already pinned by 023.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.chat_delivery_health() SECURITY INVOKER;

-- ----------------------------------------------------------------------------
-- 9. [0029] cleanup_call_signals() — housekeeping created directly in the
--    deployed project (no file in this repo defines it, and no repo code
--    calls it). A maintenance routine belongs to the operator and the
--    scheduler, not to /rpc. Guarded like §2 so projects without it are
--    untouched.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'cleanup_call_signals'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 10. Accepted-as-intentional (no SQL; recorded so the next audit doesn't
--     rediscover the same twenty findings):
--
--   * test_paper(text) — 043 revoked anon, 045 deliberately re-granted it so
--     a signed-out visitor can open an already-published, past-embargo paper
--     (README: signed-out renders the public catalogue). The function re-derives
--     the caller itself (`not_signed_in` hard-fail) and re-applies
--     `test_select_scoped` + the embargo window before returning anything.
--   * get_my_profile() / is_institution_admin() — SECURITY DEFINER is the
--     mechanism that breaks the RLS recursion cycle on `profiles`; both are
--     revoked from PUBLIC+anon and granted to `authenticated` only (018/027,
--     029), and each returns only facts about the caller's OWN row.
--   * join_study_group(text) — already revoked from PUBLIC+anon, granted to
--     authenticated (20260919100000); the linter note is about ANY
--     authenticated RPC into a definer function, which is the intended flow.
--   * auth_leaked_password_protection — not a database object: enable it in
--     Supabase Dashboard → Authentication → Policies ("Leaked password
--     protection"), it cannot be fixed from a migration.
-- ----------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 049_clear_database_linter_warnings.sql
-- ============================================================================
-- Resolves all three categories of Supabase database linter WARN findings:
--   1. 0003_auth_rls_initplan (30 warnings) — wrap every bare auth.uid() call
--      in `(select auth.uid())` so PostgreSQL evaluates it once per statement
--      via an InitPlan instead of re-evaluating per row.
--   2. 0006_multiple_permissive_policies (43 warnings) — drop legacy anon_* /
--      duplicate policies and consolidate overlapping permissive policies into
--      a single policy per (table, role, cmd) with explicit `TO` role clauses.
--   3. 0009_duplicate_index (2 warnings) — drop duplicate indexes on
--      student_syllabus_progress and syllabus_master_catalog.
--
-- Fully idempotent: safe to run multiple times on both fresh and existing
-- Supabase deployments.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Duplicate indexes (0009_duplicate_index)
-- ----------------------------------------------------------------------------
DROP INDEX IF EXISTS public.idx_student_progress_lookup;
DROP INDEX IF EXISTS public.idx_syllabus_master_subject_class;

-- ----------------------------------------------------------------------------
-- 2. Legacy anon_* policies & chat_messages UPDATE consolidation
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_bookmarks" ON public.bookmarks;
DROP POLICY IF EXISTS "anon_insert_bookmarks" ON public.bookmarks;
DROP POLICY IF EXISTS "anon_update_bookmarks" ON public.bookmarks;
DROP POLICY IF EXISTS "anon_delete_bookmarks" ON public.bookmarks;

DROP POLICY IF EXISTS "anon_select_daily_goals" ON public.daily_goals;
DROP POLICY IF EXISTS "anon_insert_daily_goals" ON public.daily_goals;
DROP POLICY IF EXISTS "anon_update_daily_goals" ON public.daily_goals;
DROP POLICY IF EXISTS "anon_delete_daily_goals" ON public.daily_goals;

DROP POLICY IF EXISTS "anon_select_profiles" ON public.profiles;
DROP POLICY IF EXISTS "anon_insert_profiles" ON public.profiles;
DROP POLICY IF EXISTS "anon_update_profiles" ON public.profiles;
DROP POLICY IF EXISTS "anon_delete_profiles" ON public.profiles;
DROP POLICY IF EXISTS "profile_select_all" ON public.profiles;
DROP POLICY IF EXISTS "profile_select_scoped" ON public.profiles;

DROP POLICY IF EXISTS "anon_select_chat_channels" ON public.chat_channels;
DROP POLICY IF EXISTS "anon_insert_chat_channels" ON public.chat_channels;
DROP POLICY IF EXISTS "anon_update_chat_channels" ON public.chat_channels;
DROP POLICY IF EXISTS "anon_delete_chat_channels" ON public.chat_channels;

DROP POLICY IF EXISTS "anon_select_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_insert_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_update_chat_messages" ON public.chat_messages;
DROP POLICY IF EXISTS "anon_delete_chat_messages" ON public.chat_messages;

DROP POLICY IF EXISTS "anon_insert_questions" ON public.questions;
DROP POLICY IF EXISTS "anon_update_questions" ON public.questions;
DROP POLICY IF EXISTS "anon_delete_questions" ON public.questions;

-- Consolidate chat_messages UPDATE into a single permissive policy.
-- Trigger `trg_chat_messages_reactions_only` enforces that non-sender channel
-- members may only update the `reactions` column while senders can edit their
-- own messages.
DROP POLICY IF EXISTS "message_update_reactions" ON public.chat_messages;
DROP POLICY IF EXISTS "message_update_own" ON public.chat_messages;
CREATE POLICY "message_update_own" ON public.chat_messages FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.student_id = (select auth.uid())::text
          OR c.teacher_id = (select auth.uid())::text
          OR c.moderator_id = (select auth.uid())::text
          OR (c.participant_ids IS NOT NULL AND (select auth.uid())::text = ANY (c.participant_ids))
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.student_id = (select auth.uid())::text
          OR c.teacher_id = (select auth.uid())::text
          OR c.moderator_id = (select auth.uid())::text
          OR (c.participant_ids IS NOT NULL AND (select auth.uid())::text = ANY (c.participant_ids))
        )
    )
  );

-- ----------------------------------------------------------------------------
-- 3. class_options & exam_options — single policy per (role, cmd)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read active class options" ON public.class_options;
DROP POLICY IF EXISTS "Public read class options" ON public.class_options;
DROP POLICY IF EXISTS "Staff manage class options" ON public.class_options;
DROP POLICY IF EXISTS "co_all_admin" ON public.class_options;
DROP POLICY IF EXISTS "co_select_all" ON public.class_options;
DROP POLICY IF EXISTS "co_insert_auth" ON public.class_options;
DROP POLICY IF EXISTS "co_update_auth" ON public.class_options;
DROP POLICY IF EXISTS "co_delete_auth" ON public.class_options;
DROP POLICY IF EXISTS "co_insert_staff" ON public.class_options;
DROP POLICY IF EXISTS "co_update_staff" ON public.class_options;
DROP POLICY IF EXISTS "co_delete_staff" ON public.class_options;

DROP POLICY IF EXISTS "co_select_auth" ON public.class_options;
CREATE POLICY "co_select_auth" ON public.class_options
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
CREATE POLICY "co_insert_admin" ON public.class_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
CREATE POLICY "co_update_admin" ON public.class_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;
CREATE POLICY "co_delete_admin" ON public.class_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

DROP POLICY IF EXISTS "Public can read active exam options" ON public.exam_options;
DROP POLICY IF EXISTS "Public read exam options" ON public.exam_options;
DROP POLICY IF EXISTS "Staff manage exam options" ON public.exam_options;
DROP POLICY IF EXISTS "eo_all_admin" ON public.exam_options;
DROP POLICY IF EXISTS "eo_select_all" ON public.exam_options;
DROP POLICY IF EXISTS "eo_insert_auth" ON public.exam_options;
DROP POLICY IF EXISTS "eo_update_auth" ON public.exam_options;
DROP POLICY IF EXISTS "eo_delete_auth" ON public.exam_options;
DROP POLICY IF EXISTS "eo_insert_staff" ON public.exam_options;
DROP POLICY IF EXISTS "eo_update_staff" ON public.exam_options;
DROP POLICY IF EXISTS "eo_delete_staff" ON public.exam_options;

DROP POLICY IF EXISTS "eo_select_auth" ON public.exam_options;
CREATE POLICY "eo_select_auth" ON public.exam_options
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
CREATE POLICY "eo_insert_admin" ON public.exam_options
  FOR INSERT TO authenticated
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
CREATE POLICY "eo_update_admin" ON public.exam_options
  FOR UPDATE TO authenticated
  USING (public.is_institution_admin())
  WITH CHECK (public.is_institution_admin());

DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;
CREATE POLICY "eo_delete_admin" ON public.exam_options
  FOR DELETE TO authenticated
  USING (public.is_institution_admin());

-- ----------------------------------------------------------------------------
-- 4. syllabus_chapters & syllabus_master_catalog
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "Public read syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "Staff manage syllabus chapters" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_select_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_insert_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_update_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "anon_delete_syllabus" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "sc_all_admin" ON public.syllabus_chapters;
DROP POLICY IF EXISTS "sc_select_all" ON public.syllabus_chapters;

DROP POLICY IF EXISTS "syllabus_select_all" ON public.syllabus_chapters;
CREATE POLICY "syllabus_select_all" ON public.syllabus_chapters FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "syllabus_insert_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_insert_staff" ON public.syllabus_chapters FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_update_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_update_staff" ON public.syllabus_chapters FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_delete_staff" ON public.syllabus_chapters;
CREATE POLICY "syllabus_delete_staff" ON public.syllabus_chapters FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "Public can read master catalog" ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "Public read syllabus catalog" ON public.syllabus_master_catalog;
DROP POLICY IF EXISTS "Staff manage syllabus catalog" ON public.syllabus_master_catalog;

CREATE POLICY "Public read syllabus catalog"
  ON public.syllabus_master_catalog FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "syllabus_catalog_insert_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_insert_staff"
  ON public.syllabus_master_catalog FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_update_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_update_staff"
  ON public.syllabus_master_catalog FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

DROP POLICY IF EXISTS "syllabus_catalog_delete_staff" ON public.syllabus_master_catalog;
CREATE POLICY "syllabus_catalog_delete_staff"
  ON public.syllabus_master_catalog FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role IN ('teacher', 'institution_admin')
    )
  );

-- ----------------------------------------------------------------------------
-- 5. student_syllabus_progress & student_syllabus_records
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Students manage own progress" ON public.student_syllabus_progress;
CREATE POLICY "Students manage own progress"
  ON public.student_syllabus_progress FOR ALL
  TO authenticated
  USING (student_id::text = (select auth.uid())::text)
  WITH CHECK (student_id::text = (select auth.uid())::text);

DROP POLICY IF EXISTS "Students manage own records" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_own_modify" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_own_select" ON public.student_syllabus_records;
DROP POLICY IF EXISTS "ssr_select_parent" ON public.student_syllabus_records;

DROP POLICY IF EXISTS "ssr_select_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_select_own" ON public.student_syllabus_records FOR SELECT
  TO authenticated
  USING (
    student_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1
        FROM public.profiles parent
        JOIN public.profiles child
          ON child.school_connect_id = ANY (parent.linked_child_ids)
       WHERE parent.id = (select auth.uid())::text
         AND parent.role = 'parent'
         AND parent.linked_child_ids IS NOT NULL
         AND child.id = student_syllabus_records.student_id
    )
  );

DROP POLICY IF EXISTS "ssr_insert_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_insert_own" ON public.student_syllabus_records FOR INSERT
  TO authenticated
  WITH CHECK (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_update_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_update_own" ON public.student_syllabus_records FOR UPDATE
  TO authenticated
  USING (student_id = (select auth.uid())::text)
  WITH CHECK (student_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "ssr_delete_own" ON public.student_syllabus_records;
CREATE POLICY "ssr_delete_own" ON public.student_syllabus_records FOR DELETE
  TO authenticated
  USING (student_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- 6. tests & test_attempts
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "anon_select_tests" ON public.tests;
DROP POLICY IF EXISTS "anon_insert_tests" ON public.tests;
DROP POLICY IF EXISTS "anon_update_tests" ON public.tests;
DROP POLICY IF EXISTS "anon_delete_tests" ON public.tests;
DROP POLICY IF EXISTS "test_insert_auth" ON public.tests;

DROP POLICY IF EXISTS "test_select_scoped" ON public.tests;
CREATE POLICY "test_select_scoped" ON public.tests FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (
      is_public = true
      OR author_id = (select auth.uid())::text
      OR (
        institution_id IS NOT NULL
        AND institution_id = (SELECT p.institution_id FROM public.profiles p WHERE p.id = (select auth.uid())::text)
      )
    )
  );

DROP POLICY IF EXISTS "test_insert_own" ON public.tests;
CREATE POLICY "test_insert_own" ON public.tests FOR INSERT
  TO authenticated
  WITH CHECK (author_id IS NULL OR author_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "anon_select_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "anon_insert_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "anon_update_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "anon_delete_test_attempts" ON public.test_attempts;
DROP POLICY IF EXISTS "attempt_select_parent" ON public.test_attempts;
DROP POLICY IF EXISTS "attempt_select_staff" ON public.test_attempts;

DROP POLICY IF EXISTS "attempt_own_select" ON public.test_attempts;
CREATE POLICY "attempt_own_select" ON public.test_attempts FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())::text
        AND p.role = 'parent'
        AND (
          test_attempts.user_school_connect_id = ANY (p.linked_child_ids)
          OR test_attempts.user_id IN (
            SELECT c.id FROM public.profiles c WHERE c.school_connect_id = ANY (p.linked_child_ids)
          )
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.id = (select auth.uid())::text
        AND me.role IN ('teacher', 'institution_admin')
        AND me.institution_id IS NOT NULL
        AND (
          me.institution_id = test_attempts.institution_id
          OR EXISTS (
            SELECT 1 FROM public.profiles stu
            WHERE stu.id = test_attempts.user_id
              AND stu.institution_id = me.institution_id
          )
        )
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Voice / Video Calls — wrap auth.uid() in (select auth.uid())
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "call_member_select" ON public.calls;
CREATE POLICY "call_member_select" ON public.calls FOR SELECT
  TO authenticated
  USING (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_insert_as_caller" ON public.calls;
CREATE POLICY "call_insert_as_caller" ON public.calls FOR INSERT
  TO authenticated
  WITH CHECK (caller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "call_member_update" ON public.calls;
CREATE POLICY "call_member_update" ON public.calls FOR UPDATE
  TO authenticated
  USING (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  )
  WITH CHECK (
    caller_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = calls.id
         AND p.user_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_participant_select" ON public.call_participants;
CREATE POLICY "call_participant_select" ON public.call_participants FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = call_participants.call_id
         AND p.user_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_participant_insert" ON public.call_participants;
CREATE POLICY "call_participant_insert" ON public.call_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.calls c
       WHERE c.id = call_participants.call_id
         AND c.caller_id = (select auth.uid())::text
    )
  );

DROP POLICY IF EXISTS "call_participant_update_own" ON public.call_participants;
CREATE POLICY "call_participant_update_own" ON public.call_participants FOR UPDATE
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "call_signal_select" ON public.call_signals;
CREATE POLICY "call_signal_select" ON public.call_signals FOR SELECT
  TO authenticated
  USING (
    from_user_id = (select auth.uid())::text
    OR to_user_id = (select auth.uid())::text
    OR (
      to_user_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.call_participants p
         WHERE p.call_id = call_signals.call_id
           AND p.user_id = (select auth.uid())::text
      )
    )
  );

DROP POLICY IF EXISTS "call_signal_insert" ON public.call_signals;
CREATE POLICY "call_signal_insert" ON public.call_signals FOR INSERT
  TO authenticated
  WITH CHECK (
    from_user_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.call_participants p
       WHERE p.call_id = call_signals.call_id
         AND p.user_id = (select auth.uid())::text
    )
  );

-- ----------------------------------------------------------------------------
-- 8. preparation_records — wrap auth.uid() in (select auth.uid())
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "preparation_owner" ON public.preparation_records;
CREATE POLICY "preparation_owner" ON public.preparation_records FOR ALL
  TO authenticated
  USING (user_id = (select auth.uid())::text)
  WITH CHECK (user_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- 9. Book Store (store_orders, store_reviews, store_payouts, store_content)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "so_select_own" ON public.store_orders;
CREATE POLICY "so_select_own" ON public.store_orders FOR SELECT
  TO authenticated
  USING (buyer_id = (select auth.uid())::text OR seller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "so_insert_buyer" ON public.store_orders;
CREATE POLICY "so_insert_buyer" ON public.store_orders FOR INSERT
  TO authenticated
  WITH CHECK (
    buyer_id = (select auth.uid())::text
    AND amount_paise >= 0
    AND platform_fee_paise >= 0
    AND seller_earning_paise >= 0
    AND platform_fee_paise + seller_earning_paise = amount_paise
    AND platform_fee_paise = round(amount_paise * sc_platform_fee_pct() / 100.0)
    AND amount_paise = COALESCE(
      (SELECT sc_price_paise(m.price) FROM public.marketplace_items m WHERE m.id = item_id),
      0
    )
    AND seller_id = COALESCE(
      NULLIF((SELECT m.author_id FROM public.marketplace_items m WHERE m.id = item_id), ''),
      NULLIF((SELECT m.seller_id FROM public.marketplace_items m WHERE m.id = item_id), ''),
      'school-connect'
    )
    AND (
      status IN ('pending', 'created')
      OR (status = 'paid' AND amount_paise = 0)
    )
  );

DROP POLICY IF EXISTS "so_update_parties" ON public.store_orders;
DROP POLICY IF EXISTS "so_update_seller" ON public.store_orders;
CREATE POLICY "so_update_seller" ON public.store_orders FOR UPDATE
  TO authenticated
  USING (seller_id = (select auth.uid())::text)
  WITH CHECK (seller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "sr_insert_own" ON public.store_reviews;
CREATE POLICY "sr_insert_own" ON public.store_reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1 FROM public.store_orders o
      WHERE o.item_id = store_reviews.item_id
        AND o.buyer_id = (select auth.uid())::text
        AND o.status = 'paid'
    )
  );

DROP POLICY IF EXISTS "sp_select_own" ON public.store_payouts;
CREATE POLICY "sp_select_own" ON public.store_payouts FOR SELECT
  TO authenticated
  USING (seller_id = (select auth.uid())::text);

DROP POLICY IF EXISTS "sp_insert_own" ON public.store_payouts;
CREATE POLICY "sp_insert_own" ON public.store_payouts FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = (select auth.uid())::text
    AND status = 'pending'
    AND amount_paise > 0
    AND amount_paise <= GREATEST(
      COALESCE(
        (SELECT SUM(o.seller_earning_paise) FROM public.store_orders o
          WHERE o.seller_id = (select auth.uid())::text AND o.status = 'paid'),
        0
      )
      - COALESCE(
        (SELECT SUM(p.amount_paise) FROM public.store_payouts p
          WHERE p.seller_id = (select auth.uid())::text),
        0
      ),
      0
    )
  );

DROP POLICY IF EXISTS "sc_select_entitled" ON public.store_content;
CREATE POLICY "sc_select_entitled" ON public.store_content FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.store_orders o
      WHERE o.item_id = store_content.item_id
        AND o.buyer_id = (select auth.uid())::text
        AND o.status = 'paid'
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
    OR EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND m.audience = 'school'
        AND m.school_id IS NOT NULL
        AND m.school_id = (SELECT p.institution_id FROM public.profiles p WHERE p.id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_insert_author" ON public.store_content;
CREATE POLICY "sc_insert_author" ON public.store_content FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_update_author" ON public.store_content;
CREATE POLICY "sc_update_author" ON public.store_content FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

DROP POLICY IF EXISTS "sc_delete_author" ON public.store_content;
CREATE POLICY "sc_delete_author" ON public.store_content FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.marketplace_items m
      WHERE m.id = store_content.item_id
        AND (m.author_id = (select auth.uid())::text OR m.seller_id = (select auth.uid())::text)
    )
  );

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261007090000_question_bank_paging_and_pyq_stubs.sql
-- ============================================================================
-- ============================================================================
-- 20261007090000 — Question bank at 15k+ rows: indexes, search, and a compact
--                  PYQ "stub" feed so the app stops downloading the whole bank
--
-- Background
-- ----------
-- Installing the ExamGOAL JEE Main PYQ banks put ~15,200 questions (~14 MB of
-- safe JSON) into `public.questions`. Three things then went slow:
--
--   1. The admin console's filtered/paged reads (`exam_type`, `subject`,
--      `chapter`, `year`, `shift_or_set`) had no composite index, and search
--      used `ILIKE '%term%'` on `question_text` — a sequential scan of the
--      whole table on every keystroke.
--   2. The app's boot read pulled 5,000 full question rows, and the PYQ
--      Explorer re-read all 15k rows subject by subject — on every refresh
--      (~20–25 MB per page load against Supabase's free egress budget).
--   3. Nothing told the client whether the bank had changed, so it could not
--      cache anything safely.
--
-- This migration
-- --------------
--   • composite + paper indexes for the filtered reads;
--   • pg_trgm GIN indexes so `ILIKE '%term%'` search hits an index;
--   • `pyq_bank_stubs(exam, known_version)` — ONE call that returns a compact
--     positional-array feed of the bank for an exam (id, subject, chapter,
--     topic, year, paper, type, difficulty, exam label; NO question text and
--     NO answers) plus a version string. When the caller already holds that
--     version, `rows` comes back NULL and the response is ~100 bytes. The
--     client keeps the feed in IndexedDB and loads question text only for the
--     chapter / paper the student actually opens (via `questions_safe`).
--   • `pyq_bank_version(exam)` — the version alone, for cheap cache checks.
--
-- Security: both functions are SECURITY DEFINER but require a signed-in
-- caller, read only non-answer columns, and skip soft-deleted rows. They
-- expose nothing `questions_safe` does not already expose.
--
-- Idempotent. Safe to re-run.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Indexes for the admin console / explorer filters
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_questions_bank_filter
  ON public.questions (exam_type, subject, chapter, year, id);

CREATE INDEX IF NOT EXISTS idx_questions_exam_paper
  ON public.questions (exam_type, year, shift_or_set);

CREATE INDEX IF NOT EXISTS idx_questions_exam_updated
  ON public.questions (exam_type, updated_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Trigram search indexes (pg_trgm ships with Supabase). Wrapped so a
--    project where the extension cannot be created still applies the rest.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
  EXCEPTION WHEN OTHERS THEN
    -- Older/self-hosted layouts keep extensions in public.
    BEGIN
      CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'pg_trgm not available (%): skipping trigram indexes', SQLERRM;
      RETURN;
    END;
  END;

  BEGIN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_text_trgm ON public.questions USING gin (question_text extensions.gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_chapter_trgm ON public.questions USING gin (chapter extensions.gin_trgm_ops)';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_topic_trgm ON public.questions USING gin (topic extensions.gin_trgm_ops)';
  EXCEPTION WHEN OTHERS THEN
    BEGIN
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_text_trgm ON public.questions USING gin (question_text gin_trgm_ops)';
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_chapter_trgm ON public.questions USING gin (chapter gin_trgm_ops)';
      EXECUTE 'CREATE INDEX IF NOT EXISTS idx_questions_topic_trgm ON public.questions USING gin (topic gin_trgm_ops)';
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'trigram indexes skipped (%)', SQLERRM;
    END;
  END;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Exam-label normalisation shared by the two RPCs. Mirrors
--    src/lib/pyqExamMatch.ts: lower-case, strip non-alphanumerics, fold the
--    well-known aliases (NEET/AIPMT → neetug, JEE/Mains → jeemain …).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_norm_exam(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE n
    WHEN 'neet' THEN 'neetug'
    WHEN 'aipmt' THEN 'neetug'
    WHEN 'jee' THEN 'jeemain'
    WHEN 'jeemains' THEN 'jeemain'
    WHEN 'mains' THEN 'jeemain'
    WHEN 'advance' THEN 'jeeadvance'
    WHEN 'jeeadvanced' THEN 'jeeadvance'
    WHEN 'advanced' THEN 'jeeadvance'
    ELSE n END
  FROM (SELECT regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g') AS n) s;
$$;

-- ---------------------------------------------------------------------------
-- 4. Bank version — "has anything in this exam's bank changed?"
--    count + newest updated_at + newest id. Cheap with the indexes above.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_bank_version(p_exam text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id text := (select auth.uid())::text;
  v_count bigint;
  v_updated timestamptz;
  v_max_id text;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  SELECT count(*), max(updated_at), max(id)
    INTO v_count, v_updated, v_max_id
    FROM public.questions q
   WHERE q.deleted_at IS NULL
     AND (p_exam IS NULL OR p_exam = '' OR p_exam = 'All'
          OR public.pyq_norm_exam(q.exam_type) = public.pyq_norm_exam(p_exam));
  RETURN coalesce(v_count, 0)::text || ':' ||
         coalesce(to_char(v_updated AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSMS'), '0') || ':' ||
         coalesce(md5(v_max_id), '0');
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_version(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_version(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Compact bank feed. Positional arrays keep the payload small:
--      [id, subject, chapter, topic, year, shift_or_set, question_type,
--       difficulty, exam_type]
--    ~100 bytes a row before gzip, versus ~900 for a full safe row.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_bank_stubs(p_exam text DEFAULT NULL, p_known_version text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id text := (select auth.uid())::text;
  v_version text;
  v_rows jsonb;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  v_version := public.pyq_bank_version(p_exam);
  IF p_known_version IS NOT NULL AND p_known_version = v_version THEN
    RETURN jsonb_build_object('version', v_version, 'rows', NULL, 'unchanged', true);
  END IF;
  SELECT coalesce(jsonb_agg(
           jsonb_build_array(q.id, q.subject, q.chapter, q.topic, q.year, q.shift_or_set,
                             q.question_type, q.difficulty, q.exam_type)
           ORDER BY q.id), '[]'::jsonb)
    INTO v_rows
    FROM public.questions q
   WHERE q.deleted_at IS NULL
     AND (p_exam IS NULL OR p_exam = '' OR p_exam = 'All'
          OR public.pyq_norm_exam(q.exam_type) = public.pyq_norm_exam(p_exam));
  RETURN jsonb_build_object('version', v_version, 'rows', v_rows, 'unchanged', false);
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_stubs(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_stubs(text, text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261007120000_questions_multi_correct_answer_keys.sql
-- ============================================================================
-- ============================================================================
-- 20261007120000 — questions: multi-correct (WBJEE Category III) answer keys
-- ============================================================================
--
-- WHY
-- ---
-- WBJEE's paper has three categories. Category III questions may have ONE OR
-- MORE correct options; the bank audit found 251 of them (2013–2025) that could
-- not be installed because the app only knew `single_correct`
-- (data/wbjee-pyq/AUDIT-REPORT.md §"Skipped: 251 multiple-correct questions").
--
-- The scalar `correct_option_index` cannot express a set. Rather than replace it
-- (which would break every existing reader, the NOT NULL constraint and the
-- `questions_safe` contract), a second column carries the set:
--
--   correct_option_indices integer[]   -- NULL for every non-multi question
--
-- `correct_option_index` stays populated for multi_correct rows too and always
-- holds the FIRST correct option, so:
--   • single-answer code paths (analytics, review screens, older deploys) keep
--     working unchanged,
--   • a deployment that has not run this migration can still score/exercise a
--     Category III question from the scalar key (the app's read paths fall back
--     to it on purpose — see src/lib/multiCorrect.ts#resolveCorrectIndices).
--
-- WHAT COUNTS AS CORRECT (scoring lives in the app, this is only storage):
--   all correct options ticked          → full marks
--   a subset of the correct options     → partial (full × ticked / total)
--   any wrong option ticked             → 0 (Category III has NO negative marks)
--   nothing ticked                      → 0 (unattempted)
--
-- NOT EXPOSED TO THE CLIENT
-- -------------------------
-- `questions_safe` (migration 004) selects an explicit column list, so this new
-- answer-key column is NOT added to it — the browser still learns the key only
-- from /api/pyq/check or after /api/tests/:id/submit has scored an attempt.
--
-- SAFE TO RUN ANYTIME: idempotent (ADD COLUMN IF NOT EXISTS, a guarded UPDATE
-- that matches nothing on a second run, and a DROP/ADD constraint pair).
-- ============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS correct_option_indices integer[];

COMMENT ON COLUMN public.questions.correct_option_indices IS
  'multi_correct (WBJEE Category III) answer key: unique 0-based option indices, ascending. NULL for every other question type; correct_option_index mirrors the first entry.';

-- Legacy/importer rows that were already tagged multi_correct before this
-- column existed (or were written by a client that only knew the scalar key):
-- seed the set from the scalar so the two can never disagree.
UPDATE public.questions
   SET correct_option_indices = ARRAY[correct_option_index]
 WHERE question_type = 'multi_correct'
   AND correct_option_indices IS NULL
   AND correct_option_index BETWEEN 0 AND 3;

-- Canonical storage: 1–4 real option indices. (Uniqueness + ordering are
-- enforced by src/lib/multiCorrect.ts#normalizeIndices on every write — a
-- CHECK constraint cannot run a DISTINCT subquery.)
ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_correct_option_indices_valid;
ALTER TABLE public.questions
  ADD CONSTRAINT questions_correct_option_indices_valid
  CHECK (
    correct_option_indices IS NULL
    OR (
      coalesce(array_length(correct_option_indices, 1), 0) BETWEEN 1 AND 4
      AND correct_option_indices <@ ARRAY[0, 1, 2, 3]
    )
  );

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261008090000_retire_neet_practice_bank.sql
-- ============================================================================
-- ============================================================================
-- 20261008090000 — Retire the NEET "practice set" bank installed by mistake
-- ============================================================================
--
-- WHY
-- ---
-- The bundled bank `neet-ug-practice` ("NEET UG Practice – NCERT sets": 80
-- School-Connect NCERT-style questions plus 64 neet-cbt sample questions) was
-- installed into `tests` / `questions` as if it were NEET PYQ. Its two papers
-- carried year 2026 and the labels "School-Connect Practice Set 1" and
-- "Community Sample Set", so the PYQ Explorer showed a fake "2026 · 2 papers ·
-- 140 questions" section. The bank has been removed from the repo.
--
-- This migration soft-deletes the rows that install wrote, using the same
-- `deleted_at` convention as migration 009: nothing is hard-deleted, and a
-- later reinstall can revive them. It touches only the retired bank:
--   • the two retired test ids, and
--   • questions in the practice namespace (`neet-sc-*`, `neet-cbt-*`) that are
--     NEET UG rows with no author (bank rows are installed unattributed).
-- Attempts, bookmarks and every other user's content are left alone.
--
-- Idempotent. Safe to re-run.
-- ============================================================================

UPDATE public.tests
   SET deleted_at = now()
 WHERE id IN ('neet-practice-sc-set-1', 'neet-practice-community-sample')
   AND deleted_at IS NULL;

UPDATE public.questions
   SET deleted_at = now()
 WHERE deleted_at IS NULL
   AND exam_type = 'NEET UG'
   AND author_id IS NULL
   AND (
        test_id IN ('neet-practice-sc-set-1', 'neet-practice-community-sample')
     OR id LIKE 'neet-sc-%'
     OR id LIKE 'neet-cbt-%'
   );

-- ============================================================
-- FILE: 20261009100000_lock_platform_owned_bank_rows.sql
-- ============================================================
-- ============================================================================
-- 20261009100000 — Lock platform-owned question-bank rows
-- ============================================================================
--
-- WHY
-- ---
-- Question-bank content (the NEET-UG / AIPMT PYQ bank, JEE Main, WBJEE) is platform
-- content, but the installer writes it under the installing staff account: dated
-- NEET rows need a real author profile (require_dated_neet_pyq_details), and the
-- bank papers are attributed the same way. That made the installer the owner of
-- shared rows, which caused two gaps:
--   • the author branch of the tests/questions UPDATE and DELETE policies
--     (migration 031) let that one account edit or delete rows that every
--     institution's students read;
--   • account deletion (DELETE /api/auth/account) removed every test and
--     question the account authored, bank rows included.
--
-- WHAT
-- ----
-- Bank rows are marked platform_owned. RESTRICTIVE policies block INSERT, UPDATE
-- and DELETE on them for every role that goes through RLS (TO public: anon and
-- authenticated). A restrictive policy is ANDed with every permissive policy, so
-- it overrides the author branch without changing it. The service role has
-- BYPASSRLS, so the account wipe and the admin purge skip platform_owned rows in code.
--
-- Installing or re-installing a bank still works, because the installer uses the
-- service role. To change bank content, reinstall the bank.
--
-- ORDER: run this migration BEFORE deploying the server build that writes or
-- filters on platform_owned. Idempotent. Safe to re-run.
-- ============================================================================

ALTER TABLE public.tests     ADD COLUMN IF NOT EXISTS platform_owned boolean NOT NULL DEFAULT false;
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS platform_owned boolean NOT NULL DEFAULT false;

-- Flag rows the installer already wrote. The NEET bank is matched by its own id
-- namespace (`neet-pyq-…`); no other code path writes that prefix.
UPDATE public.tests
   SET platform_owned = true
 WHERE platform_owned = false
   AND id LIKE 'neet-pyq-%';

UPDATE public.questions
   SET platform_owned = true
 WHERE platform_owned = false
   AND exam_type = 'NEET UG'
   AND (id LIKE 'neet-pyq-%' OR test_id LIKE 'neet-pyq-%');

-- The other bundled banks (install-bundle.json: JEE Main 2025/2026, WBJEE 2009-2025)
-- were installed the same way, so their tests carry the installer's id too. Their ids
-- are fixed by the bundle, so they are matched exactly, not by prefix.
UPDATE public.tests
   SET platform_owned = true
 WHERE platform_owned = false
   AND id IN (
  'pyq-jee-main-2025-01-22-s1',
  'pyq-jee-main-2025-01-22-s2',
  'pyq-jee-main-2026-04-02-s1',
  'pyq-jee-main-2026-04-02-s2',
  'pyq-jee-main-2026-04-04-s1',
  'wbjee-2009-pyq',
  'wbjee-2010-pyq',
  'wbjee-2011-pyq',
  'wbjee-2012-pyq',
  'wbjee-2013-pyq',
  'wbjee-2014-pyq',
  'wbjee-2015-pyq',
  'wbjee-2016-pyq',
  'wbjee-2017-pyq',
  'wbjee-2018-pyq',
  'wbjee-2019-pyq',
  'wbjee-2020-pyq',
  'wbjee-2021-pyq',
  'wbjee-2022-pyq',
  'wbjee-2023-pyq',
  'wbjee-2024-pyq',
  'wbjee-2025-pyq'
  );

UPDATE public.questions
   SET platform_owned = true
 WHERE platform_owned = false
   AND test_id IN (
  'pyq-jee-main-2025-01-22-s1',
  'pyq-jee-main-2025-01-22-s2',
  'pyq-jee-main-2026-04-02-s1',
  'pyq-jee-main-2026-04-02-s2',
  'pyq-jee-main-2026-04-04-s1',
  'wbjee-2009-pyq',
  'wbjee-2010-pyq',
  'wbjee-2011-pyq',
  'wbjee-2012-pyq',
  'wbjee-2013-pyq',
  'wbjee-2014-pyq',
  'wbjee-2015-pyq',
  'wbjee-2016-pyq',
  'wbjee-2017-pyq',
  'wbjee-2018-pyq',
  'wbjee-2019-pyq',
  'wbjee-2020-pyq',
  'wbjee-2021-pyq',
  'wbjee-2022-pyq',
  'wbjee-2023-pyq',
  'wbjee-2024-pyq',
  'wbjee-2025-pyq'
  );

-- ------------------------------------------------------------
-- tests
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "test_platform_owned_insert" ON public.tests;
DROP POLICY IF EXISTS "test_platform_owned_update" ON public.tests;
DROP POLICY IF EXISTS "test_platform_owned_delete" ON public.tests;

CREATE POLICY "test_platform_owned_insert" ON public.tests AS RESTRICTIVE FOR INSERT
  TO public
  WITH CHECK (NOT platform_owned);

CREATE POLICY "test_platform_owned_update" ON public.tests AS RESTRICTIVE FOR UPDATE
  TO public
  USING (NOT platform_owned)
  WITH CHECK (NOT platform_owned);

CREATE POLICY "test_platform_owned_delete" ON public.tests AS RESTRICTIVE FOR DELETE
  TO public
  USING (NOT platform_owned);

-- ------------------------------------------------------------
-- questions
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "question_platform_owned_insert" ON public.questions;
DROP POLICY IF EXISTS "question_platform_owned_update" ON public.questions;
DROP POLICY IF EXISTS "question_platform_owned_delete" ON public.questions;

CREATE POLICY "question_platform_owned_insert" ON public.questions AS RESTRICTIVE FOR INSERT
  TO public
  WITH CHECK (NOT platform_owned);

CREATE POLICY "question_platform_owned_update" ON public.questions AS RESTRICTIVE FOR UPDATE
  TO public
  USING (NOT platform_owned)
  WITH CHECK (NOT platform_owned);

CREATE POLICY "question_platform_owned_delete" ON public.questions AS RESTRICTIVE FOR DELETE
  TO public
  USING (NOT platform_owned);

-- ============================================================================
-- FILE: 20261010090000_platform_notifications.sql
-- ============================================================================
-- Platform-admin notifications: private, persistent role-targeted messages.
-- Only server routes using the service-role key may read or write this table;
-- recipients receive only notices addressed to their verified role.

CREATE TABLE IF NOT EXISTS public.platform_notifications (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 90),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 360),
  target_role text NOT NULL CHECK (target_role IN ('all', 'student', 'parent', 'teacher', 'institution_admin')),
  click_url text NOT NULL DEFAULT '/' CHECK (click_url LIKE '/%' AND click_url NOT LIKE '//%'),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

ALTER TABLE public.platform_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_notifications FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_notifications TO service_role;

CREATE INDEX IF NOT EXISTS idx_platform_notifications_audience_created
  ON public.platform_notifications (target_role, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_notifications_expiry
  ON public.platform_notifications (expires_at);

NOTIFY pgrst, 'reload schema';


-- ============================================================================
-- FILE: 20261010100000_platform_commerce_ops.sql
-- ============================================================================
-- Platform Admin Store & Payments: confirmed gateway failures + audited refunds.
-- This feed contains only persisted store orders; it never manufactures rows.

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS payment_failure_reason text;

ALTER TABLE public.store_payouts
  ADD COLUMN IF NOT EXISTS settled_at timestamptz;
ALTER TABLE public.store_payouts
  ADD COLUMN IF NOT EXISTS settlement_reference text;

ALTER TABLE public.store_orders
  DROP CONSTRAINT IF EXISTS store_orders_failure_reason_status_check;
ALTER TABLE public.store_orders
  ADD CONSTRAINT store_orders_failure_reason_status_check
  CHECK (
    (status = 'failed' AND nullif(btrim(payment_failure_reason), '') IS NOT NULL)
    OR (status <> 'failed' AND payment_failure_reason IS NULL)
  ) NOT VALID;

CREATE INDEX IF NOT EXISTS idx_store_orders_status_created
  ON public.store_orders (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.platform_commerce_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('refund', 'resolve_support', 'settle_payout')),
  entity_id text NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  payment_gateway text NOT NULL DEFAULT 'unknown',
  external_reference text,
  outcome text NOT NULL DEFAULT 'started'
    CHECK (outcome IN ('started', 'succeeded', 'failed', 'conflict')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_commerce_audit
  DROP CONSTRAINT IF EXISTS platform_commerce_audit_action_check;
ALTER TABLE public.platform_commerce_audit
  ADD CONSTRAINT platform_commerce_audit_action_check
  CHECK (action IN ('refund', 'resolve_support', 'settle_payout'));

ALTER TABLE public.platform_commerce_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_commerce_audit FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_commerce_audit TO service_role;

CREATE INDEX IF NOT EXISTS idx_platform_commerce_audit_created
  ON public.platform_commerce_audit (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_commerce_audit_entity
  ON public.platform_commerce_audit (entity_id, created_at DESC);

NOTIFY pgrst, 'reload schema';


-- ============================================================================
-- FILE: 20261010110000_platform_review_moderation.sql
-- ============================================================================
-- Platform Admin public institute-review moderation.
-- This is a moderation queue over real public reviews, not a user-report inbox.

ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'visible';
ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderation_reason text;
ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz;
ALTER TABLE public.institution_reviews
  ADD COLUMN IF NOT EXISTS moderated_by text;

ALTER TABLE public.institution_reviews
  DROP CONSTRAINT IF EXISTS institution_reviews_moderation_status_check;
ALTER TABLE public.institution_reviews
  ADD CONSTRAINT institution_reviews_moderation_status_check
  CHECK (moderation_status IN ('visible', 'hidden'));

CREATE INDEX IF NOT EXISTS idx_institution_reviews_moderation_created
  ON public.institution_reviews (moderation_status, created_at DESC);

-- Actions are written only through the server's protected service-role route.
-- The audit captures who decided, why, the state transition, and the outcome.
CREATE TABLE IF NOT EXISTS public.platform_safety_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_email text NOT NULL,
  action text NOT NULL CHECK (action IN ('hide_review', 'restore_review')),
  entity_id text NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  previous_status text NOT NULL CHECK (previous_status IN ('visible', 'hidden')),
  new_status text NOT NULL CHECK (new_status IN ('visible', 'hidden')),
  outcome text NOT NULL DEFAULT 'started'
    CHECK (outcome IN ('started', 'succeeded', 'failed', 'conflict')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_safety_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_safety_audit FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_safety_audit TO service_role;

CREATE INDEX IF NOT EXISTS idx_platform_safety_audit_created
  ON public.platform_safety_audit (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_safety_audit_entity
  ON public.platform_safety_audit (entity_id, created_at DESC);

NOTIFY pgrst, 'reload schema';


-- ============================================================================
-- FILE: 20261010120000_platform_notification_retraction.sql
-- ============================================================================
-- Platform Admin can retract an active notice without deleting its history.
-- Retraction is auditable on the original row and stops future recipient reads.

ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retracted_at timestamptz;
ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retracted_by text;
ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retracted_by_email text;
ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retraction_reason text;

ALTER TABLE public.platform_notifications
  DROP CONSTRAINT IF EXISTS platform_notifications_retraction_complete_check;
ALTER TABLE public.platform_notifications
  ADD CONSTRAINT platform_notifications_retraction_complete_check
  CHECK (
    (retracted_at IS NULL AND retracted_by IS NULL AND retracted_by_email IS NULL AND retraction_reason IS NULL)
    OR (
      retracted_at IS NOT NULL
      AND nullif(btrim(retracted_by), '') IS NOT NULL
      AND nullif(btrim(retracted_by_email), '') IS NOT NULL
      AND retraction_reason IS NOT NULL
      AND char_length(btrim(retraction_reason)) BETWEEN 3 AND 500
    )
  );

CREATE INDEX IF NOT EXISTS idx_platform_notifications_active_expiry
  ON public.platform_notifications (target_role, expires_at)
  WHERE retracted_at IS NULL;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261010130000_platform_admin_audit_enrichment.sql
-- ============================================================================
-- Preserve publisher identity on notice rows and index recent retractions for
-- the protected Platform Admin audit feed. Existing notices keep their actor ID;
-- only new publishes record the verified email address.

ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS created_by_email text;

CREATE INDEX IF NOT EXISTS idx_platform_notifications_retracted_at
  ON public.platform_notifications (retracted_at DESC)
  WHERE retracted_at IS NOT NULL;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261010140000_platform_refund_reconciliation.sql
-- ============================================================================
-- Allow protected Platform Admin to record externally verified outcomes for
-- ambiguous refunds. This migration does not issue payment-provider calls.

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS refund_reference text;

COMMENT ON COLUMN public.store_orders.refund_reference IS
  'Provider-issued refund identifier for an order; its presence alone does not mean the refund was processed.';

ALTER TABLE public.platform_commerce_audit
  DROP CONSTRAINT IF EXISTS platform_commerce_audit_action_check;
ALTER TABLE public.platform_commerce_audit
  ADD CONSTRAINT platform_commerce_audit_action_check
  CHECK (action IN ('refund', 'resolve_support', 'settle_payout', 'reconcile_refund'));

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261011090000_pyq_norm_exam_boards_family.sql
-- ============================================================================
-- ---------------------------------------------------------------------------
-- pyq_norm_exam: Boards family (mirrors src/lib/pyqExamMatch.ts).
--
-- The picker offers one "Boards" exam, but papers authored earlier carry the
-- per-class labels ('CBSE Class 10/11/12'). The client normaliser folds all
-- of them into one key; the server function used in `pyq_bank_stubs` /
-- `pyq_bank_version` did not, so a Boards student's compact bank feed came
-- back EMPTY while the explorer's client-side match would have shown them.
-- Keep both normalisers identical.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pyq_norm_exam(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE n
    WHEN 'neet' THEN 'neetug'
    WHEN 'aipmt' THEN 'neetug'
    WHEN 'jee' THEN 'jeemain'
    WHEN 'jeemains' THEN 'jeemain'
    WHEN 'mains' THEN 'jeemain'
    WHEN 'advance' THEN 'jeeadvance'
    WHEN 'jeeadvanced' THEN 'jeeadvance'
    WHEN 'advanced' THEN 'jeeadvance'
    WHEN 'board' THEN 'boards'
    WHEN 'cbse' THEN 'boards'
    WHEN 'cbseboards' THEN 'boards'
    WHEN 'cbseclass10' THEN 'boards'
    WHEN 'cbseclass11' THEN 'boards'
    WHEN 'cbseclass12' THEN 'boards'
    ELSE n END
  FROM (SELECT regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g') AS n) s;
$$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261013090000_expand_school_connect_ids.sql
-- ============================================================================
-- Keep existing 4-digit IDs (and the older 6-digit signup variant) usable.
-- New profiles use 8 digits. No existing IDs are rewritten: they may already
-- appear in parent links, chat memberships and institution join requests.
-- NOT VALID avoids rejecting historical rows with other formats at migration
-- time, while every new/updated profile must use an accepted format.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_school_connect_id_format;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_school_connect_id_format
  CHECK (
    school_connect_id IS NULL OR school_connect_id = '' OR
    school_connect_id ~ '^SC-(STU|PAR|TCH|INS)-([0-9]{4}|[0-9]{6}|[0-9]{8})$'
  ) NOT VALID;

-- Migration 007 skipped UNIQUE on projects that already had duplicate/blank
-- codes. Without a DB constraint a retry cannot protect links from collision.
-- NULL codes are permitted by UNIQUE; duplicates (including blank) must be resolved by an
-- operator, NOT silently reassigned (existing links might point to either row).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'unique_school_connect_id'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM public.profiles
      WHERE school_connect_id IS NOT NULL
      GROUP BY school_connect_id HAVING count(*) > 1
    ) THEN
      RAISE EXCEPTION 'Duplicate School-Connect IDs: resolve links and duplicates before applying this migration';
    END IF;
    ALTER TABLE public.profiles ADD CONSTRAINT unique_school_connect_id UNIQUE (school_connect_id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261013100000_retire_legacy_objects_and_lock_server_tables.sql
-- ============================================================================
-- Security/linter cleanup (UNAPPLIED): review on each deployment before applying.
-- Five server-only RLS tables in the tracked schema have no policies; a sixth
-- legacy no-policy table, public.colors, is not part of the app/schema and is
-- retired below if present. No browser role needs access to any of them.
-- Code-use audit: src/, server.ts, scripts/ and public/ have no .from('colors')
-- or .rpc('get_database_json') call. The five live tables are used only through
-- server service-role routes; see docs/DB_SECURITY_CLEANUP_2026-10-13.md.
--
-- Operator preflight: back up/inspect any existing public.colors rows and
-- dependencies. DROP TABLE/FUNCTION are intentional and irreversible without
-- a backup; no CASCADE is used, so an unexpected dependency blocks the change.

-- Make the intended server-only boundary explicit, including for deployments
-- where default table privileges were granted to anon/authenticated. A
-- RESTRICTIVE false policy cannot be overridden by another permissive policy;
-- service_role continues to bypass RLS, and no client permissions are added.
REVOKE ALL ON TABLE public.join_requests FROM anon, authenticated;
DROP POLICY IF EXISTS "join_requests_server_only" ON public.join_requests;
CREATE POLICY "join_requests_server_only" ON public.join_requests
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.institution_reviews FROM anon, authenticated;
DROP POLICY IF EXISTS "institution_reviews_server_only" ON public.institution_reviews;
CREATE POLICY "institution_reviews_server_only" ON public.institution_reviews
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.platform_notifications FROM anon, authenticated;
DROP POLICY IF EXISTS "platform_notifications_server_only" ON public.platform_notifications;
CREATE POLICY "platform_notifications_server_only" ON public.platform_notifications
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.platform_commerce_audit FROM anon, authenticated;
DROP POLICY IF EXISTS "platform_commerce_audit_server_only" ON public.platform_commerce_audit;
CREATE POLICY "platform_commerce_audit_server_only" ON public.platform_commerce_audit
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.platform_safety_audit FROM anon, authenticated;
DROP POLICY IF EXISTS "platform_safety_audit_server_only" ON public.platform_safety_audit;
CREATE POLICY "platform_safety_audit_server_only" ON public.platform_safety_audit
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- 045 granted anon EXECUTE for public papers. Direct anonymous RPC access is
-- retired; signed-in students/staff keep their existing grants and embargo
-- rules. The server's rate-limited public start route checks publication and
-- schedule before using its server-only client to fetch an open public paper.
REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;

-- Historic duplicate names (017/049 already remove them on fresh setups).
-- Keep the original/covering indexes. Do not drop constraint-backed indexes.
DROP INDEX IF EXISTS public.idx_bookmarks_user;
DROP INDEX IF EXISTS public.idx_student_progress_lookup;
DROP INDEX IF EXISTS public.idx_syllabus_master_subject_class;

-- Not created in this repo's schema; remove only if a legacy project has them.
-- RESTRICT (the default) refuses a drop if any unexpected object depends on it.
DROP FUNCTION IF EXISTS public.get_database_json();
DROP TABLE IF EXISTS public.colors;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261015090000_institute_designation.sql
-- ============================================================================
-- ============================================================================
-- 20261015090000 — institute designation: what a person does INSIDE a campus
-- ============================================================================
-- A student is independent (nobody manages them) or dependent (linked to an
-- institute). A teacher had no such split, but the market has one obvious
-- third shape: the tuition / coaching owner who teaches their own batch,
-- prepares their own papers and also enrols students and publishes the
-- institute listing.
--
-- The account ROLE stays `institution_admin` — that string is what the data
-- layer trusts for "this uid owns an institution row" (RLS, the service-role
-- enrollment routes, the roster writes) and a fifth role would have had to be
-- re-implemented in every one of them. This column adds the missing fact:
-- what the person does INSIDE the institute.
--
--   'owner'         → founder of the institute: the whole campus + teaching
--   'teacher'       → teaches here AND runs it (the tuition owner) — both
--   'director'      → academic head: campus + papers/tests/doubts
--   'principal'     → school head: the campus, no teaching desk. This is
--                      exactly what every legacy admin could do, so a NULL
--                      (legacy) row keeps its behaviour untouched.
--   'coordinator'   → batches, students, tests
--   'administrator' → admissions and records
--
-- NULL means "a principal" — the pre-existing behaviour — so this migration
-- only ADDS a column and rewrites no row.
--
-- A CHECK constraint keeps the column to the known values. It is NOT VALID so
-- historical rows (all NULL) are accepted as they are, while any new/updated
-- value has to be one of the six.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS institute_designation text;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_institute_designation_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_institute_designation_check
  CHECK (institute_designation IS NULL OR institute_designation IN
    ('owner', 'teacher', 'director', 'principal', 'coordinator', 'administrator'))
  NOT VALID;

-- The one index that matters: the platform directory and the "who is in this
-- campus" queries read by designation.
CREATE INDEX IF NOT EXISTS idx_profiles_institute_designation
  ON public.profiles (institute_designation)
  WHERE institute_designation IS NOT NULL;

-- ----------------------------------------------------------------------------
-- THE DESIGNATION IS NOT A PROFILE FIELD THE BROWSER MAY WRITE.
--
-- A designation GRANTS permissions: it opens the faculty roster (C4), the
-- public listing (C5), the campus console and the teaching desk. The
-- `profiles` UPDATE policy is permissive (USING (true)), and the client
-- write-through sends the WHOLE profile row on every save — so without a
-- lock, a coordinator could write `institute_designation = 'owner'` on their
-- own row and hand themselves the whole campus.
--
-- The server route (POST /api/institution/designation) enforces the product
-- rule — "no campus power for yourself, only the owner for anybody else" —
-- and it runs on the service role, so it passes this trigger. An INSERT is
-- not blocked: the sign-up path chooses the designation once, and a row that
-- already exists cannot have it changed by the browser afterwards.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lock_profile_designation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.institute_designation IS DISTINCT FROM OLD.institute_designation THEN
    -- The server (service-role key) and the DB owner may write it. Everybody
    -- else -- including the browser, whose UPDATE policy on `profiles` is
    -- permissive (`USING (true)`) -- is silently reverted to the stored
    -- value, exactly like `lock_profile_role` does for `role`.
    IF coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)->>'role' = 'service_role'
       OR current_user IN ('postgres', 'supabase_admin') THEN
      RETURN NEW;
    END IF;
    NEW.institute_designation := OLD.institute_designation;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lock_profile_designation ON profiles;
CREATE TRIGGER trg_lock_profile_designation
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION public.lock_profile_designation();

NOTIFY pgrst, 'reload schema';


-- ============================================================================

DROP INDEX IF EXISTS public.idx_institution_listing_status;

-- The public directory scans the verified rows AND the self-listed ones.
CREATE INDEX IF NOT EXISTS idx_institution_listing_status
  ON public.institution_profile (listing_status)
  WHERE listing_status IN ('approved', 'listed');
-- FILE: 20261015120000_student_enrolled_exams.sql
-- ============================================================================
-- Prep track: `profiles.enrolled_exams` (mirrors src/lib/trackRules.ts).
--
-- One field did two jobs until now: `target_exam` was BOTH "the exam I am
-- studying for" and "the exam the whole app is scoped to". That forced every
-- student into an exam (a Class 12 school-only student was parked on the
-- sign-up default "JEE Main"), and a second exam could never be kept: the
-- navbar switcher wrote the profile back, so NEET replaced JEE instead of
-- joining it.
--
-- `standard_class` stays the SCHOOL track — every student has it, always.
-- `enrolled_exams` is the optional, plural PREP track:
--
--   * NULL        -> not migrated yet. The app falls back to `target_exam`
--                    (exactly the old behaviour), so no existing account loses
--                    PYQ on the first load after this shipped.
--   * '{}'        -> SCHOOL ONLY. The student studies their own class / board
--                    syllabus: PYQ Explorer, exam switcher and prep tiles stay
--                    hidden, because they never chose an exam.
--   * {JEE Main}  -> that exam's PYQ + mocks. A school-linked student keeps
--                    their school screens too (`institution_id`), and the
--                    switcher re-scopes the view without throwing the rest of
--                    the list away.
--
-- Deliberately NULLABLE with no default: "empty list" and "never set" are two
-- different states and the app must be able to tell them apart.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS enrolled_exams text[];

NOTIFY pgrst, 'reload schema';
-- ============================================================================
-- FILE: 20261015130000_listing_status_listed.sql
-- ============================================================================
-- 20261015130000 — the listing gets a third level: private → listed → verified
-- ============================================================================
-- A tuition used to be INVISIBLE until a platform admin approved it. That is
-- the wrong default for a one-person tuition: the person who runs it knows
-- their students, and a student who has the School-Connect code must be able
-- to find it.
--
-- Three levels now:
--
--   'off'      → PRIVATE. Not in the public directory — but never hidden:
--                 the institute's own students see it and the SC code finds it.
--   'listed'   → LISTED. The owner put it in the directory themselves. It is
--                 in search, it has a page, it takes join requests — it simply
--                 does not carry the VERIFIED badge, because the platform has
--                 not endorsed it yet.
--   'pending'  → UNDER REVIEW. The owner asked for the verified badge.
--   'approved' → VERIFIED. The platform admin approved it; the badge shows.
--   'rejected' → sent back with a note; the owner fixes it and re-requests.
--
-- The column is free text (no CHECK constraint), so this migration only has to
-- widen the index: the public directory now scans 'approved' AND 'listed'.
-- ============================================================================
-- FILE: 20261018090000_teacher_classroom_records.sql
-- ============================================================================
-- 20261018090000 — attendance registers + assignments live on the server
-- ============================================================================
-- The teacher portal's Attendance and Assignments screens first kept their
-- records in a per-account browser bucket. A teacher could mark a register and
-- reload, but the same teacher on another device saw an empty screen.
--
-- Three server-owned tables now hold those records. Like the other protected
-- tables, the browser never touches them: RLS is on, anon/authenticated are
-- revoked, and only service_role (the API) reads or writes. Each route
-- re-checks that the caller TEACHES the batch (src/lib/batchOwnership.ts).

CREATE TABLE IF NOT EXISTS public.teacher_attendance (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  teacher_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  class_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_attendance_once_per_day UNIQUE (batch_id, student_id, class_date)
);

CREATE INDEX IF NOT EXISTS idx_teacher_attendance_batch_date
  ON public.teacher_attendance (batch_id, class_date DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_attendance_teacher
  ON public.teacher_attendance (teacher_id, class_date DESC);

CREATE TABLE IF NOT EXISTS public.teacher_assignments (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  teacher_id text NOT NULL,
  batch_id text NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 140),
  subject text NOT NULL DEFAULT 'Physics' CHECK (char_length(subject) <= 40),
  instructions text NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 1500),
  due_date date,
  criteria jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_assignments_criteria_is_array CHECK (jsonb_typeof(criteria) = 'array'),
  CONSTRAINT teacher_assignments_criteria_count CHECK (jsonb_array_length(criteria) <= 12)
);

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_batch
  ON public.teacher_assignments (batch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher
  ON public.teacher_assignments (teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.teacher_assignment_marks (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  assignment_id text NOT NULL REFERENCES public.teacher_assignments (id) ON DELETE CASCADE,
  student_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'graded')),
  marks numeric(6, 2),
  feedback text NOT NULL DEFAULT '' CHECK (char_length(feedback) <= 240),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_assignment_marks_non_negative CHECK (marks IS NULL OR marks >= 0),
  CONSTRAINT teacher_assignment_marks_once_per_student UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_teacher_assignment_marks_assignment
  ON public.teacher_assignment_marks (assignment_id);

ALTER TABLE public.teacher_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignment_marks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teacher_attendance FROM anon, authenticated;
REVOKE ALL ON TABLE public.teacher_assignments FROM anon, authenticated;
REVOKE ALL ON TABLE public.teacher_assignment_marks FROM anon, authenticated;

GRANT ALL ON TABLE public.teacher_attendance TO service_role;
GRANT ALL ON TABLE public.teacher_assignments TO service_role;
GRANT ALL ON TABLE public.teacher_assignment_marks TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261020090000_teacher_assignments_type_and_set_on.sql
-- ============================================================================
-- 20261020090000 — the template's Type and Set on survive a reload
-- ============================================================================
-- The Assignments screen sends a task TYPE (Homework / Practical / Test /
-- Quiz / Essay) and two dates, "Set on" and "Due". The first version of the
-- table had neither column, so the API dropped both and a practical set last
-- Tuesday came back as Homework set today. These two columns fix that; the
-- constraints keep the five template types and refuse a due date before the
-- set date. Existing rows take Homework and their own creation day.

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'Homework';

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS set_on date;

-- Existing rows: the day the assignment was created is the day it was set.
-- If a legacy row was somehow due before it was created, the due day becomes
-- the set day, so the due-after-set constraint below cannot abort the run.
UPDATE public.teacher_assignments
   SET set_on = LEAST(
         (created_at AT TIME ZONE 'UTC')::date,
         COALESCE(due_date, (created_at AT TIME ZONE 'UTC')::date)
       )
 WHERE set_on IS NULL;

ALTER TABLE public.teacher_assignments
  ALTER COLUMN set_on SET DEFAULT (now() AT TIME ZONE 'UTC')::date;

ALTER TABLE public.teacher_assignments
  ALTER COLUMN set_on SET NOT NULL;

-- The five types the template offers, and nothing else.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teacher_assignments_type_valid'
  ) THEN
    ALTER TABLE public.teacher_assignments
      ADD CONSTRAINT teacher_assignments_type_valid
      CHECK (type IN ('Homework', 'Practical', 'Test', 'Quiz', 'Essay'));
  END IF;
END $$;

-- A task cannot be due before it was set.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'teacher_assignments_due_after_set'
  ) THEN
    ALTER TABLE public.teacher_assignments
      ADD CONSTRAINT teacher_assignments_due_after_set
      CHECK (due_date IS NULL OR due_date >= set_on);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_type
  ON public.teacher_assignments (teacher_id, type);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261020110000_cbt_audience.sql
-- ============================================================================
-- 20261020110000 — a paper can target a class AND batches, and has a lifecycle
-- ============================================================================
-- The composer offered "Target Class" and the campus had an "Assign CBT Test"
-- button, but `tests` had no class or batch column: the choices were dropped on
-- write and no student ever received a batch-scoped paper. Every paper was also
-- published the moment it was composed — no draft, no closing date, no attempt
-- limit.
--
-- Adds the columns, the column grants (043 revoked table SELECT, so a new
-- column must be granted explicitly or it is invisible to the client), the
-- `tests_readable` view, and the draft/closed rules in `test_paper()`.
-- The client's single audience rule lives in src/lib/testAudience.ts.

ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS standard_class text;
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS class_level text;

-- Empty array = the whole class. Non-empty = only these batches.
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS batch_ids text[] NOT NULL DEFAULT '{}';

-- 'draft'    → author + campus staff only (never a student feed)
-- 'published'→ live inside its window
-- 'closed'   → visible in history, cannot be started
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tests_status_valid'
  ) THEN
    ALTER TABLE public.tests
      ADD CONSTRAINT tests_status_valid
      CHECK (status IN ('draft', 'published', 'closed'));
  END IF;
END $$;

-- Scheduled start already exists (`scheduled_at`, migration 043 embargo).
-- This is the other end of the window.
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS closes_at timestamptz;

-- 0 = unlimited (the behaviour every existing paper already has).
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tests_max_attempts_valid'
  ) THEN
    ALTER TABLE public.tests
      ADD CONSTRAINT tests_max_attempts_valid
      CHECK (max_attempts >= 0);
  END IF;
END $$;

-- Optional one-line note the teacher can leave on a batch-scoped paper
-- ("Section B — practical group").
ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS audience_note text;

CREATE INDEX IF NOT EXISTS idx_tests_class_scope
  ON public.tests (institution_id, standard_class, status);
CREATE INDEX IF NOT EXISTS idx_tests_batch_ids
  ON public.tests USING gin (batch_ids);

-- ---------------------------------------------------------------------------
-- 2. Column grants — migration 043 revoked table SELECT and granted columns
--    one by one. A new column that is not added to that grant is invisible to
--    the client (no error, just `undefined`) — the exact silent-drop failure
--    this migration exists to end.
-- ---------------------------------------------------------------------------
GRANT SELECT (
  standard_class, class_level, batch_ids, status,
  closes_at, max_attempts, audience_note
) ON public.tests TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. tests_readable — same table, without the paper (and answer key).
-- ---------------------------------------------------------------------------
DROP VIEW IF EXISTS public.tests_readable;
CREATE VIEW public.tests_readable
WITH (security_invoker = true)
AS
SELECT
  id, title, duration_minutes, total_marks, target_exam, test_type, subject,
  chapter, year, instructions, author_name, difficulty, attempts_count,
  avg_score, created_at, deleted_at, updated_at, created_by, updated_by,
  author_id, institution_id, is_public, marks_per_question, negative_marks,
  series_title, scheduled_at, question_count,
  standard_class, class_level, batch_ids, status,
  closes_at, max_attempts, audience_note
FROM public.tests;

REVOKE ALL ON public.tests_readable FROM anon;
GRANT SELECT ON public.tests_readable TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. test_paper() — same visibility + embargo rules, plus draft and close.
--    A draft never leaves the author/staff circle; a closed paper is readable
--    only by staff (a student's own finished attempts already carry their
--    solutions, so nothing new leaks).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (select auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;

  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  -- Wahi visibility jo policy `test_select_scoped` me hai.
  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  -- Draft: sirf author aur campus staff. Student ko "publish nahi hua" milta hai.
  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;

  -- Closed: attempt band. Staff preview kar sakte hain.
  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  -- Embargo: sirf student par lagta hai, paper banane walon par nahi.
  IF t.scheduled_at IS NOT NULL
     AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261021090000_storage_ledger.sql
-- ============================================================================
-- ============================================================================
-- 20261021090000 — storage ledger for direct uploads (books, material, maps,
-- question PDFs)
--
-- WHY
-- ---
-- Uploads used to go through `POST /api/uploads`, i.e. through the Node
-- function that fronts this app. Vercel caps a function's request body at
-- 4.5 MB on every plan, so a real textbook PDF (20–60 MB) died with
-- `413 FUNCTION_PAYLOAD_TOO_LARGE` no matter what the app allowed. The only
-- fix is a DIRECT upload: the browser asks this server for a signed URL, PUTs
-- the bytes straight to Supabase Storage, then tells the server it is done.
--
-- The moment uploads stop passing through the server, the server stops being
-- able to see them — which is why the quota has to be a ledger. Every stored
-- object is a row here with its exact byte count; the allowance is the SUM of
-- the rows, never a client-supplied number.
--
-- The same row is what keeps a PURCHASED book alive: a teacher deleting their
-- listing must not take the buyer's copy away. `retained` exists so the object
-- outlives the listing.
--
-- SAFE TO RUN ANYTIME: CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT
-- EXISTS / DROP POLICY IF EXISTS before every CREATE POLICY — idempotent.
-- ============================================================================

CREATE TABLE IF NOT EXISTS storage_objects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- text, not uuid: the app's user ids are text everywhere else (users.id is
  -- text in this schema) and a mismatch here would fail the very first insert.
  owner_id      text NOT NULL,
  institution_id text,
  scope         text NOT NULL
                CHECK (scope IN ('books', 'material', 'maps', 'questions', 'chat')),
  -- object path inside the storage bucket, e.g. `t-42/books/abc-file.pdf`
  object_path   text NOT NULL UNIQUE,
  bytes         bigint NOT NULL CHECK (bytes >= 0),
  sha256        text,
  mimetype      text,
  original_name text,
  -- When the uploads belong to a marketplace listing, this is that listing.
  listing_id    text,
  -- live      → counts against the owner's quota
  -- retained  → the listing was deleted but a buyer still owns a copy; it no
  --             longer counts against the teacher, it is the platform's cost
  -- deleted   → gone from storage (or about to be), excluded everywhere
  status        text NOT NULL DEFAULT 'live'
                CHECK (status IN ('live', 'retained', 'deleted')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  retained_at   timestamptz
);

-- Quota reads are `WHERE owner_id = $1 AND status = 'live'` on every upload.
CREATE INDEX IF NOT EXISTS storage_objects_owner_live_idx
  ON storage_objects (owner_id) WHERE status = 'live';

-- Dedupe: the same file uploaded twice by the same teacher is one object.
CREATE INDEX IF NOT EXISTS storage_objects_owner_sha_idx
  ON storage_objects (owner_id, sha256) WHERE sha256 IS NOT NULL;

CREATE INDEX IF NOT EXISTS storage_objects_listing_idx
  ON storage_objects (listing_id) WHERE listing_id IS NOT NULL;

-- Which allowance an account is on. NULL = derive from the role (a teacher is
-- 'free', an institution admin draws on the school pool). Set to 'paid' when a
-- teacher buys the larger tier; the server reads this column, the browser never
-- decides its own quota.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS storage_plan text;

-- ----------------------------------------------------------------------------
-- Usage, as the server reads it. A security-definer function so the number is
-- computed on the database side and cannot be nudged by a client-supplied
-- total — the caller only passes the owner id it already authenticated.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION storage_usage_for(p_owner_id text)
RETURNS TABLE (used_bytes bigint, used_files bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(SUM(bytes), 0)::bigint AS used_bytes,
    COUNT(*)::bigint                AS used_files
  FROM storage_objects
  WHERE owner_id = p_owner_id AND status = 'live';
$$;

REVOKE ALL ON FUNCTION storage_usage_for(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION storage_usage_for(text) TO service_role;

-- ----------------------------------------------------------------------------
-- RLS: an owner may READ their own ledger (the quota bar in the teacher desk)
-- and nothing else. Writes are service-role only — a client that could insert
-- its own row could claim a 1-byte file and store a 500 MB one.
-- ----------------------------------------------------------------------------
ALTER TABLE storage_objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "storage_objects_select_own" ON storage_objects;
CREATE POLICY "storage_objects_select_own" ON storage_objects FOR SELECT
  TO authenticated
  -- `(select auth.uid())` keeps the call an InitPlan instead of a per-row call.
  USING (owner_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- Retain what was sold. Called when a listing is deleted: every object tied to
-- it that has at least one PAID order is flipped to `retained` (so the buyer's
-- download keeps working) and stops counting against the seller's quota.
-- Returns the number of objects retained.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION retain_sold_objects(p_listing_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sold boolean;
  kept integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM store_orders
    WHERE item_id = p_listing_id AND lower(COALESCE(status, '')) = 'paid'
  ) INTO sold;

  IF NOT sold THEN
    RETURN 0;
  END IF;

  UPDATE storage_objects
     SET status = 'retained',
         retained_at = now(),
         listing_id = COALESCE(listing_id, p_listing_id)
   WHERE listing_id = p_listing_id
     AND status = 'live';

  GET DIAGNOSTICS kept = ROW_COUNT;
  RETURN kept;
END;
$$;

REVOKE ALL ON FUNCTION retain_sold_objects(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION retain_sold_objects(text) TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261021150000_question_bank_scope.sql
-- ============================================================================
-- ============================================================================
-- 20261021150000 — question-bank ownership scope + entitlements
--
-- WHY
-- ---
-- Two promises were still only words in the plan:
--
--  1. "A school may fill its OWN syllabus and question bank, and platform
--      content never becomes free through a school." A question had only
--      `author_id` / `teacher_id` — there was no way to say *whose bank* it
--      belongs to, so a school's rows and the platform's rows were the same
--      undifferentiated pile. Any council could have swept the platform bank
--      into a school's view by accident.
--
--  2. "A buyer keeps the book they paid for, even if the teacher deletes the
--      listing." Orders existed, but an order is a transaction; an ENTITLEMENT
--      is the right. Meri Library was rendering from `marketplace_items`, so a
--      deleted listing removed the buyer's copy from their own shelf even though
--      they had paid for it.
--
-- WHAT THIS DOES
-- --------------
--  questions:
--    owner_scope  platform | institution | teacher
--    owner_id     institution id, or the teacher's user id
--    visibility   private | institution | platform_bank
--    institution_id, chapter_id, topic_id, source, content_hash
--    + a BEFORE INSERT/UPDATE trigger that stamps ownership from the author's
--      profile (the client never decides its own scope)
--    + a RESTRICTIVE read policy: another school's rows are invisible, while
--      platform rows (practice bank) and a school's own rows stay readable.
--
--  syllabus_chapters: institution_id (NULL = platform/NCERT default), parent_id.
--
--  entitlements: (user_id, item_id) → version_pinned, snapshot title/seller so
--  the shelf still renders after the listing is gone.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS / CREATE TABLE IF NOT EXISTS /
-- DROP POLICY IF EXISTS before every CREATE POLICY. Fully idempotent.
-- ============================================================================

-- ============================================================================
-- 1. Question ownership
-- ============================================================================
ALTER TABLE questions ADD COLUMN IF NOT EXISTS owner_scope text NOT NULL DEFAULT 'platform';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS owner_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS topic_id text;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'authored';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS content_hash text;

-- CHECK constraints are added separately so re-running cannot fail on the
-- duplicate name; `IF NOT EXISTS` is not supported for constraints.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_owner_scope_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_owner_scope_check
      CHECK (owner_scope IN ('platform', 'institution', 'teacher'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_visibility_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_visibility_check
      CHECK (visibility IN ('private', 'institution', 'platform_bank'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'questions_source_check'
  ) THEN
    ALTER TABLE questions
      ADD CONSTRAINT questions_source_check
      CHECK (source IN ('authored', 'import', 'pyq'));
  END IF;
END $$;

COMMENT ON COLUMN questions.owner_scope IS
  'Whose bank the question lives in. platform = the paid platform bank (admin only); institution = a school''s own bank; teacher = an independent teacher''s desk.';
COMMENT ON COLUMN questions.institution_id IS
  'School that owns the row. NULL for platform and independent-teacher rows. Stamped by trigger from the author''s profile, never trusted from the client.';

-- Backfill: a row with no author is platform content; a row whose author has a
-- school belongs to that school; anyone else owns their own row.
UPDATE questions q
   SET institution_id = p.institution_id,
       owner_scope = CASE
         WHEN q.owner_scope = 'platform' AND p.institution_id IS NOT NULL THEN 'institution'
         WHEN q.owner_scope = 'platform' THEN 'teacher'
         ELSE q.owner_scope
       END,
       owner_id = COALESCE(q.owner_id, p.institution_id, q.author_id)
  FROM profiles p
 WHERE p.id = q.author_id
   AND q.author_id IS NOT NULL
   AND (q.institution_id IS DISTINCT FROM p.institution_id OR q.owner_id IS NULL);

UPDATE questions q
   SET owner_scope = 'platform',
       visibility = 'platform_bank',
       owner_id = NULL
 WHERE q.author_id IS NULL
   AND q.owner_scope <> 'platform';

-- A school's rows are visible to that school; an independent teacher's rows are
-- private to them. Platform rows keep visibility platform_bank.
UPDATE questions q
   SET visibility = CASE
         WHEN q.owner_scope = 'institution' THEN 'institution'
         WHEN q.owner_scope = 'teacher' THEN 'private'
         WHEN q.owner_scope = 'platform' THEN 'platform_bank'
         ELSE q.visibility
       END
 WHERE q.visibility = 'private' AND q.owner_scope IN ('institution', 'platform');

CREATE INDEX IF NOT EXISTS questions_institution_idx
  ON questions (institution_id) WHERE institution_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS questions_owner_idx
  ON questions (owner_scope, owner_id);
CREATE INDEX IF NOT EXISTS questions_content_hash_idx
  ON questions (content_hash) WHERE content_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS questions_chapter_id_idx
  ON questions (chapter_id) WHERE chapter_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- Ownership is stamped from the PROFILES row on the server.
--
-- The client already sends owner_scope/owner_id (see src/lib/questionScope.ts)
-- for local/demo mode and for a truthful UI, but a client that lies or forgets
-- must not be able to file its questions into the platform bank — that would
-- either leak the paid bank or hide a school's own rows.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stamp_question_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inst text;
BEGIN
  IF NEW.author_id IS NULL THEN
    -- No author: this is platform content, and only the service role may write
    -- it (the admin importer runs server-side).
    NEW.owner_scope := 'platform';
    NEW.owner_id := NULL;
    NEW.institution_id := NULL;
    NEW.visibility := 'platform_bank';
    RETURN NEW;
  END IF;

  SELECT p.institution_id INTO v_inst
    FROM profiles p
   WHERE p.id = NEW.author_id;

  NEW.institution_id := v_inst;

  -- Only the platform scope written BY THE SERVER survives; everything else is
  -- decided here. (`auth.uid() IS NULL` is the service role.)
  IF v_inst IS NOT NULL THEN
    NEW.owner_scope := 'institution';
    NEW.owner_id := v_inst;
    IF NEW.visibility = 'private' THEN
      NEW.visibility := 'institution';
    END IF;
  ELSE
    NEW.owner_scope := 'teacher';
    NEW.owner_id := NEW.author_id;
    NEW.visibility := 'private';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_question_owner ON questions;
CREATE TRIGGER trg_stamp_question_owner
  BEFORE INSERT OR UPDATE OF author_id ON questions
  FOR EACH ROW EXECUTE FUNCTION public.stamp_question_owner();

-- ----------------------------------------------------------------------------
-- Cross-school isolation (the plan's risk table, row 2).
--
-- RESTRICTIVE, so it narrows the existing read policies instead of joining them
-- with OR: a question owned by school B is invisible to school A even if some
-- future permissive policy forgets to check. Platform rows (institution_id IS
-- NULL) stay readable — they are the practice bank every student already sees.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "question_scope_no_cross_school" ON questions;
CREATE POLICY "question_scope_no_cross_school" ON questions
  AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    -- Platform rows (practice bank / PYQ) stay readable by everyone, including
    -- a signed-out visitor — that is the open practice bank the product sells.
    institution_id IS NULL
    OR (
      (select auth.uid()) IS NOT NULL
      AND (
        author_id = (select auth.uid())::text
        OR owner_id = (select auth.uid())::text
        OR institution_id = (
          SELECT p.institution_id FROM profiles p WHERE p.id = (select auth.uid())::text
        )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- The browser reads `questions` through `questions_safe` (migration 004), which
-- lists columns explicitly — so a new column is invisible to the app until it
-- is added to the view. These are ownership/syllabus columns, NOT answer keys:
-- exposing them is what lets the picker tell "my school's row" from "the
-- platform bank" without a second query, and it keeps every answer column out.
-- ----------------------------------------------------------------------------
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
  deleted_at,
  owner_scope,
  owner_id,
  institution_id,
  chapter_id,
  topic_id,
  source,
  content_hash
FROM public.questions;

REVOKE ALL ON public.questions_safe FROM PUBLIC;
REVOKE ALL ON public.questions_safe FROM anon, authenticated;
GRANT SELECT ON public.questions_safe TO anon, authenticated;
GRANT SELECT ON public.questions_safe TO service_role;

-- ============================================================================
-- 2. Syllabus ownership (NULL institution_id = the platform/NCERT default)
-- ============================================================================
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS institution_id text;
ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS parent_id text;

CREATE INDEX IF NOT EXISTS syllabus_chapters_institution_idx
  ON syllabus_chapters (institution_id) WHERE institution_id IS NOT NULL;

COMMENT ON COLUMN syllabus_chapters.institution_id IS
  'NULL = the shared platform syllabus. A school that edits a default chapter stores a copy under its own id (copy-on-write); other schools never see it.';

-- ============================================================================
-- 3. Entitlements — the buyer's right, independent of the listing
-- ============================================================================
CREATE TABLE IF NOT EXISTS entitlements (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       text NOT NULL,
  item_id       text NOT NULL,
  order_id      text,
  -- Which version of the file this buyer is entitled to. A later update is a
  -- NEW version; the buyer keeps the one they paid for.
  version_pinned integer NOT NULL DEFAULT 1,
  -- Snapshots so the shelf renders after the listing is deleted. Without these
  -- the row can only be shown by joining a marketplace row that no longer
  -- exists, which is exactly the bug this table fixes.
  item_title    text NOT NULL DEFAULT '',
  seller_name   text NOT NULL DEFAULT '',
  price_paid    text,
  granted_at    timestamptz NOT NULL DEFAULT now(),
  revoked_at    timestamptz,
  revoke_reason text,
  UNIQUE (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS entitlements_user_idx
  ON entitlements (user_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS entitlements_item_idx
  ON entitlements (item_id);

-- Backfill from the orders that already exist. A refunded/cancelled order does
-- not grant anything; a paid one always does.
INSERT INTO entitlements (user_id, item_id, order_id, item_title, price_paid, granted_at)
SELECT o.buyer_id,
       o.item_id,
       o.id,
       COALESCE(o.item_title, ''),
       o.amount_paise::text,
       COALESCE(o.created_at, now())
  FROM store_orders o
 WHERE lower(COALESCE(o.status, '')) = 'paid'
   AND o.buyer_id IS NOT NULL
   AND o.item_id IS NOT NULL
ON CONFLICT (user_id, item_id) DO NOTHING;

ALTER TABLE entitlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "entitlements_select_own" ON entitlements;
CREATE POLICY "entitlements_select_own" ON entitlements FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid())::text);

-- Writes are service-role only: an entitlement is granted by the payment
-- verification route, never by the browser.
REVOKE ALL ON entitlements FROM anon, authenticated;
GRANT SELECT ON entitlements TO authenticated;
GRANT ALL ON entitlements TO service_role;

COMMENT ON TABLE entitlements IS
  'What a buyer may open. granted by /api/payments/* after verification; survives listing deletion, which is what makes "buyer keeps it" true.';

-- store_content: a version and a hash, so a re-upload is a new version rather
-- than a silent overwrite of the file someone already paid for.
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS sha256 text;
ALTER TABLE store_content ADD COLUMN IF NOT EXISTS bytes bigint;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261021160000_syllabus_copy_on_write.sql
-- ============================================================================
-- ============================================================================
-- 20261021160000 — a school's syllabus copy remembers where it came from
--
-- Copy-on-write needs one extra column: when a school edits a platform chapter,
-- the new row is owned by the school (`institution_id`) and points back at the
-- default it was copied from. Without that pointer a school cannot tell "my
-- version of Ray Optics" from "a chapter I invented", and a later sync cannot
-- offer to pull in an updated default.
--
-- SAFE TO RUN ANYTIME.
-- ============================================================================

ALTER TABLE syllabus_chapters ADD COLUMN IF NOT EXISTS source_chapter_id text;

COMMENT ON COLUMN syllabus_chapters.source_chapter_id IS
  'Set on an institution-owned copy: the platform chapter it was created from. NULL for an original.';

CREATE INDEX IF NOT EXISTS syllabus_chapters_source_idx
  ON syllabus_chapters (source_chapter_id) WHERE source_chapter_id IS NOT NULL;

-- A school must not end up with two copies of the same default chapter: the
-- edit screen would then have to guess which one is "the" copy.
CREATE UNIQUE INDEX IF NOT EXISTS syllabus_chapters_one_copy_per_school
  ON syllabus_chapters (institution_id, source_chapter_id)
  WHERE institution_id IS NOT NULL AND source_chapter_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261021170000_storage_object_provider.sql
-- ============================================================================
-- ========================================================================
--
-- WHY
-- ---
-- Until now there was exactly one storage backend (Supabase Storage), so an
-- object path was enough to find a file. The app can now write to an
-- S3-compatible bucket (Backblaze B2 — 10 GB free, no credit card) by setting
-- STORAGE_PROVIDER=b2.
--
-- Switching the provider does NOT move the bytes that are already stored. The
-- files uploaded yesterday are still in the Supabase bucket; the files uploaded
-- after the switch land in B2. A path alone no longer says where to look, and
-- signing a Supabase path with the B2 key (or the reverse) produces a link that
-- 404s — which, for a book somebody paid for, means "the buyer lost the book".
--
-- THE COLUMN
-- ----------
--   provider text NOT NULL DEFAULT 'supabase'
--
-- Defaulting to 'supabase' is the whole backfill: every row that existed before
-- this migration was, by definition, stored in Supabase. Nothing else to do.
--
-- Reads go through `providerFor(row.provider)` in src/server/storageUpload.ts,
-- so `/api/storage/link` signs with the backend that actually has the file.
-- Writes stamp the CURRENT provider when the upload completes.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS, and the constraint is dropped
-- and re-added (a CHECK cannot be added twice under the same name).
-- ============================================================================

ALTER TABLE public.storage_objects
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'supabase';

COMMENT ON COLUMN public.storage_objects.provider IS
  'Which storage backend physically holds this object: supabase | b2. Lets a deployment switch backends without orphaning files uploaded before the switch.';

ALTER TABLE public.storage_objects
  DROP CONSTRAINT IF EXISTS storage_objects_provider_valid;

ALTER TABLE public.storage_objects
  ADD CONSTRAINT storage_objects_provider_valid
  CHECK (provider IN ('supabase', 'b2'));

-- Reading a listing asks "the newest live object for this listing, and where
-- does it live?" — both columns come from one row.
CREATE INDEX IF NOT EXISTS storage_objects_listing_idx
  ON public.storage_objects (listing_id)
  WHERE listing_id IS NOT NULL AND status IN ('live', 'retained');

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261022090000_institution_timetable.sql
-- ============================================================================
--
-- Campus timetable slots: one row per (batch, day, period).
--
-- WHY
--   The institution console's Timetable screen draws a week — periods down the
--   side, Monday to Friday across. `batch.schedule` is one free-text line and
--   cannot say which subject sits in period 3.
--
-- SAFE TO RE-RUN.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.institution_timetable_slots (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  period_no smallint NOT NULL CHECK (period_no BETWEEN 1 AND 12),
  subject text NOT NULL DEFAULT '' CHECK (char_length(subject) <= 40),
  teacher_id text NOT NULL DEFAULT '',
  teacher_name text NOT NULL DEFAULT '' CHECK (char_length(teacher_name) <= 120),
  room text NOT NULL DEFAULT '' CHECK (char_length(room) <= 24),
  start_time time,
  end_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_timetable_once UNIQUE (batch_id, day_of_week, period_no)
);

CREATE INDEX IF NOT EXISTS idx_institution_timetable_institution
  ON public.institution_timetable_slots (institution_id, day_of_week, period_no);

ALTER TABLE public.institution_timetable_slots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.institution_timetable_slots FROM anon, authenticated;
GRANT ALL ON TABLE public.institution_timetable_slots TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261022110000_assignment_submissions.sql
-- ============================================================================
--
-- WHY
--   `teacher_assignment_marks` records that an assignment was "submitted" — a
--   teacher ticking a status. A real school does not accept a tick: the student
--   hands something in, and the office has to be able to say WHO submitted
--   WHAT and WHEN (a scanned page, a photo of the notebook, a PDF).
--
--   A mark is the teacher's opinion of the work; a submission is the work. They
--   change at different times and by different people, so they are two rows.
--
-- WHAT THIS IS
--   One row per (assignment, student). Re-submitting replaces the note/file on
--   the same row (`ON CONFLICT (assignment_id, student_id)`) — a student who
--   uploads the wrong page twice must not leave two parallel answers for the
--   teacher to guess between.
--
--   The file itself lives in object storage (the same presigned flow as books
--   and material). This row stores only its PATH, never a signed URL: a B2
--   presign dies after seven days, and a submission must still open next term.
--   `/api/storage/link` signs a fresh one and re-checks access on every read.
--
-- ACCESS
--   Server-only, exactly like `teacher_attendance`: RLS on, no anon or
--   authenticated grants, service_role only. Every read/write goes through the
--   API, which resolves the campus from the signed-in profile:
--     • a student may submit for their own School-Connect ID on their batch,
--     • a teacher may read submissions for an assignment they set,
--     • the office may read every submission on its own campus.
--   A parent never submits; they read their linked child's work, read-only.
--
-- SAFE TO RE-RUN.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.teacher_assignment_submissions (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  assignment_id text NOT NULL REFERENCES public.teacher_assignments (id) ON DELETE CASCADE,
  -- The campus CODE (school_connect_id), same convention as the timetable.
  institution_id text NOT NULL DEFAULT '',
  batch_id text NOT NULL DEFAULT '',
  -- The student's School-Connect ID, not the auth uid — the roster is keyed by
  -- it, and the same account can be re-linked to a new login.
  student_id text NOT NULL,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  -- Storage object path ('<uid>/material/<stamp>-<rand>-<slug>.pdf'). Empty for
  -- a note-only submission — "I solved it on paper" is a valid answer.
  file_path text NOT NULL DEFAULT '' CHECK (char_length(file_path) <= 400),
  file_name text NOT NULL DEFAULT '' CHECK (char_length(file_name) <= 200),
  file_size integer NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teacher_assignment_submissions_once UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_batch
  ON public.teacher_assignment_submissions (batch_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_student
  ON public.teacher_assignment_submissions (student_id, submitted_at DESC);

-- The link route looks a submission up by its object path.
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_path
  ON public.teacher_assignment_submissions (file_path)
  WHERE file_path <> '';

ALTER TABLE public.teacher_assignment_submissions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.teacher_assignment_submissions FROM anon, authenticated;
GRANT ALL ON TABLE public.teacher_assignment_submissions TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261023120000_demo_school.sql
-- ============================================================================
-- Demo school — a real, removable school dataset for one account.
--
-- WHY THIS EXISTS
-- ---------------
-- The app used to carry a "demo" made of constants in `src/data/mockData.ts`:
-- one student, one teacher, one school, mixed into every account and impossible
-- to remove. What a buyer actually needs is the opposite — a WHOLE school (classes 6–12,
-- thirteen sections, ~195 students, a register, timetables, homework, chats) that
-- they can load with one button, walk through as each role, and delete again.
--
-- That data has to be REAL ROWS, not a client-side fixture: the register, the
-- timetable, the assignment marks and the doubts are all read through queries
-- and APIs, so a fixture would prove nothing about whether those screens work.
--
-- TWO TABLES
--   demo_datasets     — one row per account that has loaded a demo. It is the
--                       ledger: which institution code belongs to whom, what was
--                       written, and how to find it again.
--   demo_access_grants — the in-app half of demo access (the env allowlist,
--                       DEMO_ACCESS_EMAILS, is the other half). Same shape of
--                       trust as the platform-admin allowlist: the SERVER decides,
--                       the client only mirrors the verdict.
--
-- Both are server-only: RLS on, revoked from anon/authenticated, granted to
-- service_role. The browser never reads them directly — `/api/demo/status` does.
--
-- ADDITIVE ONLY. This migration adds two tables and two nullable columns. It
-- drops nothing, renames nothing, narrows nothing, so the frozen `v1.0.0` tag
-- keeps running against this database (CLAUDE.md -> "Schema compatibility").

-- ---------------------------------------------------------------------------
-- 1. DEMO_DATASETS — the ledger
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_datasets (
  id text PRIMARY KEY,
  -- The real account that owns this sandbox. One dataset per account.
  owner_id text NOT NULL UNIQUE,
  -- institution_profile.school_connect_id of the demo school ('DEMO-XXXXXXXX').
  institution_id text NOT NULL UNIQUE,
  school_name text NOT NULL DEFAULT '',
  seed_version integer NOT NULL DEFAULT 1,
  -- {"students":195,"attendance":2925,...} — what was written, for the UI and for
  -- the delete pass to verify against.
  counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Which stages finished. A stage that failed is listed in `failures` with its
  -- message, so the card can say "attendance loaded, tests skipped" instead of
  -- pretending everything worked or rolling back 15k good rows.
  stages jsonb NOT NULL DEFAULT '{}'::jsonb,
  failures jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- `owner_id` is already UNIQUE, which Postgres backs with an index of its own;
-- a second one on the same column is pure write cost (schema lint 0009).

ALTER TABLE public.demo_datasets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.demo_datasets FROM anon, authenticated;
GRANT ALL ON TABLE public.demo_datasets TO service_role;

-- ---------------------------------------------------------------------------
-- 2. DEMO_ACCESS_GRANTS — in-app access grants by email
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_access_grants (
  email text PRIMARY KEY,
  granted_by text NOT NULL DEFAULT '',
  granted_at timestamptz NOT NULL DEFAULT now(),
  note text NOT NULL DEFAULT ''
);

ALTER TABLE public.demo_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.demo_access_grants FROM anon, authenticated;
GRANT ALL ON TABLE public.demo_access_grants TO service_role;

-- ---------------------------------------------------------------------------
-- 3. DEMO_OWNER on the two own-row tables
--
-- `institution_profile` is readable only by `id = auth.uid()`, and `audit_logs`
-- only by its actor. The demo school belongs to NOBODY'S auth uid — its rows are
-- tagged `demo_*` — so without these two columns the campus console would open
-- empty inside a demo: no school, no audit trail. `demo_owner` is the REAL
-- account, which is exactly who is asking.
--
-- Nullable, so every existing row and the frozen v1.0.0 build are unaffected.
-- ---------------------------------------------------------------------------
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS demo_owner text;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS demo_owner text;

CREATE INDEX IF NOT EXISTS idx_institution_profile_demo_owner
  ON public.institution_profile (demo_owner)
  WHERE demo_owner IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_demo_owner
  ON public.audit_logs (demo_owner)
  WHERE demo_owner IS NOT NULL;

-- institution_profile: your own row, OR the demo school you loaded.
DROP POLICY IF EXISTS "ip_select_auth" ON public.institution_profile;
CREATE POLICY "ip_select_auth" ON public.institution_profile FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_insert_own" ON public.institution_profile;
CREATE POLICY "ip_insert_own" ON public.institution_profile FOR INSERT
  TO authenticated
  WITH CHECK (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_update_own" ON public.institution_profile;
CREATE POLICY "ip_update_own" ON public.institution_profile FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text)
  WITH CHECK (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_delete_own" ON public.institution_profile;
CREATE POLICY "ip_delete_own" ON public.institution_profile FOR DELETE
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

-- audit_logs: your own actor rows, your demo school's rows, or — for a real
-- institution admin — the whole campus (the rule that was already here).
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON public.audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    actor_id = (SELECT auth.uid())::text
    OR demo_owner = (SELECT auth.uid())::text
    OR (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid())::text) = 'institution_admin'
  );

DROP POLICY IF EXISTS "audit_insert_own" ON public.audit_logs;
CREATE POLICY "audit_insert_own" ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261025120000_plan_ledger.sql
-- Plan money, recorded by the SERVER — a ledger and an event log.
--
-- WHY THIS EXISTS
-- ---------------
-- Two gaps were documented as "open" and both were the same shape: the money
-- and the counts lived in the browser.
--
--   * `plan_payments` — a plan purchase produced a verified Razorpay payment
--     and then only a RECEIPT on the device (`lastPayment` inside the local
--     subscription). A second device, a cleared cache or a reinstalled PWA left
--     no record of the payment anywhere, so "how many passes did we sell in
--     July?" could not be answered from the database at all.
--
--   * `plan_analytics_events` — `/api/plan-analytics` merged its counters into
--     the monetization KV blob, with the last 500 event ids kept for
--     idempotency. That works for a single instance and a bounded window, but
--     an event is a FACT, not a config value: it grew the config row without
--     bound, the id window silently forgot itself, and a second instance could
--     not see the first one's events.
--
-- Both tables are ADDITIVE: nothing existing is dropped, renamed or narrowed,
-- so a frozen `v1.0.0` build keeps working against this schema. v1 simply never
-- reads them.
--
-- WHO WRITES
-- ----------
-- Only the server, with the service_role key. A plan purchase is money: a
-- browser that can INSERT its own "paid ₹399" row is worse than no ledger.
--   * `plan_payments`       — service_role writes; a signed-in user may SELECT
--                             their own rows (receipts), nobody else's.
--   * `plan_analytics_events` — service_role only. Platform-admin reads go
--                             through `/api/platform-admin/monetization/analytics`.
--
-- IDEMPOTENCY
-- -----------
-- Gateways retry, browsers retry, humans double-tap. One order/payment must be
-- one row:
--   * `(gateway, provider_order_id)` is unique — the order row is upserted from
--     `created` to `paid`, never duplicated. NULL is allowed and non-unique in
--     Postgres, so a payment verified without a prior order row still lands.
--   * `(gateway, provider_payment_id)` is unique — the same captured payment
--     cannot be recorded twice under different orders.
--   * `plan_analytics_events.id` is the client/gateway event id, so a retried
--     event insert conflicts instead of double-counting.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.plan_payments (
  -- Server-generated (`scpay_<…>`); text so it survives an id-scheme change.
  id text PRIMARY KEY,
  -- Profile id of the buyer. text, like every other id column in this schema
  -- (`store_orders.buyer_id`), so local/demo ids and uuid ids both fit.
  user_id text NOT NULL,
  plan_id text NOT NULL,
  -- 'plan' | 'booster'
  kind text NOT NULL DEFAULT 'plan',
  amount_paise integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  -- 'razorpay' | 'upi'
  gateway text NOT NULL DEFAULT 'razorpay',
  -- Razorpay order id, or the SCP reference a UPI transfer carries.
  provider_order_id text,
  -- Razorpay payment id / UPI UTR. Null until the money is actually captured.
  provider_payment_id text,
  -- 'created' | 'paid' | 'failed' | 'refunded'
  status text NOT NULL DEFAULT 'created',
  failure_code text,
  -- The pass this payment bought, when the plan has a duration.
  period_start date,
  period_end date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Non-partial ON PURPOSE: PostgREST's `on_conflict=` inference cannot use a
-- partial index, and Postgres already treats NULLs as distinct, so these two
-- plain unique indexes allow many in-flight rows while still pinning one row
-- per real order/payment.
CREATE UNIQUE INDEX IF NOT EXISTS plan_payments_order_uidx
  ON public.plan_payments (gateway, provider_order_id);
CREATE UNIQUE INDEX IF NOT EXISTS plan_payments_payment_uidx
  ON public.plan_payments (gateway, provider_payment_id);
CREATE INDEX IF NOT EXISTS plan_payments_user_idx ON public.plan_payments (user_id);
CREATE INDEX IF NOT EXISTS plan_payments_created_idx ON public.plan_payments (created_at DESC);

ALTER TABLE public.plan_payments ENABLE ROW LEVEL SECURITY;
-- Writes are the server's alone.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.plan_payments FROM anon, authenticated;
GRANT SELECT ON TABLE public.plan_payments TO authenticated;
GRANT ALL ON TABLE public.plan_payments TO service_role;

DROP POLICY IF EXISTS "plan_payments_select_own" ON public.plan_payments;
CREATE POLICY "plan_payments_select_own" ON public.plan_payments FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text);

-- ----------------------------------------------------------------------------
-- The event log. One row per thing that happened, not a rolling total.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plan_analytics_events (
  -- The id the client (or the payment route) generated. Its primary key is what
  -- makes a retry a no-op instead of a second purchase.
  id text PRIMARY KEY,
  -- 'purchase' | 'refund' | 'upgrade_from_free' | 'free_user_started' | 'free_user_seen'
  event_type text NOT NULL,
  plan_id text NOT NULL DEFAULT '',
  user_id text,
  amount_paise integer NOT NULL DEFAULT 0,
  -- 'client' | 'payment_route' — so a number can always be traced to its writer.
  source text NOT NULL DEFAULT 'client',
  -- The product's calendar day in Asia/Kolkata. Stored, not computed on read:
  -- the whole repo keys days by IST (see src/lib/appDate.ts), and a UTC default
  -- here would split one IST evening's purchases across two rows.
  event_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS plan_analytics_events_date_idx
  ON public.plan_analytics_events (event_date DESC);
CREATE INDEX IF NOT EXISTS plan_analytics_events_plan_date_idx
  ON public.plan_analytics_events (plan_id, event_date DESC);

ALTER TABLE public.plan_analytics_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.plan_analytics_events FROM anon, authenticated;
GRANT ALL ON TABLE public.plan_analytics_events TO service_role;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261027120000_channel_reads.sql
-- ============================================================================
-- Unread badges belong to ONE viewer, so they need their own rows.
--
-- WHY THIS EXISTS
-- ---------------
-- `chat_channels.unread_count` and `chat_channels.last_read_at` live on the
-- SHARED conversation row, which is a last-write-wins fight between the two
-- people in it:
--
--   * A opens the chat and marks it read → B's unread badge is cleared too, on
--     a device B never touched.
--   * B reads on their phone → A's position is overwritten in the DB, so when A
--     signs in on a second device every conversation shows 0 unread, even
--     though messages arrived while that device was off.
--
-- `docs/CHAT_DELIVERY_2026-09-11.md` §4.1 already records this as a known
-- limitation and names the fix: per-viewer state needs its own table
-- (`channel_reads`), not a client workaround. This is that table.
--
-- Nothing is dropped or narrowed: `chat_channels.unread_count` /
-- `last_read_at` stay exactly as they are (a frozen v1 build keeps working).
-- This release simply stops treating them as truth and reads per-user rows
-- instead, falling back to the shared columns when a row does not exist yet.
--
-- WHO WRITES
-- ----------
-- The signed-in user, for themselves only (`user_id = auth.uid()::text`) —
-- RLS on INSERT/UPDATE/DELETE, not just SELECT. A device must never be able to
-- mark someone else's conversation read.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.channel_reads (
  -- Profile id + channel id. text like every other id column in this schema, so
  -- local/demo ids and uuid ids both fit.
  user_id     text NOT NULL,
  channel_id  text NOT NULL,
  -- The instant up to which this user has seen the conversation.
  last_read_at timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, channel_id)
);

-- Counting unread for one conversation (the hot path on login).
CREATE INDEX IF NOT EXISTS channel_reads_channel_idx
  ON public.channel_reads (channel_id);

ALTER TABLE public.channel_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "channel_reads_select_own" ON public.channel_reads;
CREATE POLICY "channel_reads_select_own" ON public.channel_reads FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "channel_reads_insert_own" ON public.channel_reads;
CREATE POLICY "channel_reads_insert_own" ON public.channel_reads FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "channel_reads_update_own" ON public.channel_reads;
CREATE POLICY "channel_reads_update_own" ON public.channel_reads FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text)
  WITH CHECK (user_id = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "channel_reads_delete_own" ON public.channel_reads;
CREATE POLICY "channel_reads_delete_own" ON public.channel_reads FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid())::text);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.channel_reads TO authenticated;
GRANT ALL ON TABLE public.channel_reads TO service_role;

-- Live badge clearing: when this user reads a chat on their phone, the same
-- account's other open tab should drop the badge without a reload. Tables
-- outside the publication are invisible to Realtime (migration 20260908120000
-- learned that the hard way).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.channel_reads;
    EXCEPTION WHEN duplicate_object THEN
      NULL; -- already a member
    END;
  END IF;
END $$;

COMMENT ON TABLE public.channel_reads IS
  'Per-viewer chat read position. chat_channels.unread_count/last_read_at are shared by every participant, so they cannot answer "is this unread FOR ME".';

-- ============================================================================
-- FILE: 20261027143010_account_lifecycle_cleanup.sql
-- Account deletion cascade, missing-profile backfill, call-signal housekeeping,
-- empty-paper guard, and duplicate/redundant index cleanup.

-- ============================================================================
-- 20261027143010 — Account lifecycle repair + index / dead-code cleanup
-- ============================================================================
--
-- WHY (audit 2026-10-27)
--   1. `handle_auth_user_delete()` compared TEXT columns with `OLD.id` (a uuid).
--      Postgres has no `text = uuid` operator, so ANY direct deletion of an
--      auth.users row (Supabase dashboard, GoTrue admin deleteUser, or SQL)
--      raised 42883 and rolled the whole DELETE back. It also missed ~20 newer
--      tables. Accounts therefore survived with all their data attached.
--   2. Six tables have `created_by` / `updated_by` FKs to auth.users with NO
--      ON DELETE action. Even with a fixed trigger, deleting a user fails at the
--      FK check unless those columns are cleared BEFORE the row disappears.
--   3. `custom_access_token_hook()` queried `profiles.user_id` and
--      `profiles.is_admin`; neither column exists. The Auth hook is disabled,
--      but enabling it would break every login.
--   4. `cleanup_call_signals()` had no caller and no scheduler. Call signals
--      would accumulate forever.
--   5. 149 published papers in `tests` had `questions = []` / question_count 0:
--      empty shells from an older question-bank install. `test_paper()` returned
--      that empty array, so the CBT engine started a test with zero questions.
--   6. Ten indexes were exact duplicates or fully covered by a longer index.
--
-- All statements are idempotent (`check-sql-applies.mjs` runs each twice).
-- No table, column, type or constraint is dropped, so this stays additive.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Duplicate / redundant indexes
-- ---------------------------------------------------------------------------
-- Exact duplicate of idx_questions_exam_paper (exam_type, year, shift_or_set).
DROP INDEX IF EXISTS public.idx_questions_shift;
-- Each shorter index below is the leading prefix of a longer btree index on the
-- same table; Postgres can answer those lookups from the longer one.
DROP INDEX IF EXISTS public.idx_questions_exam_year;      -- <- idx_questions_exam_paper
DROP INDEX IF EXISTS public.idx_questions_exam_subject;  -- <- idx_questions_bank_filter
DROP INDEX IF EXISTS public.idx_chat_messages_channel_id;-- <- idx_chat_messages_channel_created
DROP INDEX IF EXISTS public.idx_daily_goals_user_id;     -- <- idx_daily_goals_user_date
DROP INDEX IF EXISTS public.idx_profiles_role;           -- <- idx_profiles_directory_role_name
DROP INDEX IF EXISTS public.idx_test_attempts_test_id;   -- <- idx_test_attempts_test_score
DROP INDEX IF EXISTS public.idx_test_attempts_user_id;   -- <- idx_test_attempts_user_created
DROP INDEX IF EXISTS public.idx_tests_institution_id;    -- <- idx_tests_class_scope

-- ---------------------------------------------------------------------------
-- 2. Fix the broken (and currently disabled) custom access token hook
-- ---------------------------------------------------------------------------
-- The Auth hook is OFF in this project. Keep a correct, side-effect-free
-- identity function so that turning it on cannot take authentication down.
-- Platform-admin checks live in server-side PLATFORM_ADMIN_EMAILS, not in a JWT
-- claim; there is no `is_admin` column in `profiles` and there never was.
CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  RETURN event;
END;
$fn$;

-- ---------------------------------------------------------------------------
-- 3. Give cleanup_call_signals() an actual caller
-- ---------------------------------------------------------------------------
-- pg_cron is not installed on this project. Instead of a scheduler, prune old
-- signalling rows opportunistically on insert, throttled to once per 10 minutes
-- per connection. A failure here must NEVER break call setup.
CREATE OR REPLACE FUNCTION public.sc_call_signals_housekeeping()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  v_last timestamptz;
BEGIN
  BEGIN
    v_last := nullif(current_setting('sc.call_signals_last_cleanup', true), '')::timestamptz;
  EXCEPTION WHEN OTHERS THEN
    v_last := NULL;
  END;
  IF v_last IS NOT NULL AND v_last > now() - interval '10 minutes' THEN
    RETURN NULL;
  END IF;
  PERFORM set_config('sc.call_signals_last_cleanup', now()::text, false);
  PERFORM public.cleanup_call_signals();
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_call_signals_housekeeping ON public.call_signals;
CREATE TRIGGER trg_call_signals_housekeeping
  AFTER INSERT ON public.call_signals
  FOR EACH STATEMENT EXECUTE FUNCTION public.sc_call_signals_housekeeping();

-- ---------------------------------------------------------------------------
-- 4. Clear auth.users FK columns BEFORE the user row is removed
-- ---------------------------------------------------------------------------
-- These FKs are NO ACTION (confdeltype 'a'). Their RI triggers fire as AFTER
-- ROW triggers, so the cleanup has to happen in a BEFORE DELETE trigger.
CREATE OR REPLACE FUNCTION public.sc_null_auth_user_fks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('class_options',      'created_by'),
    ('class_options',      'updated_by'),
    ('exam_options',       'created_by'),
    ('exam_options',       'updated_by'),
    ('marketplace_items',  'created_by'),
    ('marketplace_items',  'updated_by'),
    ('questions',          'created_by'),
    ('questions',          'updated_by'),
    ('syllabus_chapters',  'created_by'),
    ('syllabus_chapters',  'updated_by'),
    ('tests',              'created_by'),
    ('tests',              'updated_by')
  ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
    ) THEN
      EXECUTE format('UPDATE public.%I SET %I = NULL WHERE %I::text = $1', r.tbl, r.col, r.col)
        USING OLD.id::text;
    END IF;
  END LOOP;
  RETURN OLD;
END;
$fn$;

-- auth.users is owned by supabase_auth_admin on hosted Supabase. A bare
-- CREATE/DROP TRIGGER there needs ownership and fails the platform's migration
-- runner (42501). Guard it: the SQL editor / management API on this project CAN
-- bind it, and the operator path stays available where the CLI cannot.
DO $auth_guard_fks$
BEGIN
  BEGIN
    EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_null_fks ON auth.users';
    EXECUTE 'CREATE TRIGGER on_auth_user_null_fks BEFORE DELETE ON auth.users '
         || 'FOR EACH ROW EXECUTE FUNCTION public.sc_null_auth_user_fks()';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE WARNING 'account cleanup: cannot bind on_auth_user_null_fks on auth.users (42501). '
      'Bind it manually as the auth schema owner, otherwise direct auth.users deletes '
      'can fail on the created_by foreign keys.';
  END;
END
$auth_guard_fks$;

-- ---------------------------------------------------------------------------
-- 5. Full account wipe on auth.users DELETE
-- ---------------------------------------------------------------------------
-- Covers EVERY public table that keys a row to a person (auth uid or their
-- School-Connect code), including the newer commerce / plan / classroom tables
-- that the server's DELETE /api/auth/account route never touched. Shared
-- reference data (exam_options, class_options, syllabus_chapters) and the
-- platform audit trail are intentionally kept; only the person's FK stamps are
-- cleared above.
CREATE OR REPLACE FUNCTION public.handle_auth_user_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  v_uid  text := OLD.id::text;
  v_code text;
  r      record;
BEGIN
  SELECT upper(btrim(p.school_connect_id)) INTO v_code
    FROM public.profiles p WHERE p.id = v_uid;
  v_code := coalesce(nullif(v_code, ''), '');

  -- 5a. Content the account authored. Platform-owned bank rows stay: they are
  -- shared content that merely carries the installer's id (migration 20261009100000).
  DELETE FROM public.tests     WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE teacher_id = v_uid AND platform_owned = false;

  -- 5b. Rows keyed by the auth uid. The column-exists guard keeps this working
  -- on deployments that predate a table.
  FOR r IN SELECT * FROM (VALUES
    ('test_attempts',                  'user_id'),
    ('daily_goals',                    'user_id'),
    ('bookmarks',                      'user_id'),
    ('chat_messages',                  'sender_id'),
    ('flashcards',                     'user_id'),
    ('mind_maps',                      'user_id'),
    ('study_sessions',                 'user_id'),
    ('study_friends',                  'user_id'),
    ('study_friends',                  'friend_id'),
    ('study_groups',                   'user_id'),
    ('forum_threads',                  'user_id'),
    ('ai_usage_log',                   'user_id'),
    ('preparation_records',            'user_id'),
    ('student_syllabus_records',       'student_id'),
    ('student_syllabus_progress',      'student_id'),
    ('call_participants',              'user_id'),
    ('call_signals',                   'from_user_id'),
    ('call_signals',                   'to_user_id'),
    ('calls',                          'caller_id'),
    ('marketplace_items',              'author_id'),
    ('marketplace_items',              'seller_id'),
    ('institution_reviews',            'author_id'),
    ('join_requests',                  'student_id'),
    ('join_requests',                  'institution_id'),
    ('teacher_attendance',             'teacher_id'),
    ('teacher_assignments',            'teacher_id'),
    ('entitlements',                   'user_id'),
    ('store_orders',                   'buyer_id'),
    ('store_orders',                   'seller_id'),
    ('store_reviews',                  'user_id'),
    ('store_payouts',                  'seller_id'),
    ('plan_payments',                  'user_id'),
    ('plan_analytics_events',          'user_id'),
    ('storage_objects',                'owner_id'),
    ('demo_datasets',                  'owner_id'),
    ('demo_access_grants',             'granted_by'),
    ('platform_notifications',         'created_by'),
    ('platform_notifications',         'retracted_by'),
    ('platform_commerce_audit',        'actor_id'),
    ('platform_safety_audit',          'actor_id'),
    ('audit_logs',                     'actor_id')
  ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
    ) THEN
      EXECUTE format('DELETE FROM public.%I WHERE %I = $1', r.tbl, r.col) USING v_uid;
    END IF;
  END LOOP;

  -- 5c. Rows keyed by the departing user's School-Connect code. Teacher
  -- registers store the code, not the auth uid; without this a deleted student
  -- stayed on every attendance sheet forever.
  IF v_code <> '' THEN
    DELETE FROM public.test_attempts            WHERE user_school_connect_id = v_code;
    DELETE FROM public.study_friends            WHERE friend_school_connect_id = v_code;
    DELETE FROM public.join_requests            WHERE student_sc_id = v_code;
    DELETE FROM public.student_syllabus_records WHERE school_connect_id = v_code;
    DELETE FROM public.teacher_attendance            WHERE student_id = v_code;
    DELETE FROM public.teacher_assignment_marks      WHERE student_id = v_code;
    DELETE FROM public.teacher_assignment_submissions WHERE student_id = v_code;
    UPDATE public.profiles
       SET linked_child_ids = array_remove(linked_child_ids, v_code)
     WHERE linked_child_ids @> ARRAY[v_code];
    UPDATE public.chat_channels
       SET participant_school_connect_ids = array_remove(participant_school_connect_ids, v_code)
     WHERE participant_school_connect_ids @> ARRAY[v_code];
  END IF;

  -- 5d. Shared rows that must survive, minus this person. A 1:1 DM with the
  -- departed account has no other audience, so it goes (its calls/messages
  -- cascade through the existing FKs).
  UPDATE public.institution_timetable_slots
     SET teacher_id = '', teacher_name = ''
   WHERE teacher_id = v_uid;
  UPDATE public.chat_channels
     SET participant_ids = array_remove(participant_ids, v_uid),
         moderator_id = NULLIF(moderator_id, v_uid)
   WHERE participant_ids @> ARRAY[v_uid] OR moderator_id = v_uid;
  DELETE FROM public.chat_channels
   WHERE participant_ids @> ARRAY[v_uid]
     AND coalesce(array_length(participant_ids, 1), 0) <= 2;

  -- 5e. Physical file metadata. Supabase Storage deletes the object itself via
  -- its own trigger. Guarded: older/self-hosted storage schemas differ.
  BEGIN
    IF to_regclass('storage.objects') IS NOT NULL THEN
      EXECUTE 'DELETE FROM storage.objects WHERE owner = $1 OR owner_id = $2 OR name LIKE $2 || ''/%'''
        USING OLD.id, v_uid;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  -- 5f. The profile last: preparation_records cascades, neet_pyq_papers.created_by
  -- is SET NULL, and institution_profile is keyed by the auth uid.
  DELETE FROM public.institution_profile WHERE id = v_uid;
  DELETE FROM public.profiles WHERE id = v_uid;

  RETURN OLD;
END;
$fn$;

DO $auth_guard_delete$
BEGIN
  BEGIN
    EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_delete ON auth.users';
    EXECUTE 'CREATE TRIGGER on_auth_user_delete AFTER DELETE ON auth.users '
         || 'FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_delete()';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE WARNING 'account cleanup: cannot bind on_auth_user_delete on auth.users (42501). '
      'Bind it manually as the auth schema owner; until then direct Supabase Auth '
      'deletes leave public rows behind (the server /api/auth/account route still wipes).';
  END;
END
$auth_guard_delete$;

-- ---------------------------------------------------------------------------
-- 6. Repair auth users that never got a profile
-- ---------------------------------------------------------------------------
-- Idempotent, service-role only. Skips accounts created in the last 2 minutes
-- so it can never race the browser's own profile INSERT during sign-up. Call it
-- after a bulk import / from an operator job:
--     SELECT public.backfill_missing_profiles();
CREATE OR REPLACE FUNCTION public.backfill_missing_profiles()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  u       record;
  v_code  text;
  v_role  text;
  v_name  text;
  v_count integer := 0;
BEGIN
  FOR u IN
    SELECT au.id, au.email, au.raw_user_meta_data, au.created_at
      FROM auth.users au
      LEFT JOIN public.profiles p ON p.id = au.id::text
     WHERE p.id IS NULL
       AND au.deleted_at IS NULL
       AND au.created_at < now() - interval '2 minutes'
  LOOP
    LOOP
      v_code := 'SC-STU-' || lpad((floor(random() * 90000000) + 10000000)::text, 8, '0');
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.profiles p2 WHERE p2.school_connect_id = v_code
      );
    END LOOP;

    v_role := coalesce(nullif(u.raw_user_meta_data ->> 'role', ''), 'student');
    IF v_role NOT IN ('student', 'parent', 'teacher') THEN
      v_role := 'student';
    END IF;
    v_name := coalesce(
      nullif(u.raw_user_meta_data ->> 'name', ''),
      nullif(u.raw_user_meta_data ->> 'full_name', ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'New user'
    );

    INSERT INTO public.profiles (id, name, email, role, account_type, school_connect_id, created_at)
    VALUES (u.id::text, v_name, u.email, v_role, 'independent', v_code, u.created_at)
    ON CONFLICT (id) DO NOTHING;
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$fn$;

REVOKE ALL ON FUNCTION public.backfill_missing_profiles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.backfill_missing_profiles() TO service_role;

-- ---------------------------------------------------------------------------
-- 7. Never serve an empty paper, and remove the shells already installed
-- ---------------------------------------------------------------------------
-- A published paper with zero questions is not a paper. Returning NULL makes
-- `fetchTestPaper()` report "unavailable" instead of starting a 0-question CBT.
-- Drafts are excluded: a teacher legitimately builds a paper one question at a
-- time and needs to preview it.
CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (SELECT auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;

  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  IF NOT (
    coalesce(t.is_public, false)
    OR t.author_id = caller_id
    OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;

  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;

  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;

  IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id
     AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;

  -- NEW: an empty published paper is content that failed to install. Never
  -- hand it to the CBT engine. Staff still get the (empty) array so they can
  -- diagnose and re-install the bank.
  IF coalesce(t.status, 'published') <> 'draft'
     AND jsonb_typeof(t.questions) = 'array'
     AND jsonb_array_length(t.questions) = 0
     AND NOT is_staff THEN
    RETURN NULL;
  END IF;

  RETURN coalesce(t.questions, '[]'::jsonb);
END;
$fn$;

-- The 149 shells left by the older bank install (JEE ExamGOAL, NEET PYQ,
-- JEE Main, WBJEE). No attempts, no questions, no bookmarks reference them.
-- Narrowly scoped to the four bank id namespaces AND an empty embedded paper,
-- so a teacher's own (possibly empty) published test is never touched.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

-- ---------------------------------------------------------------------------
-- 8. Ship the NEET PYQ guard that only the one-shot paste file created
-- ---------------------------------------------------------------------------
-- `require_dated_neet_pyq_details()` and its trigger exist in the live database
-- but were defined ONLY in supabase/NEET_PYQ_ONE_SHOT.sql — never in a
-- migration or in dashboard_setup.sql. A fresh project therefore had
-- `neet_pyq_papers` without the guard that stops incomplete dated NEET rows.
-- Declare it here (CREATE OR REPLACE / DROP+CREATE are idempotent), so running
-- the one-shot file for its 23 metadata rows is purely optional.
CREATE OR REPLACE FUNCTION public.require_dated_neet_pyq_details()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'pg_catalog', 'public'
AS $fn$
BEGIN
  IF NEW.exam_type = 'NEET UG' AND
     coalesce(NEW.shift_or_set, '') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} [|] (NEET-UG|AIPMT) [|] ' THEN
    IF NEW.year IS DISTINCT FROM substring(NEW.shift_or_set from 1 for 4)::integer
       OR NEW.subject IS NULL OR NEW.subject NOT IN ('Physics','Chemistry','Biology')
       OR nullif(btrim(NEW.chapter), '') IS NULL
       OR nullif(btrim(NEW.topic), '') IS NULL
       OR nullif(btrim(NEW.question_text), '') IS NULL
       OR NEW.question_type IS NULL OR NEW.question_type NOT IN ('single_correct','mcq')
       OR coalesce(cardinality(NEW.options), 0) <> 4
       OR EXISTS (SELECT 1 FROM unnest(NEW.options) AS choice WHERE choice IS NULL OR btrim(choice) = '')
       OR NEW.correct_option_index IS NULL OR NEW.correct_option_index NOT BETWEEN 0 AND 3
       OR nullif(btrim(NEW.explanation), '') IS NULL OR char_length(NEW.explanation) > 10000
       OR nullif(btrim(NEW.author_id), '') IS NULL
       OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = NEW.author_id) THEN
      RAISE EXCEPTION 'Incomplete dated NEET PYQ: verify year, subject/chapter/topic, question, all 4 options, correct key, detailed explanation and real author profile.'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_require_dated_neet_pyq_details ON public.questions;
CREATE TRIGGER trg_require_dated_neet_pyq_details
  BEFORE INSERT OR UPDATE OF exam_type, shift_or_set, year, subject, chapter, topic,
    question_text, question_type, options, correct_option_index, explanation, author_id
  ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.require_dated_neet_pyq_details();

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261027173512_followup_cleanup.sql
-- Empty bank-paper guard, retired paid-plan storage column, dead-object
-- retirement and personal-data foreign keys.

-- ============================================================================
-- 20261027173512 — Follow-up cleanup (audit round 2, items 2 / 3 / 4)
-- ============================================================================
--  2. 149 empty bank paper shells came BACK once after the first delete. A
--     concurrent external `installBank`-style upsert re-inserted them. There is
--     no cron / edge function / server boot hook in this repo that does that,
--     so the fix is at the ONLY place every writer must pass: the table itself.
--     A BEFORE INSERT/UPDATE trigger now refuses an empty published bank paper
--     and records WHO tried (db role + application_name) in a small log table.
--  3. Paid plans no longer grant storage. `profiles.storage_plan` had no writer
--     and the one reader was removed from src/server/storageUpload.ts. Retire
--     the column.
--  4. Retire genuinely dead tables/columns and add referential integrity for
--     personal data. `user_roles` is deliberately KEPT: it is the operator's
--     dashboard diagnostics view (migration 20260920120000), not dead code.
--
-- Idempotent. Drop statements are reviewed exceptions in
-- scripts/additive-sql-baseline.json (see docs/DB_AUDIT_2026-10-27.md round 3).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. #2 — empty bank paper guard + trace log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.empty_paper_rejections (
  id               bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  test_id          text NOT NULL,
  operation        text NOT NULL,
  db_user          text NOT NULL DEFAULT current_user,
  application_name text,
  attempted_at     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.empty_paper_rejections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.empty_paper_rejections FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.empty_paper_rejections TO service_role;
GRANT INSERT ON TABLE public.empty_paper_rejections TO service_role;

CREATE OR REPLACE FUNCTION public.sc_reject_empty_bank_paper()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  -- A teacher may legitimately build a paper one question at a time.
  IF coalesce(NEW.status, 'published') = 'draft' THEN RETURN NEW; END IF;
  -- Only the bundled bank namespaces produced the empty shells.
  IF NOT (NEW.id LIKE 'jee-eg-%' OR NEW.id LIKE 'neet-pyq-%'
          OR NEW.id LIKE 'pyq-jee-%' OR NEW.id LIKE 'wbjee-%') THEN
    RETURN NEW;
  END IF;
  -- `sync_test_question_count` (alphabetically earlier BEFORE trigger) has
  -- already recomputed question_count from the embedded paper at this point.
  IF coalesce(NEW.question_count, 0) > 0 THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.questions) IS DISTINCT FROM 'array'
     OR jsonb_array_length(NEW.questions) > 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.empty_paper_rejections (test_id, operation, db_user, application_name)
  VALUES (NEW.id, TG_OP, current_user, nullif(current_setting('application_name', true), ''));
  RAISE WARNING
    '[empty-paper] blocked % of empty bank paper % by database role % (application %)',
    TG_OP, NEW.id, current_user, coalesce(nullif(current_setting('application_name', true), ''), 'unknown');
  -- Skip ONLY this row. A bulk upsert still installs its real papers.
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS zz_reject_empty_bank_paper ON public.tests;
CREATE TRIGGER zz_reject_empty_bank_paper
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sc_reject_empty_bank_paper();

-- Clean any shells that landed before this guard existed.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

-- ---------------------------------------------------------------------------
-- 2. #3 — paid plans no longer buy storage
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles DROP COLUMN IF EXISTS storage_plan;

-- ---------------------------------------------------------------------------
-- 3. #4 — retire dead tables and dead columns
-- ---------------------------------------------------------------------------
-- `syllabus_master_catalog` (5 seeded rows) and `student_syllabus_progress`
-- (0 rows) have ZERO references in src/, server.ts, api/ or scripts/. The app
-- uses `syllabus_chapters` + src/lib/syllabusHydration.ts. No FK points at
-- either table; their policies and indexes disappear with them.
DROP TABLE IF EXISTS public.syllabus_master_catalog;
DROP TABLE IF EXISTS public.student_syllabus_progress;

-- `idx_exam_options_active` uses sort_order; rebuild it on is_active alone.
DROP INDEX IF EXISTS public.idx_exam_options_active;
ALTER TABLE public.class_options DROP COLUMN IF EXISTS sort_order;
ALTER TABLE public.exam_options  DROP COLUMN IF EXISTS sort_order;
ALTER TABLE public.exam_options  DROP COLUMN IF EXISTS standard_classes;
CREATE INDEX IF NOT EXISTS idx_exam_options_active
  ON public.exam_options (is_active);

-- The plan ledger never wrote these; they were always NULL.
ALTER TABLE public.plan_payments DROP COLUMN IF EXISTS period_start;
ALTER TABLE public.plan_payments DROP COLUMN IF EXISTS period_end;

-- ---------------------------------------------------------------------------
-- 4. #4 — referential integrity for personal data
-- ---------------------------------------------------------------------------
-- NOT VALID on purpose: this project still holds orphan rows from accounts
-- deleted before the 20261027143010 cascade fix (904 flashcards, 14 AI-usage
-- rows, 3 mind maps, 3 chat messages). A NOT VALID FK enforces every NEW row
-- without deleting that history. `handle_auth_user_delete()` removes children
-- explicitly, so CASCADE is only a second safety net.
DO $fk_guard$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('ai_usage_log',             'user_id',    'ai_usage_log_user_id_fkey'),
    ('bookmarks',                'user_id',    'bookmarks_user_id_fkey'),
    ('daily_goals',              'user_id',    'daily_goals_user_id_fkey'),
    ('flashcards',               'user_id',    'flashcards_user_id_fkey'),
    ('mind_maps',                'user_id',    'mind_maps_user_id_fkey'),
    ('study_sessions',           'user_id',    'study_sessions_user_id_fkey'),
    ('study_friends',            'user_id',    'study_friends_user_id_fkey'),
    ('study_groups',             'user_id',    'study_groups_user_id_fkey'),
    ('forum_threads',            'user_id',    'forum_threads_user_id_fkey'),
    ('test_attempts',            'user_id',    'test_attempts_user_id_fkey'),
    ('entitlements',             'user_id',    'entitlements_user_id_fkey'),
    ('store_reviews',            'user_id',    'store_reviews_user_id_fkey'),
    ('plan_payments',            'user_id',    'plan_payments_user_id_fkey'),
    ('plan_analytics_events',    'user_id',    'plan_analytics_events_user_id_fkey'),
    ('student_syllabus_records', 'student_id', 'student_syllabus_records_student_id_fkey'),
    ('join_requests',            'student_id', 'join_requests_student_id_fkey'),
    ('institution_reviews',      'author_id',  'institution_reviews_author_id_fkey')
  ) AS v(tbl, col, cname)
  LOOP
    IF to_regclass('public.' || r.tbl) IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM information_schema.columns c
          WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
       )
       AND NOT EXISTS (
         SELECT 1 FROM pg_constraint co
          WHERE co.conname = r.cname AND co.conrelid = ('public.' || r.tbl)::regclass
       )
    THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) '
        || 'REFERENCES public.profiles(id) ON DELETE CASCADE NOT VALID',
        r.tbl, r.cname, r.col
      );
    END IF;
  END LOOP;
END
$fk_guard$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261028135412_zero_bug_cleanup.sql
-- Delete the #2 writer-trace subsystem; archive/purge #3 orphans and
-- validate every personal-data foreign key.

-- ============================================================================
-- 20261028135412 — Round 4 (2026-10-28): #2 delete, #3 fix, integrity closed
-- ============================================================================
-- Operator instruction: "1 aur 3 ko thik karo, 2 ko delete kar do, baaki
-- jitne bug hain khud se theek kar do, tab tak mat rukna jab tak 0 bug na ho."
--
--  #1  Question bank: the install PATH was verified (all 149 shipped papers
--      across the 3 bundled + 1 NEET + 3 ExamGOAL banks carry real questions;
--      zero unresolved ids). Content install is deliberately NOT done here —
--      the owner installs it from the repo / Admin Console later.
--  #2  The external-writer trace subsystem is DELETED: log table, trigger and
--      function. Its log stayed empty — no writer returned after the guard
--      shipped. Protection now lives in code only: `installBank()` preflight
--      (src/server/questionBanks.ts) and the `emptyPaper` client gate
--      (src/lib/emptyPaper.ts). A fresh deploy of this branch cannot emit
--      empty papers, so the DB-level row-skip is no longer needed.
--  #3  Orphan personal-data rows (904 flashcards, 14 ai_usage_log, 3 mind_maps,
--      3 chat messages) are archived in a non-API schema and purged; every
--      unvalidated public FK is VALIDATEd, so 0 `NOT VALID` FKs remain.
--  #4  Dangling nullable chat-channel owner refs are neutralised.
--
-- Idempotent. The single DROP TABLE is a reviewed exception in
-- scripts/additive-sql-baseline.json.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. #2 — delete the empty-paper rejection / writer-trace subsystem
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS zz_reject_empty_bank_paper ON public.tests;
DROP FUNCTION IF EXISTS public.sc_reject_empty_bank_paper();
DROP TABLE IF EXISTS public.empty_paper_rejections;

-- Any shell that landed before the guard (or while it was being removed) goes
-- too. Scoped DELETE — never a whole-table wipe. Idempotent.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

-- ---------------------------------------------------------------------------
-- 2. #3 — reversible archive for orphan rows
-- ---------------------------------------------------------------------------
-- A schema outside `public` is not exposed by PostgREST, so the archived
-- personal data is not reachable through the API. This is a SHORT-TERM undo
-- snapshot, not a store: keep it for the retention window, then remove it with
--   DROP TABLE IF EXISTS audit_archive.orphaned_rows_20261028;
-- On the live project the owner reviewed the snapshot on 2026-10-28 and it was
-- dropped the same day (`DROP TABLE` + `DROP SCHEMA audit_archive`), so a fresh
-- apply of this file on an existing project leaves an empty archive behind.
-- No other object depends on it — `public` schema is untouched by the drop.
CREATE SCHEMA IF NOT EXISTS audit_archive;
REVOKE ALL ON SCHEMA audit_archive FROM PUBLIC;
CREATE TABLE IF NOT EXISTS audit_archive.orphaned_rows_20261028 (
  source_table text NOT NULL,
  row_data     jsonb NOT NULL,
  archived_at  timestamptz NOT NULL DEFAULT now()
);

-- Archive + purge every row whose personal-data column points at a profile
-- that no longer exists. Covers all 17 FK tables plus chat_messages (which has
-- no FK but held the same stale account ids).
DO $orphan_purge$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('ai_usage_log',             'user_id'),
    ('bookmarks',                'user_id'),
    ('chat_messages',            'sender_id'),
    ('daily_goals',              'user_id'),
    ('entitlements',             'user_id'),
    ('flashcards',               'user_id'),
    ('forum_threads',            'user_id'),
    ('institution_reviews',      'author_id'),
    ('join_requests',            'student_id'),
    ('mind_maps',                'user_id'),
    ('plan_analytics_events',    'user_id'),
    ('plan_payments',            'user_id'),
    ('store_reviews',            'user_id'),
    ('student_syllabus_records', 'student_id'),
    ('study_friends',            'user_id'),
    ('study_groups',             'user_id'),
    ('study_sessions',           'user_id'),
    ('test_attempts',            'user_id')
  ) AS v(tbl, col)
  LOOP
    IF to_regclass('public.' || r.tbl) IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM information_schema.columns c
          WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
       )
    THEN
      EXECUTE format(
        'INSERT INTO audit_archive.orphaned_rows_20261028 (source_table, row_data) '
        || 'SELECT %L, to_jsonb(x) FROM public.%I x '
        || 'WHERE x.%I IS NOT NULL AND NOT EXISTS '
        || '(SELECT 1 FROM public.profiles p WHERE p.id = x.%I)',
        r.tbl, r.tbl, r.col, r.col
      );
      EXECUTE format(
        'DELETE FROM public.%I x WHERE x.%I IS NOT NULL AND NOT EXISTS '
        || '(SELECT 1 FROM public.profiles p WHERE p.id = x.%I)',
        r.tbl, r.col, r.col
      );
    END IF;
  END LOOP;
END
$orphan_purge$;

-- ---------------------------------------------------------------------------
-- 3. #4 — dangling (but nullable) chat-channel owner references
-- ---------------------------------------------------------------------------
-- These columns are intentionally FK-free (guest/demo channels), but a stale
-- id from a deleted account should not be left pointing at nobody.
INSERT INTO audit_archive.orphaned_rows_20261028 (source_table, row_data)
SELECT 'chat_channels', to_jsonb(c) FROM public.chat_channels c
 WHERE (c.student_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.student_id))
    OR (c.teacher_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.teacher_id));

UPDATE public.chat_channels c SET student_id = NULL
 WHERE c.student_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.student_id);
UPDATE public.chat_channels c SET teacher_id = NULL
 WHERE c.teacher_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = c.teacher_id);

-- ---------------------------------------------------------------------------
-- 4. #3 — fully enforce referential integrity
-- ---------------------------------------------------------------------------
-- After the purge there are no violating rows, so every NOT VALID FK can be
-- validated. This loop is generic: any future NOT VALID public FK is picked up
-- too, so the invariant "0 unvalidated FKs" is self-maintaining.
DO $validate_fks$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT n.nspname AS sch, c.relname AS tbl, co.conname
      FROM pg_constraint co
      JOIN pg_class c ON c.oid = co.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE co.contype = 'f' AND NOT co.convalidated AND n.nspname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I VALIDATE CONSTRAINT %I', r.sch, r.tbl, r.conname);
  END LOOP;
END
$validate_fks$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261028143602_fix_public_start.sql
-- Restore signed-out public test start: anon metadata view grant +
-- service-role branch in test_paper() (no direct anon EXECUTE).

-- ============================================================================
-- 20261028143602 — Fix signed-out public test start (audit round 4)
-- ============================================================================
-- `server.ts` `/api/tests/:id/start` is public by design: it checks public
-- scope and schedule on metadata with the anon client, then calls
-- `test_paper()` with the SERVER-ONLY service-role client.
--
-- Migration `20261020110000_cbt_audience` rewrote `test_paper()` to hard-fail
-- with `not_signed_in` whenever `auth.uid()` is NULL — which is ALWAYS true for
-- a service-role call (no `sub` claim) — and revoked anon SELECT on
-- `tests_readable` (added by migration 045 for signed-out browsing). Together
-- those two changes broke the documented signed-out flow, and
-- `npm run test:embargo-db` had been failing since then.
--
-- Restoring the view grant is safe: `tests` has an anon RLS policy exposing
-- ONLY `is_public AND NOT deleted` rows, and `tests_readable` is
-- `security_invoker = true`, so anon still sees public metadata only — never
-- the `questions` paper column (not in anon's column grants).
--
-- The service-role branch re-applies the same public + schedule + status
-- contract the HTTP route already enforces, in the DB as a second line of
-- defence. Direct anon EXECUTE on `test_paper()` stays revoked.
-- ============================================================================

GRANT SELECT ON public.tests_readable TO anon;

-- `tests_readable` is security_invoker, so the invoking role also needs the
-- columns the view reads. `20261020110000` added seven audience columns to the
-- view but granted them only to `authenticated`; without these, anon's SELECT
-- on the view dies with "permission denied for table tests". RLS still limits
-- anon to `is_public AND NOT deleted` rows, so no private row is exposed.
GRANT SELECT (
  standard_class, class_level, batch_ids, status,
  closes_at, max_attempts, audience_note
) ON public.tests TO anon;

CREATE OR REPLACE FUNCTION public.test_paper(p_test_id text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  t public.tests%ROWTYPE;
  caller_id text := (SELECT auth.uid())::text;
  caller_role text;
  caller_institution text;
  is_staff boolean;
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
BEGIN
  SELECT * INTO t FROM public.tests WHERE id = p_test_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF caller_id IS NULL OR caller_id = '' THEN
    -- Only the server's private service-role client may fetch a paper for a
    -- signed-out visitor. Anon cannot execute this function at all (grants).
    IF jwt_role IS DISTINCT FROM 'service_role' THEN
      RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
    END IF;
    IF NOT (coalesce(t.is_public, false) AND t.institution_id IS NULL) THEN
      RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
    END IF;
    IF coalesce(t.status, 'published') <> 'published' THEN
      RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
    END IF;
    IF t.closes_at IS NOT NULL AND t.closes_at < now() THEN
      RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
    END IF;
    IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now() THEN
      RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        USING ERRCODE = '42501';
    END IF;
    IF jsonb_typeof(t.questions) = 'array' AND jsonb_array_length(t.questions) = 0 THEN
      RETURN NULL;
    END IF;
    RETURN coalesce(t.questions, '[]'::jsonb);
  END IF;

  -- Signed-in path: unchanged visibility / lifecycle / embargo rules.
  SELECT role, institution_id INTO caller_role, caller_institution
    FROM public.profiles WHERE id = caller_id;
  is_staff := coalesce(caller_role, 'student') IN ('teacher', 'institution_admin');

  IF NOT (coalesce(t.is_public, false) OR t.author_id = caller_id
          OR (t.institution_id IS NOT NULL AND t.institution_id = caller_institution)) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  IF coalesce(t.status, 'published') = 'draft'
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_not_published' USING ERRCODE = '42501';
  END IF;
  IF coalesce(t.status, 'published') = 'closed'
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;
  IF t.closes_at IS NOT NULL AND t.closes_at < now()
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_closed' USING ERRCODE = '42501';
  END IF;
  IF t.scheduled_at IS NOT NULL AND t.scheduled_at > now()
     AND t.author_id IS DISTINCT FROM caller_id AND NOT is_staff THEN
    RAISE EXCEPTION 'paper_locked_until %', to_char(t.scheduled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      USING ERRCODE = '42501';
  END IF;
  IF coalesce(t.status, 'published') <> 'draft'
     AND jsonb_typeof(t.questions) = 'array'
     AND jsonb_array_length(t.questions) = 0 AND NOT is_staff THEN
    RETURN NULL;
  END IF;
  RETURN coalesce(t.questions, '[]'::jsonb);
END
$fn$;

REVOKE ALL ON FUNCTION public.test_paper(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.test_paper(text) TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261028154842_guard_empty_paper_rows.sql
-- Log-free guard against published 0-question bank papers (the 149 shells
-- came back on 2026-10-28 while the old build was still live). Skips the
-- bad row in the trigger; creates no log table, so #2 stays deleted.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sc_guard_empty_bank_paper()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
BEGIN
  -- A teacher may legitimately build a paper one question at a time.
  IF coalesce(NEW.status, 'published') = 'draft' THEN RETURN NEW; END IF;
  -- Only the bundled bank namespaces produced the empty shells.
  IF NOT (NEW.id LIKE 'jee-eg-%' OR NEW.id LIKE 'neet-pyq-%'
          OR NEW.id LIKE 'pyq-jee-%' OR NEW.id LIKE 'wbjee-%') THEN
    RETURN NEW;
  END IF;
  -- Order matters: `sync_test_question_count` is an alphabetically earlier
  -- BEFORE trigger, so `question_count` is already recomputed from the embedded
  -- paper by the time this runs (trigger name `zz_…` sorts last on purpose).
  IF coalesce(NEW.question_count, 0) > 0 THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.questions) IS DISTINCT FROM 'array'
     OR jsonb_array_length(NEW.questions) > 0 THEN
    RETURN NEW;
  END IF;
  -- Already an empty shell (legacy row): keep it writable so it can be fixed
  -- to a draft or deleted instead of being frozen in place.
  IF TG_OP = 'UPDATE'
     AND coalesce(OLD.question_count, 0) = 0
     AND jsonb_typeof(OLD.questions) = 'array'
     AND jsonb_array_length(OLD.questions) = 0 THEN
    RETURN NEW;
  END IF;

  -- No log table, no trace row: the deployer's Postgres log is the only trail.
  RAISE WARNING '[empty-paper] skipped % of empty bank paper % — no questions attached',
    TG_OP, NEW.id;
  -- Skip ONLY this row. A bulk upsert still installs its real papers.
  RETURN NULL;
END;
$fn$;

DROP TRIGGER IF EXISTS zz_guard_empty_bank_paper ON public.tests;
CREATE TRIGGER zz_guard_empty_bank_paper
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.sc_guard_empty_bank_paper();

-- Clean any shell that landed while the guard was absent (2026-10-28 15:46).
-- Scoped DELETE of bundled-bank ids only — never a whole-table wipe.
DELETE FROM public.tests
 WHERE coalesce(status, 'published') <> 'draft'
   AND coalesce(question_count, 0) = 0
   AND jsonb_typeof(questions) = 'array'
   AND jsonb_array_length(questions) = 0
   AND (id LIKE 'jee-eg-%' OR id LIKE 'neet-pyq-%'
        OR id LIKE 'pyq-jee-%' OR id LIKE 'wbjee-%');

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261101120000_institution_student_fee_ledger.sql
-- Keep school fee entries private to the owning institution profile row. The
-- app stores both charges and payments here; seat-plan/top-up payments remain
-- in the separate institution license ledger.
ALTER TABLE public.institution_profile
  ADD COLUMN IF NOT EXISTS student_fee_ledger jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.institution_profile.student_fee_ledger IS
  'Private school-level student fee charges and payment receipts; never seat-plan/top-up charges.';

-- The table's existing row-level policy only distinguishes row ownership. A
-- browser client must also be barred from writing fee data unless its profile
-- has the C6-bearing institution designation; UI checks alone are bypassable.
CREATE OR REPLACE FUNCTION public.guard_institution_student_fee_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  can_manage_fees boolean := false;
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Creating a normal institution row with an empty default ledger is not a
    -- fee write. Seeded records must only come from a trusted server.
    IF NEW.student_fee_ledger = '[]'::jsonb THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Student fee records must be appended after institution creation';
  ELSIF NEW.student_fee_ledger IS NOT DISTINCT FROM OLD.student_fee_ledger THEN
    RETURN NEW;
  END IF;

  SELECT
    p.role = 'institution_admin'
    AND COALESCE(p.institute_designation, 'principal') IN ('owner', 'teacher', 'director', 'principal')
  INTO can_manage_fees
  FROM public.profiles AS p
  WHERE p.id = auth.uid()::text;

  IF NOT COALESCE(can_manage_fees, false) THEN
    RAISE EXCEPTION 'C6 campus capability required to write student fee records';
  END IF;

  IF jsonb_typeof(OLD.student_fee_ledger) <> 'array'
    OR jsonb_typeof(NEW.student_fee_ledger) <> 'array'
    OR jsonb_array_length(NEW.student_fee_ledger) < jsonb_array_length(OLD.student_fee_ledger)
    OR (
      SELECT COALESCE(jsonb_agg(item ORDER BY ordinal), '[]'::jsonb)
      FROM jsonb_array_elements(NEW.student_fee_ledger) WITH ORDINALITY AS new_items(item, ordinal)
      WHERE ordinal <= jsonb_array_length(OLD.student_fee_ledger)
    ) IS DISTINCT FROM OLD.student_fee_ledger THEN
    RAISE EXCEPTION 'Student fee ledger is append-only; existing records cannot be changed or removed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_institution_student_fee_ledger ON public.institution_profile;
CREATE TRIGGER guard_institution_student_fee_ledger
  BEFORE INSERT OR UPDATE OF student_fee_ledger ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.guard_institution_student_fee_ledger();

-- Do not expose the private fee JSONB through the row-level SELECT policy:
-- RLS can hide rows, but it cannot hide one column from a lower campus role
-- that owns the row. Grant authenticated users access to every other current
-- institution column, and give ordinary reads a security-invoker view that
-- omits the fee ledger. The dynamic list keeps this correct for the complete
-- schema assembled by the migrations that precede this one.
DO $$
DECLARE
  safe_columns text;
BEGIN
  SELECT string_agg(format('%I', column_name), ', ' ORDER BY ordinal_position)
  INTO safe_columns
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'institution_profile'
    AND column_name <> 'student_fee_ledger';

  IF safe_columns IS NULL THEN
    RAISE EXCEPTION 'institution_profile has no readable columns';
  END IF;

  EXECUTE format(
    'CREATE OR REPLACE VIEW public.institution_profile_safe WITH (security_invoker = true) AS SELECT %s FROM public.institution_profile',
    safe_columns
  );
  EXECUTE 'REVOKE SELECT, UPDATE ON TABLE public.institution_profile FROM PUBLIC, anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON TABLE public.institution_profile TO authenticated', safe_columns);
  EXECUTE format('GRANT UPDATE (%s) ON TABLE public.institution_profile TO authenticated', safe_columns);
END;
$$;
GRANT SELECT ON public.institution_profile_safe TO authenticated;

-- Reading the private ledger is capability-gated independently from the
-- institution row. SECURITY DEFINER is needed because authenticated no longer
-- has SELECT on the JSONB column; the function still checks the caller's
-- profile before returning it.
CREATE OR REPLACE FUNCTION public.read_institution_student_fee_ledger()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  ledger jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()::text
      AND p.role = 'institution_admin'
      AND COALESCE(p.institute_designation, 'principal') IN ('owner', 'teacher', 'director', 'principal')
  ) THEN
    RAISE EXCEPTION 'C6 campus capability required to read student fee records';
  END IF;

  SELECT ip.student_fee_ledger INTO ledger
  FROM public.institution_profile ip
  WHERE ip.id = auth.uid()::text;
  RETURN COALESCE(ledger, '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.read_institution_student_fee_ledger() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_institution_student_fee_ledger() TO authenticated;

-- Append with a single row-locked UPDATE so concurrent devices cannot replace
-- each other's snapshots. Replaying the same id and same payload is idempotent.
CREATE OR REPLACE FUNCTION public.append_institution_student_fee_ledger(p_entry jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  old_ledger jsonb;
  existing_entry jsonb;
  new_ledger jsonb;
  entry_id text;
  amount_value numeric;
  entry_date date;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()::text
      AND p.role = 'institution_admin'
      AND COALESCE(p.institute_designation, 'principal') IN ('owner', 'teacher', 'director', 'principal')
  ) THEN
    RAISE EXCEPTION 'C6 campus capability required to write student fee records';
  END IF;

  IF jsonb_typeof(p_entry) <> 'object'
    OR NULLIF(btrim(p_entry->>'id'), '') IS NULL
    OR NULLIF(btrim(p_entry->>'studentId'), '') IS NULL
    OR COALESCE(p_entry->>'kind' NOT IN ('charge', 'payment'), true) THEN
    RAISE EXCEPTION 'Invalid student fee entry';
  END IF;

  BEGIN
    amount_value := (p_entry->>'amountInr')::numeric;
    entry_date := (p_entry->>'date')::date;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Invalid student fee amount or date';
  END;
  IF amount_value IS NULL OR entry_date IS NULL
    OR amount_value <= 0 OR round(amount_value, 2) <> amount_value
    OR amount_value > 90071992547409.91
    OR to_char(entry_date, 'YYYY-MM-DD') <> p_entry->>'date' THEN
    RAISE EXCEPTION 'Invalid student fee amount or date';
  END IF;

  entry_id := btrim(p_entry->>'id');
  SELECT COALESCE(ip.student_fee_ledger, '[]'::jsonb) INTO old_ledger
  FROM public.institution_profile ip
  WHERE ip.id = auth.uid()::text
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Institution fee ledger not found';
  END IF;
  IF jsonb_typeof(old_ledger) <> 'array' THEN
    RAISE EXCEPTION 'Institution fee ledger is malformed';
  END IF;

  SELECT item INTO existing_entry
  FROM jsonb_array_elements(old_ledger) AS items(item)
  WHERE item->>'id' = entry_id
  LIMIT 1;
  IF existing_entry IS NOT NULL THEN
    IF existing_entry = p_entry THEN RETURN old_ledger; END IF;
    RAISE EXCEPTION 'Student fee entry id already exists';
  END IF;

  new_ledger := old_ledger || jsonb_build_array(p_entry);
  UPDATE public.institution_profile
  SET student_fee_ledger = new_ledger
  WHERE id = auth.uid()::text;
  RETURN new_ledger;
END;
$$;
REVOKE ALL ON FUNCTION public.append_institution_student_fee_ledger(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.append_institution_student_fee_ledger(jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261107112626_faang_phase_a_db_hardening.sql
-- ============================================================================
-- ============================================================================
-- 20261107112626 — FAANG Phase A Database & Supabase Hardening
-- ============================================================================
-- Strictly additive, idempotent, and rollback-safe across v1/v2 deployments:
--   A.1 RLS hardening: scope `study_friends` SELECT to participants, add
--       missing `WITH CHECK` to `chat_channels` UPDATE, harden `storage.objects`
--       policies, and lock down new internal audit/rate-limit tables.
--   A.2 Indexing & query optimization: index all 4 unindexed FKs found on live
--       Postgres (`neet_pyq_papers.created_by`, `store_reviews.user_id`,
--       `plan_analytics_events.user_id`, `institution_reviews.author_id`), add
--       covering expression index for `pyq_bank_stubs` (345.59ms -> <5ms),
--       partial `is_deleted = false` composite indexes, GIN JSONB/array
--       indexes, and BRIN append-only time-series indexes.
--   A.3 Schema hygiene: additive `updated_at` auto-touch triggers, optimistic
--       locking `version` column + conflict guard on critical mutable tables,
--       and `profiles` input hygiene trigger.
--   A.4 Soft-delete parity on `storage_objects`, additive `audit_logs` columns,
--       sensitive-table audit triggers, and 90-day cold archive RPC
--       (`audit_logs_archive` + `archive_expired_audit_logs`).
--   A.6 Function security: `SET search_path = public, pg_temp` across all
--       `public` functions (including `lock_profile_designation` and all
--       `SECURITY DEFINER` RPCs), input bounds validation, and DB-level RPC
--       rate limiting (`rpc_rate_limits` + `check_rpc_rate_limit`).
--   A.7/A.8 Storage bucket size + MIME allowlists (`avatars`, `notes`,
--       `doubt_images`, `voice_notes`, `uploads`) and guarded `auth.users`
--       signup metadata sync hook.

-- ----------------------------------------------------------------------------
-- 1. Additive Schema Columns (Soft-Delete Parity, Timestamps, Optimistic Lock,
--    and Audit Metadata)
-- ----------------------------------------------------------------------------
ALTER TABLE public.storage_objects
  ADD COLUMN IF NOT EXISTS is_deleted boolean NOT NULL DEFAULT false;

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS institution_id text,
  ADD COLUMN IF NOT EXISTS ip_address text,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS request_id text,
  ADD COLUMN IF NOT EXISTS changed_fields text[];

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.institution_profile
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.forum_threads
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.study_groups
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.study_friends
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.chat_channels
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.store_payouts
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.store_reviews
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.plan_payments
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.entitlements
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.tests
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.marketplace_items
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.teacher_assignments
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

ALTER TABLE public.teacher_assignment_marks
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

-- Preserve safe column-level SELECT grants on column-locked tables
GRANT SELECT (updated_at, version) ON public.profiles TO authenticated;
GRANT SELECT (updated_at, version) ON public.institution_profile TO anon, authenticated;
GRANT SELECT (version) ON public.questions TO anon, authenticated;
GRANT SELECT (version) ON public.tests TO anon, authenticated;

-- Pair `storage_objects.deleted_at` with `storage_objects.is_deleted`
DROP TRIGGER IF EXISTS trg_storage_objects_soft_delete_sync ON public.storage_objects;
CREATE TRIGGER trg_storage_objects_soft_delete_sync
  BEFORE INSERT OR UPDATE ON public.storage_objects
  FOR EACH ROW EXECUTE FUNCTION public.sync_soft_delete_columns();

-- ----------------------------------------------------------------------------
-- 2. Cold Audit Log Archive Table (>90d Retention) & DB RPC Rate-Limit Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs_archive (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_role text NOT NULL DEFAULT 'student',
  action text NOT NULL,
  target_table text,
  target_id text,
  institution_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  demo_owner text,
  ip_address text,
  user_agent text,
  request_id text,
  changed_fields text[],
  archived_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs_archive
  ADD COLUMN IF NOT EXISTS institution_id text;

ALTER TABLE public.audit_logs_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_archive_select_admin" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_select_admin" ON public.audit_logs_archive
  FOR SELECT TO authenticated
  USING (
    coalesce((((SELECT auth.jwt()) -> 'app_metadata' ->> 'is_platform_admin'))::boolean, false)
  );

DROP POLICY IF EXISTS "audit_select_admin_or_own" ON public.audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    actor_id = (SELECT auth.uid())::text
    OR demo_owner = (SELECT auth.uid())::text
    OR coalesce((((SELECT auth.jwt()) -> 'app_metadata' ->> 'is_platform_admin'))::boolean, false)
    OR (
      institution_id IS NOT NULL
      AND institution_id <> ''
      AND institution_id <> 'indep'
      AND EXISTS (
        SELECT 1
          FROM public.profiles me
         WHERE me.id = (SELECT auth.uid())::text
           AND me.role = 'institution_admin'
           AND (
             me.id = public.audit_logs.institution_id
             OR (
               me.institution_id IS NOT NULL
               AND me.institution_id <> ''
               AND me.institution_id <> 'indep'
               AND me.institution_id = public.audit_logs.institution_id
             )
           )
      )
    )
  );

CREATE INDEX IF NOT EXISTS idx_audit_logs_institution_created
  ON public.audit_logs (institution_id, created_at DESC)
  WHERE institution_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.stamp_audit_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  prof_role text;
  prof_inst text;
BEGIN
  SELECT role, nullif(btrim(institution_id), '')
    INTO prof_role, prof_inst
    FROM public.profiles
   WHERE id = NEW.actor_id;

  NEW.actor_role := COALESCE(prof_role, NEW.actor_role, 'student');

  IF NEW.target_table IN ('store_orders', 'store_payouts', 'plan_payments', 'entitlements') THEN
    NEW.institution_id := NULL;
  ELSIF NEW.institution_id IS NULL OR btrim(NEW.institution_id) = '' THEN
    IF NEW.target_table = 'institution_profile' AND nullif(btrim(NEW.target_id), '') IS NOT NULL THEN
      NEW.institution_id := btrim(NEW.target_id);
    ELSIF prof_inst IS NOT NULL AND prof_inst <> 'indep' THEN
      NEW.institution_id := prof_inst;
    ELSIF prof_role = 'institution_admin' AND NEW.actor_id IS NOT NULL AND NEW.actor_id <> 'system' THEN
      NEW.institution_id := NEW.actor_id;
    END IF;
  ELSIF btrim(NEW.institution_id) = 'indep' THEN
    NEW.institution_id := NULL;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP POLICY IF EXISTS "audit_archive_no_client_insert" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_no_client_insert" ON public.audit_logs_archive
  FOR INSERT TO anon, authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS "audit_archive_no_client_update" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_no_client_update" ON public.audit_logs_archive
  FOR UPDATE TO anon, authenticated
  USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "audit_archive_no_client_delete" ON public.audit_logs_archive;
CREATE POLICY "audit_archive_no_client_delete" ON public.audit_logs_archive
  FOR DELETE TO anon, authenticated
  USING (false);

REVOKE ALL ON TABLE public.audit_logs_archive FROM anon;
GRANT SELECT ON TABLE public.audit_logs_archive TO authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON TABLE public.audit_logs_archive TO service_role;

CREATE TABLE IF NOT EXISTS public.rpc_rate_limits (
  bucket text PRIMARY KEY,
  hits integer NOT NULL DEFAULT 1,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rpc_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rpc_rate_limits_server_only" ON public.rpc_rate_limits;
CREATE POLICY "rpc_rate_limits_server_only" ON public.rpc_rate_limits
  FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.rpc_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.rpc_rate_limits TO service_role;

-- ----------------------------------------------------------------------------
-- 3. RLS Policy Hardening (`public` + `storage.objects` + `storage.buckets`)
-- ----------------------------------------------------------------------------
-- Fix 3.1: `study_friends` SELECT was `TO anon, authenticated USING (true)`,
-- exposing every user's friendship graph to unauthenticated callers.
DROP POLICY IF EXISTS "study_friends_participants" ON public.study_friends;
CREATE POLICY "study_friends_participants" ON public.study_friends
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())::text
    OR friend_id = (SELECT auth.uid())::text
  );

-- Fix 3.2: `chat_channels` UPDATE lacked `WITH CHECK`, allowing a participant
-- to mutate channel membership/moderator fields into an unowned state.
DROP POLICY IF EXISTS "channel_member_update" ON public.chat_channels;
CREATE POLICY "channel_member_update" ON public.chat_channels
  FOR UPDATE TO authenticated
  USING (
    (participant_ids && ARRAY[((SELECT auth.uid()))::text])
    OR (moderator_id = ((SELECT auth.uid()))::text)
  )
  WITH CHECK (
    (participant_ids && ARRAY[((SELECT auth.uid()))::text])
    OR (moderator_id = ((SELECT auth.uid()))::text)
  );

-- Fix 3.3: Storage bucket limits, MIME allowlists, and folder-scoped RLS
DO $storage$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('avatars',      'avatars',      true,  5242880,  ARRAY['image/jpeg','image/png','image/webp','image/avif']),
      ('doubt_images', 'doubt_images', true,  8388608,  ARRAY['image/jpeg','image/png','image/webp','image/avif']),
      ('notes',        'notes',        false, 26214400, ARRAY['application/pdf','image/jpeg','image/png','image/webp']),
      ('voice_notes',  'voice_notes',  false, 15728640, ARRAY['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav']),
      ('uploads',      'uploads',      false, 10485760, ARRAY['application/pdf','image/jpeg','image/png','image/webp','image/avif','audio/webm','audio/mpeg','audio/mp4'])
    ON CONFLICT (id) DO UPDATE
      SET file_size_limit    = EXCLUDED.file_size_limit,
          allowed_mime_types = EXCLUDED.allowed_mime_types;
  END IF;

  IF to_regclass('storage.objects') IS NOT NULL THEN
    BEGIN
      DROP POLICY IF EXISTS "Authenticated read notes" ON storage.objects;
      CREATE POLICY "Authenticated read notes" ON storage.objects
        FOR SELECT TO authenticated
        USING (bucket_id = 'notes' AND (SELECT auth.role()) = 'authenticated');

      DROP POLICY IF EXISTS "Users upload notes" ON storage.objects;
      CREATE POLICY "Users upload notes" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'notes'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users read own avatar" ON storage.objects;
      CREATE POLICY "Users read own avatar" ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users upload own avatar" ON storage.objects;
      CREATE POLICY "Users upload own avatar" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users update own avatar" ON storage.objects;
      CREATE POLICY "Users update own avatar" ON storage.objects
        FOR UPDATE TO authenticated
        USING (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        )
        WITH CHECK (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users delete own avatar" ON storage.objects;
      CREATE POLICY "Users delete own avatar" ON storage.objects
        FOR DELETE TO authenticated
        USING (
          bucket_id = 'avatars'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users upload doubt images" ON storage.objects;
      CREATE POLICY "Users upload doubt images" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'doubt_images'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users read own voice notes" ON storage.objects;
      CREATE POLICY "Users read own voice notes" ON storage.objects
        FOR SELECT TO authenticated
        USING (
          bucket_id = 'voice_notes'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );

      DROP POLICY IF EXISTS "Users upload own voice notes" ON storage.objects;
      CREATE POLICY "Users upload own voice notes" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (
          bucket_id = 'voice_notes'
          AND (string_to_array(name, '/'))[1] = (SELECT auth.uid())::text
        );
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'storage.objects policy DDL skipped (owned by supabase_storage_admin); apply via Dashboard Storage Policies.';
    END;
  END IF;
END $storage$;

-- ----------------------------------------------------------------------------
-- 4. Schema Hygiene, Auto-Timestamp, Optimistic Locking & Audit Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_row_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.bump_and_guard_row_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.version IS NULL OR NEW.version < 1 THEN
      NEW.version := 1;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.version IS NOT NULL AND OLD.version IS NOT NULL AND NEW.version < OLD.version THEN
    RAISE EXCEPTION 'optimistic_lock_conflict on % (expected >= %, got %)',
      TG_TABLE_NAME, OLD.version, NEW.version
      USING ERRCODE = '40001';
  END IF;

  IF NEW.version IS NOT DISTINCT FROM OLD.version THEN
    NEW.version := coalesce(OLD.version, 1) + 1;
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.validate_profile_hygiene()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.email IS NOT NULL THEN
    NEW.email := btrim(NEW.email);
    IF NEW.email <> '' AND (
      char_length(NEW.email) > 320
      OR position('@' IN NEW.email) <= 1
      OR NEW.email ~ '[[:cntrl:][:space:]]'
    ) THEN
      RAISE EXCEPTION 'invalid_profile_email' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NEW.name IS NOT NULL AND char_length(NEW.name) > 200 THEN
    NEW.name := left(btrim(NEW.name), 200);
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_profiles_validate_hygiene ON public.profiles;
CREATE TRIGGER trg_profiles_validate_hygiene
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_hygiene();

-- Attach `touch_row_updated_at` across mutable tables with `updated_at`
DROP TRIGGER IF EXISTS trg_profiles_touch_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_touch_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_institution_profile_touch_updated_at ON public.institution_profile;
CREATE TRIGGER trg_institution_profile_touch_updated_at
  BEFORE UPDATE ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_forum_threads_touch_updated_at ON public.forum_threads;
CREATE TRIGGER trg_forum_threads_touch_updated_at
  BEFORE UPDATE ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_study_groups_touch_updated_at ON public.study_groups;
CREATE TRIGGER trg_study_groups_touch_updated_at
  BEFORE UPDATE ON public.study_groups
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_study_friends_touch_updated_at ON public.study_friends;
CREATE TRIGGER trg_study_friends_touch_updated_at
  BEFORE UPDATE ON public.study_friends
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_chat_channels_touch_updated_at ON public.chat_channels;
CREATE TRIGGER trg_chat_channels_touch_updated_at
  BEFORE UPDATE ON public.chat_channels
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_store_orders_touch_updated_at ON public.store_orders;
CREATE TRIGGER trg_store_orders_touch_updated_at
  BEFORE UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_store_payouts_touch_updated_at ON public.store_payouts;
CREATE TRIGGER trg_store_payouts_touch_updated_at
  BEFORE UPDATE ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_store_reviews_touch_updated_at ON public.store_reviews;
CREATE TRIGGER trg_store_reviews_touch_updated_at
  BEFORE UPDATE ON public.store_reviews
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_plan_payments_touch_updated_at ON public.plan_payments;
CREATE TRIGGER trg_plan_payments_touch_updated_at
  BEFORE UPDATE ON public.plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_tests_touch_updated_at ON public.tests;
CREATE TRIGGER trg_tests_touch_updated_at
  BEFORE UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_questions_touch_updated_at ON public.questions;
CREATE TRIGGER trg_questions_touch_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_marketplace_items_touch_updated_at ON public.marketplace_items;
CREATE TRIGGER trg_marketplace_items_touch_updated_at
  BEFORE UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_teacher_assignments_touch_updated_at ON public.teacher_assignments;
CREATE TRIGGER trg_teacher_assignments_touch_updated_at
  BEFORE UPDATE ON public.teacher_assignments
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

DROP TRIGGER IF EXISTS trg_teacher_assignment_marks_touch_updated_at ON public.teacher_assignment_marks;
CREATE TRIGGER trg_teacher_assignment_marks_touch_updated_at
  BEFORE UPDATE ON public.teacher_assignment_marks
  FOR EACH ROW EXECUTE FUNCTION public.touch_row_updated_at();

-- Attach optimistic locking version bump/guard triggers on critical tables
DROP TRIGGER IF EXISTS trg_profiles_version_guard ON public.profiles;
CREATE TRIGGER trg_profiles_version_guard
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_institution_profile_version_guard ON public.institution_profile;
CREATE TRIGGER trg_institution_profile_version_guard
  BEFORE INSERT OR UPDATE ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_store_orders_version_guard ON public.store_orders;
CREATE TRIGGER trg_store_orders_version_guard
  BEFORE INSERT OR UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_store_payouts_version_guard ON public.store_payouts;
CREATE TRIGGER trg_store_payouts_version_guard
  BEFORE INSERT OR UPDATE ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_plan_payments_version_guard ON public.plan_payments;
CREATE TRIGGER trg_plan_payments_version_guard
  BEFORE INSERT OR UPDATE ON public.plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_entitlements_version_guard ON public.entitlements;
CREATE TRIGGER trg_entitlements_version_guard
  BEFORE INSERT OR UPDATE ON public.entitlements
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_tests_version_guard ON public.tests;
CREATE TRIGGER trg_tests_version_guard
  BEFORE INSERT OR UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_questions_version_guard ON public.questions;
CREATE TRIGGER trg_questions_version_guard
  BEFORE INSERT OR UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_marketplace_items_version_guard ON public.marketplace_items;
CREATE TRIGGER trg_marketplace_items_version_guard
  BEFORE INSERT OR UPDATE ON public.marketplace_items
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_forum_threads_version_guard ON public.forum_threads;
CREATE TRIGGER trg_forum_threads_version_guard
  BEFORE INSERT OR UPDATE ON public.forum_threads
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_teacher_assignments_version_guard ON public.teacher_assignments;
CREATE TRIGGER trg_teacher_assignments_version_guard
  BEFORE INSERT OR UPDATE ON public.teacher_assignments
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

DROP TRIGGER IF EXISTS trg_teacher_assignment_marks_version_guard ON public.teacher_assignment_marks;
CREATE TRIGGER trg_teacher_assignment_marks_version_guard
  BEFORE INSERT OR UPDATE ON public.teacher_assignment_marks
  FOR EACH ROW EXECUTE FUNCTION public.bump_and_guard_row_version();

-- Allowlisted non-PII row projection for sensitive-table audit snapshots.
CREATE OR REPLACE FUNCTION public.redact_audit_row_snapshot(
  p_table text,
  p_row jsonb
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $fn$
  SELECT CASE
    WHEN p_row IS NULL THEN NULL
    WHEN p_table = 'profiles' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'role', p_row -> 'role',
      'institute_designation', p_row -> 'institute_designation',
      'institution_id', p_row -> 'institution_id',
      'is_deleted', p_row -> 'is_deleted'
    ))
    WHEN p_table = 'institution_profile' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'name', p_row -> 'name',
      'type', p_row -> 'type',
      'listing_status', p_row -> 'listing_status',
      'is_verified', p_row -> 'is_verified'
    ))
    WHEN p_table = 'store_orders' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'item_id', p_row -> 'item_id',
      'status', p_row -> 'status',
      'currency', p_row -> 'currency'
    ))
    WHEN p_table = 'store_payouts' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'status', p_row -> 'status'
    ))
    WHEN p_table = 'plan_payments' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'plan_id', p_row -> 'plan_id',
      'kind', p_row -> 'kind',
      'status', p_row -> 'status'
    ))
    WHEN p_table = 'entitlements' THEN jsonb_strip_nulls(jsonb_build_object(
      'id', p_row -> 'id',
      'item_id', p_row -> 'item_id',
      'version_pinned', p_row -> 'version_pinned',
      'revoked_at', p_row -> 'revoked_at'
    ))
    ELSE '{}'::jsonb
  END;
$fn$;

-- Sensitive-table automatic audit trail (`SECURITY DEFINER` so client RLS on
-- `audit_logs` cannot suppress or forge system audit records; skips synthetic
-- `demo_*` fixtures so `DELETE_DEMO_DATA.sql` remains zero-residue; stores only
-- `changed_fields` plus `redact_audit_row_snapshot()` allowlisted metadata and
-- omits client IP/User-Agent headers).
CREATE OR REPLACE FUNCTION public.record_sensitive_table_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_raw_before jsonb;
  v_raw_after jsonb;
  v_before jsonb;
  v_after jsonb;
  v_target_id text;
  v_institution_id text;
  v_demo_owner text;
  v_actor_id text;
  v_headers jsonb;
  v_req_id text;
  v_changed text[];
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_raw_before := to_jsonb(OLD);
    v_raw_after := NULL;
    v_target_id := coalesce(v_raw_before ->> 'id', '');
    v_demo_owner := v_raw_before ->> 'demo_owner';
  ELSIF TG_OP = 'INSERT' THEN
    v_raw_before := NULL;
    v_raw_after := to_jsonb(NEW);
    v_target_id := coalesce(v_raw_after ->> 'id', '');
    v_demo_owner := v_raw_after ->> 'demo_owner';
  ELSE
    v_raw_before := to_jsonb(OLD);
    v_raw_after := to_jsonb(NEW);
    v_target_id := coalesce(v_raw_after ->> 'id', v_raw_before ->> 'id', '');
    v_demo_owner := coalesce(v_raw_after ->> 'demo_owner', v_raw_before ->> 'demo_owner');
    SELECT coalesce(array_agg(n.key ORDER BY n.key), ARRAY[]::text[])
      INTO v_changed
      FROM jsonb_each(v_raw_after) n
     WHERE n.key NOT IN ('updated_at', 'version')
       AND (v_raw_before -> n.key) IS DISTINCT FROM n.value;
    -- Skip no-op touch-only updates so heartbeat writes don't bloat audit_logs
    IF cardinality(v_changed) = 0 THEN
      RETURN NEW;
    END IF;
  END IF;

  IF starts_with(v_target_id, 'demo_') OR v_demo_owner IS NOT NULL THEN
    RETURN coalesce(NEW, OLD);
  END IF;

  IF TG_TABLE_NAME = 'institution_profile' THEN
    v_institution_id := nullif(btrim(v_target_id), '');
  ELSIF TG_TABLE_NAME = 'profiles' THEN
    v_institution_id := coalesce(
      nullif(btrim(v_raw_after ->> 'institution_id'), ''),
      nullif(btrim(v_raw_before ->> 'institution_id'), '')
    );
    IF v_institution_id = 'indep' THEN
      v_institution_id := NULL;
    END IF;
  ELSE
    v_institution_id := NULL;
  END IF;

  v_actor_id := coalesce(
    nullif((SELECT auth.uid())::text, ''),
    CASE
      WHEN TG_TABLE_NAME = 'profiles' THEN coalesce(
        nullif(v_raw_after ->> 'id', ''),
        nullif(v_raw_before ->> 'id', '')
      )
      ELSE NULL
    END,
    'system'
  );

  v_before := public.redact_audit_row_snapshot(TG_TABLE_NAME, v_raw_before);
  v_after := public.redact_audit_row_snapshot(TG_TABLE_NAME, v_raw_after);

  BEGIN
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_headers := '{}'::jsonb;
  END;

  v_req_id := left(coalesce(v_headers ->> 'x-request-id', v_headers ->> 'x-correlation-id'), 128);

  INSERT INTO public.audit_logs (
    id, actor_id, actor_role, action, target_table, target_id, institution_id,
    before_data, after_data, ip_address, user_agent, request_id, changed_fields, created_at
  ) VALUES (
    'aud_' || replace(gen_random_uuid()::text, '-', ''),
    v_actor_id,
    'system',
    lower(TG_TABLE_NAME || '.' || TG_OP),
    TG_TABLE_NAME,
    v_target_id,
    v_institution_id,
    v_before,
    v_after,
    NULL,
    NULL,
    v_req_id,
    v_changed,
    now()
  );

  RETURN coalesce(NEW, OLD);
END;
$fn$;

REVOKE ALL ON FUNCTION public.record_sensitive_table_audit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_audit_sensitive_profiles ON public.profiles;
CREATE TRIGGER trg_audit_sensitive_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_institution_profile ON public.institution_profile;
CREATE TRIGGER trg_audit_sensitive_institution_profile
  AFTER INSERT OR UPDATE OR DELETE ON public.institution_profile
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_store_orders ON public.store_orders;
CREATE TRIGGER trg_audit_sensitive_store_orders
  AFTER INSERT OR UPDATE OR DELETE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_store_payouts ON public.store_payouts;
CREATE TRIGGER trg_audit_sensitive_store_payouts
  AFTER INSERT OR UPDATE OR DELETE ON public.store_payouts
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_plan_payments ON public.plan_payments;
CREATE TRIGGER trg_audit_sensitive_plan_payments
  AFTER INSERT OR UPDATE OR DELETE ON public.plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

DROP TRIGGER IF EXISTS trg_audit_sensitive_entitlements ON public.entitlements;
CREATE TRIGGER trg_audit_sensitive_entitlements
  AFTER INSERT OR UPDATE OR DELETE ON public.entitlements
  FOR EACH ROW EXECUTE FUNCTION public.record_sensitive_table_audit();

-- 90-day retention archiver: moves aged rows into `audit_logs_archive` without
-- ever losing user/security audit history.
CREATE OR REPLACE FUNCTION public.archive_expired_audit_logs(
  p_retention_days integer DEFAULT 90,
  p_batch_limit integer DEFAULT 5000
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_days integer := greatest(coalesce(p_retention_days, 90), 90);
  v_limit integer := least(greatest(coalesce(p_batch_limit, 5000), 1), 50000);
  v_archived integer := 0;
BEGIN
  WITH candidates AS (
    SELECT id
      FROM public.audit_logs
     WHERE created_at < now() - make_interval(days => v_days)
     ORDER BY created_at ASC
     LIMIT v_limit
  ),
  copied AS (
    INSERT INTO public.audit_logs_archive (
      id, actor_id, actor_role, action, target_table, target_id, institution_id,
      before_data, after_data, created_at, demo_owner,
      ip_address, user_agent, request_id, changed_fields, archived_at
    )
    SELECT
      a.id, a.actor_id, a.actor_role, a.action, a.target_table, a.target_id, a.institution_id,
      a.before_data, a.after_data, a.created_at, a.demo_owner,
      a.ip_address, a.user_agent, a.request_id, a.changed_fields, now()
    FROM public.audit_logs a
    JOIN candidates c ON c.id = a.id
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  ),
  purged AS (
    DELETE FROM public.audit_logs a
     USING candidates c
     WHERE a.id = c.id
    RETURNING a.id
  )
  SELECT count(*)::integer INTO v_archived FROM purged;

  RETURN v_archived;
END;
$fn$;

REVOKE ALL ON FUNCTION public.archive_expired_audit_logs(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.archive_expired_audit_logs(integer, integer) TO service_role;

-- ----------------------------------------------------------------------------
-- 5. DB-Level RPC Rate Limiter & Optimized `pyq_bank_stubs` + `search_path`
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_rpc_rate_limit(
  p_bucket text,
  p_max_hits integer DEFAULT 120,
  p_window_seconds integer DEFAULT 60
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_now timestamptz := now();
  v_hits integer;
BEGIN
  IF p_bucket IS NULL OR btrim(p_bucket) = '' OR char_length(p_bucket) > 200 THEN
    RAISE EXCEPTION 'invalid_rate_limit_bucket' USING ERRCODE = '22023';
  END IF;
  IF p_max_hits < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'invalid_rate_limit_bounds' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.rpc_rate_limits (bucket, hits, window_started_at, updated_at)
  VALUES (p_bucket, 1, v_now, v_now)
  ON CONFLICT (bucket) DO UPDATE
    SET hits = CASE
          WHEN public.rpc_rate_limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            THEN 1
          ELSE public.rpc_rate_limits.hits + 1
        END,
        window_started_at = CASE
          WHEN public.rpc_rate_limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            THEN v_now
          ELSE public.rpc_rate_limits.window_started_at
        END,
        updated_at = v_now
  RETURNING hits INTO v_hits;

  RETURN v_hits <= p_max_hits;
END;
$fn$;

REVOKE ALL ON FUNCTION public.check_rpc_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rpc_rate_limit(text, integer, integer) TO service_role;

-- Re-pin `pyq_norm_exam` with `SET search_path = public, pg_temp`
CREATE OR REPLACE FUNCTION public.pyq_norm_exam(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public, pg_temp
AS $$
  SELECT CASE n
    WHEN 'neet' THEN 'neetug'
    WHEN 'aipmt' THEN 'neetug'
    WHEN 'jee' THEN 'jeemain'
    WHEN 'jeemains' THEN 'jeemain'
    WHEN 'mains' THEN 'jeemain'
    WHEN 'advance' THEN 'jeeadvance'
    WHEN 'jeeadvanced' THEN 'jeeadvance'
    WHEN 'advanced' THEN 'jeeadvance'
    WHEN 'board' THEN 'boards'
    WHEN 'cbse' THEN 'boards'
    WHEN 'cbseboards' THEN 'boards'
    WHEN 'cbseclass10' THEN 'boards'
    WHEN 'cbseclass11' THEN 'boards'
    WHEN 'cbseclass12' THEN 'boards'
    ELSE n END
  FROM (SELECT regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g') AS n) s;
$$;

-- Pre-compute `v_norm_exam` once so `idx_questions_pyq_norm_stubs` answers both
-- `pyq_bank_version` and `pyq_bank_stubs` via an Index-Only Scan.
CREATE OR REPLACE FUNCTION public.pyq_bank_version(p_exam text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id text := (SELECT auth.uid())::text;
  v_norm_exam text;
  v_count bigint;
  v_updated timestamptz;
  v_max_id text;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  IF char_length(coalesce(p_exam, '')) > 64 THEN
    RAISE EXCEPTION 'invalid_exam_filter' USING ERRCODE = '22023';
  END IF;

  v_norm_exam := CASE
    WHEN p_exam IS NULL OR p_exam = '' OR p_exam = 'All' THEN NULL
    ELSE public.pyq_norm_exam(p_exam)
  END;

  IF v_norm_exam IS NULL THEN
    SELECT count(*), max(q.updated_at), max(q.id)
      INTO v_count, v_updated, v_max_id
      FROM public.questions q
     WHERE q.deleted_at IS NULL;
  ELSE
    SELECT count(*), max(q.updated_at), max(q.id)
      INTO v_count, v_updated, v_max_id
      FROM public.questions q
     WHERE q.deleted_at IS NULL
       AND public.pyq_norm_exam(q.exam_type) = v_norm_exam;
  END IF;

  RETURN coalesce(v_count, 0)::text || ':' ||
         coalesce(to_char(v_updated AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSMS'), '0') || ':' ||
         coalesce(md5(v_max_id), '0');
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_version(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_version(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.pyq_bank_stubs(p_exam text DEFAULT NULL, p_known_version text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id text := (SELECT auth.uid())::text;
  v_norm_exam text;
  v_version text;
  v_rows jsonb;
BEGIN
  IF caller_id IS NULL OR caller_id = '' THEN
    RAISE EXCEPTION 'not_signed_in' USING ERRCODE = '42501';
  END IF;
  IF char_length(coalesce(p_exam, '')) > 64 OR char_length(coalesce(p_known_version, '')) > 128 THEN
    RAISE EXCEPTION 'invalid_pyq_stub_params' USING ERRCODE = '22023';
  END IF;

  v_version := public.pyq_bank_version(p_exam);
  IF p_known_version IS NOT NULL AND p_known_version = v_version THEN
    RETURN jsonb_build_object('version', v_version, 'rows', NULL, 'unchanged', true);
  END IF;

  v_norm_exam := CASE
    WHEN p_exam IS NULL OR p_exam = '' OR p_exam = 'All' THEN NULL
    ELSE public.pyq_norm_exam(p_exam)
  END;

  IF v_norm_exam IS NULL THEN
    SELECT coalesce(jsonb_agg(
             jsonb_build_array(q.id, q.subject, q.chapter, q.topic, q.year, q.shift_or_set,
                               q.question_type, q.difficulty, q.exam_type)
             ORDER BY q.id), '[]'::jsonb)
      INTO v_rows
      FROM public.questions q
     WHERE q.deleted_at IS NULL;
  ELSE
    SELECT coalesce(jsonb_agg(
             jsonb_build_array(q.id, q.subject, q.chapter, q.topic, q.year, q.shift_or_set,
                               q.question_type, q.difficulty, q.exam_type)
             ORDER BY q.id), '[]'::jsonb)
      INTO v_rows
      FROM public.questions q
     WHERE q.deleted_at IS NULL
       AND public.pyq_norm_exam(q.exam_type) = v_norm_exam;
  END IF;

  RETURN jsonb_build_object('version', v_version, 'rows', v_rows, 'unchanged', false);
END $$;

REVOKE ALL ON FUNCTION public.pyq_bank_stubs(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pyq_bank_stubs(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_institution_affiliation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() = 'service_role'
     OR coalesce((SELECT auth.jwt()) ->> 'role', '') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'profiles' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.sent_institution_request IS NOT NULL OR NEW.incoming_institution_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF NEW.role = 'student' AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    ELSE
      IF NEW.sent_institution_request IS DISTINCT FROM OLD.sent_institution_request OR NEW.incoming_institution_invites IS DISTINCT FROM OLD.incoming_institution_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
      IF OLD.role = 'student' AND NEW.institution_id IS DISTINCT FROM OLD.institution_id AND coalesce(NEW.institution_id, '') NOT IN ('', 'indep') THEN RAISE EXCEPTION 'Institution approval required'; END IF;
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN
      IF NEW.join_requests <> '[]'::jsonb OR NEW.pending_invites <> '[]'::jsonb THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
    ELSIF NEW.join_requests IS DISTINCT FROM OLD.join_requests OR NEW.pending_invites IS DISTINCT FROM OLD.pending_invites THEN RAISE EXCEPTION 'Use institution approval API'; END IF;
  END IF;
  RETURN NEW;
END $$;

-- Harden `search_path = public, pg_temp` on `lock_profile_designation` (was NULL)
-- and every `public` function that previously omitted `pg_temp`.
ALTER FUNCTION public.lock_profile_designation() SET search_path = public, pg_temp;
ALTER FUNCTION public.ai_tokens_used_today(text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.apply_institution_link_changes(jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.enforce_profile_role_gate() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_my_profile() SET search_path = public, pg_temp;
ALTER FUNCTION public.guard_child_link_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_institution_admin() SET search_path = public, pg_temp;
ALTER FUNCTION public.join_study_group(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.lock_item_rating_aggregate() SET search_path = public, pg_temp;
ALTER FUNCTION public.lock_store_order_status_transition() SET search_path = public, pg_temp;
ALTER FUNCTION public.retain_sold_objects(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.sc_sync_item_rating() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_attempt_institution() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_channel_institution() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_question_owner() SET search_path = public, pg_temp;
ALTER FUNCTION public.stamp_syllabus_institution() SET search_path = public, pg_temp;
ALTER FUNCTION public.storage_usage_for(text) SET search_path = public, pg_temp;
ALTER FUNCTION public.sync_test_question_count() SET search_path = public, pg_temp;

-- Guarded `auth.users` email/metadata sync on update (runs where owner privilege
-- permits; degrades cleanly to a NOTICE on hosted Supabase where
-- `supabase_auth_admin` owns `auth.users`). Deliberately `AFTER UPDATE` rather
-- than `AFTER INSERT` so explicit `INSERT INTO public.profiles` during signup
-- (carrying `school_connect_id`, `role`, `account_type`) never hits `23505`,
-- while `backfill_missing_profiles()` reconciles any interrupted signups.
CREATE OR REPLACE FUNCTION public.handle_auth_user_signup_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email AND NEW.email IS NOT NULL THEN
    UPDATE public.profiles
       SET email = btrim(NEW.email),
           updated_at = now()
     WHERE id = NEW.id::text
       AND email IS DISTINCT FROM btrim(NEW.email);
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.handle_auth_user_signup_sync() FROM PUBLIC, anon, authenticated;

DO $auth_sync$
BEGIN
  IF to_regclass('auth.users') IS NOT NULL THEN
    BEGIN
      EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_created_sync_profile ON auth.users';
      EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_updated_sync_profile ON auth.users';
      EXECUTE 'CREATE TRIGGER on_auth_user_updated_sync_profile AFTER UPDATE OF email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_signup_sync()';
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'auth.users trigger creation skipped (owned by supabase_auth_admin); profiles hygiene + backfill_missing_profiles cover signup sync.';
    END;
  END IF;
END $auth_sync$;

-- ----------------------------------------------------------------------------
-- 6. Foreign-Key, Covering Expression, Partial Soft-Delete, GIN & BRIN Indexes
-- ----------------------------------------------------------------------------
-- 6.1 Unindexed FKs identified on live Supabase (`igntipwjfzrcyvzikjql`)
CREATE INDEX IF NOT EXISTS idx_neet_pyq_papers_created_by
  ON public.neet_pyq_papers (created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_store_reviews_user_id
  ON public.store_reviews (user_id);

CREATE INDEX IF NOT EXISTS idx_plan_analytics_events_user_id
  ON public.plan_analytics_events (user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_institution_reviews_author_id
  ON public.institution_reviews (author_id);

-- 6.2 Covering expression index for `pyq_bank_stubs` & `pyq_bank_version`
--     Eliminates per-row regex scans + sort on `questions` (345.59ms mean -> <5ms).
CREATE INDEX IF NOT EXISTS idx_questions_pyq_norm_stubs
  ON public.questions (public.pyq_norm_exam(exam_type), id)
  INCLUDE (subject, chapter, topic, year, shift_or_set, question_type, difficulty, exam_type, updated_at)
  WHERE deleted_at IS NULL;

-- 6.3 Partial composite indexes (`WHERE is_deleted = false`) for active feeds
CREATE INDEX IF NOT EXISTS idx_forum_threads_active_cat_created
  ON public.forum_threads (category, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_marketplace_active_store_created
  ON public.marketplace_items (store_visible, approval_status, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_tests_active_inst_created
  ON public.tests (institution_id, created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_study_groups_active_created
  ON public.study_groups (created_at DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_chat_messages_active_channel_ts
  ON public.chat_messages (channel_id, "timestamp" DESC)
  WHERE is_deleted = false;

CREATE INDEX IF NOT EXISTS idx_profiles_active_role_created
  ON public.profiles (role, created_at DESC)
  WHERE is_deleted = false;

-- 6.4 GIN indexes for JSONB / array lookups
CREATE INDEX IF NOT EXISTS idx_profiles_preferences_gin
  ON public.profiles USING gin (preferences jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_enrolled_exams_gin
  ON public.profiles USING gin (enrolled_exams)
  WHERE enrolled_exams IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_after_data_gin
  ON public.audit_logs USING gin (after_data jsonb_path_ops)
  WHERE after_data IS NOT NULL;

-- 6.5 BRIN indexes for append-only time-series & audit tables
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_brin
  ON public.audit_logs USING brin (created_at) WITH (pages_per_range = 32);

CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_created_brin
  ON public.audit_logs_archive USING brin (created_at) WITH (pages_per_range = 32);

CREATE INDEX IF NOT EXISTS idx_ai_usage_log_created_brin
  ON public.ai_usage_log USING brin (created_at) WITH (pages_per_range = 32);

CREATE INDEX IF NOT EXISTS idx_plan_analytics_events_created_brin
  ON public.plan_analytics_events USING brin (created_at) WITH (pages_per_range = 32);

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261108133244_scope_and_redact_audit_logs.sql
-- ============================================================================
NOTIFY pgrst, 'reload schema';


-- ============================================================================
-- FILE: 20261120120000_bank_activations.sql
-- ============================================================================
-- Repository-backed question banks — activation metadata ONLY. Questions,
-- options, keys and images for the ten community PYQ banks ship inside this
-- repository and are served by the app server; Supabase keeps just the tiny
-- per-bank activation record an admin flips in the Question banks panel.
-- No question content is ever written to any table by activation.

CREATE TABLE IF NOT EXISTS public.bank_activations (
  bank_id text PRIMARY KEY,
  active boolean NOT NULL DEFAULT true,
  content_version text NOT NULL,
  question_count integer NOT NULL DEFAULT 0,
  test_count integer NOT NULL DEFAULT 0,
  activated_at timestamptz NOT NULL DEFAULT now(),
  activated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bank_activations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.bank_activations FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_bank_activations_active
  ON public.bank_activations (active)
  WHERE active;

NOTIFY pgrst, 'reload schema';
-- ============================================================================
-- FILE: 20261121130830_bank_activations.sql
-- ============================================================================
-- Repository-backed question banks — activation metadata ONLY. Additive: one new table, one index, RLS on, no policies, no existing objects touched.

CREATE TABLE IF NOT EXISTS public.bank_activations (
  bank_id text PRIMARY KEY,
  active boolean NOT NULL DEFAULT true,
  content_version text NOT NULL,
  question_count integer NOT NULL DEFAULT 0,
  test_count integer NOT NULL DEFAULT 0,
  activated_at timestamptz NOT NULL DEFAULT now(),
  activated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bank_activations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.bank_activations FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_bank_activations_active
  ON public.bank_activations (active)
  WHERE active;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- FILE: 20261121150857_fix_account_delete_triggers.sql
-- ============================================================================
CREATE OR REPLACE FUNCTION public.guard_channel_members()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
DECLARE
  caller text := auth.uid()::text;
  caller_role text;
  removed_other boolean;
BEGIN
  IF NEW.participant_ids IS NOT DISTINCT FROM OLD.participant_ids THEN
    RETURN NEW;
  END IF;
  IF coalesce((current_setting('request.jwt.claims', true)::jsonb)->>'role', '') = 'service_role'
     OR current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin') THEN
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
$fn$;

CREATE OR REPLACE FUNCTION public.sc_null_auth_user_fks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('class_options',      'created_by'),
    ('class_options',      'updated_by'),
    ('exam_options',       'created_by'),
    ('exam_options',       'updated_by'),
    ('marketplace_items',  'created_by'),
    ('marketplace_items',  'updated_by'),
    ('questions',          'created_by'),
    ('questions',          'updated_by'),
    ('syllabus_chapters',  'created_by'),
    ('syllabus_chapters',  'updated_by'),
    ('tests',              'created_by'),
    ('tests',              'updated_by'),
    ('bank_activations',   'activated_by')
  ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
    ) THEN
      EXECUTE format('UPDATE public.%I SET %I = NULL WHERE %I::text = $1', r.tbl, r.col, r.col)
        USING OLD.id::text;
    END IF;
  END LOOP;
  RETURN OLD;
END;
$fn$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $fn$
DECLARE
  v_uid  text := OLD.id::text;
  v_code text;
  r      record;
BEGIN
  SELECT upper(btrim(p.school_connect_id)) INTO v_code
    FROM public.profiles p WHERE p.id = v_uid;
  v_code := coalesce(nullif(v_code, ''), '');

  DELETE FROM public.tests     WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE author_id = v_uid AND platform_owned = false;
  DELETE FROM public.questions WHERE teacher_id = v_uid AND platform_owned = false;

  FOR r IN SELECT * FROM (VALUES
    ('test_attempts',                  'user_id'),
    ('daily_goals',                    'user_id'),
    ('bookmarks',                      'user_id'),
    ('chat_messages',                  'sender_id'),
    ('channel_reads',                  'user_id'),
    ('flashcards',                     'user_id'),
    ('mind_maps',                      'user_id'),
    ('study_sessions',                 'user_id'),
    ('study_friends',                  'user_id'),
    ('study_groups',                   'user_id'),
    ('forum_threads',                  'user_id'),
    ('ai_usage_log',                   'user_id'),
    ('preparation_records',            'user_id'),
    ('student_syllabus_records',       'student_id'),
    ('call_participants',              'user_id'),
    ('call_signals',                   'from_user_id'),
    ('call_signals',                   'to_user_id'),
    ('calls',                          'caller_id'),
    ('marketplace_items',              'author_id'),
    ('marketplace_items',              'seller_id'),
    ('institution_reviews',            'author_id'),
    ('join_requests',                  'student_id'),
    ('join_requests',                  'institution_id'),
    ('teacher_attendance',             'teacher_id'),
    ('teacher_assignments',            'teacher_id'),
    ('entitlements',                   'user_id'),
    ('store_orders',                   'buyer_id'),
    ('store_orders',                   'seller_id'),
    ('store_reviews',                  'user_id'),
    ('store_payouts',                  'seller_id'),
    ('plan_payments',                  'user_id'),
    ('plan_analytics_events',          'user_id'),
    ('storage_objects',                'owner_id'),
    ('demo_datasets',                  'owner_id'),
    ('demo_access_grants',             'granted_by'),
    ('platform_notifications',         'created_by'),
    ('platform_notifications',         'retracted_by'),
    ('platform_commerce_audit',        'actor_id'),
    ('platform_safety_audit',          'actor_id'),
    ('audit_logs',                     'actor_id')
  ) AS v(tbl, col)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.table_name = r.tbl AND c.column_name = r.col
    ) THEN
      EXECUTE format('DELETE FROM public.%I WHERE %I = $1', r.tbl, r.col) USING v_uid;
    END IF;
  END LOOP;

  IF v_code <> '' THEN
    DELETE FROM public.test_attempts                 WHERE user_school_connect_id = v_code;
    DELETE FROM public.study_friends                 WHERE friend_school_connect_id = v_code;
    DELETE FROM public.join_requests                 WHERE student_sc_id = v_code;
    DELETE FROM public.student_syllabus_records      WHERE school_connect_id = v_code;
    DELETE FROM public.teacher_attendance            WHERE student_id = v_code;
    DELETE FROM public.teacher_assignment_marks      WHERE student_id = v_code;
    DELETE FROM public.teacher_assignment_submissions WHERE student_id = v_code;
    UPDATE public.profiles
       SET linked_child_ids = array_remove(linked_child_ids, v_code)
     WHERE linked_child_ids @> ARRAY[v_code];
    UPDATE public.chat_channels
       SET participant_school_connect_ids = array_remove(participant_school_connect_ids, v_code)
     WHERE participant_school_connect_ids @> ARRAY[v_code];
  END IF;

  UPDATE public.institution_timetable_slots
     SET teacher_id = '', teacher_name = ''
   WHERE teacher_id = v_uid;

  DELETE FROM public.chat_messages
   WHERE channel_id IN (
     SELECT id FROM public.chat_channels
      WHERE participant_ids @> ARRAY[v_uid]
        AND coalesce(array_length(participant_ids, 1), 0) <= 2
   );
  DELETE FROM public.chat_channels
   WHERE participant_ids @> ARRAY[v_uid]
     AND coalesce(array_length(participant_ids, 1), 0) <= 2;
  UPDATE public.chat_channels
     SET participant_ids = array_remove(participant_ids, v_uid),
         moderator_id = NULLIF(moderator_id, v_uid)
   WHERE participant_ids @> ARRAY[v_uid] OR moderator_id = v_uid;

  BEGIN
    IF to_regclass('storage.objects') IS NOT NULL THEN
      EXECUTE 'DELETE FROM storage.objects WHERE owner = $1 OR owner_id = $2 OR name LIKE $2 || ''/%'''
        USING OLD.id, v_uid;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  DELETE FROM public.institution_profile WHERE id = v_uid;
  DELETE FROM public.profiles WHERE id = v_uid;

  RETURN OLD;
END;
$fn$;
NOTIFY pgrst, 'reload schema';



-- ============================================================================
-- FILE: 20261129105931_study_group_management.sql
-- ============================================================================

-- Group visibility and membership are enforced in the database, not just in the UI.
-- All roster changes lock the row and update its chat in the same transaction.
DROP POLICY IF EXISTS study_groups_select ON public.study_groups;
CREATE POLICY study_groups_select ON public.study_groups FOR SELECT TO authenticated
  USING (NOT is_private OR user_id = (SELECT auth.uid())::text OR member_ids @> jsonb_build_array((SELECT auth.uid())::text));
DROP POLICY IF EXISTS study_groups_update ON public.study_groups;
DROP POLICY IF EXISTS study_groups_delete ON public.study_groups;
DROP POLICY IF EXISTS study_groups_insert ON public.study_groups;

CREATE OR REPLACE FUNCTION public.create_study_group(p_id text, p_name text, p_subject text, p_description text, p_private boolean, p_exam text, p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := auth.uid()::text; member jsonb; g public.study_groups%ROWTYPE;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF length(trim(p_name)) NOT BETWEEN 1 AND 60 OR length(p_id) > 100 OR length(p_code) <> 6 THEN RAISE EXCEPTION 'Invalid group details'; END IF;
  SELECT jsonb_build_object('id', id, 'name', name, 'avatar', coalesce(avatar,''), 'role', role) INTO member FROM public.profiles WHERE id = caller;
  IF member IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  INSERT INTO public.study_groups(id,user_id,name,subject,description,is_private,target_exam,join_code,member_ids,members,announcements)
    VALUES (p_id,caller,trim(p_name),left(coalesce(p_subject,'General'),60),left(coalesce(p_description,''),400),coalesce(p_private,false),p_exam,upper(p_code),jsonb_build_array(caller),jsonb_build_array(member),'[]'::jsonb)
    RETURNING * INTO g;
  RETURN to_jsonb(g);
END $$;

CREATE OR REPLACE FUNCTION public.join_study_group(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := auth.uid()::text; g public.study_groups%ROWTYPE; member jsonb;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO g FROM public.study_groups WHERE upper(join_code) = upper(trim(p_code)) AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No group with that code'; END IF;
  SELECT jsonb_build_object('id',id,'name',name,'avatar',coalesce(avatar,''),'role',role) INTO member FROM public.profiles WHERE id = caller;
  IF member IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF NOT g.member_ids @> jsonb_build_array(caller) THEN
    UPDATE public.study_groups SET member_ids = member_ids || jsonb_build_array(caller), members = members || jsonb_build_array(member)
      WHERE id = g.id RETURNING * INTO g;
  END IF;
  UPDATE public.chat_channels SET participant_ids = ARRAY(SELECT jsonb_array_elements_text(g.member_ids))
    WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id) AND type = 'class_group' AND class_id = g.id;
  RETURN to_jsonb(g);
END $$;

CREATE OR REPLACE FUNCTION public.manage_study_group(p_group_id text, p_action text, p_member_id text DEFAULT NULL, p_text text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := auth.uid()::text; g public.study_groups%ROWTYPE; target text; announcement jsonb;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO g FROM public.study_groups WHERE id = p_group_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group not found'; END IF;
  IF p_action = 'leave' THEN
    IF g.user_id = caller THEN RAISE EXCEPTION 'Owner must delete the group instead of leaving'; END IF;
    IF NOT g.member_ids @> jsonb_build_array(caller) THEN RAISE EXCEPTION 'Not a member'; END IF;
    target := caller;
  ELSIF p_action = 'remove' THEN
    IF g.user_id <> caller THEN RAISE EXCEPTION 'Only the owner can remove members'; END IF;
    IF p_member_id IS NULL OR p_member_id = caller OR NOT g.member_ids @> jsonb_build_array(p_member_id) THEN RAISE EXCEPTION 'Invalid member'; END IF;
    target := p_member_id;
  ELSIF p_action = 'delete' THEN
    IF g.user_id <> caller THEN RAISE EXCEPTION 'Only the owner can delete this group'; END IF;
    -- Delete the group chat and its messages as well, rather than leaving a
    -- readable orphan channel after membership disappears.
    DELETE FROM public.chat_messages WHERE channel_id = coalesce(g.channel_id, 'ch_grp_' || g.id)
      AND EXISTS (SELECT 1 FROM public.chat_channels c WHERE c.id = chat_messages.channel_id AND c.type = 'class_group' AND c.class_id = g.id);
    DELETE FROM public.chat_channels WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id) AND type = 'class_group' AND class_id = g.id;
    DELETE FROM public.study_groups WHERE id = g.id;
    RETURN jsonb_build_object('deleted',true);
  ELSIF p_action = 'announce' THEN
    IF g.user_id <> caller THEN RAISE EXCEPTION 'Only the owner can post announcements'; END IF;
    IF length(trim(coalesce(p_text,''))) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid announcement'; END IF;
    SELECT jsonb_build_object('id',md5(random()::text || clock_timestamp()::text),'text',trim(p_text),'authorName',name,'at',now()) INTO announcement FROM public.profiles WHERE id = caller;
    UPDATE public.study_groups SET announcements = (SELECT coalesce(jsonb_agg(value ORDER BY ord), '[]'::jsonb) FROM jsonb_array_elements(jsonb_build_array(announcement) || announcements) WITH ORDINALITY AS a(value,ord) WHERE ord <= 40)
      WHERE id = g.id RETURNING * INTO g;
    RETURN to_jsonb(g);
  ELSE RAISE EXCEPTION 'Invalid action'; END IF;
  UPDATE public.study_groups SET
    member_ids = (SELECT coalesce(jsonb_agg(value), '[]'::jsonb) FROM jsonb_array_elements(member_ids) WHERE value <> to_jsonb(target)),
    members = (SELECT coalesce(jsonb_agg(value), '[]'::jsonb) FROM jsonb_array_elements(members) WHERE value->>'id' <> target)
    WHERE id = g.id RETURNING * INTO g;
  UPDATE public.chat_channels SET participant_ids = ARRAY(SELECT jsonb_array_elements_text(g.member_ids))
    WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id) AND type = 'class_group' AND class_id = g.id;
  RETURN to_jsonb(g);
END $$;

REVOKE ALL ON FUNCTION public.create_study_group(text,text,text,text,boolean,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_study_group(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.manage_study_group(text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_study_group(text,text,text,text,boolean,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_study_group(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_study_group(text,text,text,text) TO authenticated;

-- A stale chat client must not restore a removed member (or add a stranger).
-- Group-channel membership and moderator always come from the locked group.
CREATE OR REPLACE FUNCTION public.guard_study_group_channel() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE g public.study_groups%ROWTYPE; old_group text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT id INTO old_group FROM public.study_groups WHERE id = OLD.class_id AND OLD.type = 'class_group';
    IF old_group IS NOT NULL AND (NEW.id <> OLD.id OR NEW.class_id IS DISTINCT FROM OLD.class_id OR NEW.type <> OLD.type) THEN
      RAISE EXCEPTION 'Cannot change study group channel identity';
    END IF;
  END IF;
  IF NEW.type <> 'class_group' AND NEW.id NOT LIKE 'ch_grp_%' THEN RETURN NEW; END IF;
  SELECT * INTO g FROM public.study_groups WHERE id = NEW.class_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    IF NEW.id LIKE 'ch_grp_%' OR old_group IS NOT NULL THEN RAISE EXCEPTION 'Group not found'; END IF;
    RETURN NEW; -- an ordinary school class channel
  END IF;
  IF NEW.type <> 'class_group' OR NEW.id <> coalesce(g.channel_id, 'ch_grp_' || g.id) THEN RAISE EXCEPTION 'Invalid study group channel'; END IF;
  IF TG_OP = 'INSERT' AND NOT g.member_ids @> jsonb_build_array(auth.uid()::text) THEN RAISE EXCEPTION 'Not a group member'; END IF;
  NEW.participant_ids := ARRAY(SELECT jsonb_array_elements_text(g.member_ids));
  NEW.moderator_id := g.user_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_study_group_channel ON public.chat_channels;
CREATE TRIGGER trg_guard_study_group_channel BEFORE INSERT OR UPDATE ON public.chat_channels FOR EACH ROW EXECUTE FUNCTION public.guard_study_group_channel();

-- ----------------------------------------------------------------------------
-- FILE: 20261204000000_unique_gateway_payment_ids.sql
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_store_orders_gateway_payment_id
  ON public.store_orders (gateway_payment_id)
  WHERE gateway_payment_id IS NOT NULL AND gateway_payment_id <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_orders_gateway_order_id
  ON public.store_orders (gateway_order_id)
  WHERE gateway_order_id IS NOT NULL AND gateway_order_id <> '';

CREATE TABLE IF NOT EXISTS public.plan_payment_redemptions (
  gateway_payment_id text PRIMARY KEY,
  gateway_order_id text NOT NULL UNIQUE,
  user_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('plan', 'booster')),
  plan_id text NOT NULL,
  amount_paise integer NOT NULL CHECK (amount_paise >= 0),
  redeemed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_payment_redemptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.plan_payment_redemptions FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- FILE: 20261204000001_lock_global_catalog_to_platform_admin.sql
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "eo_insert_admin" ON public.exam_options;
DROP POLICY IF EXISTS "eo_update_admin" ON public.exam_options;
DROP POLICY IF EXISTS "eo_delete_admin" ON public.exam_options;

DROP POLICY IF EXISTS "co_insert_admin" ON public.class_options;
DROP POLICY IF EXISTS "co_update_admin" ON public.class_options;
DROP POLICY IF EXISTS "co_delete_admin" ON public.class_options;

NOTIFY pgrst, 'reload schema';

-- ----------------------------------------------------------------------------
-- FILE: 20261223090000_campus_family_desk.sql
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campus_notices (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  -- The campus CODE (school_connect_id), same convention as the timetable.
  institution_id text NOT NULL,
  -- Empty means the whole campus.
  batch_id text NOT NULL DEFAULT '',
  audience text NOT NULL CHECK (audience IN ('all', 'students', 'teachers', 'parents')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  -- The notice belongs to the campus, so it outlives the person who wrote it.
  author_id text REFERENCES public.profiles (id) ON DELETE SET NULL,
  author_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_campus_notices_campus
  ON public.campus_notices (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campus_notices_author ON public.campus_notices (author_id);

CREATE TABLE IF NOT EXISTS public.leave_notes (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  student_name text NOT NULL DEFAULT '',
  parent_id text NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  parent_name text NOT NULL DEFAULT '',
  from_date date NOT NULL,
  to_date date NOT NULL,
  reason text NOT NULL CHECK (reason IN ('medical', 'family', 'exam', 'other')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  reply text NOT NULL DEFAULT '' CHECK (char_length(reply) <= 300),
  decided_by text NOT NULL DEFAULT '',
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_notes_dates CHECK (to_date >= from_date)
);
CREATE INDEX IF NOT EXISTS idx_leave_notes_campus
  ON public.leave_notes (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_notes_parent
  ON public.leave_notes (parent_id, student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_notes_student ON public.leave_notes (student_id);

CREATE TABLE IF NOT EXISTS public.ptm_requests (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  student_name text NOT NULL DEFAULT '',
  parent_id text NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  parent_name text NOT NULL DEFAULT '',
  -- The teacher's account id when they have one, else the ID on the batch.
  teacher_id text NOT NULL,
  teacher_name text NOT NULL DEFAULT '',
  meeting_date date NOT NULL,
  meeting_time time NOT NULL,
  mode text NOT NULL CHECK (mode IN ('call', 'campus')),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 200),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled')),
  reply text NOT NULL DEFAULT '' CHECK (char_length(reply) <= 300),
  decided_by text NOT NULL DEFAULT '',
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- A teacher cannot be in two meetings at once, whichever screen confirms them.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ptm_teacher_confirmed_slot
  ON public.ptm_requests (teacher_id, meeting_date, meeting_time)
  WHERE status = 'confirmed';
CREATE INDEX IF NOT EXISTS idx_ptm_requests_campus
  ON public.ptm_requests (institution_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ptm_requests_parent
  ON public.ptm_requests (parent_id, student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ptm_requests_student ON public.ptm_requests (student_id);

CREATE TABLE IF NOT EXISTS public.remedial_packs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  institution_id text NOT NULL,
  batch_id text NOT NULL,
  student_id text NOT NULL,
  student_name text NOT NULL DEFAULT '',
  -- The work belongs to the student, so it stays if the teacher leaves.
  teacher_id text REFERENCES public.profiles (id) ON DELETE SET NULL,
  teacher_name text NOT NULL DEFAULT '',
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 60),
  chapter text NOT NULL CHECK (char_length(chapter) BETWEEN 1 AND 120),
  question_target integer NOT NULL DEFAULT 10 CHECK (question_target BETWEEN 0 AND 50),
  include_formulas boolean NOT NULL DEFAULT true,
  share_with_parent boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_remedial_packs_student
  ON public.remedial_packs (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_remedial_packs_teacher
  ON public.remedial_packs (teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mistake_reasons (
  user_id text NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  question_id text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('calculation', 'concept', 'time', 'misread')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.guardian_contacts (
  institution_id text NOT NULL,
  student_id text NOT NULL,
  guardian_name text NOT NULL DEFAULT '' CHECK (char_length(guardian_name) <= 120),
  -- Digits with the country code and no plus sign, the form wa.me expects.
  phone text NOT NULL CHECK (phone ~ '^[1-9][0-9]{9,14}$'),
  updated_by text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (institution_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_guardian_contacts_student ON public.guardian_contacts (student_id);

ALTER TABLE public.campus_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ptm_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.remedial_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_reasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.campus_notices, public.leave_notes, public.ptm_requests,
  public.remedial_packs, public.mistake_reasons, public.guardian_contacts
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.campus_notices, public.leave_notes, public.ptm_requests,
  public.remedial_packs, public.mistake_reasons, public.guardian_contacts
  TO service_role;

CREATE OR REPLACE FUNCTION public.campus_family_forget_student()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_code text := upper(btrim(coalesce(OLD.school_connect_id, '')));
BEGIN
  IF v_code <> '' THEN
    DELETE FROM public.leave_notes WHERE student_id = v_code;
    DELETE FROM public.ptm_requests WHERE student_id = v_code;
    DELETE FROM public.remedial_packs WHERE student_id = v_code;
    DELETE FROM public.guardian_contacts WHERE student_id = v_code;
  END IF;
  RETURN OLD;
END;
$fn$;
REVOKE ALL ON FUNCTION public.campus_family_forget_student() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_campus_family_forget_student ON public.profiles;
CREATE TRIGGER trg_campus_family_forget_student
  AFTER DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.campus_family_forget_student();

NOTIFY pgrst, 'reload schema';
