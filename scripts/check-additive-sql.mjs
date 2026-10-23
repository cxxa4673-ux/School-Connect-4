#!/usr/bin/env node
/**
 * check-additive-sql.mjs — migrations must be ADDITIVE, so the previous release
 * keeps working against the same database.
 *
 * WHY THIS EXISTS
 * ---------------
 * This repo keeps frozen release tags (`v1.0.0`, `v2.0.0`, … — see
 * docs/VERSIONING.md). Rolling back is `git checkout v1.0.0`, or "Promote to
 * Production" on the host, and it takes seconds — BUT the database is shared.
 * If a `v2` migration drops a table, drops or renames a column, narrows a type,
 * or adds `NOT NULL` to an existing column, then rolling the CODE back leaves
 * `v1` talking to a schema it no longer understands: the old build boots and
 * every query fails.
 *
 * So the rule is mechanical, not a matter of memory:
 *
 *     v2 may ADD. v2 may never SUBTRACT, RENAME or NARROW.
 *
 * That single rule is the whole reason v1 stays rollback-able. This script
 * enforces it over `supabase/migrations/**`. Anything that shipped before the
 * rule existed is grandfathered in `scripts/additive-sql-baseline.json`, each
 * entry with the reason it is safe; anything NEW fails the gate.
 *
 * HARD (fails the build — data loss, or v1's reads/writes break)
 *   DROP TABLE · DROP COLUMN · TRUNCATE · unscoped DELETE FROM ·
 *   ALTER COLUMN … TYPE · ALTER COLUMN … SET NOT NULL · RENAME TO/COLUMN ·
 *   DROP SCHEMA / TYPE / DOMAIN / EXTENSION
 *
 * ADVISORY (legal, but a row the old build writes may now violate it)
 *   ADD CONSTRAINT … CHECK · ADD COLUMN … NOT NULL without a DEFAULT
 *   These need one thought ("did we backfill? does v1 still write this?").
 *   Existing ones are grandfathered; a new one prints loudly, and `--strict`
 *   turns it into a failure (use that when cutting a release).
 *
 * NOT REPORTED (correctly additive or an idempotent re-declare)
 *   `DROP POLICY/INDEX/VIEW/FUNCTION IF EXISTS` followed by its CREATE,
 *   CREATE TABLE / INDEX / VIEW / FUNCTION, ADD COLUMN (nullable or DEFAULTed),
 *   GRANT, REVOKE, COMMENT.
 *
 * Comments are stripped before scanning, so prose like "we must DROP TABLE
 * eventually" never fails the gate. Dollar-quoted DO bodies are NOT stripped:
 * they execute for real, so a destructive statement inside one is still caught.
 *
 * Usage:
 *   node scripts/check-additive-sql.mjs             # check (default)
 *   node scripts/check-additive-sql.mjs --strict    # new advisories are fatal
 *   node scripts/check-additive-sql.mjs --write     # re-record the baseline
 *                                                   # (only ever to REMOVE
 *                                                   #  entries or to grandfather
 *                                                   #  a reviewed exception)
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const BASELINE_PATH = path.join(ROOT, 'scripts', 'additive-sql-baseline.json');

/**
 * Hard rules: [rule id, regex, why rolling v1 back would break].
 * @type {Array<[string, RegExp, string]>}
 */
export const RULES = [
  ['DROP TABLE', /DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?[A-Za-z_"][\w."]*/gi,
    "the table disappears; v1's queries fail with `relation does not exist`"],
  ['DROP COLUMN', /DROP\s+COLUMN\s+(?:IF\s+EXISTS\s+)?[A-Za-z_"][\w."]*/gi,
    'v1 still SELECTs/INSERTs that column; PostgREST answers 400 for every call that names it'],
  ['TRUNCATE', /TRUNCATE\s+(?:TABLE\s+)?[A-Za-z_"][\w."]*/gi,
    'every row is gone; v1 boots into an empty school'],
  ['DELETE without WHERE', /DELETE\s+FROM\s+[A-Za-z_"][\w."]*\s*;/gi,
    'deletes every row of the table; scope it with a WHERE clause'],
  ['ALTER COLUMN TYPE', /ALTER\s+COLUMN\s+[A-Za-z_"][\w."]*\s+(?:SET\s+DATA\s+)?TYPE\s+[^;]+/gi,
    'a type change rewrites values and can reject the shapes v1 sends'],
  ['SET NOT NULL', /ALTER\s+COLUMN\s+[A-Za-z_"][\w."]*\s+SET\s+NOT\s+NULL/gi,
    'v1 rows that leave the column null now fail to insert'],
  ['RENAME', /ALTER\s+(?:TABLE|COLUMN)\s+[^;]{0,120}?\bRENAME\s+(?:TO|COLUMN)?\s*[A-Za-z_"][\w."]*/gi,
    'v1 asks for the old name'],
  ['DROP SCHEMA/TYPE/DOMAIN/EXTENSION', /\bDROP\s+(?:SCHEMA|TYPE|DOMAIN|EXTENSION)\s+(?:IF\s+EXISTS\s+)?[A-Za-z_"][\w."]*/gi,
    'objects v1 depends on are removed wholesale'],
];

