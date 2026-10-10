#!/usr/bin/env node
/**
 * Re-sync the derived question-bank artifacts after editing questions in place
 * (e.g. rewriting explanations with scripts/solutions/*).
 *
 * Canonical input:   data/question-banks/jee-main-pyq.json
 * Refreshed outputs: data/question-banks/tests.json               (JEE tests embed full question objects)
 *                    data/question-banks/install-bundle.json      (JEE/WBJEE server installer / local seed)
 *                    data/question-banks/supabase/seed_question_banks.sql
 * The NEET PYQ bank is generated separately (scripts/build-neet-pyq-bank.mjs)
 * and is not embedded in these outputs.
 *
 * Usage: node scripts/refresh-question-bank-derivatives.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSql } from './build-question-banks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'question-banks');
const read = (name) => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
const write = (name, data) => {
  const p = path.join(DIR, name);
  fs.writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
  console.log(`wrote ${path.relative(ROOT, p)} (${(fs.statSync(p).size / 1024).toFixed(0)} KB)`);
};

const canonical = new Map();
for (const q of read('jee-main-pyq.json')) canonical.set(q.id, q);

let replaced = 0;
const sync = (q) => {
  const c = canonical.get(q.id);
  // Preserve non-JEE bundled rows (for example WBJEE), which are sourced from
  // their own canonical archive.
  if (!c) return q;
  replaced += 1;
  return { ...q, ...c, testId: q.testId ?? c.testId };
};

// Retired NEET practice papers are dropped if an older export still carries them.
const tests = read('tests.json')
  .filter((t) => !String(t.id).startsWith('neet-practice-'))
  .map((t) => ({ ...t, questions: t.questions.map(sync) }));
write('tests.json', tests);

const bundle = read('install-bundle.json');
bundle.generatedAt = new Date().toISOString();
bundle.banks = bundle.banks
  .filter((b) => b.id !== 'neet-ug-practice')
  .map((b) => ({ ...b, questions: b.questions.map(sync) }));
write('install-bundle.json', bundle);

write('supabase/seed_question_banks.sql', buildSql(tests, []));
console.log(`synced ${replaced} embedded question copies from ${canonical.size} canonical questions`);
