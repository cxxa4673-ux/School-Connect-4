#!/usr/bin/env node
/**
 * check-admin-seed-sql.mjs — actually RUN `supabase/seed_pyq_admin.sql`.
 *
 * A seed file that has never been executed is a guess. This boots a real
 * PostgreSQL engine in memory (PGlite) with the same Supabase shim
 * `check-sql-applies.mjs` uses, sets up a fresh project, and then runs the
 * generated seed TWICE — because the whole promise of the file is that pasting
 * it again corrects the bank instead of duplicating it.
 *
 * What it asserts:
 *   1. the file applies on a fresh project set up from dashboard_setup.sql;
 *   2. it applies a SECOND time with no duplicate rows (idempotent);
 *   3. every question is owned by the admin account and attached to a paper;
 *   4. answer keys are present in `questions` …
 *   5. … and absent from the world-readable `tests.questions` jsonb;
 *   6. year / chapter / topic are populated, so the filters and the custom
 *      test builder have something to work with;
 *   7. it refuses (does not half-apply) when the admin email does not exist.
 *
 *   node scripts/check-admin-seed-sql.mjs
 *
 * Exit code 0 = the file is safe to paste into the Supabase SQL editor.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const SETUP = path.join('supabase', 'dashboard_setup.sql');
const SEED = path.join('supabase', 'seed_pyq_admin.sql');
const PARTS_DIR = path.join('supabase', 'seed_pyq_admin');
const ADMIN_EMAIL = 'owner@example.com';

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

let failures = 0;
const ok = (msg) => console.log(`  ✅ ${msg}`);
const fail = (msg) => { failures += 1; console.log(`  ❌ ${msg}`); };
const check = (cond, good, bad) => (cond ? ok(good) : fail(bad));

if (!existsSync(SEED)) {
  console.error(`${SEED} missing — run: node scripts/build-admin-seed-sql.mjs`);
  process.exit(2);
}

/** The file ships with a placeholder email; point it at our fixture user. */
const seedSql = readFreshSeed(ADMIN_EMAIL);
function readFreshSeed(email) {
  const raw = readFileSync(SEED, 'utf8');
  const patched = patchEmail(raw, email);
  if (patched === raw) {
    console.error('Could not find the admin-email line in the combined seed — did the generator change?');
    process.exit(2);
  }
  return patched;
}

/**
 * Point the placeholder email at our fixture user. Only part 1 (and the
 * combined file) carries the line; the other parts read the id from the helper
 * table, so for them this is deliberately a no-op.
 */
