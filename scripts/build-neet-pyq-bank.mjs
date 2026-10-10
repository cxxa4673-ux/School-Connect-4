#!/usr/bin/env node
/**
 * build-neet-pyq-bank.mjs
 * -----------------------
 * Builds the installable NEET-UG / AIPMT previous-year bank (2000–2025): every
 * question of the 35 paper/sitting variants in data/neet-pyq/import/, as
 * single-correct MCQs in the School-Connect `Question` / `Test` shape.
 *
 * Why this needs a second input
 * -----------------------------
 * data/neet-pyq/import/*.csv are content-only since PR #169 (question, options,
 * answer, explanation). The Question Bank installer needs the paper/subject
 * metadata too, so the classification columns are read from the export written
 * BEFORE that change. Restore them from git (commit 4e005a3c, the parent of the
 * PR #169 head), for example:
 *
 *   mkdir -p /tmp/neet-pyq-classified
 *   for f in neet-pyq-2000-2008 neet-pyq-2009-2013 neet-pyq-2014-2020 \
 *            neet-pyq-2021-2023 neet-pyq-2024-2025; do
 *     git show 4e005a3c:data/neet-pyq/import/$f.csv > /tmp/neet-pyq-classified/$f.csv
 *   done
 *
 * Every classified row must match the content-only row at the same position
 * (question text, A–D options, correct option, explanation), so the installable
 * bank can never drift from the reviewed archive.
 *
 * Inputs:
 *   --classified <dir>   pre-#169 CSVs (default /tmp/neet-pyq-classified)
 *   --content <dir>      content-only CSVs (default data/neet-pyq/import)
 *   --out <dir>          output folder (default data/question-banks/neet-pyq)
 *
 * Outputs:
 *   <out>/neet-ug-pyq-2000-2025.json   full bank, lazy-loaded by the installer
 *   <out>/manifest.json                summary the Question Bank panel lists (no question bodies)
 *
 * Zero dependencies (Node >= 18). Fails loudly on any problem.
 *
 * Usage:
 *   node scripts/build-neet-pyq-bank.mjs [--classified /tmp/neet-pyq-classified]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const CLASSIFIED_DIR = path.resolve(arg('--classified', '/tmp/neet-pyq-classified'));
const CONTENT_DIR = path.resolve(REPO_ROOT, arg('--content', 'data/neet-pyq/import'));
const OUT_DIR = path.resolve(REPO_ROOT, arg('--out', 'data/question-banks/neet-pyq'));
const BANK_FILE = 'neet-ug-pyq-2000-2025.json';

const LICENCE =
  'Community datasets — vaibhav25bcs10507-pixel/prj3 (primary) + skndash96/jeeneetards (gap-fill): ' +
  'NEET/AIPMT PYQs via examsnet.com / questions.examside.com, shared for personal/educational use; ' +
  'figures load from cdn.examgoal.net. Verify against official NTA keys before publishing.';
const ANSWER_INDEX = { a: 0, b: 1, c: 2, d: 3 };
const SUBJECTS = ['Physics', 'Chemistry', 'Biology'];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const MARKS_PER_QUESTION = 4;
const NEGATIVE_MARKS = 1;
const DURATION_MINUTES = 180;

const problems = [];
const fail = (msg) => problems.push(msg);

// --------------------------------------------------------------------------- CSV

/** RFC 4180 parser: quoted fields, doubled quotes, embedded newlines. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; ) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        field += ch;
        i += 1;
      }
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // dropped outside quotes (CRLF files)
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
    i += 1;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Header-keyed objects; a ragged row is a hard error. */
export function readCsvObjects(file) {
  const rows = parseCsv(fs.readFileSync(file, 'utf8'));
  const [header, ...body] = rows;
  if (!header) return [];
  body.forEach((cells, index) => {
    if (cells.length !== header.length) {
      fail(`${path.basename(file)} row ${index + 2}: ${cells.length} cells, expected ${header.length}`);
    }
  });
  return body.map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ''])));
}

// --------------------------------------------------------------------------- helpers

const slugify = (label) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** "2013-05-05 | NEET-UG | Main" → "NEET-UG 2013 | 2013-05-05 | Main" (catalog style). */
export function paperTitle(label) {
  const [first, exam = '', ...rest] = label.split(' | ');
  const year = Number(first.slice(0, 4));
  const cancelled = rest[rest.length - 1] === 'CANCELLED';
  const sitting = (cancelled ? rest.slice(0, -1) : rest).join(' | ') + (cancelled ? ' (CANCELLED)' : '');
  const dated = /^\d{4}-\d{2}-\d{2}$/.test(first);
  return dated ? `${exam} ${year} | ${first} | ${sitting}` : `${exam} ${year} | ${sitting}`;
}

