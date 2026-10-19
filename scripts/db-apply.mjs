#!/usr/bin/env node
/**
 * db-apply.mjs — repo ke SQL files ko seedha Postgres me apply karta hai.
 *
 * ============================================================================
 * YE KYUN HAI (aur ye kaise "GitHub → Postgres" banata hai)
 * ============================================================================
 * School-Connect ka schema do jagah hai: `supabase/setup/dashboard_setup.sql`
 * (poora schema, SQL editor se manual) aur `supabase/migrations/*.sql` (88
 * files). Demo data dalna ab tak manual tha — SQL editor kholo, paste karo,
 * run karo. Har preview pe ye dohrana padta tha.
 *
 * Ye script usko deploy ka hissa bana deti hai:
 *
 *     git push  →  Render build  →  npm run seed:demo  →  Postgres me demo data
 *
 * Koi dashboard, koi copy-paste nahi. SQL file repo me rehti hai (reviewable,
 * diff-able), database connection sirf ek env var (`DATABASE_URL`) se milti hai.
 *
 * ============================================================================
 * KAUNSI FILE KAB CHALTI HAI
 * ============================================================================
 *   npm run seed:demo   → supabase/seed.sql (har deploy pe dobara — demo reset)
 *                         Zaroori: SEED_DEMO_DATA=true
 *
 *   npm run db:migrate  → supabase/migrations/*.sql (sirf NAYI files, ek baar)
 *
 *   npm run db:status   → kya applied hai, kya pending hai (koi write nahi)
 *
 *   node scripts/db-apply.mjs supabase/any_file.sql   → koi bhi ek file
 *
 * ============================================================================
 * SURAKSHA (prod DB me galti se demo data na jaye)
 * ============================================================================
 * 1. `seed` naam ki file tab hi chalegi jab SEED_DEMO_DATA=true ho.
 * 2. Agar DATABASE_URL aur SUPABASE_URL ka host same hai (matlab tum production
 *    project hi target kar rahe ho) to seed RUK jayega — jab tak tum jaan kar
 *    SEED_ALLOW_PROD=1 na set karo. Is repo ki "zero fake data policy" hai:
 *    demo kabhi production Supabase me nahi jana chahiye.
 * 3. Har file ek transaction me chalti hai — beech me error aaya to kuch bhi
 *    aadha-absorbed nahi hota.
 * 4. Ledger table (`_sc_sql_ledger`) checksum rakhta hai, isliye migration
 *    dobara nahi chalti; seed `--force` se chalti hai (demo ka reset yahi hai).
 *
 * Exit codes: 0 = chal gaya ya skip hua, 1 = error.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LEDGER_TABLE = process.env.DB_LEDGER_TABLE || '_sc_sql_ledger';

// ── CLI parsing ────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const has = (...flags) => flags.some((f) => argv.includes(f));

const help = `
School-Connect — SQL files ko Postgres me apply karo.

  node scripts/db-apply.mjs [options] [file.sql ...]

Options:
  --dir <folder>   Folder ki saari .sql files (sorted) apply karo
  --force          Already-applied files ko bhi dobara chalao (demo reset)
  --status         Sirf dikhao kya applied hai / pending hai, kuch likho mat
  --bootstrap      Migrations ko "pehle se applied" mark karo bina chalaye
                   (tab use karo jab schema pehle se dashboard_setup.sql se
                   lag chuka ho — warna 88 purani migrations dobara chalengi)
  --strict         DATABASE_URL na mile to fail karo (default: warn + exit 0)
  --help           Ye message

Examples:
  npm run seed:demo                      # demo data (SEED_DEMO_DATA=true)
  npm run db:migrate                     # sirf nayi migrations
  npm run db:status                      # kya pending hai
  npm run db:bootstrap                   # pehle se lage schema ko baseline banao
  node scripts/db-apply.mjs supabase/setup/dashboard_setup.sql
`;

if (has('--help', '-h')) {
  console.log(help);
  process.exit(0);
}

const force = has('--force');
const statusOnly = has('--status');
const bootstrap = has('--bootstrap');
const strict = has('--strict');

function dirOption() {
  const i = argv.indexOf('--dir');
  return i >= 0 && argv[i + 1] ? argv[i + 1] : null;
}
const dirArg = dirOption();
const files = argv.filter(
  (a) => !a.startsWith('--') && a !== dirArg && /\.(sql)$/i.test(a)
);

// ── Target file list banao ─────────────────────────────────────────────────
function resolveTargets() {
  const out = [];
  if (dirArg) {
    const abs = path.resolve(ROOT, dirArg);
    if (!fs.existsSync(abs)) {
      console.error(`[db-apply] folder nahi mila: ${dirArg}`);
      process.exit(1);
    }
    for (const name of fs.readdirSync(abs).sort()) {
      if (/\.sql$/i.test(name)) out.push(path.join(abs, name));
    }
  }
  for (const f of files) {
    const abs = path.resolve(ROOT, f);
    if (!fs.existsSync(abs)) {
      console.error(`[db-apply] file nahi mili: ${f}`);
      process.exit(1);
    }
    if (!out.includes(abs)) out.push(abs);
  }
  return out;
}

let targets = resolveTargets();

// Default (koi arg nahi) = seed. Isse `npm run seed:demo` chhota rehta hai.
if (targets.length === 0) targets = [path.join(ROOT, 'supabase', 'seed.sql')];

const isSeedRun = targets.some((f) => /seed/i.test(path.basename(f)));

// ── Seed gating ────────────────────────────────────────────────────────────
const truthy = (v) => ['1', 'true', 'yes', 'on'].includes(String(v || '').toLowerCase());

if (isSeedRun && !statusOnly) {
  if (!truthy(process.env.SEED_DEMO_DATA)) {
    console.log(
      '[db-apply] SEED_DEMO_DATA=true nahi hai — demo seed skip kar raha hoon.\n' +
        '           Demo data chahiye to Render/env me SEED_DEMO_DATA=true set karo.'
    );
    process.exit(0);
  }
}

// ── Connection string ──────────────────────────────────────────────────────
const databaseUrl =
  process.env.DATABASE_URL ||
  process.env.SUPABASE_DB_URL ||
  process.env.POSTGRES_URL ||
  '';

if (!databaseUrl) {
  const msg =
    '[db-apply] DATABASE_URL set nahi hai — kuch bhi apply nahi kiya.\n' +
    '           Supabase Dashboard → Project Settings → Database →\n' +
    '           Connection string (URI) → use copy karke DATABASE_URL me dalo.';
  if (strict) {
    console.error(msg);
    process.exit(1);
  }
  console.warn(msg + '\n           (--strict diya hota to main fail kar deta.)');
  process.exit(0);
}

// ── Production guard ───────────────────────────────────────────────────────
function hostOf(value) {
  try {
    const raw = String(value).trim();
    const withoutProto = raw.includes('//') ? raw.split('//')[1] : raw;
    const authority = withoutProto.split('/')[0].split('@').pop();
    return authority.split(':')[0].toLowerCase();
  } catch {
    return '';
  }
}

if (isSeedRun && !statusOnly) {
  const appHost = hostOf(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '');
  const dbHost = hostOf(databaseUrl);
  if (appHost && dbHost && appHost === dbHost && !truthy(process.env.SEED_ALLOW_PROD)) {
    console.error(
      '[db-apply] RUK GAYA — seed ka target wahi database hai jisko app production me use karta hai\n' +
        `           (SUPABASE_URL host = ${appHost}, DATABASE_URL host = ${dbHost}).\n\n` +
        '           Is repo ki policy hai: demo data kabhi production Supabase me nahi jata.\n' +
        '           Do raaste:\n' +
        '             1. Alag DEMO Supabase project banao aur uski connection string do. (sahi tareeka)\n' +
        '             2. Jaante-bujhte yahi project use karna hai to SEED_ALLOW_PROD=1 set karo.'
    );
    process.exit(1);
  }
  if (truthy(process.env.SEED_ALLOW_PROD)) {
    console.warn('[db-apply] ⚠️  SEED_ALLOW_PROD=1 — demo data production database me ja raha hai.');
  }
}

// ── SQL cleaning ───────────────────────────────────────────────────────────
/**
 * File ke apne BEGIN/COMMIT hata do — hum khud transaction chalayenge, warna
 * Postgres "there is already a transaction in progress" warning deta hai.
 * Supabase ke SQL editor se copy kiye files me aksar ye pehle se hote hain.
 */
