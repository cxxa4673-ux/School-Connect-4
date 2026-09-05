/*
# ============================================================================
# School-Connect DB SETUP — PART 3 of 4   (run parts 1 → 4 in order)
# Sirf ek baar. Success aane par agla part.
# ============================================================================
*/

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

