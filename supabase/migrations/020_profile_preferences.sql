-- ============================================================================
-- 020 — profiles.preferences column (cross-device user preferences)
--
-- src/lib/preferences.ts syncs theme / font-size / language / notification and
-- study preferences to `profiles.preferences` so they survive across devices.
-- The column was never added by an earlier migration, so on any project that has
-- not run this file the sync silently failed with:
--
--     column profiles.preferences does not exist
--
-- This adds the column. The client (preferences.ts) treats a missing column as
-- "no server prefs yet" and keeps working locally, so applying this migration is
-- optional but recommended for real cross-device preference sync.
--
-- Own-row access is unchanged: `profile_update_own` (migration 003/017) already
-- restricts UPDATE to id = auth.uid(), and `get_my_profile()` (migration 018)
-- returns the full own row, so no RLS change is required for the new column.
-- ============================================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS preferences jsonb;