// --------------------------------------------------------------------------- build

const classifiedFiles = fs.existsSync(CLASSIFIED_DIR)
  ? fs.readdirSync(CLASSIFIED_DIR).filter((f) => /^neet-pyq-.*\.csv$/.test(f)).sort()
  : [];
if (!classifiedFiles.length) {
  console.error(
    `No classified NEET CSVs in ${CLASSIFIED_DIR}.\n` +
      'Restore them from git commit 4e005a3c (see the header of this script).'
  );
  process.exit(1);
}
const contentFiles = fs.readdirSync(CONTENT_DIR).filter((f) => /^neet-pyq-.*\.csv$/.test(f)).sort();
if (JSON.stringify(classifiedFiles) !== JSON.stringify(contentFiles)) {
  console.error(`File sets differ: classified=${classifiedFiles} content=${contentFiles}`);
  process.exit(1);
}

const classified = [];
const content = [];
for (const file of classifiedFiles) {
  classified.push(...readCsvObjects(path.join(CLASSIFIED_DIR, file)));
  content.push(...readCsvObjects(path.join(CONTENT_DIR, file)));
}
if (classified.length !== content.length) {
  fail(`row count differs: classified ${classified.length} vs content ${content.length}`);
}

// Row-for-row content check: the installable bank must be exactly the archive.
const CONTENT_FIELDS = ['questionText', 'optionA', 'optionB', 'optionC', 'optionD', 'correctOption', 'explanation'];
classified.forEach((row, i) => {
  const reviewed = content[i];
  if (!reviewed) return;
  for (const field of CONTENT_FIELDS) {
    if (row[field] !== reviewed[field]) {
      fail(`row ${i + 1}: ${field} differs from the content-only archive`);
      break;
    }
  }
});

// Group by paper label, keeping file order. Every paper must be one contiguous
// block, so the question order inside a test is the printed paper order.
const papers = new Map();
let previous = null;
classified.forEach((row, i) => {
  const label = row.shiftOrSet.trim();
  if (label !== previous && papers.has(label)) fail(`paper ${label} is not contiguous (row ${i + 1})`);
  if (!papers.has(label)) papers.set(label, []);
  papers.get(label).push({ row, index: i });
  previous = label;
});

const CHAPTER_TOPIC_MAX = 200;
const questions = [];
const tests = [];
for (const [label, entries] of papers) {
  const year = Number(label.slice(0, 4));
  const testId = `neet-pyq-${slugify(label)}`;
  const questionIds = [];
  entries.forEach(({ row, index }, n) => {
    const where = `${label} #${n + 1} (row ${index + 1})`;
    if (row.examType.trim() !== 'NEET UG') fail(`${where}: examType ${row.examType}`);
    if (!SUBJECTS.includes(row.subject.trim())) fail(`${where}: subject ${row.subject}`);
    if (!row.chapter.trim() || !row.topic.trim()) fail(`${where}: chapter/topic missing`);
    if (row.chapter.length > CHAPTER_TOPIC_MAX || row.topic.length > CHAPTER_TOPIC_MAX) fail(`${where}: chapter/topic too long`);
    if (Number(row.year) !== year) fail(`${where}: year ${row.year} does not match paper ${year}`);
    if (row.type.trim() !== 'mcq') fail(`${where}: type ${row.type}`);
    if (!DIFFICULTIES.includes(row.difficulty.trim())) fail(`${where}: difficulty ${row.difficulty}`);
    if (!row.questionText.trim() || row.questionText.length > 10000) fail(`${where}: question text empty or > 10000 chars`);
    const options = ['optionA', 'optionB', 'optionC', 'optionD'].map((k) => row[k]);
    if (options.some((o) => !o.trim() || o.length > 2000)) fail(`${where}: option empty or > 2000 chars`);
    const correct = ANSWER_INDEX[row.correctOption.trim().toLowerCase()];
    if (correct === undefined) fail(`${where}: correctOption ${row.correctOption}`);
    if (!row.explanation.trim() || row.explanation.length > 10000) fail(`${where}: explanation empty or > 10000 chars`);
    const id = `${testId}-${String(n + 1).padStart(3, '0')}`;
    questionIds.push(id);
    questions.push({
      id,
      testId,
      subject: row.subject.trim(),
      chapter: row.chapter.trim(),
      topic: row.topic.trim(),
      examType: 'NEET UG',
      year,
      shiftOrSet: label,
      questionText: row.questionText,
      questionType: 'single_correct',
      options,
      correctOptionIndex: correct ?? 0,
      explanation: row.explanation,
      difficulty: row.difficulty.trim(),
      tags: row.tags ? row.tags.split(' | ').map((t) => t.trim()).filter(Boolean) : [],
    });
  });
  const cancelled = /\| CANCELLED$/.test(label);
  tests.push({
    id: testId,
    title: paperTitle(label),
    durationMinutes: DURATION_MINUTES,
    totalMarks: entries.length * MARKS_PER_QUESTION,
    targetExam: 'NEET UG',
    testType: 'PYQ Paper',
    seriesTitle: 'NEET UG Previous Year Papers',
    subject: 'All',
    year,
    instructions: [
      'Previous-year NEET-UG / AIPMT paper: single-correct MCQs, Physics, Chemistry and Biology.',
      `Marking: +${MARKS_PER_QUESTION} correct, −${NEGATIVE_MARKS} wrong, 0 unattempted (NEET pattern).`,
      ...(cancelled ? ['This sitting was cancelled by NTA; its questions are kept as an archival practice set.'] : []),
    ],
    authorName: 'School-Connect',
    isPublic: true,
    difficulty: 'Moderate',
    marksPerQuestion: MARKS_PER_QUESTION,
    negativeMarks: NEGATIVE_MARKS,
    attemptsCount: 0,
    avgScore: 0,
    questionIds,
  });
}

