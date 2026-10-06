#!/usr/bin/env node
/**
 * build-question-banks.mjs
 * ------------------------
 * Builds the School-Connect question banks under `data/question-banks/` from:
 *
 *   1. JEE Main PYQ papers of the open-source ExamOven repo
 *      (https://github.com/Samkarya/online-exam-questions, folder
 *      India/undergraduate/JEEMains) + our own hand-written solution / correction
 *      patches in `data/question-banks/sources/jee2025_*_solutions.json`.
 *   2. Our original NEET practice set `data/question-banks/sources/neet_original_bank.json`.
 *   3. (optional) the 64 community sample questions embedded in
 *      https://github.com/AkashPriyadarshii/neet-cbt (index.html, `BUILTIN_BANK`).
 *
 * Output (all in the exact shape of the `Question` / `Test` TypeScript interfaces
 * of src/types.ts, camelCase):
 *
 *   data/question-banks/jee-main-pyq.json   Question[]  (JEE Main PYQ + solutions)
 *   data/question-banks/neet.json           Question[]  (NEET practice questions)
 *   data/question-banks/tests.json          Test[]      (one 'PYQ Paper' per JEE shift + NEET practice tests)
 *   data/question-banks/manifest.json       counts, licences, exclusions, corrections
 *   data/question-banks/supabase/seed_question_banks.sql   INSERTs for the `tests` + `questions` tables
 *   data/question-banks/install-bundle.json  compact bundle used by the in-app installer (src/server/questionBanks.ts)
 *
 * Usage:
 *   node scripts/build-question-banks.mjs \
 *        --source /path/to/online-exam-questions \
 *        [--neet-cbt /path/to/neet-cbt] [--out data/question-banks]
 *
 * Zero dependencies (Node >= 18).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

// --------------------------------------------------------------------------- CLI
const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const SOURCE_DIR = arg('--source', '/tmp/online-exam-questions');
const NEET_CBT_DIR = arg('--neet-cbt', '/tmp/neet-cbt');
const OUT_DIR = path.resolve(REPO_ROOT, arg('--out', 'data/question-banks'));
const PATCH_DIR = path.join(REPO_ROOT, 'data/question-banks/sources');
const JEE_DIR = path.join(SOURCE_DIR, 'India/undergraduate/JEEMains');
const RAW_BASE = 'https://raw.githubusercontent.com/Samkarya/online-exam-questions/main/';

const LICENCE_EXAMOVEN =
  'ExamOven Non-Commercial licence (github.com/Samkarya/online-exam-questions) – free for personal/educational use, commercial use requires permission from ExamOven.';
const LICENCE_NEET_CBT = 'MIT licence (github.com/AkashPriyadarshii/neet-cbt) – community sample, verify against NCERT.';
const LICENCE_SC = 'School-Connect original content – free to use inside School-Connect.';

// --------------------------------------------------------------------------- paper config
const JEE_PAPERS = [
  {
    file: 'jeeMain_2025_22Jan_shift1.json',
    slug: '2025-01-22-s1',
    year: 2025,
    shiftOrSet: '2025 Jan 22 Shift 1',
    title: 'JEE Main 2025 – 22 Jan Shift 1 (Official PYQ)',
    patch: 'jee2025_jan22_shift1_solutions.json',
    solutionTag: 'Solution: School-Connect (hand-derived & verified)',
  },
  {
    file: 'jeeMain_2025_22Jan_shift2.json',
    slug: '2025-01-22-s2',
    year: 2025,
    shiftOrSet: '2025 Jan 22 Shift 2',
    title: 'JEE Main 2025 – 22 Jan Shift 2 (Official PYQ)',
    patch: 'jee2025_jan22_shift2_solutions.json',
    solutionTag: 'Solution: School-Connect (hand-derived & verified)',
  },
  {
    file: 'jeeMain_2026_02April_shift1.json',
    slug: '2026-04-02-s1',
    year: 2026,
    shiftOrSet: '2026 Apr 02 Shift 1',
    title: 'JEE Main 2026 – 2 Apr Shift 1 (Official PYQ)',
    patch: 'jee2026_apr02_shift1_patches.json',
    solutionTag: 'Solution: ExamOven source (not independently verified)',
  },
  {
    file: 'jeeMain_2026_02April_shift2.json',
    slug: '2026-04-02-s2',
    year: 2026,
    shiftOrSet: '2026 Apr 02 Shift 2',
    title: 'JEE Main 2026 – 2 Apr Shift 2 (Official PYQ)',
    solutionTag: 'Solution: ExamOven source (not independently verified)',
  },
  {
    file: 'jeeMain_2026_04April_shift1.json',
    slug: '2026-04-04-s1',
    year: 2026,
    shiftOrSet: '2026 Apr 04 Shift 1',
    title: 'JEE Main 2026 – 4 Apr Shift 1 (Official PYQ)',
    solutionTag: 'Solution: ExamOven source (not independently verified)',
    // Questions that cannot be represented as text in School-Connect.
    exclude: { 64: 'All four options are structure images (no text alternative in the source).' },
  },
];

/** Section B (numerical / integer answer) question numbers in a 75-Q JEE Main paper. */
const NUMERICAL_RANGES = [
  [21, 25],
  [46, 50],
  [71, 75],
];
const isNumericalNumber = (n) => NUMERICAL_RANGES.some(([a, b]) => n >= a && n <= b);
const subjectByNumber = (n) => (n <= 25 ? 'Mathematics' : n <= 50 ? 'Physics' : 'Chemistry');

