/*
# School-Connect: Admin audit log (issue #2)

## Why
Destructive / sensitive admin & teacher actions (delete test, remove marketplace
item, remove exam/class, edit/delete questions, role changes) currently leave no
trace. If a price/answer is wrong or a record disappears later, there is no way
to know WHO did WHAT and WHEN. This table records an immutable audit trail.

## RLS
- Row is readable by anyone who is an institution_admin (the people who need to
  audit). Teachers also need to see their own entries, so we allow a teacher to
  SELECT rows they created OR institution_admin to see everything.
- INSERT: authenticated users may only insert rows with actor_id = auth.uid()::text
  (you cannot write an audit entry on behalf of someone else).
- UPDATE/DELETE: NOT allowed for any role — audit logs are append-only.

## Apply
Run on your Supabase project after the other migrations.
*/

CREATE TABLE IF NOT EXISTS audit_logs (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_role text NOT NULL DEFAULT 'student',
  action text NOT NULL,
  target_table text,
  target_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- SELECT: institution_admin sees all; actor can see their own.
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON audit_logs;
DROP POLICY IF EXISTS "audit_select_admin_or_own" ON audit_logs;
CREATE POLICY "audit_select_admin_or_own" ON audit_logs FOR SELECT
  TO authenticated
  USING (
    actor_id = auth.uid()::text
    OR (SELECT role FROM profiles WHERE id = auth.uid()::text) = 'institution_admin'
  );

-- INSERT: only your own actor_id (no impersonation).
DROP POLICY IF EXISTS "audit_insert_own" ON audit_logs;
DROP POLICY IF EXISTS "audit_insert_own" ON audit_logs;
CREATE POLICY "audit_insert_own" ON audit_logs FOR INSERT
  TO authenticated WITH CHECK (actor_id = auth.uid()::text);

-- Append-only: no UPDATE / DELETE for any role.
DROP POLICY IF EXISTS "audit_no_update" ON audit_logs;
DROP POLICY IF EXISTS "audit_no_update" ON audit_logs;
CREATE POLICY "audit_no_update" ON audit_logs FOR UPDATE
  TO authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "audit_no_delete" ON audit_logs;
DROP POLICY IF EXISTS "audit_no_delete" ON audit_logs;
CREATE POLICY "audit_no_delete" ON audit_logs FOR DELETE
  TO authenticated USING (false);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
