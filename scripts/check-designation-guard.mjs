#!/usr/bin/env node
/**
 * check-designation-guard.mjs — the institute designation ke security rules ko
 * ASLI Postgres engine (PGlite, in-memory) par jaanchta hai. Production ko
 * chhoota tak nahi.
 *
 * Kyun: ek designation PERMISSIONS deta hai — campus console (C1–C6) aur
 * teaching desk (T1–T5), faculty roster (C4) aur public listing (C5) samet.
 * `profiles` ka UPDATE policy permissive hai (`USING (true)`), aur client ka
 * write-through har profile save me POORI row bhejta hai. Isliye bina lock ke
 * ek coordinator browser console se apni row par
 * `institute_designation = 'owner'` likh kar poora campus le sakta tha.
 *
 * Yahan woh hamla literally chalaya jata hai (migration
 * 20261015090000_institute_designation.sql ke baad):
 *
 *   1. client apni designation badal nahi sakta (trigger revert karta hai)
 *   2. client kisi aur ki designation bhi nahi badal sakta
 *   3. service_role (server route) badal sakta hai
 *   4. ek stale client write server ke set kiye designation ko undo nahi karti
 *   5. trigger JWT claim par chalta hai, database role par nahi
 *   6. DB owner (operator / SQL editor) bhi badal sakta hai
 *   7. sign-up ka INSERT designation le sakta hai (trigger UPDATE-only hai)
 *   8. ek jhuka hua designation CHECK constraint se reject hota hai
 *   9. normal profile edit (naam / target exam) bilkul nahi tuta
 *  10. role gate (018) abhi bhi hai — client institution_admin nahi bana sakta
 *
 * Exit code: 0 = sab pass, 1 = koi rule toota.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const repo = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(`${repo}/${f}`, 'utf8');

const OWNER = '55555555-5555-4555-8555-555555555555';
const COORD = '66666666-6666-4666-8666-666666666666';
const STUDENT = '77777777-7777-4777-8777-777777777777';
const NEW_TEACHER = '88888888-8888-4888-8888-888888888888';
const NEW_OWNER = '99999999-9999-4999-8999-999999999999';
const FAKE_OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/** Hosted Supabase ka minimal slice — check-parent-link-guard.mjs jaisa hi. */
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
  id uuid PRIMARY KEY, bucket_id text, name text,
  owner uuid, created_at timestamptz DEFAULT now(), metadata jsonb
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE PUBLICATION supabase_realtime;
GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
`;

const db = new PGlite();
await db.exec(SUPABASE_SHIM);
await db.exec(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
await db.exec(read('supabase/dashboard_setup.sql'));
// Hosted Supabase par `service_role` RLS bypass karta hai aur public schema ke
// tables par poora haq rakhta hai (wahi key hamare server routes use karti
// hai). PGlite me role plain banta hai — wahi shape yahan banaya jata hai,
// warna "server likh nahi sakta" ka nakaal proof hi nahi hota.
await db.exec(`
  ALTER ROLE service_role BYPASSRLS;
  GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
  GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
