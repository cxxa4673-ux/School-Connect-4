-- ============================================================================
-- 034 — Library + Book Store metadata on marketplace_items
--
-- WHY THIS FILE EXISTS (drift fix, 2026-09-26)
-- --------------------------------------------
-- The Library browse flow (class → subject → chapter, school scoping) and the
-- Book Store publish checklist shipped on 2026-09-24, but their DDL was only
-- ever written into `supabase/dashboard_setup.sql` — no migration file was
-- created. Result: a FRESH project (setup script) had the columns, while every
-- EXISTING project (migrations folder) did not. `dataService` silently drops a
-- column PostgREST does not know and retries, so the features looked alive and
-- quietly saved nothing:
--
--   * class/chapter filters in Library never persisted (class_level, chapter,
--     chapter_number, is_bundled, school_id)
--   * "Publish to Store" never stuck (store_visible, approval_status,
--     seller_id) — the Book Store stayed empty for everyone
--   * item rating counts were lost (total_ratings)
--
-- `npm run check:schema` reported exactly these 9 columns as DRIFT. This file
-- is the missing migration; it is a copy of the block that already lives in
-- dashboard_setup.sql, so the two paths converge.
--
-- SAFE TO RUN ANYTIME: additive-only, every statement IF NOT EXISTS,
-- idempotent, no data rewrite.
-- ============================================================================

-- Library (2026-09-24): class -> subject -> chapter browse + school scoping.
-- Purani rows chalti rahengi (sab nullable, default global audience).
-- NOTE: subject/description/topics/sections are already added by 033 for
-- projects that ran it; IF NOT EXISTS keeps this file safe in both orders.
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

-- Store catalog query: "har wo item jo store me dikhni chahiye aur approved hai".
CREATE INDEX IF NOT EXISTS idx_marketplace_store_visible
  ON marketplace_items (store_visible, approval_status);
-- Library query: school-scoped material.
CREATE INDEX IF NOT EXISTS idx_marketplace_school
  ON marketplace_items (school_id, class_level);
-- Seller panel: "meri bikri wali books".
CREATE INDEX IF NOT EXISTS idx_marketplace_seller
  ON marketplace_items (seller_id);

NOTIFY pgrst, 'reload schema';