function stripOuterTransaction(sql) {
  let out = sql.trim();
  out = out.replace(/^\s*BEGIN\s*;\s*/i, '');
  out = out.replace(/^\s*START\s+TRANSACTION\s*;\s*/i, '');
  out = out.replace(/;\s*COMMIT\s*;?\s*$/i, ';');
  out = out.replace(/^\s*COMMIT\s*;\s*$/i, '');
  return out.trim();
}

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

/**
 * Ledger row upsert.
 *
 * $1/$2 parameters ki jagah literals — Supabase ka transaction-mode pooler
 * (port 6543) prepared statements support nahi karta, aur ye script Render
 * jaise host se pooler ke through hi connect karegi. `escapeLiteral` se SQL
 * injection ka raasta band rehta hai.
 */
function upsertLedger(relPath, sum) {
  return `INSERT INTO ${LEDGER_TABLE} (path, sha256) VALUES (${client_escape(
    relPath
  )}, ${client_escape(sum)})
   ON CONFLICT (path) DO UPDATE SET sha256 = EXCLUDED.sha256, applied_at = now();`;
}

// pg ka escapeLiteral instance method hai, par yahan helper chahiye —
// isliye ek chhota, safe implementation (single-quote escape + E'' form).
function client_escape(value) {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

/**
 * Connection string ki pehli nazar me jaanch. Supabase ka DIRECT connection
 * IPv6-only hota hai (IPv4 paid add-on hai), isliye Render/Railway jaisi
 * IPv4-only jagah se `db.<ref>.supabase.co` fail hota hai. Ye warning usi
 * 30-minute-debugging wali problem ko 10 second me bata deti hai.
 */
function warnAboutConnection() {
  const h = hostOf(databaseUrl);
  if (/^db\.[a-z0-9]+\.supabase\.co$/i.test(h)) {
    console.warn(
      '[db-apply] ⚠️  Direct connection (db.<ref>.supabase.co) use kar rahe ho — ye IPv6-only hai.\n' +
        '           Render/Railway jaise IPv4 host se ye connect nahi hoga.\n' +
        '           Supabase Dashboard → Connect → "Session pooler" (port 5432)\n' +
        '           ya "Transaction pooler" (port 6543) ki string use karo:\n' +
        '           postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres'
    );
  }
  if (/pooler\.supabase\.com/i.test(h) && /:6543/.test(databaseUrl)) {
    console.warn(
      '[db-apply] ℹ️  Transaction pooler (6543) — prepared statements support nahi karta.\n' +
        '           Ye script unhe use nahi karti, isliye theek chalegi.'
    );
  }
}

// ── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const client = new pg.Client({
    connectionString: databaseUrl,
    // Supabase pooler/direct par TLS chalta hai; self-signed cert local test me
    // aa sakta hai, isliye rejectUnauthorized ko env se control karne dete hain.
    ssl: /sslmode=disable/i.test(databaseUrl)
      ? false
      : { rejectUnauthorized: !truthy(process.env.DB_ALLOW_SELF_SIGNED) },
    connectionTimeoutMillis: 15000,
  });

  warnAboutConnection();
  console.log(`[db-apply] connect kar raha hoon → ${hostOf(databaseUrl) || '(local)'}`);
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS ${LEDGER_TABLE} (
        path       text PRIMARY KEY,
        sha256     text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const { rows: applied } = await client.query(
      `SELECT path, sha256, applied_at FROM ${LEDGER_TABLE};`
    );
    const ledger = new Map(applied.map((r) => [r.path, r]));

    if (statusOnly) {
      console.log(`\n[db-apply] STATUS — ${targets.length} file(s), ledger: ${LEDGER_TABLE}\n`);
      for (const file of targets) {
        const rel = path.relative(ROOT, file);
        const body = stripOuterTransaction(fs.readFileSync(file, 'utf8'));
        const sum = sha256(body);
        const rec = ledger.get(rel);
        if (!rec) console.log(`  PENDING   ${rel}`);
        else if (rec.sha256 !== sum)
          console.log(`  CHANGED   ${rel}  (applied ${new Date(rec.applied_at).toISOString()})`);
        else console.log(`  applied   ${rel}  (${new Date(rec.applied_at).toISOString()})`);
      }
      console.log('');
      // Baki ledger entries jo ab repo me nahi hain.
      const known = new Set(targets.map((f) => path.relative(ROOT, f)));
      const orphan = applied.filter((r) => !known.has(r.path));
      if (orphan.length) {
        console.log('  (ledger me hain par ab repo me nahi:)');
        for (const o of orphan) console.log(`  orphan    ${o.path}`);
      }
      return;
    }

    let done = 0;
    let skipped = 0;

    for (const file of targets) {
      const rel = path.relative(ROOT, file);
      const raw = fs.readFileSync(file, 'utf8');
      const body = stripOuterTransaction(raw);
      if (!body) {
        console.log(`[db-apply] khali hai, skip: ${rel}`);
        continue;
      }
      const sum = sha256(body);
      const rec = ledger.get(rel);

      if (rec && rec.sha256 === sum && !force) {
        skipped += 1;
        console.log(`[db-apply] pehle se applied, skip: ${rel}`);
        continue;
      }

      if (bootstrap) {
        // NOTE: parameters ($1) jaan-bujhkar nahi use kiye — Supabase ka
        // transaction-mode pooler prepared statements support nahi karta.
        await client.query(upsertLedger(rel, sum));
        skipped += 1;
        console.log(`[db-apply] baseline mark kiya (bina chalaye): ${rel}`);
        continue;
      }

      const started = Date.now();
      try {
        await client.query('BEGIN');
        await client.query(body);
        await client.query(upsertLedger(rel, sum));
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        console.error(`\n[db-apply] ❌ FAIL: ${rel}`);
        console.error(`           ${err.message || err}`);
        if (err.position) console.error(`           position: ${err.position}`);
        process.exitCode = 1;
        return;
      }
      done += 1;
      console.log(`[db-apply] ✅ ${rel}  (${Date.now() - started}ms)`);
    }

    console.log(`\n[db-apply] khatam — ${done} apply, ${skipped} skip.\n`);
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err) => {
  console.error('[db-apply] connection/query error:', err.message || err);
  process.exit(1);
});