`);

/** Ek browser session: `role` claim PostgREST ke tarike se. */
const as = (uid, role = 'authenticated') =>
  db.exec(`RESET ROLE; SET ROLE ${role};
    SET request.jwt.claim.sub = '${uid}';
    SET request.jwt.claim.role = '${role}';
    SET request.jwt.claims = '{"role":"${role}","sub":"${uid}"}';`);
/** Server route: service-role key (PostgREST ne role set kiya hota hai). */
const asService = (claim = 'service_role') =>
  db.exec(`RESET ROLE; SET ROLE service_role;
    SET request.jwt.claim.sub = '';
    SET request.jwt.claim.role = '${claim}';
    SET request.jwt.claims = '{"role":"${claim}"}';`);
/** DB owner (operator / SQL editor). */
const asOwner = () => db.exec(`RESET ROLE;`);

let failures = 0;
const pass = (msg) => console.log(`  PASS  ${msg}`);
const fail = (msg, detail) => { failures += 1; console.error(`  FAIL  ${msg}\n        ${detail}`); };

async function attempt(sql) {
  try {
    const out = await db.query(sql);
    return { ok: true, rows: out.rows, affected: out.affectedRows };
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    return { ok: false, message: String(error.message || error) };
  }
}
async function mustPass(label, sql) {
  const out = await attempt(sql);
  if (out.ok) pass(label);
  else fail(label, out.message);
}
async function mustFail(label, sql, needle) {
  const out = await attempt(sql);
  if (out.ok) fail(label, 'the write was ACCEPTED');
  else if (needle && !out.message.includes(needle)) fail(label, `blocked, but by: ${out.message}`);
  else pass(label);
}
/** The column is not in the client read grant, so the truth is read as the DB. */
async function designationOf(id) {
  await asOwner();
  const out = await attempt(`SELECT institute_designation FROM public.profiles WHERE id = '${id}'`);
  return out.ok ? (out.rows[0]?.institute_designation ?? null) : undefined;
}

console.log('\nprofiles.institute_designation guard — real engine\n');

// 0. The seed itself runs as the server (the founder route / the operator).
//    The role gate (018) only lets a service-role session mint an
//    institution_admin row, exactly like production.
await asOwner();
await db.exec(`
  INSERT INTO auth.users (id, email) VALUES
    ('${OWNER}',   'owner@example.com'),
    ('${COORD}',   'coord@example.com'),
    ('${STUDENT}', 'student@example.com');
`);
await asService();
await db.exec(`
  INSERT INTO public.profiles (id, name, email, role, school_connect_id, institute_designation) VALUES
    ('${OWNER}',   'Owner',   'owner@example.com',   'institution_admin', 'SC-INS-1001', 'teacher'),
    ('${COORD}',   'Coord',   'coord@example.com',   'institution_admin', 'SC-INS-2002', 'coordinator'),
    ('${STUDENT}', 'Student', 'student@example.com', 'student',           'SC-STU-3003', NULL);
