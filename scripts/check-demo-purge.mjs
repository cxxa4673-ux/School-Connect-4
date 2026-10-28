#!/usr/bin/env node
/**
 * check-demo-purge.mjs — proves `supabase/DELETE_DEMO_DATA.sql` really works.
 *
 * THE STAKES
 * ----------
 * That file is meant to be pasted into the PRODUCTION Supabase SQL editor by a
 * human. A typo there is not a failed test — it is either a crash in the middle
 * of a cleanup or, far worse, a delete that reaches a real account. So this
 * script does not read the file as text; it runs it, twice, on a real PostgreSQL
 * engine (PGlite) that has been loaded with:
 *
 *   • the full schema (dashboard_setup.sql),
 *   • the demo migration,
 *   • a realistic mix of rows — demo rows written the way the old seeder wrote
 *     them, plus REAL rows (an SC-id student, an institution, its coursework,
 *     its audit trail) that must survive untouched.
 *
 * WHAT MUST HOLD
 *   1. every demo row is gone,
 *   2. every real row is still there,
 *   3. a second run deletes nothing and still succeeds (re-runnable),
 *   4. it also works on a project WITHOUT the demo migration (to_regclass guards).
 *
 *   node scripts/check-demo-purge.mjs
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const SETUP = path.join('supabase', 'dashboard_setup.sql');
const DEMO_MIGRATION = path.join('supabase', 'migrations', '20261023120000_demo_school.sql');
const PURGE = path.join('supabase', 'DELETE_DEMO_DATA.sql');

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

let problems = 0;
const fail = (msg) => {
  problems += 1;
  console.log(`\n❌ ${msg}`);
};
const ok = (msg) => console.log(`✅ ${msg}`);

/** Write demo rows the way the old seeder did (ids `demo_<hex>_…`). */
const DEMO_ROWS = `
INSERT INTO profiles (id, name, email, role, account_type, school_connect_id)
VALUES ('demo_abc123_staff_priya', 'Shalini Verma', 'demo.principal@demo.schoolconnect.in', 'teacher', 'institution', 'SC-TCH-1111'),
       ('demo_abc123_stu_11a_1', 'Sahil Shah', 'demo.stu@demo.schoolconnect.in', 'student', 'institution', 'SC-STU-1234');

INSERT INTO institution_profile (id, name, school_connect_id, demo_owner)
VALUES ('demo_abc123_school', 'Sunrise Public School (Demo)', 'DEMO-ABC123', 'real-owner-uid');

INSERT INTO teacher_attendance (id, teacher_id, student_id, batch_id, class_date, status)
VALUES ('demo_abc123_att_1', 'SC-TCH-1234', 'SC-STU-1234', 'demo_abc123_b_11a', CURRENT_DATE, 'present');

INSERT INTO teacher_assignments (id, teacher_id, batch_id, title, subject, created_at)
VALUES ('demo_abc123_asg_1', 'SC-TCH-1234', 'demo_abc123_b_11a', 'Rotational motion', 'Physics', now());

INSERT INTO teacher_assignment_marks (id, assignment_id, student_id, status, marks)
VALUES ('demo_abc123_mark_1', 'demo_abc123_asg_1', 'SC-STU-1234', 'graded', 8);

INSERT INTO teacher_assignment_submissions (id, assignment_id, student_id, submitted_at)
VALUES ('demo_abc123_sub_1', 'demo_abc123_asg_1', 'SC-STU-1234', now());

INSERT INTO tests (id, title, subject, institution_id)
VALUES ('demo_abc123_test_1', 'Demo paper', 'Physics', 'DEMO-ABC123');

-- Round 4 (2026-10-28): test_attempts_user_id_fkey is now VALIDATED, so
-- user_id must be a real profiles.id; the old seeder put the SC code there.
-- Keep the SC code in user_school_connect_id, which is what the app does.
INSERT INTO test_attempts (id, test_id, test_title, user_id, user_name, user_school_connect_id)
VALUES ('demo_abc123_attempt_1', 'demo_abc123_test_1', 'Demo paper', 'demo_abc123_stu_11a_1', 'Sahil Shah', 'SC-STU-1234');

INSERT INTO chat_channels (id, type, title, teacher_id)
VALUES ('demo_abc123_ch_1', 'doubt', 'Doubt · Rotational motion', 'SC-TCH-1234');

INSERT INTO chat_messages (id, channel_id, sender_id, sender_name, sender_role, text)
VALUES ('demo_abc123_msg_1', 'demo_abc123_ch_1', 'SC-STU-1234', 'Sahil Shah', 'student', 'Sir, why is torque r × F?');

INSERT INTO institution_timetable_slots (id, institution_id, batch_id, day_of_week, period_no, subject, teacher_id)
VALUES ('demo_abc123_slot_1', 'DEMO-ABC123', 'demo_abc123_b_11a', 1, 1, 'Physics', 'SC-TCH-1234');

INSERT INTO audit_logs (id, actor_id, actor_role, action, target_table, target_id, demo_owner)
VALUES ('demo_abc123_audit_1', 'demo_abc123_staff_priya', 'student', 'demo.loaded', 'institution_profile', 'demo_abc123_school', 'real-owner-uid'),
       ('audit_real_demo_tagged', 'real-owner-uid', 'institution_admin', 'demo.removed', 'institution_profile', 'demo_abc123_school', 'real-owner-uid');

INSERT INTO demo_datasets (id, owner_id, institution_id, school_name)
VALUES ('demo_abc123_dataset', 'real-owner-uid', 'DEMO-ABC123', 'Sunrise Public School (Demo)');
`;

