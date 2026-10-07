#!/usr/bin/env node
/**
 * build-jee-pyq-examgoal.mjs
 * --------------------------
 * Converts the community ExamGOAL JEE Main PYQ database (14k+ questions,
 * 2002–2025) into School-Connect question banks.
 *
 * SOURCE
 *   https://github.com/HostServer001/jee_mains_pyqs_data_base
 *   The raw chapter JSONs (`exam_goal_db/{phy,chem,maths}/*.json`) are not in
 *   that repo's working tree any more — they live in its git history:
 *
 *     git clone https://github.com/HostServer001/jee_mains_pyqs_data_base /tmp/jee_full
 *     cd /tmp/jee_full
 *     git archive da6d0b9e937935a83329e26d0b8f354c0268ac9c exam_goal_db | tar -x -C /tmp/examgoal
 *
 *   Each chapter file is `{ results: [{ title, questions: [...] }] }` where a
 *   question carries HTML content (`question.en.content/options/explanation`)
 *   with `$ … $` KaTeX already embedded, plus taxonomy fields
 *   (subject/chapterGroup/chapter/topic/year/paperTitle/difficulty/type).
 *
 * OUTPUT (committed, consumed by src/server/questionBanks.ts)
 *   data/question-banks/jee-main-pyq-examgoal/manifest.json      bank summaries (small, loaded eagerly)
 *   data/question-banks/jee-main-pyq-examgoal/physics.json       QuestionBank (full, loaded lazily)
 *   data/question-banks/jee-main-pyq-examgoal/chemistry.json     QuestionBank
 *   data/question-banks/jee-main-pyq-examgoal/mathematics.json   QuestionBank
 *
 * CONVERSION RULES
 *   - HTML → the app's renderer dialect (plain text + $…$ KaTeX + markdown-lite):
 *     <p>/<div>/<h*> → blank lines, <br> → newline, <b>/<strong> → **bold**,
 *     <i>/<em> → *italic*, <sub>x</sub> → $_{x}$, <sup>x</sup> → $^{x}$,
 *     <img src> → ![fig](src) on its own line (RichText renders CDN images),
 *     <table> → pipe-separated text rows, entities decoded.
 *   - type 'mcq'      → questionType 'single_correct' (A–D → 0–3)
 *   - type 'integer'  → questionType 'numerical' ("66.66TO66.67" → mid ± half-width,
 *                       "51OR103" → first value, alternatives noted in the explanation)
 *   - type 'mcqm' (multiple correct) and questions without an answer key are
 *     SKIPPED — the app only supports single-correct and numerical.
 *
 * Usage:
 *   node scripts/build-jee-pyq-examgoal.mjs --source /tmp/examgoal/exam_goal_db
 *
 * Zero dependencies (Node >= 18).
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
const SOURCE_DIR = arg('--source', '/tmp/examgoal/exam_goal_db');
const OUT_DIR = path.resolve(REPO_ROOT, arg('--out', 'data/question-banks/jee-main-pyq-examgoal'));

/* Key overrides ------------------------------------------------------------ *
 * The ExamGOAL source drops 34 questions (multi-correct 'mcqm' rows, rows
 * without an answer key). Most of them are real paper questions where NTA
 * accepted more than one option or the final key is recoverable from official
 * answer-key PDFs — leaving them out is why some shifts show 87–89 questions
 * instead of the full 90 (73–74 instead of 75).
 * `data/question-banks/sources/examgoal-key-overrides.json` carries one
 * researched entry per restorable question (correctOptionIndex + note + tags,
 * optionally a corrected questionText/explanation), plus the questions that
 * must STAY skipped (NTA BONUS / inconsistent data) with the reason. */
const OVERRIDES_FILE = path.resolve(
  REPO_ROOT,
  'data/question-banks/sources/examgoal-key-overrides.json'
);
let KEY_OVERRIDES = {};
let DOCUMENTED_SKIPS = {};
if (fs.existsSync(OVERRIDES_FILE)) {
  const raw = JSON.parse(fs.readFileSync(OVERRIDES_FILE, 'utf8'));
  KEY_OVERRIDES = raw.questions || {};
  DOCUMENTED_SKIPS = raw.skipped || {};
}

