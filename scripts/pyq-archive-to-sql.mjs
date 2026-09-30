#!/usr/bin/env node
/**
 * One command: a downloaded PYQ archive → Supabase-ready SQL parts.
 *
 *   npm run pyq:all -- --pkl ~/Downloads/DataBaseChapters-v007.pkl
 *   npm run pyq:all -- --archive /path/to/any/json/archive
 *
 * It runs the three steps that already exist, in order, and stops at the first
 * one that fails:
 *
 *   1. scripts/solutions/convert_jee_pkl.py   (only with --pkl)
 *        the MIT bank's pickle → one JSON per dated shift
 *   2. scripts/import-pyq-archive.mjs
 *        → one upload file per shift, in the shape the admin console accepts,
 *          plus coverage.md saying what could not be placed and why
 *   3. scripts/build-admin-seed-sql.mjs --from …
 *        → numbered SQL parts to paste into the Supabase SQL editor
 *
 * Why a wrapper: the three steps have to agree on paths and flags, and getting
 * that wrong silently produces an empty or half-filled bank. This also prints
 * the coverage summary between steps, so a bad archive is obvious before you
 * paste 16 000 rows into a live database.
 *
 * Nothing here invents content. Questions whose answer key or shift cannot be
 * read are reported and left out — see build/pyq-import/rejected.json.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
};
const has = (name) => argv.includes(name);

const PKL = arg('--pkl');
const ARCHIVE_IN = arg('--archive');
const WORK = path.resolve(REPO_ROOT, arg('--work', 'build/pyq'));
const PARTS = path.resolve(REPO_ROOT, arg('--parts', 'supabase/seed_pyq_admin'));
const SINGLE = path.resolve(REPO_ROOT, arg('--out', 'supabase/seed_pyq_admin.sql'));

if (!PKL && !ARCHIVE_IN) {
  console.error(`
Usage:
  npm run pyq:all -- --pkl <DataBaseChapters-v00X.pkl>     # MIT bank
  npm run pyq:all -- --archive <dir of JSON papers>        # any archive

Options:
  --paper-pattern jee-main-75|jee-main-90   subject/section by question number
  --work <dir>        scratch dir           (default build/pyq)
  --parts <dir>       SQL parts out         (default supabase/seed_pyq_admin)
  --out <file>        single SQL out        (default supabase/seed_pyq_admin.sql)
  --keep              keep existing scratch instead of clearing it
`);
  process.exit(2);
}

const step = (n, title) => console.log(`\n${'='.repeat(70)}\n  STEP ${n}: ${title}\n${'='.repeat(70)}`);

const run = (cmd, args, label) => {
  const r = spawnSync(cmd, args, { cwd: REPO_ROOT, stdio: 'inherit' });
  if (r.error || r.status !== 0) {
    console.error(`\n${label} failed — stopping here rather than building SQL from a partial archive.`);
    process.exit(r.status || 1);
  }
};

const ARCHIVE = ARCHIVE_IN ? path.resolve(REPO_ROOT, ARCHIVE_IN) : path.join(WORK, 'archive');
const UPLOAD = path.join(WORK, 'upload');

if (!has('--keep')) {
  fs.rmSync(UPLOAD, { recursive: true, force: true });
  if (!ARCHIVE_IN) fs.rmSync(ARCHIVE, { recursive: true, force: true });
}
fs.mkdirSync(WORK, { recursive: true });

/* ── 1. pickle → JSON papers ──────────────────────────────────────────── */
if (PKL) {
  const pkl = path.resolve(process.cwd(), PKL);
  if (!fs.existsSync(pkl)) {
    console.error(`--pkl not found: ${pkl}`);
    process.exit(2);
  }
  step(1, 'Unpack the archive (convert_jee_pkl.py)');
  run('python3', ['scripts/solutions/convert_jee_pkl.py', '--pkl', pkl, '--out', ARCHIVE], 'Step 1');
} else {
  step(1, `Using the archive you pointed at: ${path.relative(REPO_ROOT, ARCHIVE) || ARCHIVE}`);
  if (!fs.existsSync(ARCHIVE)) {
    console.error(`--archive not found: ${ARCHIVE}`);
    process.exit(2);
  }
}

/* ── 2. papers → upload files ─────────────────────────────────────────── */
step(2, 'Normalise into admin-console upload files (import:pyq)');
const importArgs = ['scripts/import-pyq-archive.mjs', '--source', ARCHIVE, '--out', UPLOAD];
const pattern = arg('--paper-pattern');
if (pattern) importArgs.push('--paper-pattern', pattern);
run('node', importArgs, 'Step 2');

const coverage = path.join(UPLOAD, 'coverage.md');
if (fs.existsSync(coverage)) {
  console.log(`\n  Coverage report: ${path.relative(REPO_ROOT, coverage)}`);
}
const rejected = path.join(UPLOAD, 'rejected.json');
if (fs.existsSync(rejected)) {
  const n = JSON.parse(fs.readFileSync(rejected, 'utf8')).length;
  if (n) {
    console.log(`  ⚠ ${n} question(s) could not be read and were LEFT OUT.`);
    console.log(`    Reasons are in ${path.relative(REPO_ROOT, rejected)} — nothing was guessed.`);
  }
}

/* ── 3. upload files → SQL ────────────────────────────────────────────── */
step(3, 'Build the Supabase SQL (build:admin-seed)');
run(
  'node',
  ['scripts/build-admin-seed-sql.mjs', '--from', UPLOAD, '--parts', PARTS, '--out', SINGLE],
  'Step 3'
);

console.log(`
${'='.repeat(70)}
  DONE

  Ab kya karna hai:
    1. ${path.relative(REPO_ROOT, PARTS)}/README.md kholiye
    2. 01_admin_and_schema.sql me apna admin email daal kar Supabase SQL
       editor me chalaiye, phir baaki parts number ke order me.

  Paste karne se pehle ek baar chala lijiye:
    npm run check:admin-seed
  (asli Postgres par ye SQL chala kar dekhta hai — answer-key leak, duplicate,
   order, admin console ke operations, sab.)
${'='.repeat(70)}
`);
