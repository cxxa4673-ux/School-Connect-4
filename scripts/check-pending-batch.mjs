#!/usr/bin/env node
/**
 * check-pending-batch.mjs — "kya ek hi paste me saari pending migration chal
 * jayengi, aur dobara chalane par bhi kuch nahi tootega?"
 *
 * The ten migrations this branch added are going to be run by hand, later,
 * in one paste (the operator has not applied any of them yet). Two things can
 * go wrong with a hand-run batch and neither shows up in review:
 *
 *   1. the concatenation loses an ordering assumption (e.g. a column added by
 *      file 3 is read by file 5),
 *   2. re-running the paste after a partial failure dies on an object that
 *      already exists — which is exactly when someone re-runs it.
 *
 * So this script does the real thing on an in-memory PostgreSQL (PGlite):
 *
 *   A. build a database that represents the operator's project TODAY — the
 *      base setup with the ten pending blocks removed,
 *   B. prove every check reports MISSING (the checks are not vacuous),
 *   C. apply supabase/RUN_PENDING_MIGRATIONS.sql, then apply it AGAIN,
 *   D. prove every check reports OK.
 *
 *   node scripts/check-pending-batch.mjs
 *
 * Exit code: 0 = batch applies, is idempotent, and flips every check.
 */

import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const SETUP = 'supabase/dashboard_setup.sql';
const BATCH = 'supabase/RUN_PENDING_MIGRATIONS.sql';
const CHECK = 'supabase/CHECK_PENDING_MIGRATIONS.sql';

const PENDING = [
  '20261018090000_teacher_classroom_records.sql',
  '20261020090000_teacher_assignments_type_and_set_on.sql',
  '20261020110000_cbt_audience.sql',
  '20261021090000_storage_ledger.sql',
  '20261021150000_question_bank_scope.sql',
  '20261021160000_syllabus_copy_on_write.sql',
  '20261021170000_storage_object_provider.sql',
  '20261022090000_institution_timetable.sql',
  '20261022110000_assignment_submissions.sql',
  // Added with the demo school. It was missing here, so the demo check in
  // CHECK_PENDING_MIGRATIONS.sql was evaluated against a base schema that still
  // contained the block — it reported OK BEFORE the batch and the whole guard
  // failed ("cannot prove it worked"). Every check needs its file listed here.
  '20261023120000_demo_school.sql',
];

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
 * Remove the `-- FILE: <name>` blocks for the pending migrations from the
 * fresh-project script.
 *
 * A block is: the `-- ====` rule, the `-- FILE:` line, the `-- ====` rule, the
 * body, and it ends where the NEXT block's `-- ====` rule begins. Only the
 * blocks named in PENDING are dropped; every other line is kept byte-for-byte,
 * so the database this produces is the operator's project as it stands.
 */
function stripPending(setupSql, names) {
  const lines = setupSql.split('\n');
  const keep = new Array(lines.length).fill(true);

  for (const name of names) {
    const fileLine = lines.findIndex((line) => line.trim() === `-- FILE: ${name}`);
    if (fileLine === -1) throw new Error(`-- FILE: ${name} not found in ${SETUP}`);

    let start = fileLine;
    while (start > 0 && lines[start - 1].trim().startsWith('-- ====')) start -= 1;

    let end = fileLine + 1;
    while (end < lines.length) {
      const isRule = lines[end].trim().startsWith('-- ====');
      const nextIsFile = end + 1 < lines.length && lines[end + 1].trim().startsWith('-- FILE:');
      if (isRule && nextIsFile) break;
      end += 1;
    }

    for (let i = start; i < end; i += 1) keep[i] = false;
  }

  return lines.filter((_, i) => keep[i]).join('\n');
}

const statuses = async (db) => {
  const { rows } = await db.query(readFileSync(CHECK, 'utf8'));
  return rows;
};

