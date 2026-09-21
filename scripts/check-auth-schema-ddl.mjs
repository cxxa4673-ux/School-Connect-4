#!/usr/bin/env node
/**
 * check-auth-schema-ddl.mjs — never ship SQL that the Supabase platform rejects.
 *
 * Migration 20260920120000 first shipped as an `ALTER TABLE auth.users ADD
 * COLUMN role …`. It ran fine on every scratch engine we test with, because
 * those engines run as a superuser, and then failed the Supabase Preview check
 * for PR #88 on the hosted platform:
 *
 *   ERROR: must be owner of table users (SQLSTATE 42501)
 *   At statement: 0
 *
 * On hosted Supabase the auth schema is owned by supabase_auth_admin and
 * migrations / the SQL editor run as `postgres`, which is NOT a superuser and
 * cannot be granted that ownership ("role memberships are reserved, only
 * superusers can grant them"). So anything that needs ownership of an auth
 * object — ALTER TABLE, CREATE/DROP TRIGGER, CREATE INDEX, COMMENT ON,
 * GRANT/REVOKE, DROP/TRUNCATE, or creating objects inside the schema — can
 * never be part of a migration. It also breaks preview branches, which fork
 * production, so the failure is not local-only.
 *
 * This guard fails the build on those statements so the mistake cannot repeat.
 *
 * What it does NOT flag:
 *   * reading auth.users inside a guarded DO block (027's diagnostics counts
 *     accounts with no profiles row, and downgrades a refusal to a NOTICE),
 *   * `REFERENCES auth.users(id)` foreign keys (010) — those need REFERENCES
 *     privilege, not ownership, and are already live,
 *   * `auth.uid()` / `auth.jwt()` / `auth.role()` calls in policies,
 *   * an auth-schema statement inside a DO block that catches
 *     insufficient_privilege — the only shape that is safe to ship, and the one
 *     20260920120000 uses to clean up after the previous version of itself.
 *   Dollar-quoted bodies are stripped before scanning, which is exactly the
 *   "inside a guarded DO block" case.
 *
 * Usage: node scripts/check-auth-schema-ddl.mjs   (exit 1 = something to fix)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCAN_DIR = path.join(ROOT, 'supabase');

/** [label, regex, why it is rejected] */
const RULES = [
  ['ALTER TABLE auth.*', /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?auth\s*\.\s*[A-Za-z_"]/i,
    'ALTER TABLE needs ownership; auth tables are owned by supabase_auth_admin'],
  ['CREATE TRIGGER … ON auth.*', /CREATE\s+(?:CONSTRAINT\s+)?TRIGGER[^;]{0,300}?ON\s+auth\s*\./i,
    'CREATE TRIGGER needs ownership (or the TRIGGER privilege) on an auth table'],
  ['DROP TRIGGER … ON auth.*', /DROP\s+TRIGGER[^;]{0,200}?ON\s+auth\s*\./i,
    'DROP TRIGGER needs ownership of the auth table'],
  ['CREATE INDEX ON auth.*', /CREATE\s+(?:UNIQUE\s+)?INDEX[^;]{0,200}?ON\s+auth\s*\./i,
    'CREATE INDEX needs ownership of the auth table'],
  ['COMMENT ON auth.*', /COMMENT\s+ON\s+(?:TABLE|COLUMN|VIEW)\s+auth\s*\./i,
    'COMMENT ON needs ownership of the auth object'],
  ['GRANT/REVOKE on auth.*', /\b(?:GRANT|REVOKE)\b[^;]{0,200}?\bON\s+(?:SCHEMA\s+)?(?:TABLE\s+|ALL\s+TABLES\s+IN\s+SCHEMA\s+)?auth\b/i,
    'GRANT/REVOKE on an auth object needs ownership or grant option'],
  ['DROP/TRUNCATE auth.*', /\b(?:DROP\s+TABLE|TRUNCATE)\s+(?:IF\s+EXISTS\s+)?auth\s*\./i,
    'DROP/TRUNCATE needs ownership of the auth table'],
  ['CREATE object inside schema auth', /CREATE\s+(?:OR\s+REPLACE\s+)?(?:FUNCTION|PROCEDURE|VIEW|SCHEMA)\s+auth\s*\./i,
    'creating objects in the auth schema needs CREATE on it (permission denied for schema auth)'],
  ['ALTER … OWNER (auth)', /ALTER\s+(?:TABLE|VIEW|FUNCTION)\s+auth\s*\.[^;]{0,200}?OWNER\s+TO/i,
    'reassigning an auth object needs ownership or superuser'],
  ['view over auth.*', /CREATE\s+(?:OR\s+REPLACE\s+)?VIEW[^;]{0,600}?\bFROM\s+auth\s*\./i,
    'a public view over auth.* must be security_definer to be readable by service_role, '
    + 'which advisor rule 0010_security_definer_view flags — build it on public tables instead'],
];

/** Strip block comments, line comments and every dollar-quoted body. */
function stripToTopLevelSql(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, '')
    .replace(/\$([A-Za-z_][A-Za-z0-9_]*)?\$[\s\S]*?\$\1\$/g, (m) => m.replace(/[^\n]/g, ' '));
}

const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir).sort()) {
    const p = path.join(dir, entry);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.sql')) files.push(p);
  }
})(SCAN_DIR);

let violations = 0;
for (const file of files) {
  const raw = readFileSync(file, 'utf8');
  const code = stripToTopLevelSql(raw);
  for (const [label, re, why] of RULES) {
    const m = code.match(re);
    if (!m) continue;
    violations++;
    // Point at the real line, not the stripped copy's.
    const line = code.slice(0, m.index).split('\n').length;
    const rel = path.relative(ROOT, file);
    console.error(`\n✖ ${rel}:${line} — ${label}`);
    console.error(`  ${why}.`);
    console.error(`  On hosted Supabase this dies with "must be owner of table users" (42501)`);
    console.error(`  and fails the Supabase Preview / merge check for every branch.`);
    console.error(`  Fix: keep it in public (a view or table over public tables), or if it must`);
    console.error(`  touch auth.*, run it inside a DO block that catches insufficient_privilege`);
    console.error(`  and downgrades to a NOTICE/WARNING — see 20260920120000 section 1b.`);
    console.error(`  Offending text: ${m[0].replace(/\s+/g, ' ').slice(0, 120)}`);
  }
}

if (violations > 0) {
  console.error(`\n[check-auth-schema-ddl] ${violations} auth-schema statement(s) the platform cannot run.`);
  process.exit(1);
}
console.log(`[check-auth-schema-ddl] ${files.length} SQL files scanned — no owner-only auth-schema DDL ✔`);
