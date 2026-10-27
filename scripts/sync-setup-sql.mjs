#!/usr/bin/env node
/**
 * sync-setup-sql.mjs — keep the SETUP SQL copies honest (FIX 2026-09-19/S-5).
 *
 * `setup_part1..4.sql` are what the in-app setup page (/setup.html) hands to
 * the user, but they were hand-copied from `supabase/dashboard_setup.sql` and
 * had drifted (the copies were missing the whole 015b→022 hardening round while
 * the canonical file moved on). Two sources of truth with no tool = drift
 * guaranteed. The full `dashboard_setup.sql` is served from the canonical file
 * itself — there is NO second copy any more.
 *
 * This script REGENERATES the four split parts from the canonical one, and
 * `--check` verifies they are in sync (used by `npm run check:setup-sql`).
 *
 * Part boundaries follow the shipped layout: the parts split BEFORE the FILEs
 * listed in PART_ANCHORS, each part gets the `PART n of 4` banner that the
 * setup page's copy instructions assume.
 *
 *   node scripts/sync-setup-sql.mjs          # rewrite the public copies
 *   node scripts/sync-setup-sql.mjs --check  # exit 1 if they drifted
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'supabase', 'dashboard_setup.sql');
const OUT_DIR = path.join(ROOT, 'supabase', 'setup');
/* Rebalanced 2026-09-19 (S-5): with the old anchors part 4 carried every
 * hardening migration since 012 — 165 KB in one paste, twice the size the
 * original split existed to avoid. These three anchors keep every part under
 * ~85 KB. Each anchor must be a top-level `-- FILE:` marker in the source. */
const PART_ANCHORS = [
  '006_sync_missing_collections.sql',
  '015_fix_security_linter.sql',
  '021_staff_institution_scoping.sql',
];
const partHeader = (n) =>
  `/*\n# ============================================================================\n` +
  `# School-Connect DB SETUP — PART ${n} of 4   (run parts 1 → 4 in order)\n` +
  `# Sirf ek baar. Success aane par agla part.\n` +
  `# ============================================================================\n*/\n\n`;

const src = fs.readFileSync(SRC, 'utf8');
const lines = src.split('\n');

/** Every `-- FILE: <name>` section, split so each chunk starts at its banner. */
const sections = []; // { file, startLine }
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^-- FILE: (\S+)\s*$/);
  if (!m) continue;
  const start = i > 0 && lines[i - 1].startsWith('-- ==========') ? i - 1 : i;
  sections.push({ file: m[1], startLine: start });
}
if (sections.length === 0) {
  console.error('[sync-setup-sql] no `-- FILE:` markers found — refusing to write.');
  process.exit(1);
}
for (const anchor of PART_ANCHORS) {
  if (!sections.some((s) => s.file === anchor)) {
    console.error(`[sync-setup-sql] part anchor "${anchor}" is not in ${path.relative(ROOT, SRC)} anymore.`);
    console.error('[sync-setup-sql] update PART_ANCHORS deliberately, then re-run.');
    process.exit(1);
  }
}

// Preamble = everything before the first section banner. It is pure comment in
// the canonical file; if anyone adds executable SQL there, the parts would
// silently drop it — fail loudly instead.
const preamble = lines.slice(0, sections[0].startLine).join('\n');
const preambleSql = preamble
  .split('\n')
  .filter((l) => l.trim() !== '' && !l.startsWith('#') && !l.startsWith('/*') && !l.startsWith('*/') && !l.startsWith('--'));
if (preambleSql.length > 0) {
  console.error('[sync-setup-sql] preamble contains executable SQL before the first `-- FILE:` marker:');
  for (const l of preambleSql.slice(0, 5)) console.error(`    ${l}`);
  console.error('[sync-setup-sql] move it into a FILE section or fix this script.');
  process.exit(1);
}

// Chunk section indexes: [0..a1) [a1..a2) [a2..a3) [a3..end]
const anchorIdx = PART_ANCHORS.map((anchor) => sections.findIndex((s) => s.file === anchor));
const bounds = [0, ...anchorIdx, sections.length];
const parts = [];
for (let p = 0; p < 4; p++) {
  const from = sections[bounds[p]].startLine;
  const to = bounds[p + 1] < sections.length ? sections[bounds[p + 1]].startLine : lines.length;
  parts.push(lines.slice(from, to).join('\n').trimEnd() + '\n');
}

// `dashboard_setup.sql` is the ONE canonical source of truth. An exact copy
// used to live in supabase/setup/ as well (497 KB of pure duplication); the
// setup page now serves the canonical file directly (see server.ts). Only the
// four split parts are generated here.
const expected = {
  'setup_part1.sql': partHeader(1) + parts[0],
  'setup_part2.sql': partHeader(2) + parts[1],
  'setup_part3.sql': partHeader(3) + parts[2],
  'setup_part4.sql': partHeader(4) + parts[3],
};

const check = process.argv.includes('--check');
if (!check) fs.mkdirSync(OUT_DIR, { recursive: true });
let drifted = [];
for (const [name, content] of Object.entries(expected)) {
  const file = path.join(OUT_DIR, name);
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (current === content) continue;
  drifted.push(name);
  if (check) {
    console.error(`[sync-setup-sql] DRIFT: supabase/setup/${name} does not match supabase/dashboard_setup.sql`);
  } else {
    fs.writeFileSync(file, content);
    console.log(`[sync-setup-sql] wrote supabase/setup/${name} (${(content.length / 1024).toFixed(1)} KB)`);
  }
}
if (check) {
  if (drifted.length) {
    console.error('[sync-setup-sql] run `npm run sync:setup-sql` to regenerate, then commit.');
    process.exit(1);
  }
  console.log('[sync-setup-sql] supabase/setup SQL copies are in sync with supabase/dashboard_setup.sql ✔');
} else if (!drifted.length) {
  console.log('[sync-setup-sql] already in sync — nothing rewritten.');
}
