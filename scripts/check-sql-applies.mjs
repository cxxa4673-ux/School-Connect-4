#!/usr/bin/env node
/**
 * check-sql-applies.mjs — "kya ye SQL sach me chalti hai?" ka jawab.
 *
 * Isolated in-memory PostgreSQL (PGlite) + a thin Supabase shim (auth/storage
 * schemas, the four platform roles, the realtime publication). Never connects
 * to or mutates any real project.
 *
 * WHY THIS EXISTS
 * ---------------
 * The other guards read the SQL as text:
 *   - audit-schema-drift.mjs   : does every column the app writes exist?
 *   - audit-setup-coverage.mjs : do migrations and the setup script name the
 *                                same objects?
 * Neither one ever RUNS the SQL, so three whole classes of breakage sailed
 * through — each of them found by this script on the day it was written:
 *
 *   1. `dashboard_setup.sql` was not re-runnable. Migration 031 dropped the OLD
 *      policy names but not its own, so a second paste died with
 *      `42710: policy "question_update_scoped" for table "questions" already
 *      exists`. The setup page literally tells users to re-paste a part when
 *      one fails, so this was hit in practice.
 *   2. Applying `supabase/migrations/*.sql` in FILENAME order does not work on
 *      a fresh database: the numeric files (003…036) sort before the timestamp
 *      files, but 015 needs a function created by 20260908120000 and 031 needs
 *      a column added by 20260912100001. The authoritative order is the one
 *      encoded by the `-- FILE:` banners in dashboard_setup.sql (see
 *      supabase/migrations/README.md).
 *   3. Nothing proved the two paths CONVERGE — that a project set up from the
 *      script and a project upgraded through migrations end up with the same
 *      tables, columns, policies and triggers.
 *
 * WHAT IT CHECKS
 *   A. dashboard_setup.sql applies cleanly, twice (idempotent).
 *   B. every migration applies cleanly, twice, in the documented order.
 *   C. both databases end up with the SAME schema surface
 *      (tables, columns, policies, triggers, functions, indexes).
 *
 *   node scripts/check-sql-applies.mjs
 *
 * Exit code: 0 = both paths apply and converge, 1 = something is broken.
 */

import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const MIG_DIR = 'supabase/migrations';
const SETUP = path.join('supabase', 'dashboard_setup.sql');

/**
 * The bits of a hosted Supabase project the SQL leans on. Deliberately minimal:
 * if a migration starts needing more than this, that is a portability finding
 * worth seeing, not something to paper over.
 */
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

/**
 * Migration order = the `-- FILE:` banners in dashboard_setup.sql, which is the
 * only place the real chronology (numeric files interleaved with timestamped
 * ones) is written down. Anything not banner-listed is additive and applied
 * after, sorted.
 */
function migrationOrder() {
  const listed = [];
  for (const line of readFileSync(SETUP, 'utf8').split('\n')) {
    const m = line.match(/^-- FILE: (\S+)/);
    if (m && !listed.includes(m[1])) listed.push(m[1]);
  }
  const all = readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql'));
  const known = listed.filter((f) => all.includes(f));
  const rest = all.filter((f) => !known.includes(f)).sort();
  const ghosts = listed.filter((f) => !all.includes(f));
  return { order: [...known, ...rest], rest, ghosts };
}

/**
 * Supabase migration history is keyed by the digits before the first `_`, not
 * the complete filename. Files such as `20260930100000_a.sql` and
 * `20260930100000_b.sql` therefore collide during `supabase db push`, even if
 * the test runner can execute both SQL files in sequence.
 */
function duplicateMigrationVersions() {
  const byVersion = new Map();
  for (const file of readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql')).sort()) {
    const match = file.match(/^(\d+)_/);
    if (!match) continue;
    const files = byVersion.get(match[1]) ?? [];
    files.push(file);
    byVersion.set(match[1], files);
  }
  return [...byVersion.entries()].filter(([, files]) => files.length > 1);
}

