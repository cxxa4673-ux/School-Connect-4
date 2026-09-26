#!/usr/bin/env node
/**
 * check-sql-applies.mjs — "kya ye SQL sach me chalti hai?" ka jawab.
 *
 * Isolated in-memory PostgreSQL (PGlite) + a thin Supabase shim (auth/storage
 * schemas, the four platform roles, the realtime publication). Never connects
 * to or mutates any real project.
 *
 * WHY THIS EXISTS
 * ---------------
 * The other guards read the SQL as text:
 *   - audit-schema-drift.mjs   : does every column the app writes exist?
 *   - audit-setup-coverage.mjs : do migrations and the setup script name the
 *                                same objects?
 * Neither one ever RUNS the SQL, so three whole classes of breakage sailed
 * through — each of them found by this script on the day it was written:
 *
 *   1. `dashboard_setup.sql` was not re-runnable. Migration 031 dropped the OLD
 *      policy names but not its own, so a second paste died with
 *      `42710: policy "question_update_scoped" for table "questions" already
 *      exists`. The setup page literally tells users to re-paste a part when
 *      one fails, so this was hit in practice.
 *   2. Applying `supabase/migrations/*.sql` in FILENAME order does not work on
 *      a fresh database: the numeric files (003…036) sort before the timestamp
 *      files, but 015 needs a function created by 20260908120000 and 031 needs
 *      a column added by 20260912100001. The authoritative order is the one
 *      encoded by the `-- FILE:` banners in dashboard_setup.sql (see
 *      supabase/migrations/README.md).
 *   3. Nothing proved the two paths CONVERGE — that a project set up from the
 *      script and a project upgraded through migrations end up with the same
 *      tables, columns, policies and triggers.
 *
 * WHAT IT CHECKS
 *   A. dashboard_setup.sql applies cleanly, twice (idempotent).
 *   B. every migration applies cleanly, twice, in the documented order.
 *   C. both databases end up with the SAME schema surface
 *      (tables, columns, policies, triggers, functions, indexes).
 *
 *   node scripts/check-sql-applies.mjs
 *
 * Exit code: 0 = both paths apply and converge, 1 = something is broken.
 */

import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const MIG_DIR = 'supabase/migrations';
const SETUP = path.join('supabase', 'dashboard_setup.sql');

/**
 * The bits of a hosted Supabase project the SQL leans on. Deliberately minimal:
 * if a migration starts needing more than this, that is a portability finding
 * worth seeing, not something to paper over.
 */
const SUPABASE_SHIM = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE ROLE supabase_admin;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE SCHEMA extensions;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb DEFAULT '{}',
  raw_app_meta_data jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  deleted_at timestamptz
);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
  $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
