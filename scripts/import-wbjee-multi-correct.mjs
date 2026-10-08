#!/usr/bin/env node
/**
 * Import the WBJEE **Category III (multiple-correct)** questions that the first
 * WBJEE extraction left out (the app only supported `single_correct` then) into
 * `data/question-banks/wbjee-pyq.json`, which `scripts/build-question-banks.mjs`
 * turns into the installable bank.
 *
 * Source: medriid/pyq `pyq_export/wbjee__868013/**\/q_NNNN/payload.json`
 * (a sparse, blobless clone is enough — see data/wbjee-pyq/AUDIT-REPORT.md §7):
 *
 *   git clone --filter=blob:none --sparse --depth 1 https://github.com/medriid/pyq /tmp/medriid
 *   cd /tmp/medriid
 *   git sparse-checkout set --no-cone 'pyq_export/wbjee__868013/**\/*.json' \
 *                                    'pyq_export/wbjee__868013/*' \
 *                                    'pyq_export/wbjee__868013/**\/assets/*'
 *
 * Guarantees, in the order they matter:
 *   1. **Existing ids never change.** The existing array order is preserved and
 *      new records are inserted after the last record of their year; ids
 *      continue the year's existing sequence.
 *   2. **Idempotent.** A record is matched back to its source folder through
 *      `sourceFile`; running twice changes nothing.
 *   3. **The source is verified, not trusted.** `options[].is_correct` and
 *      `correct_answer` letters must agree for every record, and a record whose
 *      answer set is empty / out of range aborts the import instead of shipping
 *      a question that can never be scored.
 *   4. Solution diagrams are copied to `public/question-assets/wbjee/<year>/`
 *      and referenced exactly like the single-correct half of the bank.
 *
 * Usage:
 *   node scripts/import-wbjee-multi-correct.mjs [--source <dir>] [--bank <file>]
 *                                               [--assets <dir>] [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');

const DEFAULT_SOURCE = '/tmp/medriid/pyq_export/wbjee__868013';

function argValue(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const DRY_RUN = process.argv.includes('--dry-run');
const SOURCE_DIR = path.resolve(argValue('--source') || DEFAULT_SOURCE);
const BANK_PATH = path.resolve(argValue('--bank') || path.join(REPO_ROOT, 'data/question-banks/wbjee-pyq.json'));
const ASSETS_ROOT = path.resolve(argValue('--assets') || path.join(REPO_ROOT, 'public/question-assets/wbjee'));

const SUBJECT_BY_NAME = {
  Physics: { subject: 'Physics', code: 'phys', order: 0 },
  Chemistry: { subject: 'Chemistry', code: 'chem', order: 1 },
  Mathematics: { subject: 'Mathematics', code: 'math', order: 2 },
};
const DIFFICULTY_BY_LEVEL = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
const IMG_RE = /<img[^>]*src=["']assets[\\/]([^"']+\.(?:png|jpe?g))["'][^>]*>/gi;

/** `<img src="assets\\st0006_ab.png">` → a local, portable markdown image. */
function rewriteAssets(text, year) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(IMG_RE, (_m, file) => `![fig](/question-assets/wbjee/${year}/${file})`)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\s*\/?\s*(?:b|i|em|strong|p|span|div|sub|sup|u)\s*>/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function assetNames(text) {
  const out = new Set();
  IMG_RE.lastIndex = 0;
  let m;
  while ((m = IMG_RE.exec(String(text || '')))) out.add(m[1]);
  return [...out];
}

function walkPayloads(dir) {
  const files = [];
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name === 'payload.json') files.push(full);
    }
  }
  return files;
}