/** Everything about the schema that both paths must agree on. */
async function surface(db) {
  const q = async (sql) => (await db.query(sql)).rows.map((r) => Object.values(r).join('.'));
  return {
    tables: await q(`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1`),
    columns: await q(
      `SELECT table_name || '.' || column_name FROM information_schema.columns
        WHERE table_schema='public' ORDER BY 1`
    ),
    policies: await q(
      `SELECT tablename || '.' || policyname FROM pg_policies WHERE schemaname='public' ORDER BY 1`
    ),
    triggers: await q(
      `SELECT c.relname || '.' || t.tgname FROM pg_trigger t
         JOIN pg_class c ON c.oid = t.tgrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE NOT t.tgisinternal AND n.nspname='public' ORDER BY 1`
    ),
    functions: await q(
      `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname='public' ORDER BY 1`
    ),
    indexes: await q(`SELECT indexname FROM pg_indexes WHERE schemaname='public' ORDER BY 1`),
    views: await q(
      `SELECT table_name FROM information_schema.views WHERE table_schema='public' ORDER BY 1`
    ),
  };
}

const fresh = async () => {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  return db;
};

console.log(`\nSQL apply check — real PostgreSQL engine (PGlite)\n${'-'.repeat(68)}`);

let problems = 0;
const fail = (msg) => {
  problems++;
  console.log(`\n❌ ${msg}`);
};

