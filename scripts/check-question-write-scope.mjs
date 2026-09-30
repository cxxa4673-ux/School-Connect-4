#!/usr/bin/env node
/**
 * check-question-write-scope.mjs — `questions` par teacher ke writes ASLI
 * Postgres (PGlite, in-memory) par jaanche jate hain. Production ko chhoota
 * tak nahi.
 *
 * KYUN
 * ----
 * Migration 031 ne questions ke UPDATE/DELETE scope kiye the, par INSERT 022
 * wali policy par hi chhoot gaya tha — sirf role dekhta tha:
 *
 *     WITH CHECK (role IN ('teacher','institution_admin'))
 *
 * Role signup par khud chuna jata hai. Matlab koi bhi "teacher" account browser
 * se seedha row daal sakta tha:
 *
 *   * `author_id` NULL ya kisi aur ka   → row platform ki dikhti hai, aur 031
 *     ke scope se bahar ho jane ke kaaran asli author use edit/withdraw bhi
 *     nahi kar sakta;
 *   * `test_id = <official PYQ paper>` → jis paper me `tests.questions` jsonb
 *     nahi hai uske liye scoring `questions.test_id` se list banati hai
 *     (`loadScorablePaper`), to ghusaaya hua question har student ke official
 *     paper me aa jata.
 *
 * Migration 046 (`question_insert_scoped`) yeh band karta hai. Yahan wahi
 * rules chalaye jate hain, plus 031 wale update/delete, taaki koi baad me
 * policy dhili kare to build fail ho.
 *
 * Exit code: 0 = sab pass, 1 = koi rule toota.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const repo = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(`${repo}/${f}`, 'utf8');

const TEACHER = '22222222-2222-4222-8222-222222222222';
const OTHER_TEACHER = '55555555-5555-4555-8555-555555555555';
const COLLEAGUE = '66666666-6666-4666-8666-666666666666';
const STUDENT = '33333333-3333-4333-8333-333333333333';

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
await db.exec(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
await db.exec(read('supabase/dashboard_setup.sql'));

await db.exec(`SET request.jwt.claims = '{"role":"service_role"}';`);
await db.exec(`
INSERT INTO auth.users (id, email) VALUES
  ('${TEACHER}',       'teacher@example.com'),
  ('${OTHER_TEACHER}', 'rival@example.com'),
  ('${COLLEAGUE}',     'colleague@example.com'),
  ('${STUDENT}',       'student@example.com');
INSERT INTO public.profiles (id, name, email, role, school_connect_id, institution_id) VALUES
  ('${TEACHER}',       'Teacher',   'teacher@example.com',   'teacher', 'SC-TEA-1', 'inst_A'),
  ('${OTHER_TEACHER}', 'Rival',     'rival@example.com',     'teacher', 'SC-TEA-2', 'inst_B'),
  ('${COLLEAGUE}',     'Colleague', 'colleague@example.com', 'teacher', 'SC-TEA-3', 'inst_A'),
  ('${STUDENT}',       'Student',   'student@example.com',   'student', 'SC-STU-1', 'inst_A');

-- An official platform PYQ paper: no author, no institution, public. This is
-- exactly what the admin console's paper auto-build writes.
INSERT INTO public.tests (id, title, institution_id, is_public, author_id, questions) VALUES
  ('test_pyq_official', 'JEE Main 2025 Jan 22 Shift 1', NULL, true, NULL, '[]'::jsonb),
  ('t_inst_A', 'Institution A weekly', 'inst_A', false, '${TEACHER}', '[]'::jsonb),
  ('t_inst_B', 'Institution B weekly', 'inst_B', false, '${OTHER_TEACHER}', '[]'::jsonb);

-- An official question inside that paper (written by the server's service role).
INSERT INTO public.questions (id, test_id, subject, chapter, topic, exam_type, year, shift_or_set, question_text, options, correct_option_index, author_id)
VALUES ('q_official', 'test_pyq_official', 'Physics', 'Optics', 'Lenses', 'JEE Main', 2025, '2025 Jan 22 Shift 1', 'Official question', ARRAY['a','b','c','d'], 1, NULL);
`);

let failures = 0;
const pass = (m) => console.log(`  PASS  ${m}`);
const fail = (m, d) => { failures += 1; console.error(`  FAIL  ${m}\n        ${d}`); };

const as = (uid) => db.exec(
  `RESET ROLE; SET ROLE authenticated; SET request.jwt.claim.sub = '${uid}';
   SET request.jwt.claim.role = 'authenticated'; SET request.jwt.claims = '{"role":"authenticated"}';`
);
const asService = () => db.exec(
  `RESET ROLE; SET request.jwt.claim.sub = ''; SET request.jwt.claim.role = 'service_role';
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
  if (check && !check(out.rows)) return fail(label, `unexpected rows: ${JSON.stringify(out.rows).slice(0, 200)}`);
  pass(label);
}

const q = (id, extra = {}) => {
  const cols = {
    id: `'${id}'`,
    test_id: extra.test_id === undefined ? 'NULL' : `'${extra.test_id}'`,
    subject: `'Physics'`,
    chapter: `'Optics'`,
    topic: `'Lenses'`,
    exam_type: `'JEE Main'`,
    year: '2025',
    question_text: `'Uploaded question'`,
    options: `ARRAY['a','b','c','d']`,
    correct_option_index: '1',
    author_id: extra.author_id === null ? 'NULL' : `'${extra.author_id ?? TEACHER}'`,
    teacher_id: extra.teacher_id === undefined ? 'NULL' : `'${extra.teacher_id}'`,
  };
  return `INSERT INTO public.questions (${Object.keys(cols).join(', ')}) VALUES (${Object.values(cols).join(', ')})`;
};

console.log('\nquestions write scope (031 + 046) — real engine\n');

// ── the happy paths the product depends on ────────────────────────────────
await as(TEACHER);
await mustPass('teacher can upload a question in their own name', q('q_mine'));
await mustPass('teacher can attach a question to their own paper', q('q_mine_paper', { test_id: 't_inst_A' }));
await mustPass(
  'teacher can edit their own question',
  `UPDATE public.questions SET question_text = 'Fixed typo' WHERE id = 'q_mine' RETURNING id`,
  (rows) => rows.length === 1
);
await as(COLLEAGUE);
await mustPass(
  "a colleague can fix a question in their own institution's paper",
  `UPDATE public.questions SET question_text = 'Colleague fix' WHERE id = 'q_mine_paper' RETURNING id`,
  (rows) => rows.length === 1
);

// ── the holes 046 closes ──────────────────────────────────────────────────
await as(TEACHER);
await mustFail(
  'teacher cannot inject a question into an official PYQ paper',
  q('q_injected', { test_id: 'test_pyq_official' }),
  'row-level security'
);
await mustFail(
  "teacher cannot inject into another institution's paper",
  q('q_cross_inst', { test_id: 't_inst_B' }),
  'row-level security'
);
await mustFail(
  'teacher cannot publish an unattributed (platform-looking) question',
  q('q_anon', { author_id: null }),
  'row-level security'
);
await mustFail(
  "teacher cannot publish under another teacher's name",
  q('q_spoofed', { author_id: OTHER_TEACHER }),
  'row-level security'
);

// ── 031 still holds for edits and deletes ─────────────────────────────────
await as(OTHER_TEACHER);
// UPDATE/DELETE ka `USING` row ko FILTER karta hai — error nahi deta. Isliye
// yahan "0 rows affected" hi asli pass hai, aur row ka pehle jaisa rehna bhi.
await mustPass(
  "another institution's teacher edits NOTHING when they aim at the official key",
  `UPDATE public.questions SET correct_option_index = 3 WHERE id = 'q_official' RETURNING id`,
  (rows) => rows.length === 0
);
await mustPass(
  'and deletes nothing either',
  `DELETE FROM public.questions WHERE id = 'q_official' RETURNING id`,
  (rows) => rows.length === 0
);
await asService();
await mustPass(
  'the official question is still there with its original key',
  `SELECT correct_option_index FROM public.questions WHERE id = 'q_official'`,
  (rows) => rows.length === 1 && Number(rows[0].correct_option_index) === 1
);

await as(STUDENT);
await mustFail('a student cannot insert questions at all', q('q_student'), 'row-level security');

// ── the server keeps its own door ─────────────────────────────────────────
await asService();
await mustPass(
  'the admin server (service role) still writes platform questions',
  q('q_platform', { author_id: null, test_id: 'test_pyq_official' })
);

// ── the answer key must still be unreachable from the browser ─────────────
await as(STUDENT);
await mustFail(
  'a student cannot read the answer key column',
  `SELECT correct_option_index FROM public.questions WHERE id = 'q_official'`,
  'permission denied'
);

await db.close();

if (failures) {
  console.error(`\n${failures} check(s) failed.\n`);
  process.exit(1);
}
console.log('\nAll question write-scope checks passed.\n');
