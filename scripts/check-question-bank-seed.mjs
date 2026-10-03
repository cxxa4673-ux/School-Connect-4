#!/usr/bin/env node
/**
 * check-question-bank-seed.mjs — "kya repo ka PYQ bank sach me DB me chadh jata hai?"
 *
 * WHY THIS EXISTS
 * ---------------
 * `data/question-banks/supabase/seed_question_banks.sql` is the recovery path
 * for the whole bundled bank: 7 papers / 514 questions (JEE Main 2025 + 2026
 * shift papers and the NEET practice sets). It is the file an owner pastes
 * into the Supabase SQL editor after a bad day — e.g. after an admin account
 * deletion wiped the uploaded bank (see
 * docs/FIX_ADMIN_BANK_EMPTY_AFTER_ACCOUNT_DELETE.md).
 *
 * Nothing proved that file still applies. It is generated
 * (scripts/build-question-banks.mjs) against a schema that keeps moving —
 * `questions.deleted_at`, `tests.marks_per_question`, the difficulty
 * vocabulary trigger, the dated-NEET validation trigger — so a migration can
 * silently break the one file you only run when something has already gone
 * wrong.
 *
 * WHAT IT CHECKS (isolated in-memory Postgres, never touches a real project)
 *   A. the real schema is built first (public/dashboard_setup.sql), plus the
 *      dated-NEET guard trigger from supabase/NEET_PYQ_ONE_SHOT.sql — owners
 *      are told to run that script, and it REJECTS a date-labelled NEET row
 *      that has no owner, so the seed has to satisfy it (it does: every row
 *      carries the 'platform' sentinel owner),
 *   B. the seed applies cleanly,
 *   C. it is re-runnable (ON CONFLICT … DO UPDATE) — apply twice, same counts,
 *   D. the content is actually usable: every question has an answer key, an
 *      explanation, options, and a test row it belongs to; counts match
 *      install-bundle.json, which is what the in-app installer ships.
 *
 *   node scripts/check-question-bank-seed.mjs
 *
 * Exit code: 0 = the bank can be restored from this repo, 1 = it cannot.
 */

import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const SETUP = path.join('public', 'dashboard_setup.sql');
const NEET_GUARD = path.join('supabase', 'NEET_PYQ_ONE_SHOT.sql');
const SEED = path.join('data', 'question-banks', 'supabase', 'seed_question_banks.sql');
const BUNDLE = path.join('data', 'question-banks', 'install-bundle.json');

/** Same minimal Supabase shim scripts/check-sql-applies.mjs uses. */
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

const problems = [];
const note = (ok, label, detail = '') =>
  console.log(`${ok ? '  ✓' : '  ✗'} ${label}${detail ? ` — ${detail}` : ''}`);

