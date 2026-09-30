#!/usr/bin/env node
/**
 * audit-setup-coverage.mjs — migrations/ <-> dashboard_setup.sql, dono taraf.
 *
 * WHY THIS EXISTS
 * ---------------
 * `audit-schema-drift.mjs` compares the SQL against what the FRONTEND writes.
 * That catches "app writes a column nobody created", but it is blind to the
 * other failure mode we actually shipped twice:
 *
 *   1. SQL written ONLY into `supabase/dashboard_setup.sql` and never turned
 *      into a migration file. A fresh project works, every EXISTING project is
 *      missing the table (the Book Store: store_orders / store_reviews /
 *      store_payouts / store_content + 9 marketplace_items columns).
 *   2. A migration file never folded INTO `dashboard_setup.sql`. Every existing
 *      project is fine, a fresh project silently misses it (028's parent
 *      syllabus policy and 029's exam/class-option write lockdown).
 *
 * Both are invisible to the tests and to `tsc`, and both only blow up in
 * production, on somebody else's database. This script diffs the two sources
 * by SQL OBJECT NAME (tables, columns, policies, functions, triggers, indexes,
 * views) and fails if either side is missing something the other has.
 *
 *   node scripts/audit-setup-coverage.mjs
 *
 * Exit code: 0 = both sides cover each other, 1 = coverage gap.
 *
 * ALLOWLIST: a handful of objects legitimately live on one side only — put
 * them in ALLOW_* below with a reason, never silence the whole check.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { stripSqlComments } from './lib/sql-comments.mjs';

const MIG_DIR = 'supabase/migrations';
const SETUP = path.join('supabase', 'dashboard_setup.sql');

/** Objects allowed to exist only in the migrations folder (never in setup). */
const ALLOW_MIGRATION_ONLY = new Map([
  // Nothing today. Add "OBJECT" -> "why" here, with a reason.
]);

/** Objects allowed to exist only in dashboard_setup.sql. */
const ALLOW_SETUP_ONLY = new Map([
  // Nothing today. Add "OBJECT" -> "why" here, with a reason.
]);

// Ek comment-aware scanner (scripts/lib/sql-comments.mjs). Pehle yahan do
// regex the jo block comments ko line comments se pehle hatate the — ek line
// comment ke andar likha `/api/parent-link/*` 600 lines nigal gaya tha.
const strip = (sql) => stripSqlComments(sql);

/** Every named object a SQL file creates, normalised to `KIND name`. */
function objectsIn(sql) {
  const out = new Map(); // name -> true
  const clean = (n) => n.replace(/"/g, '').replace(/^public\./i, '').toLowerCase();

  for (const m of sql.matchAll(
    /CREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(TABLE|POLICY|FUNCTION|TRIGGER|INDEX|VIEW|MATERIALIZED\s+VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?("[^"]+"|[\w.]+)/gi
  )) {
    out.set(`${m[1].toUpperCase().replace(/\s+/g, ' ')} ${clean(m[2])}`, true);
  }
  for (const m of sql.matchAll(
    /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?(\w+)\s+([\s\S]*?);/gi
  )) {
    const [, table, inner] = m;
    for (const part of inner.split(',')) {
      const pm = part.match(/ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)/i);
      if (pm) out.set(`COLUMN ${table.toLowerCase()}.${pm[1].toLowerCase()}`, true);
    }
  }
  return out;
}

const setupObjects = objectsIn(strip(readFileSync(SETUP, 'utf8')));

/** migration file -> objects, plus the union. */
const perFile = new Map();
const migrationObjects = new Map();
for (const f of readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql')).sort()) {
  const objs = objectsIn(strip(readFileSync(path.join(MIG_DIR, f), 'utf8')));
  perFile.set(f, objs);
  for (const name of objs.keys()) if (!migrationObjects.has(name)) migrationObjects.set(name, f);
}

console.log(`\nSetup coverage audit — ${MIG_DIR}/*.sql  <->  ${SETUP}\n${'-'.repeat(68)}`);

let problems = 0;

// 1. In a migration but missing from the fresh-project script.
const missingFromSetup = [];
for (const [file, objs] of perFile) {
  for (const name of objs.keys()) {
    if (setupObjects.has(name) || ALLOW_MIGRATION_ONLY.has(name)) continue;
    missingFromSetup.push([file, name]);
  }
}
if (missingFromSetup.length) {
  problems += missingFromSetup.length;
  console.log(`\n❌ ${missingFromSetup.length} object(s) in migrations but NOT in ${SETUP}`);
  console.log('   (a FRESH project set up from the dashboard script would miss these)');
  let last = '';
  for (const [file, name] of missingFromSetup) {
    if (file !== last) { console.log(`   ${file}`); last = file; }
    console.log(`     - ${name}`);
  }
} else {
  console.log('✅ every migration object is folded into the fresh-project script');
}

// 2. In the setup script but no migration file creates it.
const missingFromMigrations = [];
for (const name of setupObjects.keys()) {
  if (migrationObjects.has(name) || ALLOW_SETUP_ONLY.has(name)) continue;
  missingFromMigrations.push(name);
}
if (missingFromMigrations.length) {
  problems += missingFromMigrations.length;
  console.log(`\n❌ ${missingFromMigrations.length} object(s) in ${SETUP} with NO migration file`);
  console.log('   (an EXISTING project that upgrades by migrations would miss these)');
  for (const name of missingFromMigrations) console.log(`     - ${name}`);
} else {
  console.log('✅ every setup-script object has a migration file behind it');
}

console.log(`\n${'-'.repeat(68)}`);
console.log(
  problems
    ? `COVERAGE GAP: ${problems} object(s). Write the missing migration, or fold\n` +
      'the migration into supabase/dashboard_setup.sql (then `npm run sync:setup-sql`).'
    : 'CLEAN: migrations and the fresh-project script create the same objects.'
);
console.log('');
process.exit(problems ? 1 : 0);
