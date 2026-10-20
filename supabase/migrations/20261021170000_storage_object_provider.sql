-- ============================================================================
-- 20261021170000 — storage_objects remembers WHICH backend holds the bytes
-- ============================================================================
--
-- WHY
-- ---
-- Until now there was exactly one storage backend (Supabase Storage), so an
-- object path was enough to find a file. The app can now write to an
-- S3-compatible bucket (Backblaze B2 — 10 GB free, no credit card) by setting
-- STORAGE_PROVIDER=b2.
--
-- Switching the provider does NOT move the bytes that are already stored. The
-- files uploaded yesterday are still in the Supabase bucket; the files uploaded
-- after the switch land in B2. A path alone no longer says where to look, and
-- signing a Supabase path with the B2 key (or the reverse) produces a link that
-- 404s — which, for a book somebody paid for, means "the buyer lost the book".
--
-- THE COLUMN
-- ----------
--   provider text NOT NULL DEFAULT 'supabase'
--
-- Defaulting to 'supabase' is the whole backfill: every row that existed before
-- this migration was, by definition, stored in Supabase. Nothing else to do.
--
-- Reads go through `providerFor(row.provider)` in src/server/storageUpload.ts,
-- so `/api/storage/link` signs with the backend that actually has the file.
-- Writes stamp the CURRENT provider when the upload completes.
--
-- SAFE TO RUN ANYTIME: ADD COLUMN IF NOT EXISTS, and the constraint is dropped
-- and re-added (a CHECK cannot be added twice under the same name).
-- ============================================================================

ALTER TABLE public.storage_objects
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'supabase';

COMMENT ON COLUMN public.storage_objects.provider IS
  'Which storage backend physically holds this object: supabase | b2. Lets a deployment switch backends without orphaning files uploaded before the switch.';

ALTER TABLE public.storage_objects
  DROP CONSTRAINT IF EXISTS storage_objects_provider_valid;

ALTER TABLE public.storage_objects
  ADD CONSTRAINT storage_objects_provider_valid
  CHECK (provider IN ('supabase', 'b2'));

-- Reading a listing asks "the newest live object for this listing, and where
-- does it live?" — both columns come from one row.
CREATE INDEX IF NOT EXISTS storage_objects_listing_idx
  ON public.storage_objects (listing_id)
  WHERE listing_id IS NOT NULL AND status IN ('live', 'retained');

NOTIFY pgrst, 'reload schema';
