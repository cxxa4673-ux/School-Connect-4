-- ============================================================================
-- 20261021090000 — storage ledger for direct uploads (books, material, maps,
-- question PDFs)
--
-- WHY
-- ---
-- Uploads used to go through `POST /api/uploads`, i.e. through the Node
-- function that fronts this app. Vercel caps a function's request body at
-- 4.5 MB on every plan, so a real textbook PDF (20–60 MB) died with
-- `413 FUNCTION_PAYLOAD_TOO_LARGE` no matter what the app allowed. The only
-- fix is a DIRECT upload: the browser asks this server for a signed URL, PUTs
-- the bytes straight to Supabase Storage, then tells the server it is done.
--
-- The moment uploads stop passing through the server, the server stops being
-- able to see them — which is why the quota has to be a ledger. Every stored
-- object is a row here with its exact byte count; the allowance is the SUM of
-- the rows, never a client-supplied number.
--
-- The same row is what keeps a PURCHASED book alive: a teacher deleting their
-- listing must not take the buyer's copy away. `retained` exists so the object
-- outlives the listing.
--
-- SAFE TO RUN ANYTIME: CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT
-- EXISTS / DROP POLICY IF EXISTS before every CREATE POLICY — idempotent.
-- ============================================================================

CREATE TABLE IF NOT EXISTS storage_objects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- text, not uuid: the app's user ids are text everywhere else (users.id is
  -- text in this schema) and a mismatch here would fail the very first insert.
  owner_id      text NOT NULL,
  institution_id text,
  scope         text NOT NULL
                CHECK (scope IN ('books', 'material', 'maps', 'questions', 'chat')),
  -- object path inside the storage bucket, e.g. `t-42/books/abc-file.pdf`
  object_path   text NOT NULL UNIQUE,
  bytes         bigint NOT NULL CHECK (bytes >= 0),
  sha256        text,
  mimetype      text,
  original_name text,
  -- When the uploads belong to a marketplace listing, this is that listing.
  listing_id    text,
  -- live      → counts against the owner's quota
  -- retained  → the listing was deleted but a buyer still owns a copy; it no
  --             longer counts against the teacher, it is the platform's cost
  -- deleted   → gone from storage (or about to be), excluded everywhere
  status        text NOT NULL DEFAULT 'live'
                CHECK (status IN ('live', 'retained', 'deleted')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  retained_at   timestamptz
);

-- Quota reads are `WHERE owner_id = $1 AND status = 'live'` on every upload.
CREATE INDEX IF NOT EXISTS storage_objects_owner_live_idx
  ON storage_objects (owner_id) WHERE status = 'live';

-- Dedupe: the same file uploaded twice by the same teacher is one object.
CREATE INDEX IF NOT EXISTS storage_objects_owner_sha_idx
  ON storage_objects (owner_id, sha256) WHERE sha256 IS NOT NULL;

CREATE INDEX IF NOT EXISTS storage_objects_listing_idx
  ON storage_objects (listing_id) WHERE listing_id IS NOT NULL;

-- Which allowance an account is on. NULL = derive from the role (a teacher is
-- 'free', an institution admin draws on the school pool). Set to 'paid' when a
-- teacher buys the larger tier; the server reads this column, the browser never
-- decides its own quota.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS storage_plan text;

-- ----------------------------------------------------------------------------
-- Usage, as the server reads it. A security-definer function so the number is
-- computed on the database side and cannot be nudged by a client-supplied
-- total — the caller only passes the owner id it already authenticated.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION storage_usage_for(p_owner_id text)
RETURNS TABLE (used_bytes bigint, used_files bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(SUM(bytes), 0)::bigint AS used_bytes,
    COUNT(*)::bigint                AS used_files
  FROM storage_objects
  WHERE owner_id = p_owner_id AND status = 'live';
$$;

REVOKE ALL ON FUNCTION storage_usage_for(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION storage_usage_for(text) TO service_role;

-- ----------------------------------------------------------------------------
-- RLS: an owner may READ their own ledger (the quota bar in the teacher desk)
-- and nothing else. Writes are service-role only — a client that could insert
-- its own row could claim a 1-byte file and store a 500 MB one.
-- ----------------------------------------------------------------------------
ALTER TABLE storage_objects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "storage_objects_select_own" ON storage_objects;
CREATE POLICY "storage_objects_select_own" ON storage_objects FOR SELECT
  TO authenticated
  -- `(select auth.uid())` keeps the call an InitPlan instead of a per-row call.
  USING (owner_id = (select auth.uid())::text);

-- ----------------------------------------------------------------------------
-- Retain what was sold. Called when a listing is deleted: every object tied to
-- it that has at least one PAID order is flipped to `retained` (so the buyer's
-- download keeps working) and stops counting against the seller's quota.
-- Returns the number of objects retained.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION retain_sold_objects(p_listing_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sold boolean;
  kept integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM store_orders
    WHERE item_id = p_listing_id AND lower(COALESCE(status, '')) = 'paid'
  ) INTO sold;

  IF NOT sold THEN
    RETURN 0;
  END IF;

  UPDATE storage_objects
     SET status = 'retained',
         retained_at = now(),
         listing_id = COALESCE(listing_id, p_listing_id)
   WHERE listing_id = p_listing_id
     AND status = 'live';

  GET DIAGNOSTICS kept = ROW_COUNT;
  RETURN kept;
END;
$$;

REVOKE ALL ON FUNCTION retain_sold_objects(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION retain_sold_objects(text) TO service_role;