/** Source "topic" → canonical NCERT-style chapter (JEE 2026 papers carry only a topic). */
const CHAPTER_ALIASES = {
  // Mathematics
  '3D Geometry': 'Three Dimensional Geometry',
  'Conic Sections (Ellipse)': 'Conic Sections',
  'Conic Sections (Hyperbola)': 'Conic Sections',
  'Conic Sections (Parabola)': 'Conic Sections',
  'Coordinate Geometry': 'Straight Lines',
  'Two Dimensional Geometry': 'Straight Lines',
  'Straight Lines and Circles': 'Straight Lines',
  Circles: 'Conic Sections',
  Differentiation: 'Continuity and Differentiability',
  'Indefinite Integration': 'Integrals',
  'Definite Integration': 'Integrals',
  'Indefinite and Definite Integration': 'Integrals',
  'Area Under Curves': 'Application of Integrals',
  Matrices: 'Matrices and Determinants',
  'Quadratic Equations and Inequalities': 'Quadratic Equations',
  Relations: 'Sets, Relations and Functions',
  Functions: 'Sets, Relations and Functions',
  Trigonometry: 'Trigonometric Functions',
  'Trigonometric Equations': 'Trigonometric Functions',
  Limits: 'Limits and Derivatives',
  // Physics
  Capacitance: 'Electrostatic Potential and Capacitance',
  Capacitors: 'Electrostatic Potential and Capacitance',
  Electrostatics: 'Electric Charges and Fields',
  'Centre of Mass': 'System of Particles and Rotational Motion',
  'Rotational Motion': 'System of Particles and Rotational Motion',
  'Circular Motion': 'Motion in a Plane',
  Kinematics: 'Motion in a Straight Line',
  'Fluid Mechanics': 'Mechanical Properties of Fluids',
  'Kinetic Theory of Gases': 'Kinetic Theory',
  'Magnetic Effects of Current': 'Moving Charges and Magnetism',
  'Dual Nature of Matter and Radiation': 'Dual Nature of Radiation and Matter',
  'Nuclear Physics': 'Nuclei',
  'Ray Optics': 'Ray Optics and Optical Instruments',
  Semiconductors: 'Semiconductor Electronics',
  'Semiconductors and Communication Systems': 'Semiconductor Electronics',
  'Semiconductors and Logic Gates': 'Semiconductor Electronics',
  'Units and Dimensions': 'Units and Measurements',
  // Chemistry
  'Classification of Elements and Periodicity': 'Classification of Elements and Periodicity in Properties',
  'Ionic Equilibrium': 'Equilibrium',
  'Organic Compounds Containing Nitrogen': 'Amines',
  'Organic Compounds Containing Oxygen': 'Alcohols, Phenols and Ethers',
  'Practical Chemistry': 'Organic Chemistry – Some Basic Principles and Techniques',
  'Purification and Characterisation of Organic Compounds': 'Organic Chemistry – Some Basic Principles and Techniques',
  'Organic Chemistry - Some Basic Principles and Techniques': 'Organic Chemistry – Some Basic Principles and Techniques',
  'd and f Block Elements': 'The d- and f-Block Elements',
  'p-Block Elements': 'The p-Block Elements',
  // names used in the hand-written 2025 patches
  'Amines / Diazonium Salts': 'Amines',
  'Chemical Equilibrium': 'Equilibrium',
  'General Organic Chemistry': 'Organic Chemistry – Some Basic Principles and Techniques',
  'Organic Chemistry – Isomerism': 'Organic Chemistry – Some Basic Principles and Techniques',
  'Organic Chemistry – Nomenclature': 'Organic Chemistry – Some Basic Principles and Techniques',
  'Organic Chemistry – Purification and Analysis': 'Organic Chemistry – Some Basic Principles and Techniques',
  'Organometallic / Haloalkanes': 'Haloalkanes and Haloarenes',
  'd- and f-Block Elements': 'The d- and f-Block Elements',
  'Area under Curves': 'Application of Integrals',
  'Circles and Parabola': 'Conic Sections',
  Hyperbola: 'Conic Sections',
  Parabola: 'Conic Sections',
  Ellipse: 'Conic Sections',
  'Functional Equations and Differentiation': 'Continuity and Differentiability',
  'Inverse Trigonometric Functions': 'Inverse Trigonometric Functions',
  'Logarithms and Quadratic Equations': 'Quadratic Equations',
  'Probability Distributions': 'Probability',
  'Sets and Number Theory': 'Sets, Relations and Functions',
  'Vector Algebra': 'Vectors',
  'Oscillations / Gravitation': 'Oscillations',
  'Surface Tension': 'Mechanical Properties of Fluids',
};
const canonicalChapter = (topic) => CHAPTER_ALIASES[topic] || topic;

