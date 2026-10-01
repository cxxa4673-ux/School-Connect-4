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

/**
 * Source of the questions.
 *
 *   (default)      the committed banks in data/question-banks/
 *   --from <dir>   any directory of upload files — i.e. the output of
 *                  `npm run import:pyq`, which is how a full 2002-2026
 *                  archive gets here. Same camelCase shape either way.
 */
const FROM = arg('--from', '');
let sourceLabel;
let all;

if (FROM) {
  const dir = path.resolve(REPO_ROOT, FROM);
  if (!fs.existsSync(dir)) {
    console.error(`--from ${dir} does not exist.`);
    process.exit(2);
  }
  const files = (fs.statSync(dir).isDirectory() ? fs.readdirSync(dir) : [path.basename(dir)])
    .filter((f) => f.endsWith('.json'))
    // The importer writes these next to the drafts; they are reports, not questions.
    .filter((f) => !['coverage.json', 'rejected.json', 'manifest.json'].includes(f))
    .sort();
  const base = fs.statSync(dir).isDirectory() ? dir : path.dirname(dir);
  all = files.flatMap((f) => {
    const parsed = readJson(path.join(base, f));
    if (!Array.isArray(parsed)) {
      console.warn(`  skipped ${f}: not an array of questions`);
      return [];
    }
    return parsed;
  });
  sourceLabel = `${files.length} file(s) under ${path.relative(REPO_ROOT, base) || '.'}`;
} else {
  const bankFiles = ['jee-main-pyq.json', 'neet.json'].filter((f) => fs.existsSync(path.join(BANK_DIR, f)));
  if (!bankFiles.length) {
    console.error(`No bank files under ${BANK_DIR}. Run scripts/build-question-banks.mjs first.`);
    process.exit(2);
  }
  all = bankFiles.flatMap((f) => readJson(path.join(BANK_DIR, f)));
  sourceLabel = bankFiles.join(', ');
}

if (!all.length) {
  console.error('No questions found — nothing to write.');
  process.exit(2);
}
console.log(`loaded ${all.length} questions from ${sourceLabel}`);

/**
 * Re-key every question exactly the way the import route would, then group
 * into papers by exam + year + shift.
 */
const papers = new Map();
const seenIds = new Map();
const rekeyed = [];