const LICENCE =
  'Community dataset — HostServer001/jee_mains_pyqs_data_base (ExamGOAL-derived JEE Main PYQs, shared for personal/educational use; figures load from cdn.examgoal.net).';

const SUBJECT_DIRS = [
  { dir: 'phy', subject: 'Physics', slug: 'physics' },
  { dir: 'chem', subject: 'Chemistry', slug: 'chemistry' },
  { dir: 'maths', subject: 'Mathematics', slug: 'mathematics' },
];

/** Questions embedded per chapter CBT practice test (the rest still ship to the PYQ explorer). */
const TEST_QUESTION_CAP = 25;

// --------------------------------------------------------------------------- HTML → renderer text

const NAMED_ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  deg: '°', times: '×', divide: '÷', minus: '−', plusmn: '±', middot: '·',
  hellip: '…', prime: '′', Prime: '″', micro: 'µ', ohm: 'Ω',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ',
  eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν',
  xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
  chi: 'χ', psi: 'ψ', omega: 'ω',
  Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
  Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  rarr: '→', larr: '←', harr: '↔', uarr: '↑', darr: '↓', rArr: '⇒', lArr: '⇐', hArr: '⇔',
  le: '≤', ge: '≥', ne: '≠', equiv: '≡', asymp: '≈', prop: '∝', infin: '∞',
  radic: '√', int: '∫', part: '∂', nabla: '∇', sum: '∑', prod: '∏',
  isin: '∈', notin: '∉', sub: '⊂', sup2: '²', sup3: '³', frac12: '½', frac14: '¼',
  sdot: '⋅', bull: '•', dagger: '†', sect: '§', para: '¶', copy: '©', reg: '®', trade: '™',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201C', rdquo: '\u201D', ndash: '–', mdash: '—',
  Aring: 'Å', aring: 'å', ang: '∠', perp: '⊥', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '',
  approx: '≈', cong: '≅', there4: '∴', because: '∵', not: '¬', oplus: '⊕', otimes: '⊗',
  cup: '∪', cap: '∩', empty: '∅', forall: '∀', exist: '∃', lowast: '∗', sim: '∼',
};

function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => safeFromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeFromCodePoint(parseInt(d, 10)))
    .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, name) =>
      Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : m
    );
}
function safeFromCodePoint(cp) {
  try {
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
  } catch {
    return '';
  }
}

/** Convert one <table>…</table> into pipe-separated text rows. */
function tableToText(tableHtml) {
  const rows = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let tr;
  while ((tr = trRe.exec(tableHtml)) !== null) {
    const cells = [];
    const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let cell;
    while ((cell = cellRe.exec(tr[1])) !== null) {
      cells.push(inlineHtmlToText(cell[1]).replace(/\n+/g, ' ').trim());
    }
    if (cells.length) rows.push(cells.join('  |  '));
  }
  return rows.length ? `\n${rows.join('\n')}\n` : '';
}