async function main() {
  const db = new PGlite();
  console.log('Question bank seed check (in-memory Postgres, no real project touched)\n');

  // A. real schema first
  await db.exec(SUPABASE_SHIM);
  try {
    await db.exec(readFileSync(SETUP, 'utf8'));
    note(true, `schema built from ${SETUP}`);
  } catch (err) {
    note(false, `schema build failed (${SETUP})`, err.message);
    problems.push('setup');
    console.log('\nFAIL — cannot test the seed without a schema.');
    process.exit(1);
  }

  // A2. the dated-NEET guard the owner may already have installed. Extracted
  // from the real one-shot script so this check can never drift from it.
  const oneShot = readFileSync(NEET_GUARD, 'utf8');
  const guardStart = oneShot.indexOf('CREATE OR REPLACE FUNCTION public.require_dated_neet_pyq_details');
  const guardEnd = oneShot.indexOf('EXECUTE FUNCTION public.require_dated_neet_pyq_details();');
  if (guardStart < 0 || guardEnd < 0) {
    note(false, `dated-NEET guard not found in ${NEET_GUARD}`);
    problems.push('guard-missing');
  } else {
    try {
      await db.exec(oneShot.slice(guardStart, guardEnd + 'EXECUTE FUNCTION public.require_dated_neet_pyq_details();'.length));
      note(true, 'dated-NEET guard trigger installed (as the owner would have it)');
    } catch (err) {
      note(false, 'dated-NEET guard trigger failed to install', err.message);
      problems.push('guard-install');
    }
  }

  // B + C. the seed applies, twice
  const seedSql = readFileSync(SEED, 'utf8');
  const counts = [];
  for (const pass of [1, 2]) {
    try {
      await db.exec(seedSql);
    } catch (err) {
      note(false, `seed apply (pass ${pass})`, err.message);
      problems.push(`seed-pass-${pass}`);
      break;
    }
    const tests = (await db.query('SELECT count(*)::int AS n FROM tests')).rows[0].n;
    const questions = (await db.query('SELECT count(*)::int AS n FROM questions')).rows[0].n;
    counts.push({ tests, questions });
    note(true, `seed applied (pass ${pass})`, `${tests} tests, ${questions} questions`);
  }
  if (counts.length === 2) {
    const idempotent = counts[0].tests === counts[1].tests && counts[0].questions === counts[1].questions;
    note(idempotent, 're-runnable (pasting twice does not duplicate)');
    if (!idempotent) problems.push('idempotence');
  }

  if (!counts.length) {
    console.log('\nFAIL — the seed did not apply.');
    process.exit(1);
  }

  // D. the content is usable
  const bundle = JSON.parse(readFileSync(BUNDLE, 'utf8'));
  const expectedTests = bundle.banks.reduce((n, b) => n + b.tests.length, 0);
  const expectedQuestions = bundle.banks.reduce((n, b) => n + b.questions.length, 0);
  const matches = counts[0].tests === expectedTests && counts[0].questions === expectedQuestions;
  note(
    matches,
    'seed matches the in-app installer bundle',
    `expected ${expectedTests} tests / ${expectedQuestions} questions`
  );
  if (!matches) problems.push('bundle-parity');

  const checks = [
    ['every question has an answer key', `SELECT count(*)::int AS n FROM questions WHERE correct_option_index IS NULL`],
    ['every question has 2+ options', `SELECT count(*)::int AS n FROM questions WHERE coalesce(array_length(options, 1), 0) < 2`],
    ['every question has a worked solution', `SELECT count(*)::int AS n FROM questions WHERE coalesce(btrim(explanation), '') = ''`],
    ['every question is tagged exam/subject/chapter', `SELECT count(*)::int AS n FROM questions WHERE coalesce(btrim(exam_type),'')='' OR coalesce(btrim(subject),'')='' OR coalesce(btrim(chapter),'')=''`],
    ['no question points at a missing paper', `SELECT count(*)::int AS n FROM questions q WHERE q.test_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tests t WHERE t.id = q.test_id)`],
    ['no paper is left private', `SELECT count(*)::int AS n FROM tests WHERE is_public IS DISTINCT FROM true`],
    ['no row lands pre-withdrawn', `SELECT count(*)::int AS n FROM questions WHERE deleted_at IS NOT NULL`],
    ["every row is owned by the 'platform' sentinel (manageable by any admin, survives account deletion)", `SELECT count(*)::int AS n FROM questions WHERE coalesce(btrim(author_id), '') <> 'platform'`],
    ["every paper is owned by the 'platform' sentinel", `SELECT count(*)::int AS n FROM tests WHERE coalesce(btrim(author_id), '') <> 'platform'`],
  ];
  for (const [label, sql] of checks) {
    const bad = (await db.query(sql)).rows[0].n;
    note(bad === 0, label, bad === 0 ? '' : `${bad} bad row(s)`);
    if (bad !== 0) problems.push(label);
  }

  // E. the small single-paper pastes apply on their own, on a fresh database —
  // that is the file an owner is told to use when they only want one paper and
  // do not want to push 1.6 MB through the SQL editor.
  for (const file of readdirSync(path.join('data', 'question-banks', 'supabase')).filter((f) => f !== 'seed_question_banks.sql' && f.endsWith('.sql'))) {
    const solo = new PGlite();
    try {
      await solo.exec(SUPABASE_SHIM);
      await solo.exec(readFileSync(SETUP, 'utf8'));
      if (guardStart >= 0 && guardEnd >= 0) {
        await solo.exec(oneShot.slice(guardStart, guardEnd + 'EXECUTE FUNCTION public.require_dated_neet_pyq_details();'.length));
      }
      const sqlText = readFileSync(path.join('data', 'question-banks', 'supabase', file), 'utf8');
      await solo.exec(sqlText);
      await solo.exec(sqlText);
      const t = (await solo.query('SELECT count(*)::int AS n FROM tests')).rows[0].n;
      const q = (await solo.query('SELECT count(*)::int AS n FROM questions')).rows[0].n;
      note(t === 1, `single-paper paste applies alone: ${file}`, `${t} test, ${q} questions`);
      if (t !== 1) problems.push(file);
    } catch (err) {
      note(false, `single-paper paste failed: ${file}`, err.message);
      problems.push(file);
    } finally {
      await solo.close();
    }
  }

  // What the owner actually gets, per exam.
  const byExam = await db.query(
    `SELECT exam_type, count(*)::int AS n, min(year)::int AS from_year, max(year)::int AS to_year
       FROM questions GROUP BY exam_type ORDER BY 2 DESC`
  );
  console.log('\nRestorable content:');
  for (const r of byExam.rows) console.log(`  ${r.exam_type}: ${r.n} questions (${r.from_year}–${r.to_year})`);
  const papers = await db.query(`SELECT id, title FROM tests ORDER BY id`);
  for (const r of papers.rows) console.log(`  paper ${r.id} — ${r.title}`);

  console.log(
    problems.length
      ? `\nFAIL — ${problems.length} problem(s): ${problems.join(', ')}`
      : '\nOK — the bundled PYQ bank restores cleanly into a fresh School-Connect database.'
  );
  process.exit(problems.length ? 1 : 0);
}

main().catch((err) => {
  console.error('check-question-bank-seed crashed:', err);
  process.exit(1);
});