/** Rows a REAL school owns — these must still be there afterwards. */
const REAL_ROWS = `
INSERT INTO profiles (id, name, email, role, account_type, school_connect_id)
VALUES ('8f14e45f-ce12-4b3e-9a11-0f6c1e2d3a44', 'Riya Verma', 'riya@gmail.com', 'student', 'independent', 'SC-STU-90011223'),
       ('d3f0c1ab-1111-4c2e-9a11-0f6c1e2d3a44', 'Arun Prakash', 'arun@school.edu', 'teacher', 'institution', 'SC-TCH-90011224');

INSERT INTO institution_profile (id, name, school_connect_id)
VALUES ('inst_real_1', 'Delhi Public School', 'SC-INS-90011225');

INSERT INTO tests (id, title, subject, institution_id)
VALUES ('test_real_1', 'Unit test 3', 'Physics', 'inst_real_1');

INSERT INTO test_attempts (id, test_id, test_title, user_id, user_name)
VALUES ('attempt_real_1', 'test_real_1', 'Unit test 3', '8f14e45f-ce12-4b3e-9a11-0f6c1e2d3a44', 'Riya Verma');

INSERT INTO chat_channels (id, type, title, teacher_id)
VALUES ('ch_real_1', 'doubt', 'Real doubt', 'SC-TCH-90011224');

INSERT INTO chat_messages (id, channel_id, sender_id, sender_name, sender_role, text)
VALUES ('msg_real_1', 'ch_real_1', '8f14e45f-ce12-4b3e-9a11-0f6c1e2d3a44', 'Riya Verma', 'student', 'Real question');

INSERT INTO teacher_assignments (id, teacher_id, batch_id, title, subject, created_at)
VALUES ('asg_real_1', 'SC-TCH-90011224', 'b_real_11a', 'Real homework', 'Physics', now());

INSERT INTO teacher_assignment_marks (id, assignment_id, student_id, status, marks)
VALUES ('mark_real_1', 'asg_real_1', 'SC-STU-90011223', 'graded', 9);

INSERT INTO teacher_assignment_submissions (id, assignment_id, student_id, submitted_at)
VALUES ('sub_real_1', 'asg_real_1', 'SC-STU-90011223', now());

INSERT INTO teacher_attendance (id, teacher_id, student_id, batch_id, class_date, status)
VALUES ('att_real_1', 'SC-TCH-90011224', 'SC-STU-90011223', 'b_real_11a', CURRENT_DATE, 'present');

INSERT INTO institution_timetable_slots (id, institution_id, batch_id, day_of_week, period_no, subject, teacher_id)
VALUES ('slot_real_1', 'inst_real_1', 'b_real_11a', 1, 1, 'Physics', 'SC-TCH-90011224');

INSERT INTO audit_logs (id, actor_id, actor_role, action, target_table, target_id)
VALUES ('audit_real_1', 'd3f0c1ab-1111-4c2e-9a11-0f6c1e2d3a44', 'teacher', 'marks.graded', 'teacher_assignment_marks', 'mark_real_1');
`;