const db = new PGlite();
let failed = false;
const fail = (message) => {
  failed = true;
  console.error(`❌ ${message}`);
};

try {
  await db.exec(SUPABASE_SHIM);

  // A. the operator's project TODAY: base setup, none of the pending ten.
  const stripped = stripPending(readFileSync(SETUP, 'utf8'), PENDING);
  await db.exec(stripped);
  console.log(`✅ base setup applied with ${PENDING.length} pending blocks removed`);

  // The base script must still be a valid database (it is what their project
  // already is) — if stripping broke a dependency, this is where we hear it.
  const { rows: tables } = await db.query(
    `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'`,
  );
  console.log(`   base schema: ${tables[0].n} tables`);

  // B. Every check must be in the state its own row declares BEFORE the batch.
  // A pending check that already passes proves nothing; a precondition (a
  // migration applied long ago and folded into dashboard_setup.sql) is supposed
  // to pass and says so with `expects = 'OK'`. Comparing each row against its
  // own expectation is what keeps the guard honest without deleting the
  // precondition assertion.
  const before = await statuses(db);
  const pendingBefore = before.filter((row) => row.expects === 'MISSING');
  const wrongBefore = before.filter((row) => row.status !== row.expects);
  if (wrongBefore.length) {
    fail(
      `these checks were not in their expected state before the batch, so they prove nothing: ` +
        wrongBefore.map((r) => `${r.migration} (expected ${r.expects}, got ${r.status})`).join(', '),
    );
  } else {
    console.log(
      `✅ all ${pendingBefore.length} pending checks report MISSING before the batch` +
        (before.length > pendingBefore.length
          ? ` (plus ${before.length - pendingBefore.length} precondition check(s) already OK)`
          : ''),
    );
  }

  // The paste is a COPY of the migration files, so it can silently drift when
  // one of them is edited later. Every file must appear in it verbatim.
  const batchSql = readFileSync(BATCH, 'utf8');
  const drifted = PENDING.filter(
    (name) => !batchSql.includes(readFileSync(`supabase/migrations/${name}`, 'utf8').trim()),
  );
  if (drifted.length) {
    fail(`RUN_PENDING_MIGRATIONS.sql is out of date for: ${drifted.join(', ')}`);
  } else {
    console.log(`✅ the paste contains all ${PENDING.length} migration files verbatim`);
  }

  // C. run the batch, twice.
  await db.exec(batchSql);
  console.log('✅ RUN_PENDING_MIGRATIONS.sql applied');
  await db.exec(batchSql);
  console.log('✅ applied a second time — idempotent');

  // D. every check must be green now.
  const after = await statuses(db);
  const missing = after.filter((row) => row.status !== 'OK');
  if (missing.length) {
    fail(`still missing after the batch: ${missing.map((r) => r.migration).join(', ')}`);
  } else {
    console.log(`✅ all ${after.length} checks report OK after the batch`);
  }

  // Extra: the objects the app actually talks to must exist by name.
  const { rows: spot } = await db.query(`
    SELECT
      to_regclass('public.storage_objects') IS NOT NULL AS storage_objects,
      to_regclass('public.entitlements') IS NOT NULL AS entitlements,
      to_regclass('public.questions_safe') IS NOT NULL AS questions_safe,
      to_regclass('public.teacher_attendance') IS NOT NULL AS teacher_attendance
  `);
  if (!Object.values(spot[0]).every(Boolean)) {
    fail(`expected tables are missing: ${JSON.stringify(spot[0])}`);
  } else {
    console.log('✅ storage_objects, entitlements, questions_safe, teacher_attendance exist');
  }
} catch (err) {
  fail((err && err.message) || String(err));
} finally {
  await db.close();
}

if (failed) {
  console.error('\nBROKEN: the pending batch does not apply (or does not re-apply) cleanly.');
  process.exit(1);
}
console.log('\nCLEAN: one paste applies, re-applies, and flips every check to OK.');
