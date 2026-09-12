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
- `institution_profile.enrolled_students`
  (the real enrollment roster — previously only a counter incremented)

All idempotent (`IF NOT EXISTS`). Safe to run multiple times.

## Renamed 2026-09-12 (was 015_parent_link_and_missing_columns.sql)
`015` was already recorded in supabase_migrations by
015_fix_security_linter.sql, so a second file at version 015 made the
Supabase migration runner abort with a duplicate-key on
schema_migrations_pkey and nothing after it would ever apply. This file now
runs LAST in the chain; its changes are purely additive columns, so the
later position is safe.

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

-- institution_profile: real enrollment roster
ALTER TABLE institution_profile ADD COLUMN IF NOT EXISTS enrolled_students jsonb DEFAULT '[]';
