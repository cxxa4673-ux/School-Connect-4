#!/usr/bin/env node
/**
 * import-neet-pyq-paper.mjs
 * ------------------------
 * Normalises a community text-extraction of an official NEET-UG paper into the
 * School-Connect question-bank *source* format
 * (`data/question-banks/sources/neet_pyq_<date>_<sitting>.json`), which
 * `scripts/build-question-banks.mjs` then turns into the bank JSON, the install
 * bundle and the Supabase seed.
 *
 * WHY A SEPARATE SCRIPT
 * ---------------------
 * The JEE pipeline reads a single upstream repo with one file per paper. NEET
 * has no such upstream: the official papers are PDFs, and the only machine
 * readable versions are per-subject extractions kept in third-party repos. This
 * script is the "pull it in once, review it, commit the result" step — the
 * committed source file is what the build consumes, so the build stays offline
 * and reproducible even if the upstream repo disappears.
 *
 * PROVENANCE / LICENCE (recorded into the generated file)
 *   - Questions + answer key: NTA NEET-UG official paper (public exam document).
 *   - Text extraction, chapter/topic tagging and worked solutions: the upstream
 *     repo named by --upstream. Record its commit SHA so the import is
 *     reproducible and so attribution stays accurate.
 *   - Every imported paper must be reviewed before it is published to students
 *     (see data/question-banks/README.md → "NEET PYQ review checklist").
 *
 * USAGE
 *   git clone --depth 1 --filter=blob:none --sparse \
 *     https://github.com/ravishori/i-neet-exam-web /tmp/i-neet
 *   (cd /tmp/i-neet && git sparse-checkout set PYExamPapers/2024/extracted)
 *
 *   node scripts/import-neet-pyq-paper.mjs \
 *     --in /tmp/i-neet/PYExamPapers/2024/extracted \
 *     --paper neet-ug-2024-05-05-main \
 *     [--upstream ravishori/i-neet-exam-web] [--sha <commit>] [--out <file>]
 *
 * The paper id must exist in data/neet-pyq/paper-catalog-2013-2026.csv; the
 * catalog row supplies the year, exam date, sitting label and question count,
 * so a typo cannot invent a paper that never happened.
 *
 * Zero dependencies (Node >= 18).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CATALOG = path.join(REPO_ROOT, 'data/neet-pyq/paper-catalog-2013-2026.csv');

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const IN_DIR = arg('--in', '/tmp/i-neet/PYExamPapers/2024/extracted');
const PAPER_ID = arg('--paper', 'neet-ug-2024-05-05-main');
const UPSTREAM = arg('--upstream', 'ravishori/i-neet-exam-web');
const SUBJECT_FILES = ['physics', 'chemistry', 'biology'];

/** NEET subject order in the printed paper. */
const SUBJECT_ORDER = { Physics: 0, Chemistry: 1, Biology: 2, Botany: 2, Zoology: 2 };
const SUBJECT_CANON = { Physics: 'Physics', Chemistry: 'Chemistry', Biology: 'Biology', Botany: 'Biology', Zoology: 'Biology' };

/** Words that mean the question leans on a figure the PDF never gave us as text. */
const FIGURE_RE = /\bfigure\b|\bdiagram\b|\bgraph\b|\bcircuit\b|shown below|given below the figure|as shown/i;

function readCatalogRow(paperId) {
  const [header, ...rows] = fs.readFileSync(CATALOG, 'utf8').trim().split('\n');
  const cols = header.split(',');
  for (const row of rows) {
    // the catalog has no quoted commas; a plain split is correct here
    const values = row.split(',');
    if (values[0] !== paperId) continue;
    return Object.fromEntries(cols.map((c, i) => [c, values[i]]));
  }
  throw new Error(`paper id "${paperId}" not found in ${path.relative(REPO_ROOT, CATALOG)}`);
}

