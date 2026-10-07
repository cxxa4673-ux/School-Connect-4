// Verify every JEE-Main ExamGOAL question directly from bank JSON files.
// No manifest trust: counts come from iterating question objects.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const BANK_DIR = path.join(repoRoot, 'data/question-banks/jee-main-pyq-examgoal');
const SUBJECT_FILES = ['physics.json', 'chemistry.json', 'mathematics.json'];

function loadJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

const allIds = new Set();
const byYear = {};       // year -> { total, bySubject: { P/C/M -> count }, duplicates:0 }
const bySubject = { Physics:0, Chemistry:0, Mathematics:0 };
const problems = {
  missingId: [],
  missingText: [],
  missingAnswer: [],
  invalidAnswer: [],     // correctIndex outside 0..options.length-1
  missingSubject: [],
  missingChapter: [],
  missingYear: [],
  wrongSubjectTag: [],
  noOptions: [],
  shortOptionCount: [],  // fewer than 2 options
  emptyOptions: [],      // empty string options
  duplicateId: [],
  examNotJee: [],
  badYear: [],
};

const subjectFromFile = {
  'physics.json': 'Physics',
  'chemistry.json': 'Chemistry',
  'mathematics.json': 'Mathematics',
};

let totalQuestions = 0;
let totalTests = 0;

for (const fname of SUBJECT_FILES) {
  const bank = loadJSON(path.join(BANK_DIR, fname));
  const expectedSubject = subjectFromFile[fname];
  console.log(`\n=== ${fname}: ${bank.tests?.length ?? 0} tests, ${bank.questions?.length ?? 0} question rows declared ===`);
  totalTests += bank.tests?.length ?? 0;

  // Build set of question ids referenced by tests for cross-check
  const testIds = new Set();
  for (const t of bank.tests || []) {
    for (const qid of t.questionIds || []) testIds.add(qid);
  }
  console.log(`    tests reference ${testIds.size} unique question ids`);

  for (const q of bank.questions || []) {
    totalQuestions++;
    const year = q.year;
    const subj = q.subject;
    const id = q.id;

    if (!id) { problems.missingId.push({ fname, q }); continue; }
    if (allIds.has(id)) problems.duplicateId.push(id);
    allIds.add(id);

    if (!q.questionText || !q.questionText.trim()) problems.missingText.push(id);
    if (!Array.isArray(q.options) || q.options.length === 0) problems.noOptions.push(id);
    else {
      if (q.options.length < 2) problems.shortOptionCount.push({ id, n: q.options.length });
      if (q.options.some((o) => typeof o !== 'string' || !o.trim())) problems.emptyOptions.push(id);
    }
    const hasAnswer = (typeof q.correctOptionIndex === 'number') && q.correctOptionIndex >= 0;
    if (!hasAnswer) problems.missingAnswer.push(id);
    else if (Array.isArray(q.options) && q.correctOptionIndex >= q.options.length) problems.invalidAnswer.push({ id, idx: q.correctOptionIndex, opts: q.options.length });
    if (!subj) problems.missingSubject.push(id);
    else if (subj !== expectedSubject) problems.wrongSubjectTag.push({ id, subj, expected: expectedSubject });
    if (!q.chapter || !String(q.chapter).trim()) problems.missingChapter.push(id);
    if (year == null) problems.missingYear.push(id);
    else if (typeof year !== 'number' || year < 2000 || year > 2030) problems.badYear.push({ id, year });
    if (q.examType && q.examType !== 'JEE Main' && !String(q.examType).startsWith('JEE Main')) {
      problems.examNotJee.push({ id, exam: q.examType });
    }

    bySubject[expectedSubject]++;
    if (!byYear[year]) byYear[year] = { total:0, bySubject:{Physics:0,Chemistry:0,Mathematics:0}, ids:new Set() };
    byYear[year].total++;
    byYear[year].bySubject[expectedSubject]++;
    byYear[year].ids.add(id);
  }

  // Cross-check: ids referenced by tests that are not present in bank.questions
  const qidSet = new Set((bank.questions || []).map((q) => q.id).filter(Boolean));
  const missingFromQs = [...testIds].filter((id) => !qidSet.has(id));
  const unreferenced = [...qidSet].filter((id) => !testIds.has(id));
  if (missingFromQs.length) console.log(`    ⚠️  test-referenced ids missing from questions: ${missingFromQs.length} (e.g. ${missingFromQs.slice(0,3).join(', ')})`);
  if (unreferenced.length) console.log(`    ℹ️  questions not attached to any test: ${unreferenced.length} (e.g. ${unreferenced.slice(0,3).join(', ')})`);
}

