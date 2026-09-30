#!/usr/bin/env node
/**
 * Schema drift audit — kya database me wo tables/columns hain jo frontend likhta hai?
 *
 * `WRITABLE_COLUMNS` in src/services/dataService.ts is the app's contract:
 * every field listed there is sent to Supabase on every write. If the database
 * is missing one, PostgREST rejects the write with "Could not find the 'x'
 * column of 'y' in the schema cache" — and `dataService` silently drops that
 * column and retries, so the app keeps running with a feature quietly dead.
 *
 * That is exactly how migrations 020 and 021 went missing from
 * `dashboard_setup.sql` for weeks without anyone noticing. This script makes
 * the drift impossible to miss.
 *
 * Usage:
 *   node scripts/audit-schema-drift.mjs            # migrations/ vs the code
 *   node scripts/audit-schema-drift.mjs --setup    # dashboard_setup.sql vs the code
 *
 * Covers TABLE_MAP/WRITABLE_COLUMNS (dataService) AND the tables written
 * directly by their own services (calls, profiles.preferences).
 *
 * Exit code: 0 = no drift, 1 = drift found.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { stripSqlComments } from './lib/sql-comments.mjs';

const MIG_DIR = 'supabase/migrations';
const args = process.argv.slice(2);
/** Audit the "fresh project" script instead of the migration folder. */
const useSetup = args.includes('--setup');

const files = useSetup
  ? [path.join('supabase', 'dashboard_setup.sql')]
  : readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(MIG_DIR, f));

/** table -> Map(column -> declared type) */
const schema = new Map();

function addCol(table, col, type) {
  if (!schema.has(table)) schema.set(table, new Map());
  const cols = schema.get(table);
  if (!cols.has(col)) cols.set(col, type || '');
}

for (const file of files) {
  // Comments contain prose that mentions column names — strip both kinds.
  //
  // `--` line comments MUST go too, not just `/* */`: a column that follows a
  // comment ends up in the same comma-separated chunk as that comment, and the
  // chunk then starts with `--`, so it never matched the column regex. That
  // silently dropped real columns (e.g. `calls.kind`, which sits directly under
  // `-- 'audio' | 'video'`) and reported them as missing.
  const sql = stripSqlComments(readFileSync(file, 'utf8'));
  let m;

  // CREATE TABLE [IF NOT EXISTS] name ( ... );
  const createRe =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*?)\n\);/gi;
  while ((m = createRe.exec(sql)) !== null) {
    const [, table, body] = m;
    // Split the column list on top-level commas only (arrays like text[] and
    // nested parens must not be treated as separators).
    const parts = [];
    let depth = 0;
    let cur = '';
    for (const ch of body) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
      cur += ch;
    }
    parts.push(cur);
    for (const raw of parts) {
      const line = raw.trim();
      if (!line) continue;
      if (/^(PRIMARY\s+KEY|UNIQUE|CONSTRAINT|FOREIGN\s+KEY|CHECK)\b/i.test(line)) continue;
      const cm = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+(.*)$/);
      if (cm) addCol(table, cm[1], cm[2].replace(/\s+/g, ' ').trim());
    }
  }

  // ALTER TABLE name ADD COLUMN [IF NOT EXISTS] a type, ADD COLUMN b type;
  const alterRe =
    /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)\s+([\s\S]*?);/gi;
  while ((m = alterRe.exec(sql)) !== null) {
    const [, table, inner] = m;
    if (!/ADD\s+COLUMN/i.test(inner)) continue;
    for (const part of inner.split(',').map((s) => s.trim())) {
      const pm = part.match(
        /ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s+([^;,]+)/i
      );
      if (pm) addCol(table, pm[1], pm[2].replace(/\s+/g, ' ').trim());
    }
  }
}