const PATCH_TAGS = {
  text_corrected: 'Text corrected vs source',
  key_corrected: 'Answer key corrected vs source',
  key_disputed: 'Answer key disputed – see solution',
  figure_described: 'Figure described in text',
};

// --------------------------------------------------------------------------- helpers
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/** Load the repository's verified, shift-wise legacy JEE bank into installer shape. */
function loadLocalJeeBank(year) {
  const dir = path.join(REPO_ROOT, 'jee-pyq-full-2021-2024', String(year));
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort().map((file) => {
    const stem = path.basename(file, '.json');
    const source = readJson(path.join(dir, file));
    const questions = source.map((q, index) => {
      const inNumericalSection = index % (year >= 2025 ? 25 : 30) >= (year >= 2025 ? 20 : 20);
      const parsedNumericalAnswer = Number.parseFloat(String(q.options?.[0] ?? '').replace(/,/g, ''));
      const isNumerical = inNumericalSection && Number.isFinite(parsedNumericalAnswer);
      return {
        ...q,
        id: `jee-${year}-${stem.replace(`${year}-`, '')}-q${String(index + 1).padStart(3, '0')}`,
        testId: `jee-${year}-${stem.replace(`${year}-`, '')}`,
        questionType: isNumerical ? 'numerical' : 'single_correct',
        ...(isNumerical ? { numericalAnswer: parsedNumericalAnswer, numericalTolerance: 0 } : {}),
        tags: [`JEE Main ${year} PYQ`, 'Source: official shift paper'],
        authorName: 'School-Connect verified PYQ bank',
      };
    });
    const label = source[0]?.shiftOrSet || stem;
    return {
      id: `jee-${year}-${stem.replace(`${year}-`, '')}`,
      title: `JEE Main ${label.replace(String(year), '').trim()} (Official PYQ)`,
      durationMinutes: 180,
      totalMarks: questions.length * 4,
      targetExam: 'JEE Main', testType: 'PYQ Paper', seriesTitle: `JEE Main ${year} PYQ`,
      subject: 'All', year,
      instructions: ['Official shift-wise JEE Main paper.', 'Marking: +4 correct, −1 incorrect, 0 unattempted.', 'Image-backed questions link to the verified source page in Google Drive.'],
      authorName: 'School-Connect verified PYQ bank', isPublic: true, difficulty: 'Moderate',
      marksPerQuestion: 4, negativeMarks: 1, attemptsCount: 0, avgScore: 0,
      createdAt: `${year}-01-01T00:00:00.000Z`, questions,
    };
  });
}
// Only strip things that really look like HTML tags (known tag name + optional
// attributes). A bare `<` in maths such as `$x<1 \\ a^2$` must survive.
const HTML_TAG_RE =
  /<\/?(?:p|div|span|b|i|u|s|strong|em|br|hr|sub|sup|img|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|a|font|center|small|big|code|pre|h[1-6]|svg|g|path|line|circle|ellipse|rect|polygon|polyline|text|tspan|defs|marker|style)(?:\s+[a-zA-Z_:-]+(?:=(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*\s*\/?>/gi;
const stripTags = (s) => s.replace(HTML_TAG_RE, '');
const collapseWs = (s) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/**
 * Convert source Markdown/HTML into text the School-Connect RichText renderer
 * (KaTeX `$…$` / `$$…$$` + plain text) can show. Returns { text, figure }.
 */
function cleanText(raw) {
  let s = String(raw ?? '');
  let figure = false;

  // 1. inline SVG → placeholder
  s = s.replace(/<svg[\s\S]*?<\/svg>/gi, () => {
    figure = true;
    return '\n[Figure: see original paper]\n';
  });

  // 2. HTML tables → "cell | cell" lines
  s = s.replace(/<table[\s\S]*?<\/table>/gi, (tbl) => {
    const rows = [...tbl.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) =>
      [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
        .map((c) => collapseWs(stripTags(c[1])).replace(/\n+/g, ' '))
        .join('  |  '),
    );
    return '\n' + rows.join('\n') + '\n';
  });

  // 3. Markdown images → "[Figure: alt — url]" (relative asset paths → raw GitHub URL)
  s = s.replace(/!\[([^\]]*)\]\((\S+?)\)(?=\s|$)/g, (_m, alt, url) => {
    figure = true;
    const abs = /^https?:\/\//i.test(url) ? url : RAW_BASE + url.replace(/^\.?\//, '');
    const label = alt && !/placeholder/i.test(alt) ? alt.trim() : 'see image';
    return `[Figure: ${label} — ${abs}]`;
  });

  // 4. simple HTML → text
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<sub>([\s\S]*?)<\/sub>/gi, '_$1').replace(/<sup>([\s\S]*?)<\/sup>/gi, '^$1');
  s = stripTags(s);
  s = s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');

  // 5. KaTeX hygiene: zero-width characters, `\\cdot` inside `\\text{…}` (invalid in KaTeX)
  s = s.replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
  s = s.replace(/\\text\{([^{}]*)\}/g, (_m, inner) => `\\text{${inner.replace(/\\cdot/g, '·')}}`);

  return { text: collapseWs(s), figure };
}

function normaliseDifficulty(d) {
  const v = String(d || '').trim().toLowerCase();
  if (v.startsWith('e')) return 'Easy';
  if (v.startsWith('h')) return 'Hard';
  return 'Medium';
}

/** Parse a numeric answer out of an option like "$1.6$", "12", "−3", "2,500". */
function parseNumeric(opt) {
  let s = String(opt).replace(/\$/g, '').replace(/[,\s]/g, '').replace(/[−–]/g, '-').trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  const dec = (s.split('.')[1] || '').length;
  return { value: n, tolerance: dec ? Number((Math.pow(10, -dec) / 2).toFixed(dec + 1)) : 0 };
}

const letterIndex = (l) => ({ a: 0, b: 1, c: 2, d: 3 })[String(l).trim().toLowerCase()];

// --------------------------------------------------------------------------- validation
const problems = [];
function validateQuestion(q, where) {
  const fail = (msg) => problems.push(`${where}: ${msg}`);
  const balanced = (t) => ((t || '').replace(/\\\$/g, '').match(/\$/g) || []).length % 2 === 0;
  if (!q.id) fail('missing id');
  if (!q.questionText || q.questionText.length < 8) fail('question text too short');
  if (!Array.isArray(q.options) || q.options.length !== 4) fail('needs exactly 4 options');
  else q.options.forEach((o, i) => { if (!String(o).trim()) fail(`option ${i} empty`); });
  if (!(q.correctOptionIndex >= 0 && q.correctOptionIndex <= 3)) fail('correctOptionIndex out of range');
  if (!q.explanation || q.explanation.length < 10) fail('missing explanation');
  if (!['Easy', 'Medium', 'Hard'].includes(q.difficulty)) fail('bad difficulty');
  if (!['Physics', 'Chemistry', 'Mathematics', 'Biology'].includes(q.subject)) fail(`bad subject ${q.subject}`);
  if (!q.chapter || !q.topic) fail('missing chapter/topic');
  for (const [k, t] of [['questionText', q.questionText], ['explanation', q.explanation], ...q.options.map((o, i) => [`option ${i}`, o])]) {
    if (!balanced(t)) fail(`unbalanced $ in ${k}`);
    if (/<[a-z][^>]*>/i.test(t)) fail(`raw HTML left in ${k}`);
    if (/!\[[^\]]*\]\(/.test(t)) fail(`markdown image left in ${k}`);
  }
  if (q.questionType === 'numerical' && typeof q.numericalAnswer !== 'number') fail('numerical without numericalAnswer');
}

// --------------------------------------------------------------------------- JEE
function buildJeePaper(cfg) {
  const src = readJson(path.join(JEE_DIR, cfg.file));
  const patch = cfg.patch ? readJson(path.join(PATCH_DIR, cfg.patch)) : {};
  const report = { paper: cfg.title, source: `${cfg.file} (ExamOven)`, total: src.length, kept: 0, excluded: [], corrections: [], figures: [] };
  const questions = [];

  for (const q of src) {
    const n = Number(q.question_number);
    const p = patch[String(n)] || {};
    const where = `${cfg.slug} Q${n}`;
    const exclusion = p.exclude || (cfg.exclude && cfg.exclude[n]);
    if (exclusion) {
      report.excluded.push({ q: n, reason: exclusion });
      continue;
    }
    const fix = p.fix || {};
    const rawText = fix.question_text ?? q.question_text;
    const rawOptions = { ...q.options, ...(fix.options || {}) };
    const answerLetter = fix.correct_answer ?? q.correct_answer;

    const qt = cleanText(rawText);
    const opts = ['a', 'b', 'c', 'd'].map((l) => cleanText(rawOptions[l]));
    const figure = qt.figure || opts.some((o) => o.figure);
    const correctOptionIndex = letterIndex(answerLetter);

    const subject = q.subject || subjectByNumber(n);
    const srcTopic = (q.topic || '').trim();
    const chapter = canonicalChapter(p.chapter || srcTopic || 'General');
    const topic = p.topic || srcTopic || chapter;
    const explanation = cleanText(p.explanation || q.explanation || '').text;
    const difficulty = p.difficulty ? normaliseDifficulty(p.difficulty) : normaliseDifficulty(q.difficulty);

    const numerical = isNumericalNumber(n) ? parseNumeric(opts[correctOptionIndex]?.text ?? '') : null;
    const tags = [
      'PYQ',
      `JEE Main ${cfg.year}`,
      isNumericalNumber(n) ? 'Section B (Numerical)' : 'Section A (MCQ)',
      'Source: ExamOven / online-exam-questions (Non-Commercial licence)',
      cfg.solutionTag,
      ...(p.tags || []).map((t) => PATCH_TAGS[t] || t),
    ];
    if (figure) {
      tags.push('Figure-based');
      report.figures.push(n);
    }
    if (p.tags?.length || fix.correct_answer || fix.question_text || fix.options) {
      report.corrections.push({ q: n, tags: p.tags || [], keyChanged: fix.correct_answer ? `${q.correct_answer}→${fix.correct_answer}` : undefined });
    }

    const question = {
      id: `jee-main-${cfg.slug}-q${String(n).padStart(2, '0')}`,
      testId: `pyq-jee-main-${cfg.slug}`,
      subject,
      chapter,
      topic,
      examType: 'JEE Main',
      year: cfg.year,
      shiftOrSet: cfg.shiftOrSet,
      questionText: qt.text,
      questionType: numerical ? 'numerical' : 'single_correct',
      options: opts.map((o) => o.text),
      correctOptionIndex,
      ...(numerical ? { numericalAnswer: numerical.value, numericalTolerance: numerical.tolerance } : {}),
      explanation,
      difficulty,
      tags,
      authorName: 'School-Connect PYQ Bank',
    };
    validateQuestion(question, where);
    questions.push(question);
  }
  report.kept = questions.length;

  const test = {
    id: `pyq-jee-main-${cfg.slug}`,
    title: cfg.title,
    durationMinutes: 180,
    totalMarks: questions.length * 4,
    targetExam: 'JEE Main',
    testType: 'PYQ Paper',
    seriesTitle: 'JEE Main Previous Year Papers',
    subject: 'All',
    year: cfg.year,
    questions,
    instructions: [
      `Official JEE Main ${cfg.year} paper – ${cfg.shiftOrSet}. ${questions.length} questions: Mathematics, Physics, Chemistry.`,
      'Section A: single-correct MCQs. Section B: numerical-value questions (type the integer/decimal answer).',
      'Marking: +4 for every correct answer, −1 for every wrong MCQ answer, 0 for unattempted questions.',
      'Duration: 3 hours. You may move between subjects freely.',
      questions.length < 75
        ? `${75 - questions.length} question(s) of the original paper could not be reproduced as text (figure-only) and were omitted.`
        : 'All 75 questions of the original paper are included.',
    ],
    authorName: 'School-Connect PYQ Bank',
    isPublic: true,
    difficulty: 'Moderate',
    marksPerQuestion: 4,
    negativeMarks: 1,
    attemptsCount: 0,
    avgScore: 0,
    createdAt: new Date().toISOString(),
  };
  return { questions, test, report };
}

// --------------------------------------------------------------------------- NEET (original)
const NEET_SUBJECT = { Physics: 'Physics', Chemistry: 'Chemistry', Botany: 'Biology', Zoology: 'Biology', Biology: 'Biology' };

function buildNeetBank({ name, source, questions }, { idPrefix, shiftOrSet, year, tags: baseTags, testId, title, instructions, authorName = 'School-Connect' }) {
  const out = [];
  const counters = {};
  for (const q of questions) {
    const subj = NEET_SUBJECT[q.subject] || 'Biology';
    const key = q.subject.toLowerCase().slice(0, 3);
    counters[key] = (counters[key] || 0) + 1;
    const opts = q.opts.map((o) => cleanText(o).text);
    const question = {
      id: `${idPrefix}-${key}-${String(counters[key]).padStart(3, '0')}`,
      testId,
      subject: subj,
      chapter: q.chapter,
      topic: q.topic || q.chapter,
      examType: 'NEET UG',
      year,
      shiftOrSet,
      questionText: cleanText(q.q).text,
      questionType: 'single_correct',
      options: opts,
      correctOptionIndex: Number(q.ans),
      explanation: cleanText(q.expl || '').text,
      difficulty: normaliseDifficulty(q.difficulty),
      tags: [...baseTags, ...(subj === 'Biology' ? [q.subject] : [])],
      authorName,
    };
    validateQuestion(question, `${idPrefix} ${q.subject} #${counters[key]}`);
    out.push(question);
  }
  const test = {
    id: testId,
    title,
    durationMinutes: Math.round((out.length * 200) / 180 / 5) * 5,
    totalMarks: out.length * 4,
    targetExam: 'NEET UG',
    testType: 'Part Test',
    seriesTitle: 'NEET UG Practice',
    subject: 'All',
    year,
    questions: out,
    instructions,
    authorName,
    isPublic: true,
    difficulty: 'Moderate',
    marksPerQuestion: 4,
    negativeMarks: 1,
    attemptsCount: 0,
    avgScore: 0,
    createdAt: new Date().toISOString(),
  };
  return { questions: out, test, report: { bank: name, source, total: questions.length, kept: out.length } };
}

/** Extract `const BUILTIN_BANK = {...};` from neet-cbt/index.html without executing the page. */
function loadNeetCbtBank(dir) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const start = html.indexOf('const BUILTIN_BANK = ');
  if (start < 0) throw new Error('BUILTIN_BANK not found in neet-cbt/index.html');
  const objStart = html.indexOf('{', start);
  // find the matching closing brace (string-aware)
  let depth = 0, i = objStart, inStr = null;
  for (; i < html.length; i++) {
    const ch = html[i];
    if (inStr) {
      if (ch === '\\') i++;
      else if (ch === inStr) inStr = null;
    } else if (ch === '"' || ch === "'" || ch === '`') inStr = ch;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) break;
  }
  const literal = html.slice(objStart, i + 1);
  return vm.runInNewContext(`(${literal})`, Object.create(null), { timeout: 2000 });
}