// Also load curated jee-main-pyq.json if present and cross-check overlap
const curatedPath = path.join(repoRoot, 'data/question-banks/jee-main-pyq.json');
let curatedCount = 0, curatedYears = {}, curatedOverlap = 0, curated2025 = 0, curated2026 = 0;
if (fs.existsSync(curatedPath)) {
  const curated = loadJSON(curatedPath);
  for (const t of curated.tests || []) {
    for (const qid of t.questionIds || []) {
      if (allIds.has(qid)) curatedOverlap++;
    }
  }
  for (const q of curated.questions || []) {
    curatedCount++;
    curatedYears[q.year] = (curatedYears[q.year] || 0) + 1;
    if (q.year === 2025) curated2025++;
    if (q.year === 2026) curated2026++;
  }
}

console.log('\n=================== SUMMARY ===================');
console.log(`Files scanned        : ${SUBJECT_FILES.join(', ')}`);
console.log(`Tests in banks       : ${totalTests}`);
console.log(`Total questions iterated: ${totalQuestions}`);
console.log(`Unique question ids  : ${allIds.size}`);
console.log(`Duplicate ids        : ${problems.duplicateId.length} ${problems.duplicateId.slice(0,5).join(', ')}`);
console.log(`\nBy subject (actual iteration count):`);
for (const s of ['Physics','Chemistry','Mathematics']) console.log(`  ${s.padEnd(12)} ${bySubject[s]}`);
console.log(`\nPer-year counts (sum of P/C/M = total):`);
console.log('Year | Physics | Chemistry | Mathematics | Total | Unique ids');
console.log('-----|---------|-----------|-------------|-------|-----------');
const years = Object.keys(byYear).map(Number).sort((a,b)=>a-b);
let grandTotal = 0;
for (const y of years) {
  const ys = byYear[y];
  grandTotal += ys.total;
  console.log(`${y}  | ${String(ys.bySubject.Physics).padStart(7)} | ${String(ys.bySubject.Chemistry).padStart(9)} | ${String(ys.bySubject.Mathematics).padStart(11)} | ${String(ys.total).padStart(5)} | ${ys.ids.size}`);
}
console.log(`-----|---------|-----------|-------------|-------|-----------`);
console.log(`TOTAL| ${String(years.reduce((a,y)=>a+byYear[y].bySubject.Physics,0)).padStart(7)} | ${String(years.reduce((a,y)=>a+byYear[y].bySubject.Chemistry,0)).padStart(9)} | ${String(years.reduce((a,y)=>a+byYear[y].bySubject.Mathematics,0)).padStart(11)} | ${String(grandTotal).padStart(5)} | ${allIds.size}`);

console.log('\n=================== DATA QUALITY ISSUES ===================');
for (const [k, v] of Object.entries(problems)) {
  console.log(`${k.padEnd(20)}: ${Array.isArray(v) ? v.length : v}`);
  if (Array.isArray(v) && v.length && v.length <= 5) console.log('   examples:', JSON.stringify(v).slice(0,400));
  else if (Array.isArray(v) && v.length > 5) console.log('   first 5 :', JSON.stringify(v.slice(0,5)).slice(0,400));
}

if (curatedCount) {
  console.log('\n=================== CURATED jee-main-pyq.json ===================');
  console.log(`Questions: ${curatedCount}`);
  console.log(`Overlap ids (present in large ExamGOAL bank): ${curatedOverlap}`);
  console.log(`2025 in curated: ${curated2025}`);
  console.log(`2026 in curated: ${curated2026}`);
  console.log('Per year:', curatedYears);
}

// Sample a handful of questions to show real content is present
console.log('\n=================== SAMPLE QUESTIONS (sanity) ===================');
const sampleYears = [2002, 2019, 2024, 2025];
for (const fname of SUBJECT_FILES) {
  const bank = loadJSON(path.join(BANK_DIR, fname));
  const subj = subjectFromFile[fname];
  for (const y of sampleYears) {
    const q = (bank.questions || []).find((x) => x.year === y);
    if (q) console.log(`[${subj} ${y}] id=${q.id} chapter=${q.chapter} text="${String(q.questionText).slice(0,80).replace(/\s+/g,' ')}..." opts=${q.options?.length} ans=${q.correctOptionIndex}`);
  }
}