`);

// 1. The escalation itself: a coordinator writes itself the owner designation.
await as(COORD);
await mustPass(
  'the client may still send the column (the write lands, then is reverted)',
  `UPDATE public.profiles SET institute_designation = 'owner' WHERE id = '${COORD}'`
);
const afterEscalation = await designationOf(COORD);
if (afterEscalation === 'coordinator') pass("the client's own designation was NOT escalated");
else fail("the client's own designation was NOT escalated", `now: ${afterEscalation}`);

// 2. Somebody else's designation.
await as(COORD);
await mustPass(
  "the client may send somebody else's designation (reverted)",
  `UPDATE public.profiles SET institute_designation = 'owner' WHERE id = '${OWNER}'`
);
const otherRow = await designationOf(OWNER);
if (otherRow === 'teacher') pass("another account's designation was NOT changed");
else fail("another account's designation was NOT changed", `now: ${otherRow}`);

// 3. The server route (service role) — the ONLY writer.
await asService();
await mustPass(
  'service_role (the designation route) can set a designation',
  `UPDATE public.profiles SET institute_designation = 'owner' WHERE id = '${OWNER}'`
);
const set = await designationOf(OWNER);
if (set === 'owner') pass('the server route really wrote the designation');
else fail('the server route really wrote the designation', `now: ${set}`);

// 4. A stale client write must not undo what the server just did.
await as(COORD);
await mustPass(
  'a stale client write is accepted (and reverted)',
  `UPDATE public.profiles SET institute_designation = 'teacher' WHERE id = '${OWNER}'`
);
const afterStale = await designationOf(OWNER);
if (afterStale === 'owner') pass('the stale client write did NOT undo the server decision');
else fail('the stale client write did NOT undo the server decision', `now: ${afterStale}`);

// 5. The lock follows the JWT CLAIM, not the database role: a session that
//    claims to be a client is reverted even if it sits on the service role.
await asService('authenticated');
await mustPass(
  'a session whose JWT claim says "client" is reverted (the claim decides)',
  `UPDATE public.profiles SET institute_designation = 'coordinator' WHERE id = '${OWNER}'`
);
const afterClaim = await designationOf(OWNER);
if (afterClaim === 'owner') pass('the client-claim write did NOT change the designation');
else fail('the client-claim write did NOT change the designation', `now: ${afterClaim}`);

// 6. The DB owner (operator / SQL editor) may still fix a row by hand.
await asOwner();
await mustPass(
  'the DB owner (operator) can change a designation by hand',
  `UPDATE public.profiles SET institute_designation = 'director' WHERE id = '${OWNER}'`
);
const afterOwner = await designationOf(OWNER);
if (afterOwner === 'director') pass('the operator change landed');
else fail('the operator change landed', `now: ${afterOwner}`);
// ...and the client still cannot undo it.
await as(COORD);
await mustPass(
  'a client cannot undo the operator change either',
  `UPDATE public.profiles SET institute_designation = 'owner' WHERE id = '${OWNER}'`
);
const afterClient = await designationOf(OWNER);
if (afterClient === 'director') pass("the operator's designation survived the client");
else fail("the operator's designation survived the client", `now: ${afterClient}`);

// 7. The sign-up INSERT is NOT locked (the trigger is UPDATE-only) — the
//    sign-up path chooses the designation once.
await as(NEW_TEACHER);
await mustPass(
  'a client sign-up INSERT (own row) still works',
  `INSERT INTO public.profiles (id, name, role, school_connect_id)
     VALUES ('${NEW_TEACHER}', 'New Teacher', 'teacher', 'SC-TCH-4444')`
);

// 7b. The operator path: a service-role INSERT may carry the designation.
await asService();
await mustPass(
  'the server may create an institute owner row with a designation',
  `INSERT INTO public.profiles (id, name, role, school_connect_id, institute_designation)
     VALUES ('${NEW_OWNER}', 'New Owner', 'institution_admin', 'SC-INS-5555', 'owner')`
);
const insertedOwner = await designationOf(NEW_OWNER);
if (insertedOwner === 'owner') pass('the new owner row kept its designation');
else fail('the new owner row kept its designation', `now: ${insertedOwner}`);

// 8. The CHECK constraint still refuses a value that is not a designation.
await asOwner();
await mustFail(
  'a designation outside the six keys is refused by the database',
  `UPDATE public.profiles SET institute_designation = 'supreme-leader' WHERE id = '${OWNER}'`,
  'institute_designation'
);

// 9. Everyday profile editing is untouched.
await as(OWNER);
await mustPass(
  'normal profile edit (name / target exam) still saves',
  `UPDATE public.profiles SET name = 'Owner Renamed', target_exam = 'JEE Main' WHERE id = '${OWNER}'`
);
await mustPass(
  'resending the SAME designation is a no-op, not an error',
  `UPDATE public.profiles SET name = 'Owner Again', institute_designation = 'director' WHERE id = '${OWNER}'`
);

// 10. The role gate (018) is still there: a browser cannot mint an
//     institution_admin profile for itself.
await as(STUDENT);
await mustFail(
  'a client still cannot mint an institution_admin profile',
  `INSERT INTO public.profiles (id, name, role, school_connect_id, institute_designation)
     VALUES ('${FAKE_OWNER}', 'Fake Owner', 'institution_admin', 'SC-INS-6666', 'owner')`,
  'institution_admin is assigned by an operator'
);

console.log('');
if (failures) {
  console.error(`FAILED — ${failures} rule(s) broken.\n`);
  process.exit(1);
}
console.log('CLEAN: the designation can only be changed by the server route.\n');