/** Inline conversions that are safe inside table cells too. */
function inlineHtmlToText(html) {
  let s = String(html || '');

  // Kill whole blocks whose CONTENT must go away.
  s = s.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  s = s.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');

  // <picture><source …><img …></picture> → keep only the <img>.
  s = s.replace(/<picture[^>]*>([\s\S]*?)<\/picture>/gi, (_, inner) => {
    const img = inner.match(/<img[^>]*>/i);
    return img ? img[0] : '';
  });
  s = s.replace(/<source[^>]*>/gi, '');

  // Images → markdown image on its own line (RichText renders CDN-hosted figures).
  s = s.replace(/<img[^>]*src\s*=\s*"([^"]+)"[^>]*>/gi, (_, src) =>
    /^https?:\/\//i.test(src) ? `\n![fig](${src.replace(/[()\s]/g, encodeURIComponent)})\n` : ''
  );
  s = s.replace(/<img[^>]*src\s*=\s*'([^']+)'[^>]*>/gi, (_, src) =>
    /^https?:\/\//i.test(src) ? `\n![fig](${src.replace(/[()\s]/g, encodeURIComponent)})\n` : ''
  );

  // Bold / italic → markdown-lite (only when the content is simple inline text).
  s = s.replace(/<(?:b|strong)[^>]*>([\s\S]*?)<\/(?:b|strong)>/gi, (_, inner) => {
    const t = inner.trim();
    return t && !/[\n*<]|\$\$/.test(t) ? `**${t}**` : inner;
  });
  s = s.replace(/<(?:i|em)[^>]*>([\s\S]*?)<\/(?:i|em)>/gi, (_, inner) => {
    const t = inner.trim();
    return t && !/[\n*<]|\$\$/.test(t) ? `*${t}*` : inner;
  });

  // <sub>/<sup> → inline KaTeX (innermost first; plain short content only).
  for (let pass = 0; pass < 3; pass++) {
    const before = s;
    s = s.replace(/<sub[^>]*>([^<>$]{1,40})<\/sub>/gi, (_, inner) => texScript('_', inner));
    s = s.replace(/<sup[^>]*>([^<>$]{1,40})<\/sup>/gi, (_, inner) => texScript('^', inner));
    if (s === before) break;
  }
  // Leftover (nested/complex) sub/sup tags degrade to plain text.
  s = s.replace(/<\/?su[bp][^>]*>/gi, '');

  return s;
}

function texScript(kind, innerRaw) {
  const inner = decodeEntities(innerRaw).trim();
  if (!inner) return '';
  // KaTeX needs \text{} for multi-char chemical-style scripts to keep roman type;
  // pure numbers / signs / single letters are fine as-is.
  if (/^[-+0-9.]+$/.test(inner) || /^[a-zA-Z]$/.test(inner)) return `$${kind}{${inner}}$`;
  const safe = inner.replace(/[\\{}]/g, '');
  return `$${kind}{\\text{${safe}}}$`;
}

/** Full HTML → renderer text conversion. */
function htmlToText(html) {
  let s = String(html || '');
  if (!s.trim()) return '';

  // Tables first (their cells run the inline pipeline recursively).
  s = s.replace(/<table[^>]*>[\s\S]*?<\/table>/gi, (tbl) => tableToText(tbl));

  s = inlineHtmlToText(s);

  // Lists.
  s = s.replace(/<li[^>]*>/gi, '\n• ').replace(/<\/li>/gi, '');
  s = s.replace(/<\/?(?:ul|ol)[^>]*>/gi, '\n');

  // Block boundaries.
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(?:p|div|h[1-6]|center|blockquote|pre|figure)>/gi, '\n\n');
  s = s.replace(/<(?:p|div|h[1-6]|center|blockquote|pre|figure|hr)[^>]*\/?>/gi, '');

  // Everything else (span, a, u, font, thead, tbody, tr, td stray, col…) → drop the tag, keep text.
  s = s.replace(/<\/?[a-zA-Z][^>]*>/g, '');

  s = decodeEntities(s);

  // Whitespace normalisation (QuestionCard renders with whitespace-pre-line).
  s = s.replace(/\r/g, '');
  s = s.replace(/[ \t]+\n/g, '\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  s = s.replace(/[ \t]{2,}/g, ' ');
  return s.trim();
}

// --------------------------------------------------------------------------- taxonomy helpers

