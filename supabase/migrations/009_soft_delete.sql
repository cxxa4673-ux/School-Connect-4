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
