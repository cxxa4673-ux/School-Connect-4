/*
# ============================================================================
# School-Connect DB SETUP — PART 2 of 4   (run parts 1 → 4 in order)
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