// --------------------------------------------------------------------------- SQL emitter
const sqlStr = (v) => (v === undefined || v === null ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const sqlArr = (a) => `ARRAY[${a.map(sqlStr).join(',')}]::text[]`;
const sqlNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : 'NULL');

function questionRowSql(q, testId) {
  return `(${[
    sqlStr(q.id), sqlStr(testId), sqlStr(q.subject), sqlStr(q.chapter), sqlStr(q.topic), sqlStr(q.examType), sqlNum(q.year),
    sqlStr(q.shiftOrSet), sqlStr(q.questionText), sqlStr(q.questionType), sqlArr(q.options), sqlNum(q.correctOptionIndex),
    sqlNum(q.numericalAnswer), sqlNum(q.numericalTolerance), sqlStr(q.explanation), sqlStr(q.difficulty), sqlArr(q.tags),
  ].join(', ')})`;
}
/** Mirror of dataService.stripEmbeddedAnswers: the world-readable `tests.questions`
 *  jsonb must never carry answer-key fields (migration 016). */
const EMBEDDED_ANSWER_KEYS = new Set(['correctOptionIndex', 'numericalAnswer', 'numericalTolerance', 'explanation', 'formulaUsed', 'keyConcept']);
const stripEmbeddedAnswers = (qs) => qs.map((q) => Object.fromEntries(Object.entries(q).filter(([k]) => !EMBEDDED_ANSWER_KEYS.has(k))));