CREATE TABLE storage.buckets (
  id text PRIMARY KEY, name text, public boolean DEFAULT false,
  file_size_limit bigint, allowed_mime_types text[], created_at timestamptz DEFAULT now()
);
CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text,
  owner uuid, created_at timestamptz DEFAULT now(), metadata jsonb
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE PUBLICATION supabase_realtime;
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
`;

/**
 * Migration order = the `-- FILE:` banners in dashboard_setup.sql, which is the
 * only place the real chronology (numeric files interleaved with timestamped
 * ones) is written down. Anything not banner-listed is additive and applied
 * after, sorted.
 */
function migrationOrder() {
  const listed = [];
  for (const line of readFileSync(SETUP, 'utf8').split('\n')) {
    const m = line.match(/^-- FILE: (\S+)/);
    if (m && !listed.includes(m[1])) listed.push(m[1]);
  }
  const all = readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql'));
  const known = listed.filter((f) => all.includes(f));
  const rest = all.filter((f) => !known.includes(f)).sort();
  const ghosts = listed.filter((f) => !all.includes(f));
  return { order: [...known, ...rest], rest, ghosts };
}

/** Everything about the schema that both paths must agree on. */
async function surface(db) {
  const q = async (sql) => (await db.query(sql)).rows.map((r) => Object.values(r).join('.'));
  return {
    tables: await q(`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1`),
    columns: await q(
      `SELECT table_name || '.' || column_name FROM information_schema.columns
        WHERE table_schema='public' ORDER BY 1`
    ),
    policies: await q(
      `SELECT tablename || '.' || policyname FROM pg_policies WHERE schemaname='public' ORDER BY 1`
    ),
    triggers: await q(
      `SELECT c.relname || '.' || t.tgname FROM pg_trigger t
         JOIN pg_class c ON c.oid = t.tgrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE NOT t.tgisinternal AND n.nspname='public' ORDER BY 1`
    ),
    functions: await q(
      `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname='public' ORDER BY 1`
    ),
    indexes: await q(`SELECT indexname FROM pg_indexes WHERE schemaname='public' ORDER BY 1`),
    views: await q(
      `SELECT table_name FROM information_schema.views WHERE table_schema='public' ORDER BY 1`
    ),
  };
}

const fresh = async () => {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  return db;
};

console.log(`\nSQL apply check — real PostgreSQL engine (PGlite)\n${'-'.repeat(68)}`);

let problems = 0;
const fail = (msg) => {
  problems++;
  console.log(`\n❌ ${msg}`);
};

// ---------------------------------------------------------------------------
// A. The fresh-project script, applied twice.
// ---------------------------------------------------------------------------
const setupSql = readFileSync(SETUP, 'utf8');
const setupDb = await fresh();
let setupOk = true;
for (const pass of [1, 2]) {
  try {
    await setupDb.exec(setupSql);
  } catch (err) {
    setupOk = false;
    fail(
      `${SETUP} failed on pass ${pass}: ${err.message}\n` +
        (pass === 2
          ? '   Pass 2 is the re-run case. The setup page tells users to re-paste a\n' +
            '   part when one fails, so every statement must be guarded\n' +
            '   (CREATE TABLE IF NOT EXISTS / DROP POLICY IF EXISTS before CREATE POLICY / …).'
          : '   A brand-new project cannot even be set up.')
    );
    break;
  }
}
if (setupOk) console.log('✅ dashboard_setup.sql applies twice (fresh project + re-paste)');

// ---------------------------------------------------------------------------
// B. Every migration, in the documented order, applied twice.
// ---------------------------------------------------------------------------
const { order, rest, ghosts } = migrationOrder();
if (ghosts.length) fail(`dashboard_setup.sql names migrations that do not exist: ${ghosts.join(', ')}`);

const migDb = await fresh();
let migOk = true;
for (const pass of [1, 2]) {
  for (const file of order) {
    try {
      await migDb.exec(readFileSync(path.join(MIG_DIR, file), 'utf8'));
    } catch (err) {
      migOk = false;
      fail(
        `${MIG_DIR}/${file} failed on pass ${pass}: ${err.message}\n` +
          '   Order used is the `-- FILE:` order in dashboard_setup.sql\n' +
          '   (see supabase/migrations/README.md — filename order does NOT work).'
      );
      break;
    }
  }
  if (!migOk) break;
}
if (migOk) {
  console.log(
    `✅ all ${order.length} migrations apply twice in the documented order` +
      (rest.length ? ` (${rest.length} unbannered file(s) applied last: ${rest.join(', ')})` : '')
  );
}

// ---------------------------------------------------------------------------
// C. Do the two paths converge?
// ---------------------------------------------------------------------------
if (setupOk && migOk) {
  const a = await surface(setupDb);
  const b = await surface(migDb);
  let converged = true;
  for (const kind of Object.keys(a)) {
    const onlySetup = a[kind].filter((x) => !b[kind].includes(x));
    const onlyMig = b[kind].filter((x) => !a[kind].includes(x));
    if (onlySetup.length || onlyMig.length) {
      converged = false;
      problems += onlySetup.length + onlyMig.length;
      console.log(`\n❌ ${kind} differ between the two paths`);
      if (onlySetup.length)
        console.log(`   only after dashboard_setup.sql (migrations miss these):\n     - ${onlySetup.join('\n     - ')}`);
      if (onlyMig.length)
        console.log(`   only after the migrations (setup script misses these):\n     - ${onlyMig.join('\n     - ')}`);
    }
  }
  if (converged) {
    console.log(
      `✅ both paths converge — identical ${a.tables.length} tables, ${a.columns.length} columns, ` +
        `${a.policies.length} policies, ${a.triggers.length} triggers, ${a.functions.length} functions`
    );
  }
}

await setupDb.close();
await migDb.close();

console.log(`\n${'-'.repeat(68)}`);
console.log(
  problems
    ? `BROKEN: ${problems} problem(s). Fix the SQL above before anyone runs it on a real project.`
    : 'CLEAN: fresh setup and the migration path both apply, twice, and match.'
);
console.log('');
process.exit(problems ? 1 : 0);
