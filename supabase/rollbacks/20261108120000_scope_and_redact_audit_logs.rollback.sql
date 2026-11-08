-- ============================================================================
-- ROLLBACK: 20261108120000_scope_and_redact_audit_logs.sql
-- ============================================================================
-- Non-destructive security rollback: preserves additive `institution_id` columns,
-- redacted snapshots, and tenant-scoped `SELECT` RLS on `audit_logs` /
-- `audit_logs_archive` (never re-introduces cross-tenant audit log exposure).

DROP INDEX IF EXISTS public.idx_audit_logs_institution_created;

NOTIFY pgrst, 'reload schema';
