#!/usr/bin/env node
/**
 * Re-sync the derived question-bank artifacts after editing questions in place
 * (e.g. rewriting explanations with scripts/solutions/*).
 *
 * Canonical inputs:  data/question-banks/jee-main-pyq.json, data/question-banks/neet.json,
 *                    data/question-banks/neet-pyq.json (dated NEET-UG papers, optional)
 * Refreshed outputs: data/question-banks/tests.json               (tests embed full question objects)
 *                    data/question-banks/install-bundle.json      (server-side installer / local seed)
 *                    data/question-banks/supabase/seed_question_banks.sql
 *
 * Usage: node scripts/refresh-question-bank-derivatives.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSql, buildPaperSql } from './build-question-banks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'question-banks');
const read = (name) => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
const write = (name, data) => {
  const p = path.join(DIR, name);
  fs.writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
  console.log(`wrote ${path.relative(ROOT, p)} (${(fs.statSync(p).size / 1024).toFixed(0)} KB)`);
};

const optional = (name) => (fs.existsSync(path.join(DIR, name)) ? read(name) : []);
const canonical = new Map();
for (const q of [...read('jee-main-pyq.json'), ...read('neet.json'), ...optional('neet-pyq.json')]) canonical.set(q.id, q);

let replaced = 0;
const sync = (q) => {
  const c = canonical.get(q.id);
  if (!c) throw new Error(`question ${q.id} missing from the canonical files`);
  replaced += 1;
  return { ...q, ...c, testId: q.testId ?? c.testId };
};

const tests = read('tests.json').map((t) => ({ ...t, questions: t.questions.map(sync) }));
write('tests.json', tests);

const bundle = read('install-bundle.json');
bundle.generatedAt = new Date().toISOString();
bundle.banks = bundle.banks.map((b) => ({ ...b, questions: b.questions.map(sync) }));
write('install-bundle.json', bundle);

write('supabase/seed_question_banks.sql', buildSql(tests, []));
// the per-paper pastes (small enough for the Supabase SQL editor) follow the same content
for (const t of tests.filter((x) => String(x.id).startsWith('pyq-neet-ug-'))) {
  write(`supabase/seed_${t.id}.sql`, buildPaperSql(t));
}
console.log(`synced ${replaced} embedded question copies from ${canonical.size} canonical questions`);
