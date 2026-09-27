#!/usr/bin/env node
/**
 * check-parent-link-guard.mjs — parent↔child linking ke security rules ko
 * ASLI Postgres engine (PGlite, in-memory) par jaanchta hai. Production ko
 * chhoota tak nahi.
 *
 * Kyun: `profiles.linked_child_ids` hi woh gate hai jiske bharose parent apne
 * bachche ke `test_attempts` aur `student_syllabus_records` padh pata hai
 * (policies `attempt_select_parent` / `syllabus_select_parent`). Client ko
 * apni profile row par UPDATE ka haq hai, aur app pehle yeh column har profile
 * save me bhejti thi — yaani browser console se koi bhi "parent" kisi bhi
 * student ki SC-ID daal kar uska poora scorecard padh sakta tha.
 *
 * Yahan woh hamla literally chalaya jata hai, migration 039 ke baad:
 *
 *   1. parent apni row me kisi ka linked_child_ids nahi likh sakta
 *   2. is wajah se doosre student ke attempts/syllabus dikhte bhi nahi
 *   3. client sent_/incoming_child_requests ko overwrite nahi kar sakta
 *      (ghost request / accept ke baad link ka chup-chaap mit jana)
 *   4. naya profile INSERT bhi khud ko link nahi de sakta (delete+reinsert)
 *   5. service_role (parent-link API) sab kuch pehle jaisa kar sakta hai
 *   6. normal profile edit (naam / target exam) bilkul nahi tuta
 *   7. client ka WRITABLE_COLUMNS in teeno columns ko bhejta hi nahi
 *
 * Exit code: 0 = sab pass, 1 = koi rule toota.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const repo = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(`${repo}/${f}`, 'utf8');

const PARENT = '55555555-5555-4555-8555-555555555555';
const STUDENT = '66666666-6666-4666-8666-666666666666';
const STRANGER = '77777777-7777-4777-8777-777777777777';

/** Hosted Supabase ka minimal slice — check-sql-applies.mjs jaisa hi. */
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

