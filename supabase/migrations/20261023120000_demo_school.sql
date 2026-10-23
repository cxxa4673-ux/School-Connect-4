-- Demo school — a real, removable school dataset for one account.
--
-- WHY THIS EXISTS
-- ---------------
-- The app used to carry a "demo" made of constants in `src/data/mockData.ts`:
-- one student, one teacher, one school, mixed into every account and impossible
-- to remove. What a buyer actually needs is the opposite — a WHOLE school (classes 6–12,
-- thirteen sections, ~195 students, a register, timetables, homework, chats) that
-- they can load with one button, walk through as each role, and delete again.
--
-- That data has to be REAL ROWS, not a client-side fixture: the register, the
-- timetable, the assignment marks and the doubts are all read through queries
-- and APIs, so a fixture would prove nothing about whether those screens work.
--
-- TWO TABLES
--   demo_datasets     — one row per account that has loaded a demo. It is the
--                       ledger: which institution code belongs to whom, what was
--                       written, and how to find it again.
--   demo_access_grants — the in-app half of demo access (the env allowlist,
--                       DEMO_ACCESS_EMAILS, is the other half). Same shape of
--                       trust as the platform-admin allowlist: the SERVER decides,
--                       the client only mirrors the verdict.
--
-- Both are server-only: RLS on, revoked from anon/authenticated, granted to
-- service_role. The browser never reads them directly — `/api/demo/status` does.
--
-- ADDITIVE ONLY. This migration adds two tables and two nullable columns. It
-- drops nothing, renames nothing, narrows nothing, so the frozen `v1.0.0` tag
-- keeps running against this database (CLAUDE.md -> "Schema compatibility").

-- ---------------------------------------------------------------------------
-- 1. DEMO_DATASETS — the ledger
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_datasets (
  id text PRIMARY KEY,
  -- The real account that owns this sandbox. One dataset per account.
  owner_id text NOT NULL UNIQUE,
  -- institution_profile.school_connect_id of the demo school ('DEMO-XXXXXXXX').
  institution_id text NOT NULL UNIQUE,
  school_name text NOT NULL DEFAULT '',
  seed_version integer NOT NULL DEFAULT 1,
  -- {"students":195,"attendance":2925,...} — what was written, for the UI and for
  -- the delete pass to verify against.
  counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Which stages finished. A stage that failed is listed in `failures` with its
  -- message, so the card can say "attendance loaded, tests skipped" instead of
  -- pretending everything worked or rolling back 15k good rows.
  stages jsonb NOT NULL DEFAULT '{}'::jsonb,
  failures jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- `owner_id` is already UNIQUE, which Postgres backs with an index of its own;
-- a second one on the same column is pure write cost (schema lint 0009).

ALTER TABLE public.demo_datasets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.demo_datasets FROM anon, authenticated;
GRANT ALL ON TABLE public.demo_datasets TO service_role;

-- ---------------------------------------------------------------------------
-- 2. DEMO_ACCESS_GRANTS — in-app access grants by email
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.demo_access_grants (
  email text PRIMARY KEY,
  granted_by text NOT NULL DEFAULT '',
  granted_at timestamptz NOT NULL DEFAULT now(),
  note text NOT NULL DEFAULT ''
);

ALTER TABLE public.demo_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.demo_access_grants FROM anon, authenticated;
GRANT ALL ON TABLE public.demo_access_grants TO service_role;

-- ---------------------------------------------------------------------------
-- 3. DEMO_OWNER on the two own-row tables
--
-- `institution_profile` is readable only by `id = auth.uid()`, and `audit_logs`
-- only by its actor. The demo school belongs to NOBODY'S auth uid — its rows are
-- tagged `demo_*` — so without these two columns the campus console would open
-- empty inside a demo: no school, no audit trail. `demo_owner` is the REAL
-- account, which is exactly who is asking.
--
-- Nullable, so every existing row and the frozen v1.0.0 build are unaffected.
-- ---------------------------------------------------------------------------
ALTER TABLE public.institution_profile ADD COLUMN IF NOT EXISTS demo_owner text;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS demo_owner text;

CREATE INDEX IF NOT EXISTS idx_institution_profile_demo_owner
  ON public.institution_profile (demo_owner)
  WHERE demo_owner IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_demo_owner
  ON public.audit_logs (demo_owner)
  WHERE demo_owner IS NOT NULL;

-- institution_profile: your own row, OR the demo school you loaded.
DROP POLICY IF EXISTS "ip_select_auth" ON public.institution_profile;
CREATE POLICY "ip_select_auth" ON public.institution_profile FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_insert_own" ON public.institution_profile;
CREATE POLICY "ip_insert_own" ON public.institution_profile FOR INSERT
  TO authenticated
  WITH CHECK (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_update_own" ON public.institution_profile;
CREATE POLICY "ip_update_own" ON public.institution_profile FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text)
  WITH CHECK (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "ip_delete_own" ON public.institution_profile;
CREATE POLICY "ip_delete_own" ON public.institution_profile FOR DELETE
  TO authenticated
  USING (id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

-- audit_logs: your own actor rows, your demo school's rows, or — for a real
-- institution admin — the whole campus (the rule that was already here).
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON public.audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    actor_id = (SELECT auth.uid())::text
    OR demo_owner = (SELECT auth.uid())::text
    OR (SELECT role FROM public.profiles WHERE id = (SELECT auth.uid())::text) = 'institution_admin'
  );

DROP POLICY IF EXISTS "audit_insert_own" ON public.audit_logs;
CREATE POLICY "audit_insert_own" ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (SELECT auth.uid())::text OR demo_owner = (SELECT auth.uid())::text);

NOTIFY pgrst, 'reload schema';
