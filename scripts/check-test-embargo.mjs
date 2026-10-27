#!/usr/bin/env node
/**
 * check-test-embargo.mjs — scheduled paper ka embargo ASLI Postgres (PGlite,
 * in-memory) par jaanchta hai. Production ko chhoota tak nahi.
 *
 * Kyun: `tests.scheduled_at` pehle sirf dikhane ke liye tha. Test row bante hi
 * poori institution ko dikh jata tha AUR uske andar `tests.questions` (paper me
 * kaun se sawaal chune gaye) bhi aata tha — yaani itwar ka paper shukrawar ko
 * `GET /rest/v1/tests?select=questions` se padha ja sakta tha. Migration 043 ne
 * column ka SELECT chheen liya, `tests_readable` view banaya aur paper ko
 * `test_paper()` RPC ke peeche daal diya.
 *
 * Yahan wahi cheezein chalayi jati hain:
 *   1. student paper column ko seedha nahi padh sakta (na `select *`)
 *   2. list (tests_readable) pehle jaisi dikhti hai — title, schedule, marks
 *   3. RPC scheduled paper ko time se pehle mana karta hai (paper_locked_until)
 *   4. time beet jane par wahi RPC paper de deta hai
 *   5. bina schedule wala paper hamesha khula hai
 *   6. doosri institution ka student kisi bhi haal me nahi padh sakta
 *   7. author/teacher/institution_admin preview kar sakte hain
 *   8. service_role (server scoring) par koi rok nahi
 *   9. teacher apna paper likh/badal sakta hai (INSERT + UPDATE), aur UPSERT
 *      nahi chalta — isliye client `UPSERT_BLOCKED_TABLES` me `tests` hona
 *      chahiye (yeh bhi yahin check hota hai)
 *  10. anon sirf metadata dekhta hai; paper RPC signed-in ya server-only hai
 *      (public test start ke liye server pehle scope/time check karta hai)
 *
 * Exit code: 0 = sab pass, 1 = koi rule toota.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const repo = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(`${repo}/${f}`, 'utf8');

const TEACHER = '22222222-2222-4222-8222-222222222222';
const STUDENT = '33333333-3333-4333-8333-333333333333';
const OUTSIDER = '44444444-4444-4444-8444-444444444444';

const SUPABASE_SHIM = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
-- Supabase's service key bypasses RLS entirely; without this the harness returns
-- ZERO rows for a service-role read and looks like a policy bug.
ALTER ROLE service_role BYPASSRLS;
CREATE ROLE supabase_admin;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE SCHEMA extensions;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text, raw_user_meta_data jsonb DEFAULT '{}', raw_app_meta_data jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(), deleted_at timestamptz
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
// Supabase default privileges tables BANNE SE PEHLE set hote hain, isliye baad
// ka REVOKE (043) asli me tikta hai. Wahi order yahan bhi.
await db.exec(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
await db.exec(read('supabase/dashboard_setup.sql'));

// Supabase's `service_role` is the server key: it holds broad table privileges
// (and BYPASSRLS) in a real project. Without modelling that, `SET ROLE
// service_role` dies on "permission denied for table tests" before the function
// under test is ever reached — the harness would be measuring its own shim.
await db.exec(`
  GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
  GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
`);

await db.exec(`SET request.jwt.claims = '{"role":"service_role"}';`);
await db.exec(`
INSERT INTO auth.users (id, email) VALUES
  ('${TEACHER}', 'teacher@example.com'),
  ('${STUDENT}', 'student@example.com'),
  ('${OUTSIDER}', 'other@example.com');
INSERT INTO public.profiles (id, name, email, role, school_connect_id, institution_id) VALUES
  ('${TEACHER}',  'Teacher',  'teacher@example.com', 'teacher', 'SC-TCH-0001', 'inst_A'),
  ('${STUDENT}',  'Student',  'student@example.com', 'student', 'SC-STU-0002', 'inst_A'),
  ('${OUTSIDER}', 'Outsider', 'other@example.com',   'student', 'SC-STU-0003', 'inst_B');
INSERT INTO public.tests (id, title, institution_id, is_public, author_id, scheduled_at, questions) VALUES
  ('t_future',  'Sunday mock', 'inst_A', false, '${TEACHER}', now() + interval '2 days', '[{"id":"q1","questionText":"Secret question"}]'),
  ('t_open',    'Opened mock', 'inst_A', false, '${TEACHER}', now() - interval '1 hour', '[{"id":"q2","questionText":"Open question"}]'),
  ('t_nosched', 'Practice',    'inst_A', false, '${TEACHER}', NULL,                      '[{"id":"q3","questionText":"Anytime question"}]'),
  ('t_public_open',   'Public open',   NULL, true, '${TEACHER}', now() - interval '1 hour', '[{"id":"q4","questionText":"Public question"}]'),
  ('t_public_future', 'Public future', NULL, true, '${TEACHER}', now() + interval '2 days', '[{"id":"q5","questionText":"Public later"}]');
`);

let failures = 0;
const pass = (m) => console.log(`  PASS  ${m}`);
const fail = (m, d) => { failures += 1; console.error(`  FAIL  ${m}\n        ${d}`); };

const as = (uid) => db.exec(
  `RESET ROLE; SET ROLE authenticated; SET request.jwt.claim.sub = '${uid}';
   SET request.jwt.claim.role = 'authenticated'; SET request.jwt.claims = '{"role":"authenticated"}';`
);
// Models what CURRENT PostgREST does for a service-role request: it switches the
// database role and publishes the claims as ONE json (the per-claim
// `request.jwt.claim.role` GUC is an older form that newer versions no longer
// set). Proving the function works this way is the point — checking only the
// old GUC would pass here and still 503 on a real project.
const asService = () => db.exec(
  `RESET ROLE; SET ROLE service_role;
   SET request.jwt.claim.sub = ''; SET request.jwt.claim.role = '';
   SET request.jwt.claims = '{"role":"service_role"}';`
);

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
  if (out.ok) fail(label, 'it was ALLOWED');
  else if (needle && !out.message.includes(needle)) fail(label, `blocked, but by: ${out.message}`);
  else pass(label);
}
async function mustPass(label, sql, check) {
  const out = await attempt(sql);
  if (!out.ok) return fail(label, out.message);
  if (check && !check(out.rows)) return fail(label, `unexpected rows: ${JSON.stringify(out.rows).slice(0, 160)}`);
  pass(label);
}

console.log('\nscheduled paper embargo (043) — real engine\n');

// 1-2. The student sees the announcement, never the paper.
await as(STUDENT);
await mustFail(
  'student cannot read tests.questions directly',
  `SELECT questions FROM public.tests WHERE id = 't_future'`,
  'permission denied'
);
await mustFail(
  "student's SELECT * on tests is refused (so the client must use the view)",
  `SELECT * FROM public.tests WHERE id = 't_future'`,
  'permission denied'
);
await mustPass(
  'student still sees title, schedule and marks through tests_readable',
  `SELECT id, title, scheduled_at, total_marks FROM public.tests_readable ORDER BY id`,
  (rows) => rows.length === 5 && rows.some((r) => r.id === 't_future' && r.title === 'Sunday mock')
);

// 3-5. The RPC is the only door, and it knows the clock.
await mustFail(
  'the paper of a future test is refused, with the opening time',
  `SELECT test_paper('t_future')`,
  'paper_locked_until'
);
await mustPass(
  'the paper of an already-open test is handed over',
  `SELECT test_paper('t_open') AS paper`,
  (rows) => JSON.stringify(rows[0].paper).includes('Open question')
);
await mustPass(
  'a paper with no schedule is always open',
  `SELECT test_paper('t_nosched') AS paper`,
  (rows) => JSON.stringify(rows[0].paper).includes('Anytime question')
);

// 6. Another institution: not even the open one.
await as(OUTSIDER);
await mustFail(
  "a student of another institution cannot read the paper at all",
  `SELECT test_paper('t_open')`,
  'not_allowed'
);

// 7. Staff preview.
await as(TEACHER);
await mustPass(
  'the author previews the locked paper',
  `SELECT test_paper('t_future') AS paper`,
  (rows) => JSON.stringify(rows[0].paper).includes('Secret question')
);

// 9. Authoring still works — but not through ON CONFLICT (see
//    UPSERT_BLOCKED_TABLES in src/services/dataService.ts).
await mustPass(
  'teacher can create a test with its paper',
  `INSERT INTO public.tests (id, title, institution_id, author_id, questions)
   VALUES ('t_new', 'New paper', 'inst_A', '${TEACHER}', '[{"id":"q9"}]')`
);
await mustPass(
  'teacher can edit the paper of an existing test',
  `UPDATE public.tests SET questions = '[{"id":"q9"},{"id":"q10"}]' WHERE id = 't_new'`
);
await mustFail(
  'an ON CONFLICT upsert is refused (the client must write UPDATE-then-INSERT)',
  `INSERT INTO public.tests (id, title, institution_id, author_id, questions)
   VALUES ('t_new', 'New paper v2', 'inst_A', '${TEACHER}', '[{"id":"q11"}]')
   ON CONFLICT (id) DO UPDATE SET title = excluded.title, questions = excluded.questions`,
  'permission denied'
);

// 8. The server keeps full access (it scores the attempt).
await asService();
await mustPass(
  'service role still reads the paper column (server-side scoring)',
  `SELECT questions FROM public.tests WHERE id = 't_future'`,
  (rows) => JSON.stringify(rows[0].questions).includes('Secret question')
);

// 20261013100000: signed-out users still browse public test metadata. Direct
// paper RPC is forbidden to anon; the server's rate-limited public start route
// checks scope/time, then calls this RPC with its private service-role client.
await db.exec(`RESET ROLE; SET ROLE anon; SET request.jwt.claim.sub = ''; SET request.jwt.claim.role = 'anon'; SET request.jwt.claims = '{"role":"anon"}';`);
await mustPass(
  'anon still lists a public test (title, schedule, count)',
  `SELECT id, title, question_count FROM public.tests_readable WHERE id = 't_public_open'`,
  (rows) => rows.length === 1
);
await mustFail(
  'anon still cannot read the paper column',
  `SELECT questions FROM public.tests WHERE id = 't_public_open'`,
  'permission denied'
);
for (const testId of ['t_public_open', 't_public_future', 't_open']) {
  await mustFail(
    `anon cannot execute test_paper (${testId})`,
    `SELECT test_paper('${testId}')`,
    'permission denied'
  );
}
await asService();
await mustPass(
  'service-role server can fetch an OPEN public paper for a signed-out start',
  `SELECT test_paper('t_public_open') AS paper`,
  (rows) => JSON.stringify(rows[0].paper).includes('Public question')
);
await mustFail(
  'service-role server cannot fetch a future public paper',
  `SELECT test_paper('t_public_future')`,
  'paper_locked_until'
);
await as(STUDENT);
await mustPass(
  'signed-in student can still read an OPEN public paper',
  `SELECT test_paper('t_public_open') AS paper`,
  (rows) => JSON.stringify(rows[0].paper).includes('Public question')
);
await mustFail(
  'signed-in student still cannot read a future public paper',
  `SELECT test_paper('t_public_future')`,
  'paper_locked_until'
);

// The card still needs the paper SIZE even while the paper itself is hidden.
await as(STUDENT);
await mustPass(
  'the list carries question_count even though the paper is hidden',
  `SELECT id, question_count FROM public.tests_readable WHERE id = 't_future'`,
  (rows) => Number(rows[0].question_count) === 1
);
await mustPass(
  "a student's UPDATE on somebody else's test touches no row at all (RLS)",
  `UPDATE public.tests SET question_count = 99 WHERE id = 't_future' RETURNING id`,
  (rows) => rows.length === 0
);
await as(TEACHER);
await mustPass(
  'the count follows the paper automatically (trigger, not the client)',
  `UPDATE public.tests SET questions = '[{"id":"a"},{"id":"b"},{"id":"c"}]' WHERE id = 't_new'
   RETURNING question_count`,
  (rows) => Number(rows[0].question_count) === 3
);
await mustPass(
  'even a forged count is corrected on write',
  `UPDATE public.tests SET question_count = 99 WHERE id = 't_new' RETURNING question_count`,
  (rows) => Number(rows[0].question_count) === 3
);

// A legacy / malformed `questions` value must not brick the table: the count
// trigger runs on EVERY write, and `jsonb_array_length` throws on a non-array
// ("cannot get array length of a non-array"), which would fail the save and
// even the migration's own backfill.
await asService();
await mustPass(
  'a test whose paper is not an array still saves (count falls back to 0)',
  `INSERT INTO public.tests (id, title, institution_id, author_id, questions)
   VALUES ('t_weird', 'Legacy row', 'inst_A', '${TEACHER}', '{}'::jsonb)
   RETURNING question_count`,
  (rows) => Number(rows[0].question_count) === 0
);
await mustPass(
  'and a paper that is a bare string too',
  `INSERT INTO public.tests (id, title, institution_id, author_id, questions)
   VALUES ('t_str', 'Odd paper', 'inst_A', '${TEACHER}', '"oops"'::jsonb)
   RETURNING question_count`,
  (rows) => Number(rows[0].question_count) === 0
);

// The client contract that goes with all of the above.
const ds = read('src/services/dataService.ts').split('\n').map((l) => l.replace(/\/\/.*/, '')).join('\n');
if (/UPSERT_BLOCKED_TABLES[^=]*=\s*new Set\(\[[^\]]*'tests'/.test(ds)) {
  pass("dataService writes `tests` without ON CONFLICT");
} else {
  fail("dataService writes `tests` without ON CONFLICT", "'tests' is missing from UPSERT_BLOCKED_TABLES");
}
if (/READ_VIEW_MAP[\s\S]{0,400}?tests:\s*'tests_readable'/.test(ds)) {
  pass('dataService reads tests from tests_readable');
} else {
  fail('dataService reads tests from tests_readable', "READ_VIEW_MAP.tests is not 'tests_readable'");
}

await db.close();

if (failures) {
  console.error(`\n${failures} check(s) failed.\n`);
  process.exit(1);
}
console.log('\nAll scheduled-paper embargo checks passed.\n');