// ---- What the frontend writes ------------------------------------------------
const ds = readFileSync(path.join('src', 'services', 'dataService.ts'), 'utf8');
const toSnake = (k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** camelCase field lists, comments stripped. */
const writable = {};
{
  const start = ds.indexOf('export const WRITABLE_COLUMNS');
  const block = ds
    .slice(start, ds.indexOf('\n};', start))
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  const re = /^\s{2}([a-zA-Z0-9_]+):\s*\[([\s\S]*?)\],?$/gm;
  let m;
  while ((m = re.exec(block)) !== null) {
    writable[m[1]] = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  }
}

const tableMap = {};
{
  const start = ds.indexOf('export const TABLE_MAP');
  const block = ds.slice(start, ds.indexOf('} as const;', start));
  for (const m of block.matchAll(/^\s{2}([a-zA-Z0-9_]+):\s*'([^']+)',/gm)) tableMap[m[1]] = m[2];
}

/** Columns written outside dataService (hand-written supabase calls). */
const EXTRA = {
  profiles: ['preferences'], // src/lib/preferences.ts (migration 020)
};

/**
 * Tables that are NOT in TABLE_MAP because they are written by a dedicated
 * service rather than dataService — the call schema
 * (src/services/callService.ts, migration 025) above all.
 *
 * They still have to exist. Without this list the guard would report CLEAN on a
 * `dashboard_setup.sql` that never created `calls`, and calling would fail at
 * runtime with `relation "calls" does not exist` — the exact blind spot that let
 * migrations 020 and 021 go missing for weeks.
 */
const REQUIRED_TABLES = {
  calls: [
    'id', 'channel_id', 'kind', 'status', 'caller_id', 'caller_name',
    'institution_id', 'created_at', 'answered_at', 'ended_at',
    'duration_seconds', 'end_reason',
  ],
  call_participants: [
    'id', 'call_id', 'user_id', 'user_name', 'user_role', 'role', 'state',
    'is_muted', 'is_video_on', 'joined_at', 'left_at', 'created_at',
  ],
  call_signals: [
    'id', 'call_id', 'from_user_id', 'to_user_id', 'kind', 'payload', 'created_at',
  ],
  // Institute Discovery (migration 032) — written ONLY by server routes on the
  // service-role key, never by a collection in dataService. Without this list
  // the audit would call a missing table CLEAN and the join/review endpoints
  // would 500 at runtime with `relation "join_requests" does not exist`.
  join_requests: [
    'id', 'institution_id', 'institution_sc_id', 'institution_name',
    'student_id', 'student_sc_id', 'student_name', 'student_role',
    'standard_class', 'target_exam', 'message', 'status', 'created_at',
    'responded_at',
  ],
  institution_reviews: [
    'id', 'institution_id', 'author_id', 'author_name', 'author_role',
    'author_class', 'rating', 'review_text', 'created_at',
  ],
};

// ---- Report -----------------------------------------------------------------
const source = useSetup ? 'supabase/dashboard_setup.sql' : `${MIG_DIR}/*.sql`;
console.log(`\nSchema drift audit — frontend vs ${source}\n${'-'.repeat(60)}`);

let problems = 0;
for (const [key, fields] of Object.entries(writable)) {
  const table = tableMap[key];
  const db = schema.get(table);
  if (!db) {
    console.log(`\n❌ ${key} -> ${table}: TABLE MISSING ENTIRELY`);
    problems++;
    continue;
  }
  const wanted = [...fields.map((f) => [f, toSnake(f)]), ...(EXTRA[table] || []).map((c) => [c, c])];
  const missing = wanted.filter(([, snake]) => !db.has(snake));
  if (missing.length) {
    console.log(`\n❌ ${key} -> ${table}: ${missing.length} column(s) missing`);
    for (const [camel, snake] of missing) {
      console.log(`     - ${snake}${camel === snake ? '' : `   (app field: ${camel})`}`);
    }
    problems += missing.length;
  } else {
    console.log(`✅ ${key.padEnd(24)} -> ${table.padEnd(26)} ${wanted.length} columns ok`);
  }
}

// Tables no collection maps to, but the app still reads/writes directly.
for (const [table, columns] of Object.entries(REQUIRED_TABLES)) {
  const db = schema.get(table);
  if (!db) {
    console.log(`\n❌ ${table}: TABLE MISSING ENTIRELY (migration 025 not applied)`);
    problems++;
    continue;
  }
  const missing = columns.filter((c) => !db.has(c));
  if (missing.length) {
    console.log(`\n❌ ${table}: ${missing.length} column(s) missing`);
    for (const c of missing) console.log(`     - ${c}`);
    problems += missing.length;
  } else {
    console.log(`✅ ${'(direct)'.padEnd(24)} -> ${table.padEnd(26)} ${columns.length} columns ok`);
  }
}

console.log(`\n${'-'.repeat(60)}`);
console.log(
  problems
    ? `DRIFT: ${problems} missing column(s)/table(s). Apply the matching migration.`
    : 'CLEAN: every column the frontend writes exists in the schema.'
);
console.log(
  useSetup
    ? '\nNote: --setup checks the fresh-project script. If it is clean but the\n' +
      'migration folder is not, a migration was never folded into the script.'
    : '\nNow run with --setup to check the fresh-project script too.'
);
console.log('');
process.exit(problems ? 1 : 0);
