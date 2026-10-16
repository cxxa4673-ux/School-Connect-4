-- 20261015120000 — the listing gets a third level: private → listed → verified
-- ============================================================================
-- A tuition used to be INVISIBLE until a platform admin approved it. That is
-- the wrong default for a one-person tuition: the person who runs it knows
-- their students, and a student who has the School-Connect code must be able
-- to find it.
--
-- Three levels now:
--
--   'off'      → PRIVATE. Not in the public directory — but never hidden:
--                 the institute's own students see it and the SC code finds it.
--   'listed'   → LISTED. The owner put it in the directory themselves. It is
--                 in search, it has a page, it takes join requests — it simply
--                 does not carry the VERIFIED badge, because the platform has
--                 not endorsed it yet.
--   'pending'  → UNDER REVIEW. The owner asked for the verified badge.
--   'approved' → VERIFIED. The platform admin approved it; the badge shows.
--   'rejected' → sent back with a note; the owner fixes it and re-requests.
--
-- The column is free text (no CHECK constraint), so this migration only has to
-- widen the index: the public directory now scans 'approved' AND 'listed'.
-- ============================================================================

DROP INDEX IF EXISTS public.idx_institution_listing_status;

-- The public directory scans the verified rows AND the self-listed ones.
CREATE INDEX IF NOT EXISTS idx_institution_listing_status
  ON public.institution_profile (listing_status)
  WHERE listing_status IN ('approved', 'listed');

NOTIFY pgrst, 'reload schema';