// ---------------------------------------------------------------------------
// A. The fresh-project script, applied twice.
// ---------------------------------------------------------------------------
const setupSql = readFileSync(SETUP, 'utf8');
const setupDb = await fresh();
let setupOk = true;
for (const pass of [1, 2]) {
  try {
    await setupDb.exec(setupSql);
  } catch (err) {
    setupOk = false;
    fail(
      `${SETUP} failed on pass ${pass}: ${err.message}\n` +
        (pass === 2
          ? '   Pass 2 is the re-run case. The setup page tells users to re-paste a\n' +
            '   part when one fails, so every statement must be guarded\n' +
            '   (CREATE TABLE IF NOT EXISTS / DROP POLICY IF EXISTS before CREATE POLICY / …).'
          : '   A brand-new project cannot even be set up.')
    );
    break;
  }
}
if (setupOk) {
  console.log('✅ dashboard_setup.sql applies twice (fresh project + re-paste)');

  // Exercise the C6 fee-ledger trigger as a real authenticated SQL role. A
  // SECURITY DEFINER trigger must not accidentally treat its postgres owner as
  // the caller; non-C6 campus profiles should be rejected, while C6 profiles
  // can append ledger records.
  try {
    const adminId = '00000000-0000-4000-8000-000000000101';
    const principalId = '00000000-0000-4000-8000-000000000102';
    await setupDb.exec(`
      GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
      GRANT INSERT ON public.institution_profile TO authenticated;
      GRANT SELECT ON public.institution_profile_safe TO authenticated;
      SELECT set_config('request.jwt.claims', '{"role":"service_role"}', false);
      INSERT INTO public.profiles (id, name, role, institute_designation)
        VALUES ('${adminId}', 'Records Admin', 'institution_admin', 'administrator'),
               ('${principalId}', 'Principal', 'institution_admin', 'principal');
      INSERT INTO public.institution_profile (id, name)
        VALUES ('${adminId}', 'Records Admin School'), ('${principalId}', 'Principal School');
      SELECT set_config('request.jwt.claim.role', 'authenticated', false);
    `);
    await setupDb.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '${adminId}', false);`);
    let nonC6ColumnHidden = false;
    try {
      await setupDb.query(`SELECT student_fee_ledger FROM public.institution_profile WHERE id = '${adminId}';`);
    } catch (err) {
      nonC6ColumnHidden = /permission denied/i.test(String(err.message));
    }
    const safeProfileRows = await setupDb.query(`SELECT id, name FROM public.institution_profile_safe WHERE id = '${adminId}';`);
    let nonC6ReadRejected = false;
    let nonC6DirectWriteRestricted = false;
    try {
      await setupDb.exec(`UPDATE public.institution_profile SET student_fee_ledger = '[{"id":"test"}]'::jsonb WHERE id = '${adminId}';`);
    } catch (err) {
      nonC6DirectWriteRestricted = /permission denied/i.test(String(err.message));
    }
    try {
      await setupDb.query('SELECT public.read_institution_student_fee_ledger();');
    } catch (err) {
      nonC6ReadRejected = String(err.message).includes('C6 campus capability required');
    }
    let nonC6AppendRejected = false;
    try {
      await setupDb.query(`SELECT public.append_institution_student_fee_ledger('{"id":"unauthorized","studentId":"SC-STU-X","kind":"payment","amountInr":1,"date":"2026-10-01"}'::jsonb);`);
    } catch (err) {
      nonC6AppendRejected = String(err.message).includes('C6 campus capability required');
    }
    await setupDb.exec('RESET ROLE;');
    await setupDb.exec(`SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', '${principalId}', false);`);
    let c6ColumnHidden = false;
    try {
      await setupDb.query(`SELECT student_fee_ledger FROM public.institution_profile WHERE id = '${principalId}';`);
    } catch (err) {
      c6ColumnHidden = /permission denied/i.test(String(err.message));
    }
    const entry = {
      id: 'fee-rpc-test', studentId: 'SC-STU-TEST', studentName: 'Ledger Test',
      kind: 'payment', amountInr: 1200, date: '2026-10-01', recordedAt: '2026-10-01T10:00:00.000Z',
    };
    const entryJson = JSON.stringify(entry).replace(/'/g, "''");
    let c6DirectWriteRestricted = false;
    try {
      await setupDb.exec(`UPDATE public.institution_profile SET student_fee_ledger = '[]'::jsonb WHERE id = '${principalId}';`);
    } catch (err) {
      c6DirectWriteRestricted = /permission denied/i.test(String(err.message));
    }
    const appended = await setupDb.query(
      `SELECT jsonb_array_length(public.append_institution_student_fee_ledger('${entryJson}'::jsonb)) AS count;`,
    );
    const replayed = await setupDb.query(
      `SELECT jsonb_array_length(public.append_institution_student_fee_ledger('${entryJson}'::jsonb)) AS count;`,
    );
    const readable = await setupDb.query('SELECT public.read_institution_student_fee_ledger() AS ledger;');
    await setupDb.exec('RESET ROLE;');
    let appendOnlyEnforced = false;
    try {
      // Run as the table owner but keep the authenticated JWT claims: this
      // isolates the trigger's append-only rule from the column UPDATE grant.
      await setupDb.exec(`UPDATE public.institution_profile SET student_fee_ledger = '[]'::jsonb WHERE id = '${principalId}';`);
    } catch (err) {
      appendOnlyEnforced = String(err.message).includes('append-only');
    }
    if (!nonC6ColumnHidden || !nonC6ReadRejected || !nonC6AppendRejected || !nonC6DirectWriteRestricted || safeProfileRows.rows.length !== 1) {
      throw new Error('non-C6 campus profile could read the private fee ledger or was blocked from the safe institution view');
    }
    if (!c6ColumnHidden || !c6DirectWriteRestricted || Number(appended.rows[0]?.count) !== 1 || Number(replayed.rows[0]?.count) !== 1) {
      throw new Error('C6 fee ledger RPC did not hide the base column, restrict direct writes, or append idempotently');
    }
    if (!Array.isArray(readable.rows[0]?.ledger) || readable.rows[0].ledger.length !== 1) {
      throw new Error('C6 campus profile could not read the fee ledger through the capability RPC');
    }
    if (!appendOnlyEnforced) throw new Error('a C6 campus profile was allowed to remove existing student fee records');
    console.log('✅ student fee ledger SQL enforces private C6 reads, atomic idempotent writes, and append-only records');
  } catch (err) {
    try { await setupDb.exec('RESET ROLE;'); } catch { /* leave the main schema audit usable */ }
    fail(`student_fee_ledger capability trigger behavior failed: ${err.message}`);
  }
}

