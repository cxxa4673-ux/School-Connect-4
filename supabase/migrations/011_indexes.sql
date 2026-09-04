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
