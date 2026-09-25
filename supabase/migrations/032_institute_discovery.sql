-- ============================================================================
-- Migration 032 — INSTITUTE DISCOVERY
--
-- Three things, all guarded by "the browser never crosses accounts":
--
--   1. institution_profile gains the admin-curated public-listing columns
--      (district/state/full address/about/facilities/results + the listing
--      lifecycle). The row stays owner-only (RLS from the base setup); the
--      platform admin reads/writes the lifecycle ONLY through the server's
--      service-role key.
--   2. join_requests — a student/parent files a "let me in" request from a
--      public profile; the institute's admin approves/rejects it. All reads
--      and writes go through server routes (service role), so the tables are
--      deliberately locked DOWN for client roles: RLS on, zero policies.
--   3. institution_reviews — verified (enrolled) students/parents rate an
--      approved institute. Same lockdown: writes are server-verified against
--      enrolment, reads ship through the public detail endpoint.
-- ============================================================================

-- ── 1. institution_profile: public-listing columns ─────────────────────────
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS district text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS state text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS full_address text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS about text DEFAULT '';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS facilities jsonb DEFAULT '[]';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS results jsonb DEFAULT '[]';
-- 'off' | 'pending' | 'approved' | 'rejected' — see src/types.ts InstitutionListingStatus
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_status text DEFAULT 'off';
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_note text;
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_submitted_at timestamptz;
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS listing_reviewed_at timestamptz;

-- The public directory scans exactly the approved rows.
CREATE INDEX IF NOT EXISTS idx_institution_listing_status
  ON public.institution_profile (listing_status)
  WHERE listing_status = 'approved';

-- ── 2. join_requests ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.join_requests (
  id text PRIMARY KEY,
  institution_id text NOT NULL,        -- institution_profile row (= admin's uid)
  institution_sc_id text DEFAULT '',   -- the public SC-INS-… id
  institution_name text DEFAULT '',
  student_id text NOT NULL,            -- requesting account uid
  student_sc_id text DEFAULT '',       -- requester's SC-STU-/SC-PAR-…
  student_name text DEFAULT '',
  student_role text DEFAULT 'student', -- 'student' | 'parent'
  standard_class text DEFAULT '',
  target_exam text DEFAULT '',
  message text DEFAULT '',
  status text DEFAULT 'pending',       -- 'pending' | 'approved' | 'rejected'
  created_at timestamptz DEFAULT now(),
  responded_at timestamptz
);

ALTER TABLE public.join_requests ENABLE ROW LEVEL SECURITY;
-- Intentionally NO client policies: only the server (service role) touches
-- this table. A student reads their own requests through the join API later.

CREATE INDEX IF NOT EXISTS idx_join_requests_institution
  ON public.join_requests (institution_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_join_requests_student
  ON public.join_requests (student_id, status);

-- ── 3. institution_reviews ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.institution_reviews (
  id text PRIMARY KEY,
  institution_id text NOT NULL,
  author_id text NOT NULL,
  author_name text DEFAULT '',
  author_role text DEFAULT 'student',  -- 'student' | 'parent'
  author_class text DEFAULT '',
  rating integer NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  review_text text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  -- one review per account per institute (a re-review UPDATES, never spams)
  UNIQUE (institution_id, author_id)
);

ALTER TABLE public.institution_reviews ENABLE ROW LEVEL SECURITY;
-- Same lockdown: the public detail endpoint (service role) serves reads, and
-- the review endpoint verifies enrolment before any write.
CREATE INDEX IF NOT EXISTS idx_institution_reviews_institution
  ON public.institution_reviews (institution_id, created_at DESC);

NOTIFY pgrst, 'reload schema';