// ---------------------------------------------------------------------------
// B. Every migration, in the documented order, applied twice.
// ---------------------------------------------------------------------------
const { order, rest, ghosts } = migrationOrder();
if (ghosts.length) fail(`dashboard_setup.sql names migrations that do not exist: ${ghosts.join(', ')}`);
const duplicateVersions = duplicateMigrationVersions();
if (duplicateVersions.length) {
  fail(
    'duplicate migration version prefix(es) — Supabase keys schema_migrations by this prefix:\n' +
      duplicateVersions.map(([version, files]) => `     - ${version}: ${files.join(', ')}`).join('\n')
  );
}

const migDb = await fresh();
let migOk = duplicateVersions.length === 0;
if (migOk) for (const pass of [1, 2]) {
  for (const file of order) {
    try {
      await migDb.exec(readFileSync(path.join(MIG_DIR, file), 'utf8'));
    } catch (err) {
      migOk = false;
      fail(
        `${MIG_DIR}/${file} failed on pass ${pass}: ${err.message}\n` +
          '   Order used is the `-- FILE:` order in dashboard_setup.sql\n' +
          '   (see supabase/migrations/README.md — filename order does NOT work).'
      );
      break;
    }
  }
  if (!migOk) break;
}
if (migOk) {
  console.log(
    `✅ all ${order.length} migrations apply twice in the documented order` +
      (rest.length ? ` (${rest.length} unbannered file(s) applied last: ${rest.join(', ')})` : '')
  );
}

// ---------------------------------------------------------------------------
// C. Do the two paths converge?
// ---------------------------------------------------------------------------
if (setupOk && migOk) {
  const a = await surface(setupDb);
  const b = await surface(migDb);
  let converged = true;
  for (const kind of Object.keys(a)) {
    const onlySetup = a[kind].filter((x) => !b[kind].includes(x));
    const onlyMig = b[kind].filter((x) => !a[kind].includes(x));
    if (onlySetup.length || onlyMig.length) {
      converged = false;
      problems += onlySetup.length + onlyMig.length;
      console.log(`\n❌ ${kind} differ between the two paths`);
      if (onlySetup.length)
        console.log(`   only after dashboard_setup.sql (migrations miss these):\n     - ${onlySetup.join('\n     - ')}`);
      if (onlyMig.length)
        console.log(`   only after the migrations (setup script misses these):\n     - ${onlyMig.join('\n     - ')}`);
    }
  }
  if (converged) {
    console.log(
      `✅ both paths converge — identical ${a.tables.length} tables, ${a.columns.length} columns, ` +
        `${a.policies.length} policies, ${a.triggers.length} triggers, ${a.functions.length} functions`
    );
  }
}


// ---------------------------------------------------------------------------
// D. Does the CODE only name tables/columns that the schema actually has?
//
// Steps A–C prove the SQL is sound; they say nothing about whether the client
// agrees with it. audit-schema-drift.mjs covers dataService's WRITABLE_COLUMNS,
// but every hand-written PostgREST call (server routes, one-off services) was
// unchecked — and that is where `questions.created_at` hid: the platform-admin
// question bank ordered by a column no migration ever created, so the route
// answered 500 on every correctly-migrated project until migration 037.
//
// Deliberately conservative: only literal table names and literal column
// references are checked, so a dynamic query is skipped rather than guessed at.
// ---------------------------------------------------------------------------
if (setupOk) {
  const CODE_ROOTS = ['src', 'server.ts'];
  const FILTER_METHODS = 'eq|neq|gt|gte|lt|lte|like|ilike|is|in|contains|containedBy|overlaps|order';

  const walk = (p, out = []) => {
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st) return out;
    if (st.isFile()) {
      if (/\.(ts|tsx)$/.test(p) && !p.includes('__tests__')) out.push(p);
      return out;
    }
    for (const entry of readdirSync(p)) walk(path.join(p, entry), out);
    return out;
  };

  const rows = (await setupDb.query(
    `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'`
  )).rows;
  const schemaCols = new Map();
  for (const r of rows) {
    if (!schemaCols.has(r.table_name)) schemaCols.set(r.table_name, new Set());
    schemaCols.get(r.table_name).add(r.column_name);
  }