function main() {
  if (!fs.existsSync(SOURCE_DIR)) {
    throw new Error(
      `Source export not found: ${SOURCE_DIR}\n` +
        "Re-clone it with the sparse checkout command in this file's header.",
    );
  }
  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  if (!Array.isArray(bank)) throw new Error(`${BANK_PATH} must contain a question array.`);

  // A re-run finds its own output through `sourceFile` and skips it, so the
  // import is safe to repeat.
  const alreadyImported = new Map();
  for (const q of bank) {
    if (q && typeof q.sourceFile === 'string') alreadyImported.set(q.sourceFile, q);
  }
  const existingIds = new Set(bank.map((q) => q && q.id).filter(Boolean));
  const lastIndexOfYear = new Map();
  bank.forEach((q, i) => {
    if (q && Number.isInteger(q.year)) lastIndexOfYear.set(q.year, i);
  });

  const perYear = new Map(); // year → { found, added, skipped }
  const candidates = []; // verified but not yet id-assigned
  const failures = [];
  const assetCopies = new Map(); // destination → source

  const bumpStat = (year) => {
    const stat = perYear.get(year) || { found: 0, added: 0, skipped: 0 };
    perYear.set(year, stat);
    return stat;
  };

  for (const file of walkPayloads(SOURCE_DIR).sort()) {
    let payload;
    try {
      payload = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      failures.push(`${path.relative(SOURCE_DIR, file)}: unreadable payload (${err.message})`);
      continue;
    }
    if (payload?.type !== 'multipleCorrect') continue;

    const rel = path.relative(SOURCE_DIR, file).split(path.sep).join('/');
    const year = Number(payload?.tags?.year);
    const stat = bumpStat(year);
    stat.found += 1;

    if (alreadyImported.has(rel)) {
      stat.skipped += 1;
      continue;
    }

    try {
      const subjectInfo = SUBJECT_BY_NAME[payload?.tags?.subject_name];
      const chapter = String(payload?.tags?.chapter_name || '').trim();
      if (!Number.isInteger(year)) throw new Error('missing/invalid year');
      if (!subjectInfo) throw new Error(`unknown subject "${payload?.tags?.subject_name}"`);
      if (!chapter) throw new Error('missing chapter');

      const options = (payload.options || []).map((o) => rewriteAssets(o?.text, year));
      if (options.length !== 4 || options.some((o) => !o)) throw new Error('expected 4 non-empty options');

      const flagKey = options
        .map((_o, i) => (payload.options[i]?.is_correct ? i : -1))
        .filter((i) => i >= 0);
      const letterKey = (payload.correct_answer || [])
        .map((L) => 'ABCD'.indexOf(String(L).trim().toUpperCase()))
        .filter((i) => i >= 0);
      const flagKeyStr = flagKey.join(',');
      const letterKeyStr = [...new Set(letterKey)].sort((a, b) => a - b).join(',');
      if (flagKeyStr !== letterKeyStr) {
        throw new Error(`answer flags [${flagKeyStr}] ≠ correct_answer letters [${letterKeyStr}]`);
      }
      if (!flagKey.length) throw new Error('empty answer key');

      const questionText = rewriteAssets(payload?.question?.text, year);
      if (!questionText) throw new Error('missing question text');

      // Copy the diagrams this record references. Same folder and same file
      // name as the single-correct import, so two questions that share a
      // diagram share one file.
      for (const name of [...assetNames(payload?.solution?.text), ...assetNames(payload?.question?.text)]) {
        const from = path.join(path.dirname(file), 'assets', name);
        const to = path.join(ASSETS_ROOT, String(year), name);
        if (!fs.existsSync(from)) throw new Error(`referenced asset missing: ${name}`);
        if (!assetCopies.has(to)) assetCopies.set(to, from);
      }

      candidates.push({
        rel,
        year,
        subjectInfo,
        chapter,
        record: {
          id: '', // assigned below, once every candidate is known
          testId: `wbjee-${year}-pyq`,
          subject: subjectInfo.subject,
          chapter,
          topic: '',
          examType: 'WBJEE',
          year,
          shiftOrSet: `WBJEE ${year}`,
          questionText,
          questionType: 'multi_correct',
          correctOptionIndex: flagKey[0],
          correctOptionIndices: flagKey.slice().sort((a, b) => a - b),
          options,
          explanation: rewriteAssets(payload?.solution?.text, year),
          difficulty: DIFFICULTY_BY_LEVEL[payload.difficulty] || 'Medium',
          tags: ['WBJEE-PYQ', `WBJEE-${year}`, subjectInfo.subject, chapter, 'Category III'],
          source: 'medriid/pyq (pyq export WBJEE chapterwise)',
          sourceFile: rel,
          addedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      failures.push(`${rel}: ${err.message}`);
    }
  }

  if (failures.length) {
    console.error(`✗ ${failures.length} record(s) failed verification — nothing written:`);
    for (const f of failures.slice(0, 20)) console.error(`  - ${f}`);
    if (failures.length > 20) console.error(`  … and ${failures.length - 20} more`);
    process.exitCode = 1;
    return;
  }

  // The bank numbers its ids per YEAR across every subject (2009: Physics
  // 0001-0040, Chemistry 0041-0080, Mathematics 0081-0160), so new ids keep
  // following that one sequence — subject order first, then the source path.
  const nextNumber = new Map(); // year → next NNNN
  for (const year of new Set(bank.map((q) => q?.year).filter(Number.isInteger))) {
    let max = 0;
    for (const q of bank) {
      if (q?.year === year && typeof q.id === 'string') {
        const m = /-(\d{4})$/.exec(q.id);
        if (m) max = Math.max(max, Number(m[1]));
      }
    }
    nextNumber.set(year, max + 1);
  }

  candidates.sort((a, b) =>
    a.year - b.year ||
    a.subjectInfo.order - b.subjectInfo.order ||
    a.rel.localeCompare(b.rel),
  );
  const newByYear = new Map();
  for (const c of candidates) {
    const n = nextNumber.get(c.year) ?? 1;
    nextNumber.set(c.year, n + 1);
    c.record.id = `wbjee-pyq-${c.year}-${c.subjectInfo.code}-${String(n).padStart(4, '0')}`;
    if (existingIds.has(c.record.id)) throw new Error(`generated id ${c.record.id} already exists`);
    existingIds.add(c.record.id);
    if (!newByYear.has(c.year)) newByYear.set(c.year, []);
    newByYear.get(c.year).push(c.record);
    bumpStat(c.year).added += 1;
  }

  // Preserve the existing array order; append each year's new records right
  // after that year's last existing record.
  const ordered = [];
  bank.forEach((q, i) => {
    ordered.push(q);
    const year = q?.year;
    const fresh = newByYear.get(year);
    if (fresh && lastIndexOfYear.get(year) === i) ordered.push(...fresh);
  });
  for (const [year, records] of newByYear) {
    if (!lastIndexOfYear.has(year)) ordered.push(...records);
  }

  const years = [...perYear.keys()].sort((a, b) => a - b);
  console.log(`Source: ${SOURCE_DIR}`);
  console.log(`Bank:   ${path.relative(REPO_ROOT, BANK_PATH)} (${bank.length} → ${ordered.length} questions)`);
  console.log('year  found  added  skipped');
  for (const y of years) {
    const s = perYear.get(y);
    console.log(`${y}  ${String(s.found).padStart(5)}  ${String(s.added).padStart(5)}  ${String(s.skipped).padStart(7)}`);
  }
  const totals = [...perYear.values()].reduce((a, s) => ({ found: a.found + s.found, added: a.added + s.added, skipped: a.skipped + s.skipped }), { found: 0, added: 0, skipped: 0 });
  console.log(`total ${String(totals.found).padStart(5)}  ${String(totals.added).padStart(5)}  ${String(totals.skipped).padStart(7)}`);

  if (DRY_RUN) {
    console.log('\n--dry-run: no file written, no asset copied.');
    return;
  }

  for (const [to, from] of assetCopies) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (!fs.existsSync(to) || fs.readFileSync(to).length !== fs.statSync(from).size) {
      fs.copyFileSync(from, to);
    }
  }
  fs.writeFileSync(BANK_PATH, JSON.stringify(ordered, null, 2) + '\n');
  console.log(`\n✓ wrote ${path.relative(REPO_ROOT, BANK_PATH)} (+${totals.added} multi-correct), ${assetCopies.size} diagram(s) ensured.`);
  console.log('Next: node scripts/build-question-banks.mjs');
}

main();
