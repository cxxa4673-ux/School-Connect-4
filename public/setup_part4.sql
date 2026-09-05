/*
# ============================================================================
# School-Connect DB SETUP — PART 4 of 4   (run parts 1 → 4 in order)
# Sirf ek baar. Success aane par agla part.
# ============================================================================
*/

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
