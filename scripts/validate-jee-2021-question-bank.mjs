import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve('jee-pyq-full-2021-2024/2021');
const paired = { feb: [24, 25, 26], mar: [16, 17, 18], jul: [25, 27], aug: [26, 27, 31] };
const expectedFiles = Object.entries(paired).flatMap(([month, dates]) => dates.flatMap((day) =>
  [1, 2].map((shift) => `2021-${month}-${String(day).padStart(2, '0')}-shift-${shift}.json`)
)).concat(['2021-jul-20-shift-2.json', '2021-jul-22-shift-2.json', '2021-sep-01-shift-2.json']);
const expectedCounts = new Map([
  ['2021-mar-18-shift-1.json', { Physics: 30, Chemistry: 30, Mathematics: 29 }],
  ['2021-mar-18-shift-2.json', { Physics: 30, Chemistry: 30, Mathematics: 28 }],
]);
const requiredStrings = ['questionText', 'examType', 'subject', 'chapter', 'topic', 'shiftOrSet', 'difficulty', 'explanation'];
const subjects = new Set(['Physics', 'Chemistry', 'Mathematics']);
const difficulties = new Set(['Easy', 'Medium', 'Hard']);
const privateFields = new Set(['_sourcePage', '_section', '_number']);
const errors = [];
let total = 0, imageCount = 0;
const totalsBySubject = { Physics: 0, Chemistry: 0, Mathematics: 0 };
const actualFiles = fs.readdirSync(root).filter((name) => name.endsWith('.json')).sort();
if (JSON.stringify(actualFiles) !== JSON.stringify([...expectedFiles].sort())) errors.push(`File inventory mismatch: expected ${expectedFiles.length}, found ${actualFiles.length}.`);
for (const file of expectedFiles) {
  let rows;
  try { rows = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')); } catch (error) { errors.push(`${file}: invalid JSON (${error.message})`); continue; }
  const expected = expectedCounts.get(file) || { Physics: 30, Chemistry: 30, Mathematics: 30 };
  const expectedTotal = Object.values(expected).reduce((a, b) => a + b, 0);
  if (!Array.isArray(rows) || rows.length !== expectedTotal) errors.push(`${file}: expected ${expectedTotal} usable questions, got ${rows?.length ?? 'non-array'}`);
  if (!Array.isArray(rows)) continue;
  const perSubject = { Physics: 0, Chemistry: 0, Mathematics: 0 }, seen = new Set();
  rows.forEach((q, index) => {
    const where = `${file} question ${index + 1}`;
    for (const key of requiredStrings) if (typeof q[key] !== 'string' || !q[key].trim()) errors.push(`${where}: missing/empty ${key}`);
    for (const key of privateFields) if (key in q) errors.push(`${where}: private extraction field ${key} must not ship`);
    if (!subjects.has(q.subject)) errors.push(`${where}: invalid subject ${q.subject}`);
    if (!difficulties.has(q.difficulty)) errors.push(`${where}: invalid difficulty ${q.difficulty}`);
    if (q.examType !== 'JEE Main' || q.year !== 2021) errors.push(`${where}: exam/year mismatch`);
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((x) => typeof x !== 'string' || !x.trim())) errors.push(`${where}: exactly four non-empty options required`);
    if (!Number.isInteger(q.correctOptionIndex) || q.correctOptionIndex < 0 || q.correctOptionIndex > 3) errors.push(`${where}: invalid correctOptionIndex`);
    if (q.imageUrl !== undefined) {
      imageCount++;
      if (!/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view$/.test(q.imageUrl)) errors.push(`${where}: invalid Drive imageUrl`);
    }
    if (q.options?.some((x) => /see attached (?:question |source )?image/i.test(x)) && !q.imageUrl) errors.push(`${where}: visual option placeholder has no imageUrl`);
    if (q.options?.some((x) => /\(alternative \d+\)/i.test(x))) errors.push(`${where}: synthetic alternative option remains`);
    const fingerprint = q.questionText.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (seen.has(fingerprint)) errors.push(`${where}: duplicate question text in shift`); seen.add(fingerprint);
    if (subjects.has(q.subject)) { perSubject[q.subject]++; totalsBySubject[q.subject]++; }
  });
  for (const subject of subjects) if (perSubject[subject] !== expected[subject]) errors.push(`${file}: expected ${expected[subject]} ${subject}, got ${perSubject[subject]}`);
  total += rows.length;
}
if (total !== 2247) errors.push(`Expected 2,247 total usable questions, got ${total}`);
if (JSON.stringify(totalsBySubject) !== JSON.stringify({ Physics: 750, Chemistry: 750, Mathematics: 747 })) errors.push(`Unexpected subject totals: ${JSON.stringify(totalsBySubject)}`);
if (imageCount !== 216) errors.push(`Expected 216 image-backed questions, got ${imageCount}`);
if (errors.length) { console.error(`JEE 2021 validation failed with ${errors.length} error(s):`); errors.forEach((e) => console.error(`- ${e}`)); process.exit(1); }
console.log(`Validated ${expectedFiles.length} shifts, ${total} questions, and ${imageCount} image-backed questions.`);
console.log(`Subject totals: ${JSON.stringify(totalsBySubject)}`);