/**
 * Top-level keys of the object literal that starts at `start` (the index of a
 * `{`), or of each object in an array literal. Spreads, computed keys and
 * nested objects are skipped — this is a shape check, not a parser.
 */
const objectLiteralKeys = (text, start) => {
  const keys = [];
  const isIdent = (ch) => /[A-Za-z0-9_$]/.test(ch || '');
  for (let i = start; i < text.length; i++) {
    if (text[i] !== '{') continue;
    let depth = 0;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (ch === '{') { depth += 1; continue; }
      if (ch === '}') {
        depth -= 1;
        if (depth === 0) { i = j; break; }
        continue;
      }
      // Depth 1 only: a key directly inside this object, at the start of a
      // property (`{` / `,` then `name:`), never a spread or a call.
      if (depth === 1 && ch === ':' ) {
        let k = j - 1;
        while (k > 0 && /\s/.test(text[k])) k -= 1;
        let name = '';
        while (k > 0 && isIdent(text[k])) { name = text[k] + name; k -= 1; }
        let before = k;
        while (before > 0 && /\s/.test(text[before])) before -= 1;
        if (name && (text[before] === '{' || text[before] === ',')) keys.push(name);
      }
      if (ch === '}' && depth === 0) break;
    }
    // Only the first literal (or the wrapper array) is inspected.
    break;
  }
  return keys;
};

  const findings = [];
  const files = CODE_ROOTS.flatMap((root) => walk(root));
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\.from\(\s*'([A-Za-z_][\w.]*)'\s*\)/g)) {
      const table = m[1];
      // Tables outside `public` (auth.users, storage.objects) are Supabase's own.
      if (table.includes('.')) continue;
      if (!schemaCols.has(table)) {
        findings.push(`${file}: .from('${table}') — no such table or view in public`);
        continue;
      }
      const cols = schemaCols.get(table);
      // Only look until the next `.from(` so a chain is attributed correctly.
      let chunk = src.slice(m.index + m[0].length, m.index + m[0].length + 800);
      const next = chunk.indexOf('.from(');
      if (next > 0) chunk = chunk.slice(0, next);

      for (const f of chunk.matchAll(new RegExp(`\\.(${FILTER_METHODS})\\(\\s*'([\\w.>-]+)'`, 'g'))) {
        const col = f[2];
        // JSON paths (`prefs->theme`) and embedded resources are out of scope.
        if (col.includes('.') || col.includes('-')) continue;
        if (!cols.has(col)) findings.push(`${file}: ${table}.${col} via .${f[1]}() — column does not exist`);
      }
      /**
       * Payload columns: `.insert({ … })`, `.update({ … })`, `.upsert({ … })`,
       * `.insert([{ … }])`.
       *
       * The filter/select checks above catch a READ naming a missing column; a
       * WRITE naming one failed the same way (`42703`) and was invisible here.
       * That whole statement aborts, so a single stale key in one payload —
       * e.g. a column a rename migration dropped — silently stopped the row
       * from being written while the UI said "saved".
       */
      for (const write of chunk.matchAll(/\.(insert|update|upsert|insertMany)\(\s*/g)) {
        const after = chunk.slice(write.index + write[0].length);
        const braceAt = after.search(/\{|\[/);
        if (braceAt === -1 || braceAt > 2) continue; // a variable / a builder, not a literal
        for (const key of objectLiteralKeys(after, braceAt)) {
          if (key.includes('.') || key.includes('-')) continue;
          if (!cols.has(key)) {
            findings.push(`${file}: ${table}.${key} via .${write[1]}() payload — column does not exist`);
          }
        }
      }
      for (const sel of chunk.matchAll(/\.select\(\s*'([^']*)'/g)) {
        const list = sel[1];
        if (list.includes('*') || list.includes('(')) continue;
        for (const raw of list.split(',')) {
          const col = raw.trim().split(':').pop().trim();
          if (!col || col.includes('.') || col.includes('-')) continue;
          if (!cols.has(col)) findings.push(`${file}: ${table}.${col} via .select() — column does not exist`);
        }
      }
    }
  }

  if (findings.length) {
    for (const f of [...new Set(findings)]) fail(f);
    console.log(
      '\n   A PostgREST call naming a missing column fails the WHOLE query with\n' +
        '   `42703 column … does not exist` — add the column (migration + dashboard_setup.sql)\n' +
        '   or stop referencing it.'
    );
  } else {
    console.log(`✅ every table/column named by ${files.length} source files exists in the schema`);
  }
}

// ---------------------------------------------------------------------------
// E. Supabase Database Linter performance rules (0003, 0006, 0009).
// ---------------------------------------------------------------------------
if (setupOk && migOk) {
  const policies = (
    await setupDb.query(
      `SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
         FROM pg_policies
        WHERE schemaname = 'public'
        ORDER BY tablename, policyname`
    )
  ).rows;

  const initPlanFindings = [];
  for (const p of policies) {
    for (const expr of [p.qual, p.with_check]) {
      if (!expr) continue;
      const stripped = expr.replace(
        /\(\s*SELECT\s+(?:auth\.(?:uid|role|jwt)\(\)|current_setting\([^)]+\))(?:\s+AS\s+\w+)?\s*\)/gi,
        '__WRAPPED__'
      );
      if (/auth\.(uid|role|jwt)\(\)|current_setting\(/i.test(stripped)) {
        initPlanFindings.push(`${p.tablename}.${p.policyname}`);
      }
    }
  }
  if (initPlanFindings.length) {
    for (const f of [...new Set(initPlanFindings)]) {
      fail(`0003_auth_rls_initplan: ${f} calls auth.<fn>()/current_setting() without (select ...)`);
    }
  }

  const lintRoles = [
    'anon',
    'authenticated',
    'service_role',
    'authenticator',
    'dashboard_user',
    'supabase_privileged_role',
  ];
  const lintCmds = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'];
  const multiPermFindings = [];
  for (const t of [...new Set(policies.map((p) => p.tablename))]) {
    for (const r of lintRoles) {
      for (const c of lintCmds) {
        const matching = policies.filter(
          (p) =>
            p.tablename === t &&
            p.permissive === 'PERMISSIVE' &&
            (p.roles.includes('public') || p.roles.includes(r)) &&
            (p.cmd === 'ALL' || p.cmd === c)
        );
        if (matching.length > 1) {
          multiPermFindings.push(`${t} (${r} ${c}): ${matching.map((m) => m.policyname).join(', ')}`);
        }
      }
    }
  }
  if (multiPermFindings.length) {
    for (const f of multiPermFindings) {
      fail(`0006_multiple_permissive_policies: ${f}`);
    }
  }

  const dupIdxRows = (
    await setupDb.query(
      `SELECT c.relname AS tablename, array_agg(i.relname ORDER BY i.relname) AS index_names
         FROM pg_index x
         JOIN pg_class c ON c.oid = x.indrelid
         JOIN pg_class i ON i.oid = x.indexrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
        GROUP BY n.nspname, c.relname, x.indkey, x.indclass, x.indoption,
                 pg_get_expr(x.indexprs, x.indrelid), pg_get_expr(x.indpred, x.indrelid)
       HAVING count(*) > 1`
    )
  ).rows;
  if (dupIdxRows.length) {
    for (const d of dupIdxRows) {
      fail(`0009_duplicate_index: ${d.tablename} has identical indexes {${d.index_names.join(', ')}}`);
    }
  }

  if (!initPlanFindings.length && !multiPermFindings.length && !dupIdxRows.length) {
    console.log('✅ Supabase database linter clean (0 auth_rls_initplan, 0 multiple_permissive_policies, 0 duplicate_index)');
  }
}

await setupDb.close();
await migDb.close();

console.log(`\n${'-'.repeat(68)}`);
console.log(
  problems
    ? `BROKEN: ${problems} problem(s). Fix the SQL above before anyone runs it on a real project.`
    : 'CLEAN: fresh setup and the migration path both apply, twice, and match.'
);
console.log('');
process.exit(problems ? 1 : 0);
