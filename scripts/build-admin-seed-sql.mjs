#!/usr/bin/env node
/**
 * Emit ONE self-contained SQL file for the Supabase SQL editor that leaves the
 * database in exactly the state it would be in if a platform admin had done
 * all of this by hand in the admin console:
 *
 *   1. the schema this chat's code needs (missing columns, the migration-046
 *      INSERT policy, and the indexes that make year / chapter / topic
 *      filtering and custom-test building fast),
 *   2. every PYQ paper in `data/question-banks/` as a `tests` row built the
 *      way Test Composer → "PYQ paper auto-build" builds it,
 *   3. every question as a `questions` row in the shape
 *      `POST /api/platform-content/questions` writes — same `q_pf_…` stable id,
 *      same columns, same `author_id`.
 *
 * The point of matching the console byte-for-byte: after running this, the
 * bank is not "seed data" sitting in a parallel universe. Admin → Question
 * Bank lists it, Edit works on it, re-importing the same file updates it, and
 * Purge/withdraw/restore all behave normally, because the ids are the ones the
 * server itself would have computed.
 *
 *   node scripts/build-admin-seed-sql.mjs [--out supabase/seed_pyq_admin.sql]
 *
 * Regenerate whenever the banks change (after
 * `scripts/refresh-question-bank-derivatives.mjs`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback;
};
const OUT = path.resolve(REPO_ROOT, arg('--out', 'supabase/seed_pyq_admin.sql'));
const BANK_DIR = path.join(REPO_ROOT, 'data/question-banks');

/* ------------------------------------------------------------------ */
/* Mirrors of the server's own helpers — keep in sync                  */
/* ------------------------------------------------------------------ */