/**
 * Advisory rules: [rule id, regex, why it deserves a second look].
 * @type {Array<[string, RegExp, string]>}
 */
export const ADVISORY_RULES = [
  ['ADD CONSTRAINT … CHECK', /ALTER\s+TABLE\s+[^;]{0,160}?ADD\s+CONSTRAINT\s+[A-Za-z_"][\w."]*\s+CHECK\s*\([^;]*\)/gi,
    'a row v1 already wrote may now violate it — backfill first, then tighten'],
];

/**
 * Strip `-- line` and block comments, keeping line numbering intact.
 * @param {string} sql
 * @returns {string}
 */
export function stripComments(sql) {
  let out = '';
  let i = 0;
  let inBlock = false;
  let inLine = false;
  let inSingle = false;
  while (i < sql.length) {
    const c = sql[i];
    const n = sql[i + 1];
    if (inLine) {
      if (c === '\n') { inLine = false; out += '\n'; } else { out += ' '; }
      i += 1;
      continue;
    }
    if (inBlock) {
      if (c === '*' && n === '/') { inBlock = false; out += '  '; i += 2; continue; }
      out += c === '\n' ? '\n' : ' ';
      i += 1;
      continue;
    }
    if (inSingle) {
      out += c;
      if (c === "'") inSingle = false;
      i += 1;
      continue;
    }
    if (c === '-' && n === '-') { inLine = true; out += '  '; i += 2; continue; }
    if (c === '/' && n === '*') { inBlock = true; out += '  '; i += 2; continue; }
    if (c === "'") { inSingle = true; out += c; i += 1; continue; }
    out += c;
    i += 1;
  }
  return out;
}

const normalise = (text) => text.replace(/\s+/g, ' ').trim();

/**
 * Every match of every rule in one SQL text. Exported so tests can pin it.
 * @param {string} code
 * @param {Array<[string, RegExp, string]>} [rules]
 * @returns {Array<{rule: string, snippet: string, line: number, why: string}>}
 */
export function scanText(code, rules = RULES) {
  const found = [];
  for (const [rule, re, why] of rules) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      const line = code.slice(0, m.index).split('\n').length;
      found.push({ rule, snippet: normalise(m[0]), line, why });
      if (m.index === re.lastIndex) re.lastIndex += 1;
    }
  }
  return found;
}

/**
 * `ADD COLUMN … NOT NULL` **without** a DEFAULT.
 *
 * A regex cannot answer this: the clause ends at the next comma that starts
 * another `ADD COLUMN`, or at the semicolon, and the DEFAULT may sit after the
 * NOT NULL. So each `ADD COLUMN` is read out and judged whole. A defaulted
 * column is genuinely safe (Postgres backfills it for existing rows and v1's
 * inserts inherit it), which is why it is not reported at all.
 * @param {string} code
 * @returns {Array<{rule: string, snippet: string, line: number, why: string}>}
 */
export function scanNotNullColumns(code) {
  const found = [];
  const re = /ALTER\s+TABLE\s+[^;]*?ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?[A-Za-z_"][\w."]*/gi;
  let m;
  while ((m = re.exec(code)) !== null) {
    const rest = code.slice(m.index + m[0].length);
    const end = rest.search(/,\s*ADD\s+COLUMN|;/i);
    const clause = rest.slice(0, end < 0 ? rest.length : end);
    if (!/\bNOT\s+NULL\b/i.test(m[0] + clause)) continue;
    if (/\bDEFAULT\b/i.test(m[0] + clause)) continue;
    const line = code.slice(0, m.index).split('\n').length;
    found.push({
      rule: 'ADD COLUMN … NOT NULL without DEFAULT',
      snippet: normalise(m[0] + clause).slice(0, 160),
      line,
      why: 'v1 inserts that omit the column fail — give it a DEFAULT, or make it nullable',
    });
  }
  return found;
}

const key = (v) => `${v.file}\u0000${v.rule}\u0000${v.snippet}`;