function testRowSql(t) {
  const ids = JSON.stringify(stripEmbeddedAnswers(t.questions));
  return `(${[
    sqlStr(t.id), sqlStr(t.title), sqlNum(t.durationMinutes), sqlNum(t.totalMarks), sqlStr(t.targetExam), sqlStr(t.testType),
    sqlStr(t.subject), sqlNum(t.year), sqlArr(t.instructions), sqlStr(t.authorName), sqlStr(t.difficulty),
    `${sqlStr(ids)}::jsonb`, t.isPublic ? 'true' : 'false', sqlNum(t.marksPerQuestion), sqlNum(t.negativeMarks),
  ].join(', ')})`;
}
function buildSql(tests, standalone) {
  const lines = [
    '-- Generated by scripts/build-question-banks.mjs — DO NOT EDIT BY HAND.',
    '-- Seeds the School-Connect `tests` and `questions` tables with the JEE Main PYQ',
    '-- papers and NEET practice sets. Re-runnable (ON CONFLICT … DO UPDATE).',
    '-- tests.questions holds the answer-stripped question objects (same shape the app writes);',
    '-- the answer key lives only in the `questions` table (service-role readable).',
    '-- Requires the repo migrations up to 20260912100003 (tests.questions jsonb,',
    '-- tests.is_public, tests.marks_per_question / negative_marks).',
    '-- Run with the service role (Supabase SQL editor) — the anon/authenticated roles',
    '-- cannot write answer columns.',
    'BEGIN;',
    '',
  ];
  lines.push(
    'INSERT INTO tests (id, title, duration_minutes, total_marks, target_exam, test_type, subject, year, instructions, author_name, difficulty, questions, is_public, marks_per_question, negative_marks) VALUES',
  );
  lines.push(tests.map(testRowSql).join(',\n'));
  lines.push(
    'ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, duration_minutes = EXCLUDED.duration_minutes, total_marks = EXCLUDED.total_marks, target_exam = EXCLUDED.target_exam, test_type = EXCLUDED.test_type, subject = EXCLUDED.subject, year = EXCLUDED.year, instructions = EXCLUDED.instructions, author_name = EXCLUDED.author_name, difficulty = EXCLUDED.difficulty, questions = EXCLUDED.questions, is_public = EXCLUDED.is_public, marks_per_question = EXCLUDED.marks_per_question, negative_marks = EXCLUDED.negative_marks;',
    '',
  );
  const rows = [];
  for (const t of tests) for (const q of t.questions) rows.push(questionRowSql(q, t.id));
  for (const q of standalone) rows.push(questionRowSql(q, null));
  // chunk to keep individual statements manageable
  const CHUNK = 100;
  for (let i = 0; i < rows.length; i += CHUNK) {
    lines.push(
      'INSERT INTO questions (id, test_id, subject, chapter, topic, exam_type, year, shift_or_set, question_text, question_type, options, correct_option_index, numerical_answer, numerical_tolerance, explanation, difficulty, tags) VALUES',
    );
    lines.push(rows.slice(i, i + CHUNK).join(',\n'));
    lines.push(
      'ON CONFLICT (id) DO UPDATE SET test_id = EXCLUDED.test_id, subject = EXCLUDED.subject, chapter = EXCLUDED.chapter, topic = EXCLUDED.topic, exam_type = EXCLUDED.exam_type, year = EXCLUDED.year, shift_or_set = EXCLUDED.shift_or_set, question_text = EXCLUDED.question_text, question_type = EXCLUDED.question_type, options = EXCLUDED.options, correct_option_index = EXCLUDED.correct_option_index, numerical_answer = EXCLUDED.numerical_answer, numerical_tolerance = EXCLUDED.numerical_tolerance, explanation = EXCLUDED.explanation, difficulty = EXCLUDED.difficulty, tags = EXCLUDED.tags;',
      '',
    );
  }
  lines.push('COMMIT;', '');
  return lines.join('\n');
}