function titleCaseSlug(slug) {
  if (!slug) return '';
  const SMALL = new Set(['and', 'of', 'in', 'on', 'the', 'to', 'for', 'with', 'a', 'an']);
  return String(slug)
    .split('-')
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

const DIFFICULTY = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** "66.66TO66.67" / "1.66to1.67" → {answer: mid, tolerance: half-width}; "51OR103" → first + note. */
function parseNumericalAnswer(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return { answer: Number(s), tolerance: 0 };
  const range = s.match(/^(-?\d+(?:\.\d+)?)\s*TO\s*(-?\d+(?:\.\d+)?)$/i);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const mid = (lo + hi) / 2;
    const tol = (hi - lo) / 2;
    return { answer: round6(mid), tolerance: round6(tol), note: `Accepted range: ${lo} to ${hi}.` };
  }
  const alt = s.match(/^(-?\d+(?:\.\d+)?)\s*OR\s*(-?\d+(?:\.\d+)?)$/i);
  if (alt) {
    return {
      answer: Number(alt[1]),
      tolerance: 0,
      note: `Accepted answers: ${alt[1]} or ${alt[2]} (the checker uses ${alt[1]}).`,
    };
  }
  return null;
}
const round6 = (n) => Math.round(n * 1e6) / 1e6;

// --------------------------------------------------------------------------- conversion

const stats = {
  files: 0,
  total: 0,
  converted: 0,
  skipped: { mcqm: 0, noAnswer: 0, badAnswer: 0, emptyText: 0 },
  restoredFromOverrides: 0,
  documentedSkips: [],
};

/** Remember WHY a dropped question is absent, when the overrides file
 *  documents it (NTA bonus / inconsistent printed data) — lands in the
 *  manifest so the gap is visible instead of silent. */
function recordSkip(qid, q, kind) {
  const doc = DOCUMENTED_SKIPS[qid];
  if (doc) {
    stats.documentedSkips.push({
      question_id: qid,
      year: q.year,
      paper: q.paperTitle,
      kind,
      reason: doc.reason,
    });
  }
}

function convertQuestion(q, subject, chapterName, unitName) {
  stats.total += 1;
  const en = (q.question && q.question.en) || {};
  const type = String(q.type || 'mcq');
  const qid = String(q.question_id || '').trim();
  const override = KEY_OVERRIDES[qid] || null;
  const forcedIdx =
    override && Number.isInteger(override.correctOptionIndex)
      ? override.correctOptionIndex
      : null;

  if (type === 'mcqm' && forcedIdx === null) {
    stats.skipped.mcqm += 1;
    recordSkip(qid, q, 'mcqm');
    return null;
  }

  const questionText = override && override.questionText
    ? String(override.questionText)
    : htmlToText(en.content);
  if (!questionText || questionText.length < 4) {
    stats.skipped.emptyText += 1;
    recordSkip(qid, q, 'emptyText');
    return null;
  }

  const tags = ['PYQ', 'Source: ExamGOAL community dataset (HostServer001/jee_mains_pyqs_data_base)'];
  if (unitName) tags.push(`Unit: ${unitName}`);
  if (q.isOutOfSyllabus) tags.push('Out of syllabus (current)');
  // An override means a researched key now EXISTS for this question, so the
  // source's 'bonus' flag (handed down from the missing-key skip) is stale.
  if (q.isBonus && !override) tags.push('Bonus question (marks to all)');
  if (q.paperTitle) tags.push(`Paper: ${q.paperTitle}`);
  if (override) {
    for (const t of override.tags || []) tags.push(t);
    if (!tags.includes('Key restored vs source (see examgoal-key-overrides.json)')) {
      tags.push('Key restored vs source (see examgoal-key-overrides.json)');
    }
  }

  const explanation =
    override && override.explanation
      ? String(override.explanation)
      : htmlToText(en.explanation) || 'Refer to the standard solution for this PYQ.';

  const base = {
    id: `jee-eg-${qid}`,
    subject,
    chapter: chapterName,
    topic: q.topicName || titleCaseSlug(q.topic) || chapterName,
    examType: 'JEE Main',
    year: Number(q.year) || 0,
    shiftOrSet: q.paperTitle || undefined,
    questionText,
    explanation,
    difficulty: DIFFICULTY[String(q.difficulty || '').toLowerCase()] || 'Medium',
    tags,
  };
  if (override && override.note) {
    base.explanation = `**Note (School-Connect key fix):** ${override.note}\n\n${base.explanation}`;
  }

  if (type === 'integer') {
    const parsed = parseNumericalAnswer(en.answer ?? q.answer);
    if (!parsed) {
      stats.skipped.badAnswer += 1;
      recordSkip(qid, q, 'badAnswer');
      return null;
    }
    if (parsed.note) base.explanation = `${parsed.note}\n\n${base.explanation}`;
    return {
      ...base,
      questionType: 'numerical',
      options: [],
      correctOptionIndex: 0,
      numericalAnswer: parsed.answer,
      numericalTolerance: parsed.tolerance,
    };
  }

  // mcq (and an overridden 'mcqm' row, which becomes single-correct)
  const options = Array.isArray(en.options) ? en.options : [];
  const correct = Array.isArray(en.correct_options) ? en.correct_options : [];
  const srcIdx = ['A', 'B', 'C', 'D'].indexOf(String(correct[0]).toUpperCase());
  if (options.length !== 4 || (forcedIdx === null && (correct.length !== 1 || srcIdx < 0))) {
    stats.skipped.noAnswer += 1;
    recordSkip(qid, q, 'noAnswer');
    return null;
  }
  const optionTexts = options.map((o) => htmlToText(o && o.content));
  if (optionTexts.some((t) => !t)) {
    stats.skipped.emptyText += 1;
    recordSkip(qid, q, 'emptyText');
    return null;
  }
  if (forcedIdx !== null) stats.restoredFromOverrides += 1;
  return {
    ...base,
    questionType: 'single_correct',
    options: optionTexts,
    correctOptionIndex: forcedIdx !== null ? forcedIdx : srcIdx,
  };
}