const skipped = [];
all.forEach((src) => {
  const examType = String(src.examType || '').trim();
  const shift = String(src.shiftOrSet || '').trim();
  const year = Number.isFinite(src.year) ? Math.trunc(src.year) : null;
  const options = (src.options || []).map((o) => String(o)).filter((o) => o.trim() !== '');
  const questionType = src.questionType === 'numerical' ? 'numerical'
    : src.questionType === 'assertion_reason' ? 'assertion_reason' : 'single_correct';

  if (!examType || !String(src.subject || '').trim() || !String(src.questionText || '').trim()) {
    skipped.push({ id: src.id, why: 'missing examType / subject / questionText' });
    return;
  }
  if (questionType !== 'numerical' && options.length < 2) {
    skipped.push({ id: src.id, why: 'fewer than 2 options' });
    return;
  }
  if (questionType === 'numerical' && !Number.isFinite(src.numericalAnswer)) {
    skipped.push({ id: src.id, why: 'numerical with no numericalAnswer' });
    return;
  }

  const id = stableQuestionId({ examType, year, shift, text: src.questionText, options });
  if (seenIds.has(id)) {
    // Two identical questions in two banks would collide on the stable hash —
    // the same thing the server reports as "duplicate in this batch".
    skipped.push({ id: src.id, why: `duplicate of ${seenIds.get(id)}` });
    return;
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
});

if (skipped.length) {
  // Loud, not silent: a 16 000-row archive with 40 unusable rows should say so.
  console.warn(`\n  ${skipped.length} question(s) skipped as unusable:`);
  const why = new Map();
  skipped.forEach((r) => why.set(r.why, (why.get(r.why) || 0) + 1));
  [...why.entries()].forEach(([w, n]) => console.warn(`    ${n} × ${w}`));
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

/* ------------------------------------------------------------------ */
/* The SQL, as independently runnable units                            */
/* ------------------------------------------------------------------ */

/**
 * The admin id is resolved once and parked in a tiny helper table, because a
 * split run is several separate SQL-editor executions and a TEMP table would
 * not survive between them. It also enforces order: a later part refuses to
 * run until part 1 has set it.
 */
const HELPER = 'public._sc_seed_admin';
const ADMIN_UID = `(SELECT uid FROM ${HELPER})`;

const adminBlock = () => [
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- WHO IS THE ADMIN',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- NO TEMP TABLE HERE, on purpose. The Supabase SQL editor commits between',
  '-- statements, so a temp table (even without ON COMMIT DROP) is gone by the',
  '-- next statement and you get "relation _seed_cfg does not exist". Everything',
  '-- below therefore happens inside ONE statement — a DO block with a local',
  '-- variable — and the result is parked in a normal table for the later parts.',
  `CREATE TABLE IF NOT EXISTS ${HELPER} (uid text);`,
  '-- Nobody but the service role should ever read this; the last part drops it.',
  `ALTER TABLE ${HELPER} ENABLE ROW LEVEL SECURITY;`,
  `REVOKE ALL ON ${HELPER} FROM anon, authenticated;`,
  '',
  'DO $seed_admin$',
  'DECLARE',
  '  -- ⬇⬇⬇  EDIT THIS ONE LINE — apna admin email daaliye  ⬇⬇⬇',
  "  v_email text := lower('admin@example.com');",
  '  -- ⬆⬆⬆  EDIT THIS ONE LINE  ⬆⬆⬆',
  '  v_uid   text;',
  'BEGIN',
  '  SELECT u.id::text INTO v_uid FROM auth.users u WHERE lower(u.email) = v_email LIMIT 1;',
  '',
  '  -- Older projects keep the email on `profiles` instead; try that too, but',
  '  -- dynamically, because on a project where profiles has no email column a',
  '  -- direct reference would be a hard parse error.',
  '  IF v_uid IS NULL THEN',
  '    BEGIN',
  "      EXECUTE 'SELECT p.id::text FROM public.profiles p WHERE lower(p.email) = $1 LIMIT 1'",
  '        INTO v_uid USING v_email;',
  '    EXCEPTION WHEN OTHERS THEN',
  '      v_uid := NULL;',
  '    END;',
  '  END IF;',
  '',
  '  -- Fail loudly rather than filing hundreds of questions under a NULL author:',
  '  -- a bank with no owner cannot be edited from the console afterwards.',
  '  IF v_uid IS NULL THEN',
  '    RAISE EXCEPTION USING MESSAGE =',
  "      'Admin user nahi mila: ' || v_email ||",
  "      '. Pehle isi email se site par ek baar sign up / login karo, phir ye part dobara chalao.';",
  '  END IF;',
  '',
  `  DELETE FROM ${HELPER};`,
  `  INSERT INTO ${HELPER} (uid) VALUES (v_uid);`,
  "  RAISE NOTICE 'Admin mil gaya: % (uid %)', v_email, v_uid;",
  'END',
  '$seed_admin$;',
];

/** Every later part starts with this, so parts cannot be run out of order. */
const orderGuard = (partName) => [
  '-- Part 1 pehle chalna chahiye — yahi guard order enforce karta hai.',
  '-- Do alag IF jaan-boojh kar: plpgsql ek hi expression me dono conditions ko',
  '-- ek saath plan karta hai, to "table hai kya?" wala check bhi missing-table',
  '-- error me badal jata aur user ko asli hint kabhi nahi milti.',
  'DO $$',
  'BEGIN',
  `  IF to_regclass('${HELPER}') IS NULL THEN`,
  '    RAISE EXCEPTION USING MESSAGE =',
  `      'Pehle part 1 (01_admin_and_schema.sql) chalao — ${partName} usi ke baad chalega.';`,
  '  END IF;',
  `  IF (SELECT count(*) FROM ${HELPER} WHERE uid IS NOT NULL) = 0 THEN`,
  '    RAISE EXCEPTION USING MESSAGE =',
  `      'Pehle part 1 (01_admin_and_schema.sql) chalao — ${partName} usi ke baad chalega.';`,
  '  END IF;',
  'END $$;',
];

const schemaBlock = () => {
  const lines = [
    '-- ─────────────────────────────────────────────────────────────────────────',
    '-- SCHEMA THIS BUILD NEEDS  (sab idempotent — pehle se hai to no-op)',
    '-- ─────────────────────────────────────────────────────────────────────────',
    'DO $$',
    'BEGIN',
    "  IF to_regclass('public.questions') IS NULL OR to_regclass('public.tests') IS NULL THEN",
    '    RAISE EXCEPTION USING MESSAGE =',
    "      'Pehle supabase/dashboard_setup.sql chalao — questions/tests tables abhi hain hi nahi.';",
    '  END IF;',
    'END $$;',
    '',
    '-- questions: the columns the admin console reads and writes',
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
    '-- teacher_id is what the teacher-side INSERT policy below checks.',
    'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS teacher_id text;',
    '-- deleted_at powers "withdraw" (reversible) instead of a destructive delete.',
    'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS deleted_at timestamptz;',
    'ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();',
    '',
    '-- tests: the paper row the CBT engine reads',
    "ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS questions jsonb DEFAULT '[]'::jsonb;",
    'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT false;',
    'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS author_id text;',
    'ALTER TABLE public.tests ADD COLUMN IF NOT EXISTS institution_id text;',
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
    '-- WRITE SCOPING (migration 046)',
    '--   Before this, any signed-in teacher could set test_id on an INSERT and',
    '--   push their own question into an official PYQ paper.',
    '--',
    '--   Wrapped in an exception handler on purpose: this policy needs',
    '--   profiles.role / profiles.institution_id, and on a half-migrated',
    '--   project that would abort the whole load. Losing the hardening is bad;',
    '--   losing the bank AND the hardening is worse. If you see the NOTICE, run',
    '--   supabase/dashboard_setup.sql and then this part again.',
    '-- ─────────────────────────────────────────────────────────────────────────',
    'DO $$',
    'BEGIN',
  ];

  const policy = fs.existsSync(path.join(REPO_ROOT, 'supabase/migrations/046_question_insert_scoped.sql'))
    ? fs.readFileSync(path.join(REPO_ROOT, 'supabase/migrations/046_question_insert_scoped.sql'), 'utf8')
    : '';
  // Keep only the executable statements from the migration; its long comment
  // block lives in the repo, not in a file people paste at 2 a.m.
  const statements = policy
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(';')
    .map((s2) => s2.trim())
    .filter((s2) => s2 && !s2.startsWith('--') && !/^NOTIFY/i.test(s2));

  for (const st of statements) {
    // Inside a DO block the statement is executed dynamically so one failure
    // can be caught instead of killing the transaction.
    lines.push(`  EXECUTE $sql$${st}$sql$;`);
  }
  lines.push(
    'EXCEPTION WHEN OTHERS THEN',
    "  RAISE NOTICE 'question_insert_scoped policy skipped: %. Run supabase/dashboard_setup.sql, then this part again.', SQLERRM;",
    'END $$;',
    "NOTIFY pgrst, 'reload schema';"
  );
  return lines;
};

/* ── papers ──────────────────────────────────────────────────────────── */

const TEST_COLS =
  'id, title, duration_minutes, total_marks, target_exam, test_type, subject, year, instructions, ' +
  'author_name, author_id, difficulty, questions, is_public, marks_per_question, negative_marks';
const TEST_UPDATE = [
  'title', 'duration_minutes', 'total_marks', 'target_exam', 'test_type', 'subject', 'year',
  'instructions', 'author_name', 'author_id', 'difficulty', 'questions', 'is_public',
  'marks_per_question', 'negative_marks',
].map((c) => `${c} = EXCLUDED.${c}`).join(', ');

const paperUnit = (paper) => {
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
  return [
    `-- ${title} · ${paper.questions.length} questions`,
    `INSERT INTO public.tests (${TEST_COLS}) VALUES (`,
    `  ${q(paper.id)}, ${q(title)}, ${scheme.duration}, ${paper.questions.length * scheme.marks},`,
    `  ${q(paper.examType)}, 'PYQ Paper', 'All', ${num(paper.year)},`,
    `  ${arr(instructions)},`,
    `  ${q(OFFICIAL_AUTHOR)}, ${ADMIN_UID}, 'Moderate',`,
    `  ${jsonb(embedded)},`,
    `  true, ${scheme.marks}, ${scheme.negative}`,
    `) ON CONFLICT (id) DO UPDATE SET ${TEST_UPDATE};`,
    '',
  ].join('\n');
};

/* ── questions ───────────────────────────────────────────────────────── */

const Q_COLS =
  'id, test_id, exam_type, subject, chapter, topic, year, shift_or_set, question_type, difficulty, ' +
  'question_text, options, correct_option_index, numerical_answer, numerical_tolerance, explanation, ' +
  'formula_used, key_concept, tags, author_id, deleted_at';
const Q_UPDATE = [
  'test_id', 'exam_type', 'subject', 'chapter', 'topic', 'year', 'shift_or_set', 'question_type',
  'difficulty', 'question_text', 'options', 'correct_option_index', 'numerical_answer',
  'numerical_tolerance', 'explanation', 'formula_used', 'key_concept', 'tags', 'author_id',
].map((c) => `${c} = EXCLUDED.${c}`).join(', ');

const questionUnit = (batch) => {
  const values = batch.map((r) => [
    '(',
    `  ${q(r.id)}, ${q(r.test_id)}, ${q(r.exam_type)}, ${q(r.subject)}, ${q(r.chapter)}, ${q(r.topic)},`,
    `  ${num(r.year)}, ${q(r.shift_or_set)}, ${q(r.question_type)}, ${q(r.difficulty)},`,
    `  ${q(r.question_text)},`,
    `  ${arr(r.options)}, ${r.correct_option_index}, ${num(r.numerical_answer)}, ${num(r.numerical_tolerance)},`,
    `  ${q(r.explanation)}, ${q(r.formula_used)}, ${q(r.key_concept)}, ${arr(r.tags)},`,
    `  ${ADMIN_UID}, NULL`,
    ')',
  ].join('\n'));
  return [
    `INSERT INTO public.questions (${Q_COLS}) VALUES`,
    values.join(',\n'),
    `ON CONFLICT (id) DO UPDATE SET ${Q_UPDATE};`,
    '',
  ].join('\n');
};

/* ── the closing part ────────────────────────────────────────────────── */

const finishUnit = () => [
  '-- Helper table ka kaam khatam.',
  `DROP TABLE IF EXISTS ${HELPER};`,
  '',
].join('\n');

const VERIFY_QUERIES = [
  '-- ─────────────────────────────────────────────────────────────────────────',
  '-- VERIFY — ye queries kuch badalti nahi, sirf dikhati hain ki kya chadha.',
  '-- Har ek ko alag se chala kar result dekh lijiye.',
  '-- ─────────────────────────────────────────────────────────────────────────',
  '',
  '-- 1. Papers, naye se purane:',
  '--   SELECT year, title, question_count FROM public.tests',
  "--    WHERE test_type = 'PYQ Paper' ORDER BY year DESC, title;",
  '',
  '-- 2. Questions per exam / year / shift:',
  '--   SELECT exam_type, year, shift_or_set, count(*) FROM public.questions',
  '--    WHERE deleted_at IS NULL GROUP BY 1,2,3 ORDER BY 2 DESC, 3;',
  '',
  '-- 3. Custom test ke liye available chapters:',
  '--   SELECT subject, chapter, count(*) FROM public.questions',
  '--    WHERE deleted_at IS NULL GROUP BY 1,2 ORDER BY 3 DESC LIMIT 40;',
  '',
  '-- 4. SECURITY — ye 0 aana CHAHIYE. Answer key student-readable copy me',
  '--    leak to nahi hui, wahi check karta hai:',
  '--   SELECT count(*) FROM public.tests t, jsonb_array_elements(t.questions) e',
  "--    WHERE e ? 'correctOptionIndex' OR e ? 'explanation' OR e ? 'numericalAnswer';",
  '',
  '-- 5. Sab kuch aapke admin account ke naam par hai:',
  '--   SELECT author_id, count(*) FROM public.questions GROUP BY 1;',
  '',
].join('\n');

/* ------------------------------------------------------------------ */
/* Pack the units into files                                           */
/* ------------------------------------------------------------------ */

const banner = (partNo, total, name, extra = []) => [
  '-- ============================================================================',
  `--  School-Connect PYQ seed — PART ${partNo} OF ${total}: ${name}`,
  '--  GENERATED by scripts/build-admin-seed-sql.mjs — DO NOT EDIT BY HAND.',
  `--  Generated: ${GENERATED_AT}`,
  '-- ============================================================================',
  '--  Parts ko NUMBER ke order me chalaiye: 01 → 02 → 03 → …',
  '--  Har part apne aap me ek transaction hai aur dobara chalane par safe hai.',
  ...extra,
  '-- ============================================================================',
  '',
].join('\n');

const GENERATED_AT = new Date().toISOString();

const paperUnits = paperList.map(paperUnit);
const questionUnits = chunk(rekeyed, 40).map(questionUnit);

/**
 * How to cut the parts up.
 *
 *   year  (default) — one part per exam year, papers AND their questions
 *                     together. Each file is self-contained, so you can load
 *                     2026, look at the site, then load 2025 tomorrow.
 *   size            — purely by byte budget (papers first, then questions).
 */
const SPLIT_BY = arg('--split-by', 'year');

/** Group papers + questions by year, newest first. */
const byYearUnits = () => {
  const years = [...new Set(rekeyed.map((r) => r.year ?? 0))].sort((a, b) => b - a);
  return years.map((year) => {
    const papers = paperList.filter((p) => (p.year ?? 0) === year);
    const questions = rekeyed.filter((r) => (r.year ?? 0) === year);
    return {
      year,
      label: year ? `year_${year}` : 'year_unknown',
      units: [
        `-- ${papers.length} paper(s) and ${questions.length} question(s) for ${year || 'no year'}`,
        '',
        ...papers.map(paperUnit),
        ...chunk(questions, 40).map(questionUnit),
      ],
      papers: papers.length,
      questions: questions.length,
    };
  });
};

/** Greedy pack: never split one statement, keep each file under the budget. */
const pack = (units, maxBytes) => {
  const out2 = [];
  let cur = [];
  let size = 0;
  for (const u of units) {
    if (cur.length && size + u.length > maxBytes) {
      out2.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(u);
    size += u.length;
  }
  if (cur.length) out2.push(cur);
  return out2;
};

const MAX_BYTES = Math.max(20, Number(arg('--max-kb', '150'))) * 1024;
const yearGroups = SPLIT_BY === 'year' ? byYearUnits() : [];
// A single year can still be bigger than one comfortable paste, so each year's
// units get packed by the same byte budget and numbered 1/n, 2/n …
const yearFiles = yearGroups.flatMap((g) =>
  pack(g.units, MAX_BYTES).map((units, i, allOfYear) => ({
    label: allOfYear.length > 1 ? `${g.label}_${i + 1}` : g.label,
    units,
  }))
);
const paperFiles = SPLIT_BY === 'year' ? [] : pack(paperUnits, MAX_BYTES);
const questionFiles = SPLIT_BY === 'year' ? [] : pack(questionUnits, MAX_BYTES);

const PARTS_DIR = path.resolve(REPO_ROOT, arg('--parts', 'supabase/seed_pyq_admin'));
fs.rmSync(PARTS_DIR, { recursive: true, force: true });
fs.mkdirSync(PARTS_DIR, { recursive: true });

const totalParts = 1 + yearFiles.length + paperFiles.length + questionFiles.length + 1;
const written = [];
let partNo = 0;

const writePart = (name, bodyLines, { first = false, note = [] } = {}) => {
  partNo += 1;
  const file = `${String(partNo).padStart(2, '0')}_${name}.sql`;
  const body = [
    banner(partNo, totalParts, name.replace(/_/g, ' '), note),
    'BEGIN;',
    '',
    ...(first ? [] : [...orderGuard(file), '']),
    ...bodyLines,
    'COMMIT;',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(PARTS_DIR, file), body);
  written.push({ file, bytes: Buffer.byteLength(body) });
  return file;
};

writePart('admin_and_schema', [...adminBlock(), '', ...schemaBlock(), ''], {
  first: true,
  note: [
    '--  ⚠ IS PART ME EK LINE EDIT KARNI HAI — "EDIT THIS ONE LINE" dhundhiye',
    '--    aur apna admin email daaliye. Baaki parts me kuch edit nahi karna.',
  ],
});

yearFiles.forEach((g) => writePart(g.label, g.units));

paperFiles.forEach((units, i) =>
  writePart(`papers${paperFiles.length > 1 ? `_${i + 1}` : ''}`, [
    `-- ${units.length} PYQ paper row(s) → public.tests`,
    '',
    ...units,
  ])
);

questionFiles.forEach((units, i) =>
  writePart(`questions_${i + 1}`, [
    `-- ${units.reduce((n, u) => n + (u.match(/\n\($/gm) || []).length, 0)} questions → public.questions`,
    '',
    ...units,
  ])
);

writePart('finish_and_verify', [finishUnit(), VERIFY_QUERIES]);

/* ── README for the parts folder ─────────────────────────────────────── */

const readme = [
  '# PYQ seed — step by step',
  '',
  `_Generated by \`npm run build:admin-seed\` on ${GENERATED_AT}._`,
  '',
  `**${rekeyed.length} questions · ${paperList.length} papers**, split into ${totalParts} parts so no single`,
  'paste is too big for the Supabase SQL editor.',
  '',
  '## Karna kya hai',
  '',
  '1. Supabase dashboard → **SQL Editor** → *New query*.',
  `2. \`${written[0].file}\` kholiye, poora copy karke paste kijiye.`,
  '3. Usme **"EDIT THIS ONE LINE"** likha hai — wahan apna **admin email** daaliye',
  '   (wahi jisse aap admin console me login karte hain). **Sirf isi part me** edit hai.',
  '4. **Run**. Green tick aaye to aage badhiye.',
  '5. Ab baaki parts ko **number ke order me** ek-ek karke usi tarah chalaiye.',
  '   Har `year_XXXX` file apne aap me poori hai — us saal ke papers AUR uske',
  '   questions dono. Matlab aaj 2026 chadha kar site dekh lo, kal 2025 kar lo.',
  '   Beech me rukna bilkul safe hai.',
  '',
  '',
  ...written.slice(1).map((p, i) => `   ${i + 2}. \`${p.file}\` (${Math.round(p.bytes / 1024)} KB)`),
  '',
  '6. Last part chalane ke baad usme jo **VERIFY** queries comment me hain,',
  '   unhe uncomment karke chala lijiye — khaaskar #4, jo **0** aana chahiye.',
  '',
  '## Pehle ki galti (agar aapne purani file chalayi thi)',
  '',
  'Agar `relation "_seed_cfg" does not exist` aaya tha — wo is generator ka bug',
  'tha, aapka nahi. Supabase ka SQL editor har statement ke baad commit karta',
  'hai, isliye TEMP table agli line tak bachta hi nahi. Ab admin ka id ek hi',
  'statement (ek `DO` block) ke andar nikalta hai. Kuch saaf karne ki zaroorat',
  'nahi — naya `01_admin_and_schema.sql` seedha chala dijiye.',
  '',
  '## Agar order galat ho gaya',
  '',
  'Ghabraiye mat — part 2 se aage har part shuru me check karta hai ki part 1',
  'chala tha ya nahi, aur nahi chala to saaf message ke saath **ruk jata hai**.',
  'Kuch aadha-adhoora nahi likhta. Part 1 chala kar phir se try kijiye.',
  '',
  '## Dobara chala sakte hain?',
  '',
  'Haan. Har part `ON CONFLICT (id) DO UPDATE` karta hai, to same part dobara',
  'chalane se rows **update** hoti hain, duplicate nahi banti.',
  '',
  '## Ek hi file chahiye (psql / CLI)',
  '',
  '```bash',
  'psql "$SUPABASE_DB_URL" -f supabase/seed_pyq_admin.sql',
  '```',
  '',
  '`supabase/seed_pyq_admin.sql` me yahi sab ek saath hai — browser ke bajaye',
  'CLI se chalane ke liye.',
  '',
].join('\n');
fs.writeFileSync(path.join(PARTS_DIR, 'README.md'), readme);

/* ── the single combined file, for psql ──────────────────────────────── */

const combined = [
  '-- ============================================================================',
  '--  School-Connect — PYQ bank + schema, sab ek file me',
  '--  GENERATED by scripts/build-admin-seed-sql.mjs — DO NOT EDIT BY HAND.',
  `--  Generated: ${GENERATED_AT}`,
  '-- ============================================================================',
  '--  Ye file BADI hai. Browser ke SQL editor ke liye',
  `--  supabase/seed_pyq_admin/ ke ${totalParts} chhote parts use kijiye (README dekhiye).`,
  '--  Ye wali CLI ke liye hai:',
  '--     psql "$SUPABASE_DB_URL" -f supabase/seed_pyq_admin.sql',
  '--',
  '--  Section 0 me ek line edit karni hai: apna admin email.',
  '-- ============================================================================',
  '',
  'BEGIN;',
  '',
  ...adminBlock(),
  '',
  ...schemaBlock(),
  '',
  `-- ${paperList.length} PYQ papers → public.tests`,
  ...paperUnits,
  `-- ${rekeyed.length} questions → public.questions`,
  ...questionUnits,
  finishUnit(),
  'COMMIT;',
  '',
  VERIFY_QUERIES,
].join('\n');
fs.writeFileSync(OUT, combined);

/* ------------------------------------------------------------------ */

console.log(`\nwrote ${path.relative(REPO_ROOT, OUT)} (${Math.round(Buffer.byteLength(combined) / 1024)} KB, for psql)`);
console.log(`wrote ${path.relative(REPO_ROOT, PARTS_DIR)}/ — ${totalParts} parts + README.md`);
written.forEach((p) => console.log(`   ${p.file.padEnd(28)} ${String(Math.round(p.bytes / 1024)).padStart(4)} KB`));
console.log(`\n  papers   : ${paperList.length}`);
console.log(`  questions: ${rekeyed.length}`);
const byExam = new Map();
rekeyed.forEach((r) => byExam.set(r.exam_type, (byExam.get(r.exam_type) || 0) + 1));
[...byExam.entries()].forEach(([e, n]) => console.log(`    ${e}: ${n}`));
