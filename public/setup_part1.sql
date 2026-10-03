/*
# ============================================================================
# School-Connect DB SETUP — PART 1 of 4   (run parts 1 → 4 in order)
# Sirf ek baar. Success aane par agla part.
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