const db = new PGlite();
await db.exec(SUPABASE_SHIM);
// Hosted Supabase me default privileges tables BANNE SE PEHLE set hote hain,
// isliye har CREATE TABLE ko GRANT ALL milta hai aur baad me aane wala REVOKE
// (004 questions, 038 store, 042 profiles) asli me tik jata hai. Wahi order
// yahan bhi -- warna column-level protections jhooth bolti dikhti hain.
await db.exec(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
await db.exec(read('supabase/dashboard_setup.sql'));

await db.exec(`
INSERT INTO auth.users (id, email) VALUES
  ('${PARENT}', 'parent@example.com'),
  ('${STUDENT}', 'student@example.com'),
  ('${STRANGER}', 'stranger@example.com');
INSERT INTO public.profiles (id, name, email, role, school_connect_id) VALUES
  ('${PARENT}',   'Parent',   'parent@example.com',   'parent',  'SC-PAR-1001'),
  ('${STUDENT}',  'Student',  'student@example.com',  'student', 'SC-STU-2002'),
  ('${STRANGER}', 'Stranger', 'stranger@example.com', 'student', 'SC-STU-3003');
INSERT INTO public.tests (id, title) VALUES ('test_1', 'Mock 1');
INSERT INTO public.test_attempts (id, test_id, user_id, user_name, user_school_connect_id, test_title, score)
  VALUES ('att_1', 'test_1', '${STUDENT}', 'Student', 'SC-STU-2002', 'Mock 1', 240);
`);

const as = (uid, role = 'authenticated') =>
  db.exec(`RESET ROLE; SET ROLE ${role};
    SET request.jwt.claim.sub = '${uid}';
    SET request.jwt.claim.role = '${role}';`);
const asService = () =>
  db.exec(`RESET ROLE; SET request.jwt.claim.sub = ''; SET request.jwt.claim.role = 'service_role';`);

let failures = 0;
const pass = (msg) => console.log(`  PASS  ${msg}`);
const fail = (msg, detail) => { failures += 1; console.error(`  FAIL  ${msg}\n        ${detail}`); };

/** Query chalao; { ok, rows, message } lautao aur error ke baad transaction saaf karo. */
async function attempt(sql) {
  try {
    const out = await db.query(sql);
    return { ok: true, rows: out.rows };
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    return { ok: false, message: String(error.message || error) };
  }
}
async function mustFail(label, sql, needle) {
  const out = await attempt(sql);
  if (out.ok) fail(label, 'the write was ACCEPTED');
  else if (needle && !out.message.includes(needle)) fail(label, `blocked, but by: ${out.message}`);
  else pass(label);
}
async function mustPass(label, sql) {
  const out = await attempt(sql);
  if (out.ok) pass(label);
  else fail(label, out.message);
}

console.log('\nprofiles table guard (039 parent links + 042 directory) — real engine\n');

// 1. The escalation itself.
await as(PARENT);
await mustFail(
  'parent cannot grant himself a child by writing linked_child_ids',
  `UPDATE public.profiles SET linked_child_ids = '{SC-STU-2002}' WHERE id = '${PARENT}'`,
  'Use parent link API'
);

// 2. ...so the child's rows stay invisible.
const leaked = await attempt(`SELECT id FROM public.test_attempts WHERE user_id = '${STUDENT}'`);
if (leaked.ok && leaked.rows.length === 0) pass("child's attempts stay invisible to an unlinked parent");
else fail("child's attempts stay invisible to an unlinked parent", JSON.stringify(leaked));

// 3. Request queues cannot be rewritten (ghost requests / silently undone links).
await mustFail(
  'parent cannot overwrite sent_child_requests',
  `UPDATE public.profiles SET sent_child_requests = '[{"id":"forged","childId":"SC-STU-2002"}]'::jsonb WHERE id = '${PARENT}'`,
  'Use parent link API'
);
// A real pending request, filed by the API...
await asService();
await mustPass(
  'API can file a pending request on the student row',
  `UPDATE public.profiles
      SET incoming_child_requests = '[{"id":"req_real","parentId":"${PARENT}","status":"pending"}]'::jsonb
    WHERE id = '${STUDENT}'`
);
// ...cannot be wiped by the student's own (stale) profile save.
await as(STUDENT);
await mustFail(
  'student cannot clear incoming_child_requests behind the API',
  `UPDATE public.profiles SET incoming_child_requests = '[]'::jsonb WHERE id = '${STUDENT}'`,
  'Use parent link API'
);

// 4. delete + reinsert must not smuggle the same grant in.
await as(STRANGER);
await mustFail(
  'a fresh profile INSERT cannot arrive pre-linked',
  `INSERT INTO public.profiles (id, name, role, linked_child_ids)
     VALUES ('88888888-8888-4888-8888-888888888888', 'New', 'parent', '{SC-STU-2002}')`,
  'Use parent link API'
);

// 5. The API (service role) still works — both sides of a real link.
await asService();
await mustPass(
  'service_role (parent-link API) still links both sides',
  `UPDATE public.profiles
      SET linked_child_ids = '{SC-STU-2002}',
          sent_child_requests = '[{"id":"req_real","childId":"SC-STU-2002","status":"accepted"}]'::jsonb
    WHERE id = '${PARENT}'`
);
await as(PARENT);
const visible = await attempt(`SELECT id FROM public.test_attempts WHERE user_id = '${STUDENT}'`);
if (visible.ok && visible.rows.length === 1) pass('a properly linked parent does see the child attempt');
else fail('a properly linked parent does see the child attempt', JSON.stringify(visible));

// 6. Everyday profile editing is untouched (this is what broke for the
//    institution columns before the client stopped sending them).
await mustPass(
  'normal profile edit (name / target exam) still saves',
  `UPDATE public.profiles SET name = 'Parent Renamed', target_exam = 'NEET' WHERE id = '${PARENT}'`
);
await mustPass(
  'resending the SAME child-link values is a no-op, not an error',
  `UPDATE public.profiles SET name = 'Parent Again', linked_child_ids = '{SC-STU-2002}' WHERE id = '${PARENT}'`
);

// 6b. The student directory is for signed-in users only (042).
//     `profile_select_dir` used to include `anon`, and the anon key ships in
//     the browser bundle — so a plain GET could download every child's name,
//     class, school and School-Connect ID (the code that parent-link, friend
//     requests and institute invites are addressed to), plus which parent is
//     linked to which child.
await db.exec(`RESET ROLE; SET ROLE anon; SET request.jwt.claim.sub = ''; SET request.jwt.claim.role = 'anon';`);
await mustFail(
  'a signed-out visitor cannot read the profile directory',
  `SELECT name, school_connect_id, standard_class FROM public.profiles LIMIT 1`,
  'permission denied'
);
await mustFail(
  'a signed-out visitor cannot even count profiles',
  `SELECT count(*) FROM public.profiles`,
  'permission denied'
);

// ...but a signed-in user still gets the directory columns (classmate search).
await as(PARENT);
const dir = await attempt(
  `SELECT name, school_connect_id, standard_class FROM public.profiles WHERE id = '${STUDENT}'`
);
if (dir.ok && dir.rows.length === 1) pass('a signed-in user still sees the directory columns');
else fail('a signed-in user still sees the directory columns', JSON.stringify(dir));

// ...and private columns stay out of reach for everyone but the owner's own
// `get_my_profile()` path.
await mustFail(
  'email / phone are not readable across rows',
  `SELECT email, phone FROM public.profiles WHERE id = '${STUDENT}'`,
  'permission denied'
);
await asService();

// 7. The client must not even try: those columns are out of WRITABLE_COLUMNS.
const ds = read('src/services/dataService.ts')
  .split('\n').map((l) => l.replace(/\/\/.*/, '')).join('\n');
const block = ds.slice(ds.indexOf('  currentUser: ['), ds.indexOf('],', ds.indexOf('  currentUser: [')));
const forbidden = ['linkedChildIds', 'sentChildRequests', 'incomingChildRequests',
  'sentInstitutionRequest', 'incomingInstitutionInvites'];
const sent = forbidden.filter((f) => block.includes(`'${f}'`));
if (sent.length === 0) pass('client profile writes carry no API-owned column');
else fail('client profile writes carry no API-owned column', `still sent: ${sent.join(', ')}`);

await db.close();

assert.ok(true);
if (failures) {
  console.error(`\n${failures} check(s) failed.\n`);
  process.exit(1);
}
console.log('\nAll profiles-table guard checks passed (parent links + directory exposure).\n');