function patchEmail(sql, email) {
  return sql.replace(
    /(v_email text := lower\(')[^']*('\);)/,
    `$1${email}$2`
  );
}

/** The split files, in the order the README tells the operator to run them. */
function partFiles() {
  return readdirSync(PARTS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
}

/**
 * Split a script into top-level statements, respecting dollar-quoted blocks
 * ($$ … $$, $tag$ … $tag$) and single-quoted strings so a `;` inside a DO
 * block or a question's text does not cut a statement in half.
 */
function splitStatements(sql) {
  const out = [];
  let buf = '';
  let i = 0;
  let inSingle = false;
  let dollarTag = null;

  const push = () => {
    const stmt = buf.trim();
    // Comment-only fragments are not statements.
    if (stmt && !/^(--[^\n]*\n?)*$/.test(stmt)) out.push(stmt);
    buf = '';
  };

  while (i < sql.length) {
    const ch = sql[i];
    const rest = sql.slice(i);

    if (dollarTag) {
      if (rest.startsWith(dollarTag)) {
        buf += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
      } else {
        buf += ch;
        i += 1;
      }
      continue;
    }

    if (inSingle) {
      // '' is an escaped quote, not the end of the string. Consuming both
      // characters in one step matters: doing it in two appended a third
      // quote and broke every statement containing an apostrophe.
      if (ch === "'" && sql[i + 1] === "'") {
        buf += "''";
        i += 2;
      } else if (ch === "'") {
        inSingle = false;
        buf += ch;
        i += 1;
      } else {
        buf += ch;
        i += 1;
      }
      continue;
    }

    if (rest.startsWith('--')) {
      const nl = sql.indexOf('\n', i);
      const end = nl === -1 ? sql.length : nl;
      buf += sql.slice(i, end);
      i = end;
      continue;
    }

    const dollar = /^\$[A-Za-z_]*\$/.exec(rest);
    if (dollar) {
      dollarTag = dollar[0];
      buf += dollarTag;
      i += dollarTag.length;
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      buf += ch;
      i += 1;
      continue;
    }

    if (ch === ';') {
      push();
      i += 1;
      continue;
    }

    buf += ch;
    i += 1;
  }
  push();
  return out;
}

/**
 * Run a script the way the Supabase SQL editor does: statement by statement,
 * each one committing on its own. BEGIN/COMMIT are dropped so nothing can
 * hide behind one big transaction.
 *
 * This is the mode that matters — running the whole file in a single `exec()`
 * hid a real bug (a TEMP TABLE that the editor had already dropped by the
 * next statement, giving 'relation "_seed_cfg" does not exist').
 */
async function runAutocommit(db, sql) {
  for (const stmt of splitStatements(sql)) {
    if (/^(BEGIN|COMMIT|END)$/i.test(stmt.trim())) continue;
    await db.query(stmt);
  }
}

async function freshProject({ withAdmin = true } = {}) {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  await db.exec(readFileSync(SETUP, 'utf8'));
  if (withAdmin) {
    await db.exec(`INSERT INTO auth.users (email) VALUES ('${ADMIN_EMAIL}');`);
  }
  return db;
}

const one = async (db, sql) => Number(Object.values((await db.query(sql)).rows[0])[0]);

console.log(`\nAdmin seed check — real PostgreSQL engine (PGlite)\n${'-'.repeat(68)}`);

/* ── 1 + 2. applies, twice ────────────────────────────────────────────── */
const db = await freshProject();
try {
  await db.exec(seedSql);
  ok('seed applies on a fresh project');
} catch (err) {
  fail(`seed failed on a fresh project: ${String(err.message || err).slice(0, 300)}`);
  process.exit(1);
}

const qCount = await one(db, 'SELECT count(*) FROM public.questions');
const tCount = await one(db, "SELECT count(*) FROM public.tests WHERE test_type = 'PYQ Paper'");
console.log(`     ${qCount} questions · ${tCount} PYQ papers`);
check(qCount > 0 && tCount > 0, 'rows landed', 'seed applied but wrote nothing');

try {
  // A second paste is the realistic case: the admin re-runs after an edit.
  // The SQL editor reuses ONE session, so leftovers from the first run
  // (temp tables) are still around — exactly what broke the first version.
  await db.exec(readFreshSeed(ADMIN_EMAIL));
  const qAgain = await one(db, 'SELECT count(*) FROM public.questions');
  const tAgain = await one(db, "SELECT count(*) FROM public.tests WHERE test_type = 'PYQ Paper'");
  check(
    qAgain === qCount && tAgain === tCount,
    `re-running the file changes nothing (${qAgain} questions, ${tAgain} papers)`,
    `re-running duplicated rows: ${qCount}→${qAgain} questions, ${tCount}→${tAgain} papers`
  );
} catch (err) {
  fail(`second run failed: ${String(err.message || err).slice(0, 200)}`);
  // The failed transaction poisons the connection; clear it so the remaining
  // checks still report instead of cascading 25P02 errors.
  await db.exec('ROLLBACK;').catch(() => {});
}

/* ── 3. ownership + paper linkage ─────────────────────────────────────── */
const orphanAuthor = await one(db, 'SELECT count(*) FROM public.questions WHERE author_id IS NULL');
check(orphanAuthor === 0, 'every question is owned by the admin account', `${orphanAuthor} questions have no author_id`);

const adminUid = (await db.query(
  `SELECT id::text AS id FROM auth.users WHERE lower(email) = '${ADMIN_EMAIL}'`
)).rows[0].id;
const wrongOwner = await one(db, `SELECT count(*) FROM public.questions WHERE author_id <> '${adminUid}'`);
check(wrongOwner === 0, 'author_id is the admin auth.users id (console shows them as "mine")', `${wrongOwner} rows have some other author`);

const unlinked = await one(db, 'SELECT count(*) FROM public.questions WHERE test_id IS NULL');
check(unlinked === 0, 'every question is attached to its paper', `${unlinked} questions are not in any paper`);

const danglingIds = await one(
  db,
  'SELECT count(*) FROM public.questions q LEFT JOIN public.tests t ON t.id = q.test_id WHERE t.id IS NULL'
);
check(danglingIds === 0, 'no question points at a paper that does not exist', `${danglingIds} dangling test_id values`);

const badIdShape = await one(db, "SELECT count(*) FROM public.questions WHERE id NOT LIKE 'q\\_pf\\_%'");
check(badIdShape === 0, 'ids are the console\'s stable q_pf_ hashes (a re-import updates, not duplicates)', `${badIdShape} ids are not q_pf_…`);

/* ── 4. answer keys present where they belong ─────────────────────────── */
const noKey = await one(
  db,
  `SELECT count(*) FROM public.questions
    WHERE (question_type = 'numerical' AND numerical_answer IS NULL)
       OR (question_type <> 'numerical' AND correct_option_index IS NULL)`
);
check(noKey === 0, 'every question has its answer key', `${noKey} questions have no answer`);

const noSolution = await one(db, "SELECT count(*) FROM public.questions WHERE coalesce(explanation, '') = ''");
check(noSolution === 0, 'every question has a written solution', `${noSolution} questions have no explanation`);

/* ── 5. and absent from the world-readable copy ───────────────────────── */
const leaked = await one(
  db,
  `SELECT count(*) FROM public.tests t, jsonb_array_elements(t.questions) e
    WHERE e ? 'correctOptionIndex' OR e ? 'correct_option_index'
       OR e ? 'numericalAnswer'    OR e ? 'numerical_answer'
       OR e ? 'numericalTolerance' OR e ? 'numerical_tolerance'
       OR e ? 'explanation' OR e ? 'formulaUsed' OR e ? 'formula_used'
       OR e ? 'keyConcept'  OR e ? 'key_concept'`
);
check(leaked === 0, 'no answer key in the world-readable tests.questions jsonb', `${leaked} embedded questions leak the key`);

const embeddedNoId = await one(
  db,
  `SELECT count(*) FROM public.tests t, jsonb_array_elements(t.questions) e WHERE NOT (e ? 'id')`
);
check(embeddedNoId === 0, 'every embedded question keeps its id (the scorer needs it)', `${embeddedNoId} embedded questions have no id`);

const embeddedTotal = await one(
  db,
  `SELECT coalesce(sum(jsonb_array_length(questions)), 0) FROM public.tests WHERE test_type = 'PYQ Paper'`
);
check(embeddedTotal === qCount, `papers embed all ${qCount} questions`, `papers embed ${embeddedTotal} of ${qCount} questions`);

/* ── 6. the filter columns the custom-test builder needs ──────────────── */
for (const [col, label] of [['year', 'year'], ['chapter', 'chapter'], ['topic', 'topic'], ['shift_or_set', 'shift']]) {
  const missing = await one(db, `SELECT count(*) FROM public.questions WHERE ${col} IS NULL OR ${col}::text = ''`);
  check(missing === 0, `${label} is set on every question (filters work)`, `${missing} questions have no ${label}`);
}

const chapters = await one(db, 'SELECT count(DISTINCT chapter) FROM public.questions');
const topics = await one(db, 'SELECT count(DISTINCT topic) FROM public.questions');
const yearsN = await one(db, 'SELECT count(DISTINCT year) FROM public.questions');
console.log(`     filterable: ${yearsN} years · ${chapters} chapters · ${topics} topics`);
check(chapters > 10 && topics > 10, 'there is real chapter/topic variety to filter on', 'too few distinct chapters/topics');

const idx = await one(
  db,
  `SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND tablename='questions'
     AND indexname IN ('idx_questions_exam_year','idx_questions_subject_chapter','idx_questions_topic')`
);
check(idx === 3, 'filter indexes created', `only ${idx}/3 filter indexes exist`);

/* ── 7. refuses when the admin does not exist ─────────────────────────── */
const db2 = await freshProject({ withAdmin: false });
let refused = false;
try {
  await db2.exec(readFreshSeed('nobody@example.com'));
} catch (err) {
  refused = /admin user (not found|nahi mila)/i.test(String(err.message || err));
}
// The RAISE aborted the transaction; end it before reading, or every query
// just answers 25P02 instead of telling us whether rows survived.
await db2.exec('ROLLBACK;').catch(() => {});
const strayRows = await one(db2, 'SELECT count(*) FROM public.questions');
check(refused, 'refuses with a clear message when the admin email is unknown', 'ran without a real admin account');
check(strayRows === 0, 'nothing is half-written when it refuses', `${strayRows} rows were left behind`);

/* ── 8. the SPLIT parts, run the way the README says ──────────────────── */
console.log('\n  Split parts (supabase/seed_pyq_admin/)');
const parts = partFiles();
check(parts.length > 2, `${parts.length} parts found`, 'no split parts generated');

const dbP = await freshProject();
let partsOk = true;
for (const f of parts) {
  try {
    await dbP.exec(patchEmail(readFileSync(path.join(PARTS_DIR, f), 'utf8'), ADMIN_EMAIL));
  } catch (err) {
    partsOk = false;
    fail(`${f} failed: ${String(err.message || err).slice(0, 200)}`);
    await dbP.exec('ROLLBACK;').catch(() => {});
    break;
  }
}
if (partsOk) ok('every part applies, in order');

const pq = await one(dbP, 'SELECT count(*) FROM public.questions');
const pt = await one(dbP, "SELECT count(*) FROM public.tests WHERE test_type = 'PYQ Paper'");
check(
  pq === qCount && pt === tCount,
  `the parts produce the same database as the single file (${pq} questions, ${pt} papers)`,
  `parts gave ${pq}/${pt}, single file gave ${qCount}/${tCount}`
);

const helperGone = await one(
  dbP,
  "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tablename='_sc_seed_admin'"
);
check(helperGone === 0, 'the last part cleans up its helper table', 'the _sc_seed_admin helper table was left behind');

// Re-running every part is the realistic "I lost my place" case.
let rerunOk = true;
for (const f of parts) {
  try {
    await dbP.exec(patchEmail(readFileSync(path.join(PARTS_DIR, f), 'utf8'), ADMIN_EMAIL));
  } catch (err) {
    rerunOk = false;
    fail(`re-running ${f} failed: ${String(err.message || err).slice(0, 200)}`);
    await dbP.exec('ROLLBACK;').catch(() => {});
    break;
  }
}
const pq2 = await one(dbP, 'SELECT count(*) FROM public.questions');
check(rerunOk && pq2 === qCount, 'running all the parts a second time changes nothing', `re-run left ${pq2} questions`);

/**
 * Out-of-order is the mistake this split invites, so it has to be impossible
 * to half-apply: part 3 with no part 1 must refuse and write nothing.
 */
const dbO = await freshProject();
let orderRefused = false;
try {
  await dbO.exec(patchEmail(readFileSync(path.join(PARTS_DIR, parts[2]), 'utf8'), ADMIN_EMAIL));
} catch (err) {
  orderRefused = /pehle part 1|part 1 .*chalao/i.test(String(err.message || err));
}
await dbO.exec('ROLLBACK;').catch(() => {});
const strayO = await one(dbO, 'SELECT count(*) FROM public.questions');
check(orderRefused, `running ${parts[2]} before part 1 is refused with a clear message`, 'a later part ran without part 1');
check(strayO === 0, 'an out-of-order part writes nothing', `${strayO} rows leaked from an out-of-order part`);

/* ── 8b. the parts the way the SQL EDITOR runs them (autocommit) ──────── */
console.log('\n  Parts run statement-by-statement, like the Supabase SQL editor');

const dbA = await freshProject();
let autoOk = true;
for (const f of parts) {
  try {
    await runAutocommit(dbA, patchEmail(readFileSync(path.join(PARTS_DIR, f), 'utf8'), ADMIN_EMAIL));
  } catch (err) {
    autoOk = false;
    fail(`${f} failed in autocommit mode: ${String(err.message || err).slice(0, 200)}`);
    await dbA.exec('ROLLBACK;').catch(() => {});
    break;
  }
}
if (autoOk) ok('every part survives per-statement commits (no cross-statement session state)');

const aq = await one(dbA, 'SELECT count(*) FROM public.questions');
check(
  aq === qCount,
  `autocommit run loads the same ${aq} questions`,
  `autocommit run loaded ${aq} of ${qCount}`
);

// A temp table is exactly what broke this: it does not survive the editor's
// commit between statements.
const tempUsers = parts.filter((f) =>
  /CREATE\s+(GLOBAL\s+|LOCAL\s+)?TEMP(ORARY)?\s+TABLE/i.test(readFileSync(path.join(PARTS_DIR, f), 'utf8'))
);
check(tempUsers.length === 0, 'no part depends on a TEMP table', `temp tables in: ${tempUsers.join(', ')}`);

/* ── 9. the admin console still works on this data ────────────────────── */
console.log('\n  Admin console operations on the seeded bank');

// question_count is kept by a trigger on tests; the console and the student
// list both read it.
const badCount = await one(
  dbP,
  `SELECT count(*) FROM public.tests
    WHERE test_type = 'PYQ Paper' AND question_count <> jsonb_array_length(questions)`
);
check(badCount === 0, 'tests.question_count matches the paper (the trigger fired)', `${badCount} papers have a stale question_count`);

// Every embedded id must exist in `questions`, or scoring cannot find the key.
const unscorable = await one(
  dbP,
  `SELECT count(*) FROM public.tests t, jsonb_array_elements(t.questions) e
    LEFT JOIN public.questions q ON q.id = e->>'id'
   WHERE q.id IS NULL`
);
check(unscorable === 0, 'every embedded question resolves to a row with its answer (scoring works)', `${unscorable} embedded questions cannot be scored`);

// Edit → withdraw → restore, exactly what the console's buttons do.
const sampleId = (await dbP.query("SELECT id FROM public.questions ORDER BY id LIMIT 1")).rows[0].id;
const edited = (await dbP.query(
  `UPDATE public.questions SET explanation = 'edited by admin' WHERE id = '${sampleId}' RETURNING id`
)).rows.length;
check(edited === 1, 'a question can be edited by id (console Edit)', 'edit did not match exactly one row');

const withdrawn = (await dbP.query(
  `UPDATE public.questions SET deleted_at = now() WHERE id = '${sampleId}' RETURNING id`
)).rows.length;
const liveAfter = await one(dbP, 'SELECT count(*) FROM public.questions WHERE deleted_at IS NULL');
const restored = (await dbP.query(
  `UPDATE public.questions SET deleted_at = NULL WHERE id = '${sampleId}' RETURNING id`
)).rows.length;
check(
  withdrawn === 1 && liveAfter === qCount - 1 && restored === 1,
  'withdraw hides a question and restore brings it back (console Withdraw/Restore)',
  'withdraw/restore did not behave'
);

// Scoped bulk delete — the console never deletes without a filter.
const scoped = await one(
  dbP,
  "SELECT count(*) FROM public.questions WHERE exam_type = 'JEE Main' AND year = 2025"
);
check(scoped > 0, `a scoped bulk operation finds its rows (${scoped} in JEE Main 2025)`, 'scoped filter matched nothing');

// The auto-build route upserts papers on the SAME id — it must update the
// seeded row, not create a second copy of the paper.
const dupPapers = await one(
  dbP,
  `SELECT count(*) FROM (
     SELECT target_exam, year, title FROM public.tests
      WHERE test_type = 'PYQ Paper' GROUP BY 1,2,3 HAVING count(*) > 1
   ) d`
);
check(dupPapers === 0, 'no duplicate papers — auto-build will refresh these rows', `${dupPapers} duplicated papers`);

// Facets drive the custom-test builder; they must see every question.
const facetRows = await one(
  dbP,
  'SELECT count(*) FROM public.questions WHERE deleted_at IS NULL AND chapter <> \'\' AND topic <> \'\''
);
check(facetRows === qCount, 'every live question shows up in the chapter/topic facets', `${facetRows} of ${qCount} questions are facet-visible`);

console.log('-'.repeat(68));
if (failures) {
  console.log(`${failures} check(s) failed.\n`);
  process.exit(1);
}
console.log('All checks passed — the single file and the split parts are safe to paste.\n');
