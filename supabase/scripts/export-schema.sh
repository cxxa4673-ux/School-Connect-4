#!/usr/bin/env bash
# ==============================================================================
# supabase/scripts/export-schema.sh
# Disaster-Recovery & Compliance Schema Snapshot Exporter for School Connect
#
# Exports:
#   1. Canonical schema DDL (`public`, `storage` policies/buckets) via pg_dump
#      when SUPABASE_DB_URL / DATABASE_URL is set, OR offline PGlite catalog
#      verification + canonical `supabase/dashboard_setup.sql` snapshot when run
#      offline in CI.
#   2. RLS policy manifest (`rls_policies.tsv`) and function security manifest
#      (`functions_security.tsv`).
#   3. SHA-256 integrity manifest (`SHA256SUMS`) for tamper-evident archival.
#
# Usage:
#   SUPABASE_DB_URL="postgresql://..." ./supabase/scripts/export-schema.sh [out_dir]
#   ./supabase/scripts/export-schema.sh --offline [out_dir]
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

MODE="auto"
OUT_DIR=""

for arg in "$@"; do
  case "$arg" in
    --offline)
      MODE="offline"
      ;;
    --help|-h)
      echo "Usage: [SUPABASE_DB_URL=...] $0 [--offline] [output_directory]"
      exit 0
      ;;
    *)
      OUT_DIR="$arg"
      ;;
  esac
done

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${OUT_DIR:-${REPO_ROOT}/artifacts/schema-export-${TIMESTAMP}}"
DB_URL="${SUPABASE_DB_URL:-${DATABASE_URL:-}}"

mkdir -p "${OUT_DIR}"

if [[ "${MODE}" != "offline" && -n "${DB_URL}" ]]; then
  if ! command -v pg_dump >/dev/null 2>&1; then
    echo "[export-schema] ERROR: pg_dump is required for live DB export (or pass --offline)." >&2
    exit 1
  fi
  echo "[export-schema] Exporting live schema DDL from remote PostgreSQL..."
  pg_dump "${DB_URL}" \
    --schema-only \
    --no-owner \
    --no-privileges \
    --schema=public \
    --file="${OUT_DIR}/schema_public.sql"

  if command -v psql >/dev/null 2>&1; then
    psql "${DB_URL}" -AtF $'\t' -c \
      "SELECT schemaname, tablename, policyname, permissive, roles, cmd, coalesce(qual,''), coalesce(with_check,'')
         FROM pg_policies
        WHERE schemaname IN ('public','storage')
        ORDER BY 1,2,3;" > "${OUT_DIR}/rls_policies.tsv"

    psql "${DB_URL}" -AtF $'\t' -c \
      "SELECT p.proname, pg_get_function_identity_arguments(p.oid), p.prosecdef, coalesce(array_to_string(p.proconfig, ','), '')
         FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
        ORDER BY 1,2;" > "${OUT_DIR}/functions_security.tsv"
  fi
else
  echo "[export-schema] Running offline deterministic export via PGlite + canonical dashboard_setup.sql..."
  cp "${REPO_ROOT}/supabase/dashboard_setup.sql" "${OUT_DIR}/schema_public.sql"
  node --input-type=module - "${REPO_ROOT}" "${OUT_DIR}" <<'EOF'
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [, , repoRoot, outDir] = process.argv;
const shim = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE supabase_admin;
CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA extensions;
CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, raw_user_meta_data jsonb DEFAULT '{}', raw_app_meta_data jsonb DEFAULT '{}', created_at timestamptz DEFAULT now(), deleted_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[], created_at timestamptz DEFAULT now());
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid, created_at timestamptz DEFAULT now(), metadata jsonb);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE PUBLICATION supabase_realtime;
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
`;

const db = new PGlite();
await db.exec(shim);
await db.exec(readFileSync(path.join(repoRoot, 'supabase', 'dashboard_setup.sql'), 'utf8'));

const pols = await db.query(`
  SELECT schemaname, tablename, policyname, permissive, roles::text, cmd,
         coalesce(qual, '') AS qual, coalesce(with_check, '') AS with_check
    FROM pg_policies
   WHERE schemaname IN ('public', 'storage')
   ORDER BY 1, 2, 3;
`);
writeFileSync(
  path.join(outDir, 'rls_policies.tsv'),
  pols.rows
    .map((r) => [r.schemaname, r.tablename, r.policyname, r.permissive, r.roles, r.cmd, r.qual, r.with_check].join('\t'))
    .join('\n') + '\n'
);

const fns = await db.query(`
  SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args,
         p.prosecdef, coalesce(array_to_string(p.proconfig, ','), '') AS cfg
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
   ORDER BY 1, 2;
`);
writeFileSync(
  path.join(outDir, 'functions_security.tsv'),
  fns.rows.map((r) => [r.proname, r.args, r.prosecdef, r.cfg].join('\t')).join('\n') + '\n'
);
EOF
fi

(
  cd "${OUT_DIR}"
  sha256sum schema_public.sql rls_policies.tsv functions_security.tsv > SHA256SUMS
)

echo "[export-schema] Export complete: ${OUT_DIR}"
cat "${OUT_DIR}/SHA256SUMS"