function upstreamSha(dir) {
  const explicit = arg('--sha', '');
  if (explicit) return explicit;
  try {
    return execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

/** "a" → 0 … "d" → 3. */
const letterIndex = (l) => ({ a: 0, b: 1, c: 2, d: 3 })[String(l).trim().toLowerCase()];

const tidy = (s) =>
  String(s ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

function main() {
  const row = readCatalogRow(PAPER_ID);
  const sha = upstreamSha(path.resolve(IN_DIR, '..', '..', '..'));
  const problems = [];
  const questions = [];

  for (const file of SUBJECT_FILES) {
    const full = path.join(IN_DIR, `${file}.json`);
    if (!fs.existsSync(full)) throw new Error(`missing extraction file: ${full}`);
    const payload = JSON.parse(fs.readFileSync(full, 'utf8'));
    if (!String(payload.exam || '').includes(row.year)) {
      problems.push(`${file}.json: exam "${payload.exam}" does not mention catalog year ${row.year}`);
    }
    for (const q of payload.questions) {
      const subject = SUBJECT_CANON[q.subject] || SUBJECT_CANON[payload.subject] || 'Biology';
      const options = ['a', 'b', 'c', 'd'].map((l) => tidy(q.options?.[l]));
      const ans = letterIndex(q.answer_key);
      const where = `${file} Q${q.question_number}`;
      if (options.some((o) => !o)) problems.push(`${where}: option missing`);
      if (!(ans >= 0 && ans <= 3)) problems.push(`${where}: unusable answer key "${q.answer_key}"`);
      if (!tidy(q.explanation)) problems.push(`${where}: no explanation`);
      if (!tidy(q.chapter) || !tidy(q.topic)) problems.push(`${where}: missing chapter/topic`);
      if (q.uncertain) problems.push(`${where}: upstream marked it uncertain (${q.uncertain_reason || 'no reason given'})`);

      const text = tidy(q.question_text);
      questions.push({
        n: Number(q.question_number),
        paperSubject: q.subject || payload.subject,
        section: q.section || null,
        subject,
        chapter: tidy(q.chapter),
        topic: tidy(q.topic),
        q: text,
        opts: options,
        ans,
        expl: tidy(q.explanation),
        // The source PDFs are image-heavy; the upstream extraction describes the
        // figure in words instead of shipping it. Flag those so the build can
        // tag them and a reviewer can check the description is self-sufficient.
        figureDescribed: FIGURE_RE.test(text) || Boolean(q.images?.length || q.diagrams?.length),
        sourcePage: q.page_number ?? null,
      });
    }
  }

  questions.sort((a, b) => SUBJECT_ORDER[a.paperSubject] - SUBJECT_ORDER[b.paperSubject] || a.n - b.n);

  const expected = Number(row.printedQuestionSlots);
  if (Number.isFinite(expected) && questions.length !== expected) {
    problems.push(`imported ${questions.length} questions but the catalog says the paper printed ${expected}`);
  }

  const out = path.resolve(
    REPO_ROOT,
    arg('--out', `data/question-banks/sources/neet_pyq_${row.examDate.replace(/-/g, '_')}_${row.sitting.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`),
  );

  const payload = {
    name: row.testTitle,
    paperId: PAPER_ID,
    examType: row.examType,
    historicalExam: row.historicalExam,
    year: Number(row.year),
    examDate: row.examDate,
    sitting: row.sitting,
    // The dated label src/lib/neetPyqQuestionFormat.ts recognises; it opts these
    // rows into the stricter NEET PYQ contract (verified key + explanation).
    shiftOrSet: row.shiftOrSet,
    printedQuestionSlots: expected,
    source: {
      questions: `NTA ${row.historicalExam} ${row.year} official paper, ${row.examDate} (${row.sitting}) — public examination document.`,
      extraction: `Text extraction, chapter/topic tags and worked solutions from github.com/${UPSTREAM} @ ${sha} (PYExamPapers/${row.year}/extracted).`,
      licence:
        `That repository publishes no licence file, so the extraction is used with attribution for non-commercial educational use only; ` +
        `it will be removed on request. The underlying questions belong to the NTA.`,
      reviewStatus: 'Imported — answer keys spot-checked by School-Connect; see data/question-banks/README.md for the review checklist.',
      importedAt: new Date().toISOString(),
      importedBy: 'scripts/import-neet-pyq-paper.mjs',
    },
    questions,
  };

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(payload, null, 2) + '\n');

  const bySubject = questions.reduce((m, q) => ((m[q.subject] = (m[q.subject] || 0) + 1), m), {});
  console.log(`wrote ${path.relative(REPO_ROOT, out)} — ${questions.length} questions`);
  console.log(`  by subject: ${Object.entries(bySubject).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`  figure-described: ${questions.filter((q) => q.figureDescribed).length}`);
  if (problems.length) {
    console.error(`\n${problems.length} problem(s) to review:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
}

main();