function buildBank({ dir, subject, slug }) {
  const srcDir = path.join(SOURCE_DIR, dir);
  const files = fs
    .readdirSync(srcDir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const questions = [];
  const chapters = new Map(); // chapterName -> Question[]

  for (const file of files) {
    stats.files += 1;
    const data = JSON.parse(fs.readFileSync(path.join(srcDir, file), 'utf8'));
    const raw = (((data || {}).results || [])[0] || {}).questions || [];
    if (!raw.length) continue;

    const chapterSlug = raw[0].chapter || path.basename(file, '.json');
    const bookmarkSub = (((raw[0].bookmark || {}).en || {}).subTitle || '').split('•')[0].trim();
    const chapterName = bookmarkSub || titleCaseSlug(chapterSlug);
    const unitName = titleCaseSlug(raw[0].chapterGroup || '');

    for (const q of raw) {
      const converted = convertQuestion(q, subject, chapterName, unitName);
      if (!converted) continue;
      questions.push(converted);
      if (!chapters.has(chapterName)) chapters.set(chapterName, { slug: chapterSlug, list: [] });
      chapters.get(chapterName).list.push(converted);
    }
  }
  stats.converted += questions.length;

  // One CBT practice test per chapter: the most recent TEST_QUESTION_CAP questions.
  const tests = [];
  for (const [chapterName, { slug: chapterSlug, list }] of chapters) {
    const picked = [...list]
      .sort((a, b) => (b.year || 0) - (a.year || 0))
      .slice(0, TEST_QUESTION_CAP);
    const testId = `jee-eg-${slug}-${chapterSlug}`;
    // EVERY chapter question carries the chapter test's id: the installer
    // reports "installed questions" by counting rows per test_id, and the CBT
    // paper itself still embeds only the `picked` subset (questionIds below).
    for (const q of list) q.testId = testId;
    const years = list.map((q) => q.year).filter(Boolean);
    tests.push({
      id: testId,
      title: `${chapterName} — JEE Main PYQ Practice (${subject})`,
      durationMinutes: Math.max(20, Math.round(picked.length * 2.4)),
      totalMarks: picked.length * 4,
      targetExam: 'JEE Main',
      testType: 'PYQ Paper',
      seriesTitle: `JEE Main Chapterwise PYQ — ${subject}`,
      subject,
      chapter: chapterName,
      year: years.length ? Math.max(...years) : undefined,
      instructions: [
        `Latest ${picked.length} PYQs of ${chapterName} (${subject}), NTA pattern: +4 correct, −1 incorrect, numericals unnegated per current scheme.`,
        `The full ${list.length}-question chapter set (2002–2025) is in the PYQ Explorer under ${subject} → ${chapterName}.`,
      ],
      authorName: 'School-Connect',
      isPublic: true,
      difficulty: 'Moderate',
      marksPerQuestion: 4,
      negativeMarks: 1,
      attemptsCount: 0,
      avgScore: 0,
      questionIds: picked.map((q) => q.id),
    });
  }
  tests.sort((a, b) => a.title.localeCompare(b.title));

  const years = questions.map((q) => q.year).filter(Boolean);
  const yearLo = years.length ? Math.min(...years) : 0;
  const yearHi = years.length ? Math.max(...years) : 0;

  return {
    id: `jee-main-pyq-eg-${slug}`,
    title: `JEE Main PYQ ${yearLo}–${yearHi} — ${subject} (ExamGOAL, ${questions.length.toLocaleString('en-IN')} Qs)`,
    exam: 'JEE Main',
    description:
      `Every ${subject} previous-year question of JEE Main / AIEEE ${yearLo}–${yearHi} from the community ExamGOAL dataset — ` +
      `${questions.length.toLocaleString('en-IN')} questions with solutions across ${chapters.size} chapters, ` +
      `chapter-tagged for the PYQ Explorer plus one latest-25 CBT practice paper per chapter.`,
    licence: LICENCE,
    tests,
    questions,
  };
}

// --------------------------------------------------------------------------- main

if (!fs.existsSync(SOURCE_DIR)) {
  console.error(`Source directory not found: ${SOURCE_DIR}
Fetch it with:
  git clone https://github.com/HostServer001/jee_mains_pyqs_data_base /tmp/jee_full
  mkdir -p /tmp/examgoal && git -C /tmp/jee_full archive da6d0b9e937935a83329e26d0b8f354c0268ac9c exam_goal_db | tar -x -C /tmp/examgoal
Then re-run with --source /tmp/examgoal/exam_goal_db`);
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const banks = SUBJECT_DIRS.map(buildBank);

const manifest = {
  generatedAt: new Date().toISOString(),
  generator: 'scripts/build-jee-pyq-examgoal.mjs',
  source: 'github.com/HostServer001/jee_mains_pyqs_data_base (exam_goal_db, commit da6d0b9)',
  licence: LICENCE,
  totals: {
    sourceQuestions: stats.total,
    converted: stats.converted,
    skipped: stats.skipped,
  },
  /* Key overrides applied to this build (see
   * data/question-banks/sources/examgoal-key-overrides.json): questions the
   * raw source dropped (multi-correct / no key) that were restored with a
   * researched single-correct key, and the ones that must stay out because
   * NTA itself dropped them (BONUS / inconsistent printed data). */
  keyOverrides: {
    file: 'data/question-banks/sources/examgoal-key-overrides.json',
    restored: stats.restoredFromOverrides,
    restoredQuestionIds: Object.keys(KEY_OVERRIDES),
    stillMissingBonusQuestions: stats.documentedSkips,
  },
  banks: banks.map((b, i) => ({
    id: b.id,
    file: `${SUBJECT_DIRS[i].slug}.json`,
    title: b.title,
    exam: b.exam,
    description: b.description,
    licence: b.licence,
    questionCount: b.questions.length,
    /** Too large to store on-device — install needs a Supabase backend. */
    supabaseOnly: true,
    tests: b.tests.map((t) => ({ id: t.id, title: t.title, questionCount: t.questionIds.length })),
  })),
};

banks.forEach((bank, i) => {
  const file = path.join(OUT_DIR, `${SUBJECT_DIRS[i].slug}.json`);
  fs.writeFileSync(file, JSON.stringify(bank));
  console.log(`✔ ${file}  (${bank.questions.length} questions, ${bank.tests.length} chapter tests, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
});
fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`✔ ${path.join(OUT_DIR, 'manifest.json')}`);
console.log('\nStats:', JSON.stringify(stats, null, 2));