const TABLES = [
  ['chat_messages', 'demo_abc123_msg_1', 'msg_real_1'],
  ['chat_channels', 'demo_abc123_ch_1', 'ch_real_1'],
  ['test_attempts', 'demo_abc123_attempt_1', 'attempt_real_1'],
  ['tests', 'demo_abc123_test_1', 'test_real_1'],
  ['teacher_assignment_marks', 'demo_abc123_mark_1', 'mark_real_1'],
  ['teacher_assignment_submissions', 'demo_abc123_sub_1', 'sub_real_1'],
  ['teacher_assignments', 'demo_abc123_asg_1', 'asg_real_1'],
  ['teacher_attendance', 'demo_abc123_att_1', 'att_real_1'],
  ['institution_timetable_slots', 'demo_abc123_slot_1', 'slot_real_1'],
  ['institution_profile', 'demo_abc123_school', 'inst_real_1'],
  ['profiles', 'demo_abc123_stu_11a_1', '8f14e45f-ce12-4b3e-9a11-0f6c1e2d3a44'],
  ['audit_logs', 'demo_abc123_audit_1', 'audit_real_1'],
];

async function countRows(db, table, id) {
  const res = await db.query(`SELECT count(*)::int AS n FROM public.${table} WHERE id = $1`, [id]);
  return res.rows[0].n;
}

async function countDemoPrefix(db, table) {
  const res = await db.query(
    `SELECT count(*)::int AS n FROM public.${table} WHERE starts_with(id::text, 'demo_')`
  );
  return res.rows[0].n;
}

const fresh = async ({ withDemoMigration }) => {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  await db.exec(readFileSync(SETUP, 'utf8'));
  if (withDemoMigration) await db.exec(readFileSync(DEMO_MIGRATION, 'utf8'));
  return db;
};

console.log('\nDemo purge check — real PostgreSQL engine (PGlite)\n' + '-'.repeat(68));

const purgeSql = readFileSync(PURGE, 'utf8');

// ---------------------------------------------------------------------------
// A. A project that HAD the demo: rows go, real rows stay, twice is fine.
// ---------------------------------------------------------------------------
{
  const db = await fresh({ withDemoMigration: true });
  try {
    await db.exec(DEMO_ROWS);
    await db.exec(REAL_ROWS);
  } catch (err) {
    console.log(`\n❌ the fixture could not be written: ${err.message}`);
    process.exit(1);
  }

  await db.exec(purgeSql);
  for (const [table, demoId, realId] of TABLES) {
    const demoLeft = await countRows(db, table, demoId);
    const realLeft = await countRows(db, table, realId);
    if (demoLeft !== 0) fail(`${table}: demo row ${demoId} survived`);
    if (realLeft !== 1) fail(`${table}: REAL row ${realId} was deleted`);
  }
  const prefixLeft = [];
  for (const [table] of TABLES) {
    const n = await countDemoPrefix(db, table);
    if (n > 0) prefixLeft.push(`${table}=${n}`);
  }
  if (prefixLeft.length) fail(`demo_ rows remain in: ${prefixLeft.join(', ')}`);
  const ledger = await db.query('SELECT count(*)::int AS n FROM public.demo_datasets');
  if (ledger.rows[0].n !== 0) fail('demo_datasets still has rows');
  const tagged = await db.query('SELECT count(*)::int AS n FROM public.audit_logs WHERE demo_owner IS NOT NULL');
  if (tagged.rows[0].n !== 0) fail('audit_logs still has rows tagged with a demo_owner');
  if (!problems) ok('every demo row deleted, every real row kept');

  // Re-runnable: a second paste must not throw, and must delete nothing.
  try {
    await db.exec(purgeSql);
    ok('the script runs a second time without error');
  } catch (err) {
    fail(`second run threw: ${err.message}`);
  }
  for (const [table, , realId] of TABLES) {
    if ((await countRows(db, table, realId)) !== 1) fail(`${table}: real row lost on the second run`);
  }
}

// ---------------------------------------------------------------------------
// B. A project that NEVER had the demo migration (older / partially set up).
//    Every table and column guard has to hold, or this throws.
// ---------------------------------------------------------------------------
{
  const db = await fresh({ withDemoMigration: false });
  try {
    await db.exec(REAL_ROWS);
  } catch (err) {
    console.log(`\n❌ the fixture could not be written: ${err.message}`);
    process.exit(1);
  }
  try {
    await db.exec(purgeSql);
    ok('a project without the demo migration still runs cleanly');
  } catch (err) {
    fail(`no-migration project threw: ${err.message}`);
  }
  for (const [table, , realId] of TABLES) {
    if ((await countRows(db, table, realId)) !== 1) fail(`${table}: real row lost on a project with no demo tables`);
  }
}

console.log('\n' + '-'.repeat(68));
if (problems) {
  console.log(`FAILED: ${problems} problem(s)\n`);
  process.exit(1);
}
console.log('CLEAN: the purge deletes every demo row, keeps every real row, and re-runs safely.\n');