// Totals must agree with the import manifest that accompanies the archive.
const importManifestPath = path.join(CONTENT_DIR, 'import-manifest.json');
if (fs.existsSync(importManifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(importManifestPath, 'utf8'));
  if (manifest.totals?.exported !== questions.length) {
    fail(`import-manifest exported=${manifest.totals?.exported} but built ${questions.length} questions`);
  }
  if (manifest.totals?.papers !== tests.length) {
    fail(`import-manifest papers=${manifest.totals?.papers} but built ${tests.length} papers`);
  }
}

const years = questions.map((q) => q.year);
const yearFrom = Math.min(...years);
const yearTo = Math.max(...years);
const bySubject = Object.fromEntries(SUBJECTS.map((s) => [s, questions.filter((q) => q.subject === s).length]));
const title = `NEET-UG / AIPMT PYQ ${yearFrom}–${yearTo} · ${tests.length} papers · ${questions.length} questions`;
const description =
  `Every NEET-UG / AIPMT previous-year MCQ in the community dataset for ${yearFrom}–${yearTo}: ` +
  `${tests.length} paper/sitting variants and ${questions.length} single-correct questions ` +
  `(Physics ${bySubject.Physics}, Chemistry ${bySubject.Chemistry}, Biology ${bySubject.Biology}), each with an answer key and a written explanation. ` +
  'Cancelled sittings are kept as archive. Answer keys and solutions are not independently verified against official NTA papers.';

const bank = {
  id: 'neet-ug-pyq-2000-2025',
  title,
  exam: 'NEET UG',
  description,
  licence: LICENCE,
  tests,
  questions,
};

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  ${problems.slice(0, 60).join('\n  ')}`);
  process.exit(2);
}

// --------------------------------------------------------------------------- write

fs.mkdirSync(OUT_DIR, { recursive: true });
const bankPath = path.join(OUT_DIR, BANK_FILE);
fs.writeFileSync(bankPath, JSON.stringify(bank) + '\n');

const manifestOut = {
  generatedAt: new Date().toISOString(),
  generator: 'scripts/build-neet-pyq-bank.mjs',
  source:
    'data/neet-pyq/import/*.csv (content-only, row-matched) + pre-#169 classified export (git 4e005a3c). ' +
    'Per-question classification is restored only inside this installable bank.',
  licence: LICENCE,
  banks: [
    {
      id: bank.id,
      file: BANK_FILE,
      title: bank.title,
      exam: bank.exam,
      description: bank.description,
      licence: bank.licence,
      questionCount: questions.length,
      supabaseOnly: true,
      tests: tests.map((t) => ({ id: t.id, title: t.title, questionCount: t.questionIds.length })),
    },
  ],
  totals: {
    papers: tests.length,
    questions: questions.length,
    bySubject,
    byYear: Object.fromEntries([...new Set(years)].sort((a, b) => a - b).map((y) => [y, years.filter((x) => x === y).length])),
  },
};
fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifestOut, null, 2) + '\n');

console.log(`wrote ${path.relative(REPO_ROOT, bankPath)} (${(fs.statSync(bankPath).size / 1024 / 1024).toFixed(2)} MB)`);
console.log(`  ${tests.length} papers, ${questions.length} questions ${yearFrom}–${yearTo}`, bySubject);
