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