function readBaseline() {
  if (!existsSync(BASELINE_PATH)) return { hard: [], advisory: [] };
  try {
    const parsed = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
    return {
      hard: Array.isArray(parsed?.hard) ? parsed.hard : [],
      advisory: Array.isArray(parsed?.advisory) ? parsed.advisory : [],
    };
  } catch (err) {
    console.error(`[check-additive-sql] ${path.relative(ROOT, BASELINE_PATH)} is not valid JSON: ${err.message}`);
    process.exit(1);
  }
}

/**
 * @returns {{files: string[], hard: Array<{file: string, rule: string, snippet: string, line: number, why: string}>, advisory: Array<{file: string, rule: string, snippet: string, line: number, why: string}>}}
 */
export function collect() {
  const files = readdirSync(MIGRATIONS_DIR).filter((name) => name.endsWith('.sql')).sort();
  const hard = [];
  const advisory = [];
  for (const name of files) {
    const rel = path.join('supabase', 'migrations', name);
    const code = stripComments(readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8'));
    for (const hit of scanText(code, RULES)) hard.push({ ...hit, file: rel });
    for (const hit of [...scanText(code, ADVISORY_RULES), ...scanNotNullColumns(code)]) {
      advisory.push({ ...hit, file: rel });
    }
  }
  return { files, hard, advisory };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const { files, hard, advisory } = collect();
  const baseline = readBaseline();

  if (args.has('--write')) {
    writeFileSync(
      BASELINE_PATH,
      `${JSON.stringify(
        {
          _comment:
            'Grandfathered statements that shipped before the additive rule (CLAUDE.md → Schema compatibility). ' +
            'Every entry must say WHY it is safe to run against a v1 database. Shrink this file; never grow it without a review.',
          hard: hard.map((hit) => ({ file: hit.file, rule: hit.rule, snippet: hit.snippet, why: 'TODO: reason' })),
          advisory: advisory.map((hit) => ({ file: hit.file, rule: hit.rule, snippet: hit.snippet })),
        },
        null,
        2
      )}\n`
    );
    console.log(
      `[check-additive-sql] baseline re-recorded — ${hard.length} hard, ${advisory.length} advisory ` +
        `(${path.relative(ROOT, BASELINE_PATH)}). Fill in every "why".`
    );
    return;
  }

  const baseHard = new Set(baseline.hard.map(key));
  const baseAdvisory = new Set(baseline.advisory.map(key));
  const failures = hard.filter((hit) => !baseHard.has(key(hit)));
  const newAdvisories = advisory.filter((hit) => !baseAdvisory.has(key(hit)));

  const liveHard = new Set(hard.map(key));
  const liveAdvisory = new Set(advisory.map(key));
  const stale =
    baseline.hard.filter((e) => !liveHard.has(key(e))).length +
    baseline.advisory.filter((e) => !liveAdvisory.has(key(e))).length;

  for (const hit of failures) {
    console.error(`\n✖ ${hit.file}:${hit.line} — ${hit.rule}`);
    console.error(`  ${hit.why}.`);
    console.error(`  This breaks rollback: the v1 tag stays on this same database.`);
    console.error(`  Fix: keep it additive (new table / new nullable or DEFAULTed column / new view).`);
    console.error(`  Offending text: ${hit.snippet.slice(0, 120)}`);
  }

  for (const hit of newAdvisories) {
    const text = `${hit.file}:${hit.line} — ${hit.rule}\n  ${hit.why}.`;
    if (args.has('--strict')) console.error(`\n✖ ${text}`);
    else console.warn(`\n  ! ${text}\n    Additive so far, but check that v1 can still write this row.`);
  }

  if (stale) {
    console.warn(
      `\n[check-additive-sql] ${stale} baseline entr${stale === 1 ? 'y is' : 'ies are'} stale ` +
        `(that statement no longer exists). Re-record with --write to shrink the baseline.`
    );
  }

  // `--strict` only promotes NEW advisories: the grandfathered ones were
  // reviewed once, and re-failing on them forever would make the flag unusable.
  const strictFail = args.has('--strict') && newAdvisories.length > 0;
  if (failures.length || strictFail) {
    console.error(
      `\n[check-additive-sql] ${failures.length + (strictFail ? newAdvisories.length : 0)} non-additive statement(s). ` +
        `See CLAUDE.md → "Schema compatibility (v1 must keep working)" and docs/VERSIONING.md.`
    );
    process.exit(1);
  }
  console.log(
    `[check-additive-sql] ${files.length} migration(s) scanned — additive ✔ ` +
      `(${baseline.hard.length} grandfathered, ${baseline.advisory.length} reviewed advisory)`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