// --------------------------------------------------------------------------- main
function main() {
  if (!fs.existsSync(JEE_DIR)) {
    console.error(`JEE source folder not found: ${JEE_DIR}\nClone https://github.com/Samkarya/online-exam-questions and pass --source <path>.`);
    process.exit(1);
  }
  fs.mkdirSync(path.join(OUT_DIR, 'supabase'), { recursive: true });

  const jee = JEE_PAPERS.map(buildJeePaper);
  const jeeQuestions = jee.flatMap((p) => p.questions);

  const neetOriginal = buildNeetBank(readJson(path.join(PATCH_DIR, 'neet_original_bank.json')), {
    idPrefix: 'neet-sc',
    shiftOrSet: 'School-Connect Practice Set 1',
    year: 2026,
    tags: ['NEET Practice', 'NCERT-based', 'Source: School-Connect original', 'Solution: School-Connect'],
    testId: 'neet-practice-sc-set-1',
    title: 'NEET UG Practice Test – School-Connect Set 1',
    instructions: [
      'NCERT-based practice set: Physics, Chemistry, Botany and Zoology.',
      'All questions are single-correct MCQs. Marking: +4 correct, −1 wrong, 0 unattempted (NEET pattern).',
      'Written by the School-Connect team; verify facts against the latest NCERT edition before official use.',
    ],
  });

  let neetCbt = null;
  if (fs.existsSync(path.join(NEET_CBT_DIR, 'index.html'))) {
    const bank = loadNeetCbtBank(NEET_CBT_DIR);
    neetCbt = buildNeetBank(bank, {
      idPrefix: 'neet-cbt',
      shiftOrSet: 'Community Sample Set',
      year: 2026,
      tags: ['NEET Practice', 'Source: neet-cbt (MIT, community sample)', 'Verify against NCERT'],
      testId: 'neet-practice-community-sample',
      title: 'NEET UG Practice – Community Sample Set (neet-cbt)',
      authorName: 'neet-cbt community (MIT)',
      instructions: [
        'Community sample questions from the open-source neet-cbt project (MIT licence).',
        'Basic NCERT-level questions – labelled SAMPLE by the original authors; verify before official use.',
        'Marking: +4 correct, −1 wrong, 0 unattempted.',
      ],
    });
  } else {
    console.warn(`neet-cbt not found at ${NEET_CBT_DIR} – skipping the community sample set.`);
  }

  if (problems.length) {
    console.error(`\n${problems.length} validation problem(s):\n  ` + problems.join('\n  '));
    process.exit(2);
  }

  const neetQuestions = [...neetOriginal.questions, ...(neetCbt ? neetCbt.questions : [])];
  const tests = [...jee.map((p) => p.test), neetOriginal.test, ...(neetCbt ? [neetCbt.test] : [])];

  const write = (name, data) => {
    const p = path.join(OUT_DIR, name);
    fs.writeFileSync(p, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n');
    console.log(`wrote ${path.relative(REPO_ROOT, p)} (${(fs.statSync(p).size / 1024).toFixed(0)} KB)`);
  };

  write('jee-main-pyq.json', jeeQuestions);
  write('neet.json', neetQuestions);
  write('tests.json', tests);
  write('supabase/seed_question_banks.sql', buildSql(tests, []));

  // Compact bundle consumed by src/server/questionBanks.ts (in-app "Install"
  // button). Tests carry question IDs only; questions are listed once per bank.
  const bankOf = (id, title, exam, description, licence, bankTests) => ({
    id,
    title,
    exam,
    description,
    licence,
    tests: bankTests.map(({ questions: qs, ...meta }) => ({ ...meta, questionIds: qs.map((q) => q.id) })),
    questions: bankTests.flatMap((t) => t.questions),
  });
  const jeeTests = jee.map((p) => p.test);
  const jee2021Tests = loadLocalJeeBank(2021);
  const jee2022Tests = loadLocalJeeBank(2022);
  const jee2023Tests = loadLocalJeeBank(2023);
  const jee2024Tests = loadLocalJeeBank(2024);
  const jee2025Tests = loadLocalJeeBank(2025);
  write('install-bundle.json', {
    version: 1,
    generatedAt: new Date().toISOString(),
    banks: [
      bankOf(
        'jee-main-pyq-2021',
        'JEE Main 2021 PYQ – All 25 shifts',
        'JEE Main',
        'Complete verified 2021 shift bank: Physics, Chemistry and Mathematics in official paper order, with source images where notation is visual.',
        LICENCE_SC,
        jee2021Tests,
      ),
      bankOf(
        'jee-main-pyq-2022',
        'JEE Main 2022 PYQ – All 21 shifts',
        'JEE Main',
        'Complete verified 2022 shift bank with official answers, worked solutions and source images for visual questions.',
        LICENCE_SC,
        jee2022Tests,
      ),
      bankOf(
        'jee-main-pyq-2023',
        'JEE Main 2023 PYQ – All 24 shifts',
        'JEE Main',
        'Complete verified 2023 shift bank with all Physics, Chemistry and Mathematics source questions, including OCR-recovered scanned pages.',
        LICENCE_SC,
        jee2023Tests,
      ),
      bankOf(
        'jee-main-pyq-2024',
        'JEE Main 2024 PYQ – All 20 shifts',
        'JEE Main',
        'Complete verified 2024 shift bank with all Mathematics, Physics and Chemistry source questions and Drive-hosted visual source pages.',
        LICENCE_SC,
        jee2024Tests,
      ),
      bankOf(
        'jee-main-pyq-2025',
        'JEE Main 2025 PYQ – All 19 available shifts',
        'JEE Main',
        'Complete 2025 shift bank from the source PDFs, including OCR-recovered image-only papers and Drive-hosted source references for visual notation.',
        LICENCE_SC,
        jee2025Tests,
      ),
      bankOf(
        'jee-main-pyq-2026',
        'JEE Main 2026 PYQ – 2 Apr (S1, S2) & 4 Apr (S1)',
        'JEE Main',
        'Official JEE Main 2026 papers with worked solutions from the ExamOven open question bank (not independently verified).',
        LICENCE_EXAMOVEN,
        jeeTests.filter((t) => t.year === 2026),
      ),
      bankOf(
        'neet-ug-practice',
        'NEET UG Practice – NCERT sets',
        'NEET UG',
        'School-Connect original NCERT-based set (Physics, Chemistry, Botany, Zoology) plus the neet-cbt community sample set.',
        `${LICENCE_SC} / ${LICENCE_NEET_CBT}`,
        [neetOriginal.test, ...(neetCbt ? [neetCbt.test] : [])],
      ),
    ],
  });

  const count = (qs, key) => qs.reduce((m, q) => ((m[q[key]] = (m[q[key]] || 0) + 1), m), {});
  write('manifest.json', {
    generatedAt: new Date().toISOString(),
    generator: 'scripts/build-question-banks.mjs',
    format: 'School-Connect `Question` / `Test` interfaces (src/types.ts), camelCase. SQL seed uses the snake_case Supabase columns.',
    files: {
      'jee-main-pyq.json': { questions: jeeQuestions.length, bySubject: count(jeeQuestions, 'subject'), byPaper: count(jeeQuestions, 'shiftOrSet'), byDifficulty: count(jeeQuestions, 'difficulty'), numerical: jeeQuestions.filter((q) => q.questionType === 'numerical').length },
      'neet.json': { questions: neetQuestions.length, bySubject: count(neetQuestions, 'subject'), bySet: count(neetQuestions, 'shiftOrSet'), byDifficulty: count(neetQuestions, 'difficulty') },
      'tests.json': { tests: tests.length, ids: tests.map((t) => t.id) },
      'supabase/seed_question_banks.sql': { rows: { tests: tests.length, questions: tests.reduce((n, t) => n + t.questions.length, 0) } },
      'install-bundle.json': { banks: ['jee-main-pyq-2021', 'jee-main-pyq-2022', 'jee-main-pyq-2023', 'jee-main-pyq-2024', 'jee-main-pyq-2025', 'jee-main-pyq-2026', 'neet-ug-practice'], note: 'Consumed by the in-app "Question banks" installer (src/server/questionBanks.ts).' },
    },
    licences: {
      'JEE Main PYQ (questions)': LICENCE_EXAMOVEN,
      'JEE Main 2025 solutions + corrections': LICENCE_SC,
      'NEET School-Connect set': LICENCE_SC,
      'NEET community sample set': LICENCE_NEET_CBT,
    },
    papers: jee.map((p) => p.report),
    neet: [neetOriginal.report, ...(neetCbt ? [neetCbt.report] : [])],
  });

  console.log(`\nJEE Main PYQ: ${jeeQuestions.length} questions in ${jee.length} papers | NEET: ${neetQuestions.length} questions | tests: ${tests.length}`);
  for (const p of jee) console.log(`  ${p.report.paper}: ${p.report.kept}/${p.report.total} kept, ${p.report.corrections.length} corrected, ${p.report.figures.length} figure-based, excluded ${p.report.excluded.map((e) => 'Q' + e.q).join(' ') || '-'}`);
}

export { buildSql };

// Only run the full pipeline when executed directly; scripts/refresh-question-bank-derivatives.mjs
// imports buildSql to re-emit the SQL seed after solutions are edited in place.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