/** `stableQuestionId` in src/server/platformContent.ts. */
const stableQuestionId = ({ examType, year, shift, text, options }) => {
  const seed = [
    String(examType ?? '').toLowerCase().trim(),
    year ?? '',
    String(shift ?? '').toLowerCase().trim(),
    String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase(),
    (options || []).map((o) => String(o ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).join('|'),
  ].join('~');
  return `q_pf_${createHash('sha1').update(seed).digest('hex').slice(0, 24)}`;
};

/** Paper id from the `/papers` auto-build route. */
const paperId = (examType, year, shift) =>
  `test_pyq_${createHash('sha1').update(`${examType}|${year ?? ''}|${shift}`.toLowerCase()).digest('hex').slice(0, 20)}`;

/** `markingSchemeFor` in src/server/platformContent.ts. */
const markingSchemeFor = (examType) => {
  const e = examType.toLowerCase();
  if (e.includes('neet')) return { marks: 4, negative: 1, duration: 200 };
  return { marks: 4, negative: 1, duration: 180 };
};

/** `paperSort`: Physics → Chemistry → Mathematics, MCQs before numericals. */
const SUBJECT_ORDER = ['Physics', 'Chemistry', 'Mathematics', 'Maths', 'Biology', 'Botany', 'Zoology'];
const paperSort = (a, b) => {
  const si = (s) => {
    const i = SUBJECT_ORDER.indexOf(s);
    return i === -1 ? SUBJECT_ORDER.length : i;
  };
  if (si(a.subject) !== si(b.subject)) return si(a.subject) - si(b.subject);
  const ti = (t) => (t === 'numerical' ? 1 : 0);
  return ti(a.questionType) - ti(b.questionType);
};

/**
 * `stripAnswerKey` — the embedded copy inside a `tests` row is WORLD-READABLE.
 * Never let a key, a tolerance or a worked solution into it.
 */
const EMBEDDED_ANSWER_KEYS = new Set([
  'correctOptionIndex', 'correct_option_index',
  'numericalAnswer', 'numerical_answer',
  'numericalTolerance', 'numerical_tolerance',
  'explanation', 'formulaUsed', 'formula_used', 'keyConcept', 'key_concept',
]);
const stripAnswerKey = (q) =>
  Object.fromEntries(Object.entries(q).filter(([k]) => !EMBEDDED_ANSWER_KEYS.has(k)));

const OFFICIAL_AUTHOR = 'School-Connect Official';
const DEFAULT_NUMERIC_TOLERANCE = 0.01;

/* ------------------------------------------------------------------ */
/* SQL literals                                                        */
/* ------------------------------------------------------------------ */

const q = (v) => (v === undefined || v === null ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : 'NULL');
const arr = (a) => (a && a.length ? `ARRAY[${a.map(q).join(',')}]::text[]` : `ARRAY[]::text[]`);
const jsonb = (v) => `${q(JSON.stringify(v))}::jsonb`;

/* ------------------------------------------------------------------ */
/* Load the banks                                                      */
/* ------------------------------------------------------------------ */

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const bankFiles = ['jee-main-pyq.json', 'neet.json'].filter((f) => fs.existsSync(path.join(BANK_DIR, f)));
if (!bankFiles.length) {
  console.error(`No bank files under ${BANK_DIR}. Run scripts/build-question-banks.mjs first.`);
  process.exit(2);
}

const all = bankFiles.flatMap((f) => readJson(path.join(BANK_DIR, f)));
console.log(`loaded ${all.length} questions from ${bankFiles.join(', ')}`);

/**
 * Re-key every question exactly the way the import route would, then group
 * into papers by exam + year + shift.
 */
const papers = new Map();
const seenIds = new Map();
const rekeyed = [];

for (const src of all) {
  const examType = String(src.examType || '').trim();
  const shift = String(src.shiftOrSet || '').trim();
  const year = Number.isFinite(src.year) ? Math.trunc(src.year) : null;
  const options = (src.options || []).map((o) => String(o)).filter((o) => o.trim() !== '');
  const questionType = src.questionType === 'numerical' ? 'numerical'
    : src.questionType === 'assertion_reason' ? 'assertion_reason' : 'single_correct';

  const id = stableQuestionId({ examType, year, shift, text: src.questionText, options });
  if (seenIds.has(id)) {
    // Two identical questions in two banks would collide on the stable hash —
    // the same thing the server reports as "duplicate in this batch".
    console.warn(`  duplicate skipped: ${src.id} == ${seenIds.get(id)}`);
    continue;
  }
  seenIds.set(id, src.id);

  const pid = paperId(examType, year, shift);
  const row = {
    id,
    test_id: pid,
    exam_type: examType,
    subject: String(src.subject || '').trim(),
    chapter: String(src.chapter || '').trim(),
    // The import route defaults an empty topic to the chapter, so filters
    // never show a blank bucket.
    topic: String(src.topic || '').trim() || String(src.chapter || '').trim(),
    year,
    shift_or_set: shift || null,
    question_type: questionType,
    difficulty: String(src.difficulty || '').trim() || 'Moderate',
    question_text: String(src.questionText || ''),
    options,
    correct_option_index: questionType === 'numerical' ? 0 : Number(src.correctOptionIndex) || 0,
    numerical_answer: questionType === 'numerical' && Number.isFinite(src.numericalAnswer) ? src.numericalAnswer : null,
    numerical_tolerance: questionType === 'numerical'
      ? (Number.isFinite(src.numericalTolerance) ? src.numericalTolerance : DEFAULT_NUMERIC_TOLERANCE)
      : null,
    explanation: String(src.explanation || ''),
    formula_used: String(src.formulaUsed || ''),
    key_concept: String(src.keyConcept || ''),
    tags: (src.tags || []).map(String),
  };
  rekeyed.push(row);

  // The camelCase copy the app renders (answer key removed further down).
  const appShape = {
    id,
    testId: pid,
    examType,
    subject: row.subject,
    chapter: row.chapter,
    topic: row.topic,
    year: year ?? undefined,
    shiftOrSet: shift,
    difficulty: row.difficulty,
    questionText: row.question_text,
    questionType,
    options,
    correctOptionIndex: row.correct_option_index,
    numericalAnswer: row.numerical_answer ?? undefined,
    numericalTolerance: row.numerical_tolerance ?? undefined,
    explanation: row.explanation,
    formulaUsed: row.formula_used || undefined,
    keyConcept: row.key_concept || undefined,
    tags: row.tags,
  };

  if (!papers.has(pid)) papers.set(pid, { id: pid, examType, year, shift, questions: [] });
  papers.get(pid).questions.push(appShape);
}

const paperList = [...papers.values()].sort(
  (a, b) => (b.year || 0) - (a.year || 0) || a.shift.localeCompare(b.shift)
);
paperList.forEach((p) => p.questions.sort(paperSort));

/* ------------------------------------------------------------------ */
/* Emit                                                                */
/* ------------------------------------------------------------------ */

const chunk = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

const out = [];
const w = (...lines) => out.push(...lines);

w(
  '-- ============================================================================',
  '--  School-Connect — PYQ bank + schema, in one file',
  '--  GENERATED by scripts/build-admin-seed-sql.mjs — DO NOT EDIT BY HAND.',
  `--  Generated: ${new Date().toISOString()}`,
  '-- ============================================================================',
  '--',
  '--  HOW TO RUN',
  '--    1. Supabase dashboard → SQL Editor → New query.',
  '--    2. Paste this whole file.',
  '--    3. Edit the ONE line marked "EDIT THIS ONE LINE" (section 0) — put the',
  '--       email you sign in to the admin console with. Everything is filed',
  '--       under that account, so the console treats it as content you added',
  '--       and "My uploads" works.',
  '--    4. Run. It is one transaction: it all lands or none of it does, and it',
  '--       is safe to run again (ON CONFLICT … DO UPDATE).',
  '--',
  '--  IF THE BROWSER STRUGGLES WITH THE PASTE',
  '--    This file is large. Either use the CLI —',
  '--      psql "$SUPABASE_DB_URL" -f supabase/seed_pyq_admin.sql',
  '--    — or split it at the "── questions batch n/m ──" banners: run',
  '--    everything up to the first banner, then each batch, in order.',
  '--',
  '--  WHAT IT DOES',
  `--    • adds any missing columns / policies / indexes this build needs`,
  `--    • ${paperList.length} PYQ papers into "tests" (exactly as Test Composer's`,
  '--      auto-build writes them: real paper order, era marking scheme)',
  `--    • ${rekeyed.length} questions into "questions" with answers, year, chapter,`,
  '--      topic, difficulty and tags, so year/chapter/topic filters and the',
  '--      custom-test builder work straight away',
  '--',
  '--  SECURITY',
  '--    The answer key (correct_option_index, numerical_answer, explanation,',
  '--    formula_used, key_concept) is written ONLY into "questions", which',
  '--    students cannot read those columns of. The copy embedded in',
  '--    tests.questions — which IS world-readable — has them stripped.',
  '-- ============================================================================',
  '',
  'BEGIN;',
  '',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- 0. WHO IS THE ADMIN',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- The SQL editor keeps one session across runs, so a temp table from a',
  '-- previous paste would still be there. Drop before creating, and drop again',
  '-- at COMMIT, so pasting this file twice in a row just works.',
  'DROP TABLE IF EXISTS _seed_cfg;',
  'DROP TABLE IF EXISTS _seed_admin;',
  '',
  '-- ⬇⬇⬇  EDIT THIS ONE LINE  ⬇⬇⬇',
  "CREATE TEMP TABLE _seed_cfg ON COMMIT DROP AS SELECT lower('admin@example.com') AS admin_email;",
  '-- ⬆⬆⬆  EDIT THIS ONE LINE  ⬆⬆⬆',
  '',
  'CREATE TEMP TABLE _seed_admin ON COMMIT DROP AS',
  'SELECT COALESCE(',
  '  (SELECT id::text FROM auth.users WHERE lower(email) = (SELECT admin_email FROM _seed_cfg) LIMIT 1),',
  '  (SELECT id::text FROM public.profiles WHERE lower(email) = (SELECT admin_email FROM _seed_cfg) LIMIT 1)',
  ') AS uid;',
  '',
  '-- Fail loudly rather than filing 500 questions under a NULL author: a bank',
  '-- with no owner cannot be edited from the console afterwards.',
  'DO $$',
  'BEGIN',
  '  IF (SELECT uid FROM _seed_admin) IS NULL THEN',
  '    RAISE EXCEPTION USING MESSAGE =',
  "      'Admin user not found. Sign up / log in once with the email set in _seed_cfg, then re-run this file.';",
  '  END IF;',
  'END $$;',
  '',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- 1. SCHEMA THIS BUILD NEEDS',
  '--    Every statement is idempotent. If your project already ran the repo',
  '--    migrations these are all no-ops.',
  '-- ─────────────────────────────────────────────────────────────────────────',
  'DO $$',
  'BEGIN',
  "  IF to_regclass('public.questions') IS NULL OR to_regclass('public.tests') IS NULL THEN",
  '    RAISE EXCEPTION USING MESSAGE =',
  "      'Run supabase/dashboard_setup.sql first — the questions/tests tables do not exist yet.';",
  '  END IF;',
  'END $$;',
  '',
  '-- questions: columns the admin console reads and writes',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS topic text;',
  "ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS exam_type text NOT NULL DEFAULT 'JEE Main';",
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS year integer;',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS shift_or_set text;',
  "ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS question_type text DEFAULT 'single_correct';",
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS numerical_answer numeric;',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS numerical_tolerance numeric;',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS explanation text;',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS formula_used text;',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS key_concept text;',
  "ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS difficulty text DEFAULT 'Medium';",
  "ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}';",
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS author_id text;',
  '-- deleted_at powers "withdraw" (reversible) instead of a destructive delete.',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS deleted_at timestamptz;',
  'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();',
  '',
  '-- tests: the paper row the CBT engine reads',
  "ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS questions jsonb DEFAULT '[]'::jsonb;",
  'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT false;',
  'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS author_id text;',
  'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS marks_per_question numeric DEFAULT 4;',
  'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS negative_marks numeric DEFAULT 1;',
  'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();',
  'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS deleted_at timestamptz;',
  '',
  '-- Indexes behind year / chapter / topic filtering and the custom-test',
  '-- builder. Without them every filter is a full scan of the whole bank.',
  'CREATE INDEX IF NOT EXISTS idx_questions_exam_year ON public.questions(exam_type, year);',
  'CREATE INDEX IF NOT EXISTS idx_questions_shift ON public.questions(exam_type, year, shift_or_set);',
  'CREATE INDEX IF NOT EXISTS idx_questions_subject_chapter ON public.questions(subject, chapter);',
  'CREATE INDEX IF NOT EXISTS idx_questions_topic ON public.questions(topic);',
  'CREATE INDEX IF NOT EXISTS idx_questions_type ON public.questions(question_type);',
  'CREATE INDEX IF NOT EXISTS idx_questions_author ON public.questions(author_id);',
  'CREATE INDEX IF NOT EXISTS idx_questions_live ON public.questions(deleted_at) WHERE deleted_at IS NULL;',
  'CREATE INDEX IF NOT EXISTS idx_tests_type_year ON public.tests(test_type, year);',
  '',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- 2. WRITE SCOPING (migration 046)',
  '--    Before this, any signed-in teacher could set test_id on an INSERT and',
  '--    push their own question into an official PYQ paper. Now a row must be',
  '--    authored by the caller and attached only to a paper that is theirs or',
  '--    their institution\'s.',
  '-- ─────────────────────────────────────────────────────────────────────────',
);

const policySql = fs.existsSync(path.join(REPO_ROOT, 'supabase/migrations/046_question_insert_scoped.sql'))
  ? fs.readFileSync(path.join(REPO_ROOT, 'supabase/migrations/046_question_insert_scoped.sql'), 'utf8')
  : '';
if (policySql.trim()) {
  // Keep the migration verbatim so the two can never drift.
  w(policySql.trim(), '');
} else {
  w('-- (migration 046 not found in the repo — skipped)', '');
}

w(
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- 3. PYQ PAPERS  →  public.tests',
  `--    ${paperList.length} papers. Ids are the same deterministic hash the`,
  '--    auto-build route uses, so re-running refreshes instead of duplicating.',
  '-- ─────────────────────────────────────────────────────────────────────────',
);

const TEST_COLS =
  'id, title, duration_minutes, total_marks, target_exam, test_type, subject, year, instructions, ' +
  'author_name, author_id, difficulty, questions, is_public, marks_per_question, negative_marks';
const TEST_UPDATE = [
  'title', 'duration_minutes', 'total_marks', 'target_exam', 'test_type', 'subject', 'year',
  'instructions', 'author_name', 'author_id', 'difficulty', 'questions', 'is_public',
  'marks_per_question', 'negative_marks',
].map((c) => `${c} = EXCLUDED.${c}`).join(', ');

for (const paper of paperList) {
  const scheme = markingSchemeFor(paper.examType);
  const title = paper.shift.toLowerCase().includes(String(paper.year ?? ''))
    ? `${paper.examType} — ${paper.shift}`
    : `${paper.examType} ${paper.year ?? ''} — ${paper.shift}`.replace(/\s+/g, ' ').trim();
  const instructions = [
    `Total duration is ${scheme.duration} minutes.`,
    `Marking Scheme: +${scheme.marks} for Correct, -${scheme.negative} for Incorrect, 0 for Unattempted.`,
    paper.shift ? `Original paper: ${paper.shift}.` : 'Questions are shown in the original paper order.',
  ];
  const embedded = paper.questions.map(stripAnswerKey);
  w(
    `-- ${title} · ${paper.questions.length} questions`,
    `INSERT INTO public.tests (${TEST_COLS}) VALUES (`,
    `  ${q(paper.id)}, ${q(title)}, ${scheme.duration}, ${paper.questions.length * scheme.marks},`,
    `  ${q(paper.examType)}, 'PYQ Paper', 'All', ${num(paper.year)},`,
    `  ${arr(instructions)},`,
    `  ${q(OFFICIAL_AUTHOR)}, (SELECT uid FROM _seed_admin), 'Moderate',`,
    `  ${jsonb(embedded)},`,
    `  true, ${scheme.marks}, ${scheme.negative}`,
    `) ON CONFLICT (id) DO UPDATE SET ${TEST_UPDATE};`,
    '',
  );
}

w(
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- 4. QUESTIONS  →  public.questions',
  `--    ${rekeyed.length} rows, ids identical to what`,
  '--    POST /api/platform-content/questions would generate, so a later',
  '--    re-import from the console UPDATES these rows instead of duplicating.',
  '-- ─────────────────────────────────────────────────────────────────────────',
);

const Q_COLS =
  'id, test_id, exam_type, subject, chapter, topic, year, shift_or_set, question_type, difficulty, ' +
  'question_text, options, correct_option_index, numerical_answer, numerical_tolerance, explanation, ' +
  'formula_used, key_concept, tags, author_id, deleted_at';
const Q_UPDATE = [
  'test_id', 'exam_type', 'subject', 'chapter', 'topic', 'year', 'shift_or_set', 'question_type',
  'difficulty', 'question_text', 'options', 'correct_option_index', 'numerical_answer',
  'numerical_tolerance', 'explanation', 'formula_used', 'key_concept', 'tags', 'author_id',
].map((c) => `${c} = EXCLUDED.${c}`).join(', ');

// Batched so the SQL editor never has to parse one 500-row statement, and so
// the file can be split by hand if the browser chokes on the whole paste.
const qBatches = chunk(rekeyed, 50);
qBatches.forEach((batch, bi) => {
  w(`-- ── questions batch ${bi + 1}/${qBatches.length} ──`);
  w(`INSERT INTO public.questions (${Q_COLS}) VALUES`);
  const values = batch.map((r) => [
    '(',
    `  ${q(r.id)}, ${q(r.test_id)}, ${q(r.exam_type)}, ${q(r.subject)}, ${q(r.chapter)}, ${q(r.topic)},`,
    `  ${num(r.year)}, ${q(r.shift_or_set)}, ${q(r.question_type)}, ${q(r.difficulty)},`,
    `  ${q(r.question_text)},`,
    `  ${arr(r.options)}, ${r.correct_option_index}, ${num(r.numerical_answer)}, ${num(r.numerical_tolerance)},`,
    `  ${q(r.explanation)}, ${q(r.formula_used)}, ${q(r.key_concept)}, ${arr(r.tags)},`,
    '  (SELECT uid FROM _seed_admin), NULL',
    ')',
  ].join('\n'));
  w(values.join(',\n') + `\nON CONFLICT (id) DO UPDATE SET ${Q_UPDATE};`, '');
});

w(
  'COMMIT;',
  '',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- 5. CHECK WHAT LANDED  (read-only — run these after the COMMIT)',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- Papers, newest first:',
  '--   SELECT year, title, jsonb_array_length(questions) AS qs',
  "--     FROM public.tests WHERE test_type = 'PYQ Paper' ORDER BY year DESC, title;",
  '--',
  '-- Questions per exam / year / shift:',
  '--   SELECT exam_type, year, shift_or_set, count(*)',
  '--     FROM public.questions WHERE deleted_at IS NULL',
  '--     GROUP BY 1,2,3 ORDER BY 2 DESC, 3;',
  '--',
  '-- Chapters you can now build a custom test from:',
  '--   SELECT subject, chapter, count(*) FROM public.questions',
  '--     WHERE deleted_at IS NULL GROUP BY 1,2 ORDER BY 3 DESC LIMIT 40;',
  '--',
  '-- Safety check — this MUST return 0. It looks for an answer key leaking',
  '-- into the world-readable embedded copy:',
  '--   SELECT count(*) FROM public.tests t, jsonb_array_elements(t.questions) e',
  "--     WHERE e ? 'correctOptionIndex' OR e ? 'explanation' OR e ? 'numericalAnswer';",
  '',
);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out.join('\n'));

const kb = Math.round(fs.statSync(OUT).size / 1024);
console.log(`wrote ${path.relative(REPO_ROOT, OUT)} (${kb} KB)`);
console.log(`  papers   : ${paperList.length}`);
console.log(`  questions: ${rekeyed.length}`);
const byExam = new Map();
rekeyed.forEach((r) => byExam.set(r.exam_type, (byExam.get(r.exam_type) || 0) + 1));
[...byExam.entries()].forEach(([e, n]) => console.log(`    ${e}: ${n}`));
