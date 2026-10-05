import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve('jee-pyq-full-2021-2024/2022');
const expectedFiles = [
  '2022-jun-24-shift-1.json', '2022-jun-24-shift-2.json',
  '2022-jun-25-shift-1.json', '2022-jun-25-shift-2.json',
  '2022-jun-26-shift-1.json', '2022-jun-26-shift-2.json',
  '2022-jun-27-shift-1.json', '2022-jun-27-shift-2.json',
  '2022-jun-28-shift-1.json', '2022-jun-28-shift-2.json',
  '2022-jun-29-shift-1.json', '2022-jun-29-shift-2.json',
  '2022-jul-25-shift-1.json', '2022-jul-25-shift-2.json',
  '2022-jul-26-shift-1.json',
  '2022-jul-27-shift-1.json', '2022-jul-27-shift-2.json',
  '2022-jul-28-shift-1.json', '2022-jul-28-shift-2.json',
  '2022-jul-29-shift-1.json', '2022-jul-29-shift-2.json',
];
const dropped = new Map([
  ['2022-jun-24-shift-1.json', 'Mathematics Q18'],
  ['2022-jun-26-shift-1.json', 'Mathematics Q10'],
  ['2022-jun-29-shift-2.json', 'Mathematics Q11'],
]);
const requiredStrings = [
  'questionText', 'examType', 'subject', 'chapter', 'topic',
  'shiftOrSet', 'difficulty', 'explanation',
];
const subjects = new Set(['Physics', 'Chemistry', 'Mathematics']);
const difficulties = new Set(['Easy', 'Medium', 'Hard']);
const errors = [];
let total = 0;
let imageCount = 0;
const totalsBySubject = { Physics: 0, Chemistry: 0, Mathematics: 0 };

const actualFiles = fs.readdirSync(root).filter((name) => name.endsWith('.json')).sort();
if (JSON.stringify(actualFiles) !== JSON.stringify([...expectedFiles].sort())) {
  errors.push(`File inventory mismatch. Expected ${expectedFiles.length}, found ${actualFiles.length}.`);
}

for (const file of expectedFiles) {
  const filePath = path.join(root, file);
  let rows;
  try {
    rows = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error.message})`);
    continue;
  }
  if (!Array.isArray(rows)) {
    errors.push(`${file}: root must be an array`);
    continue;
  }
  const expectedCount = 90;
  if (rows.length !== expectedCount) {
    errors.push(`${file}: expected ${expectedCount} source questions, got ${rows.length}`);
  }

  const perSubject = { Physics: 0, Chemistry: 0, Mathematics: 0 };
  const seen = new Set();
  rows.forEach((question, index) => {
    const where = `${file} question ${index + 1}`;
    for (const key of requiredStrings) {
      if (typeof question[key] !== 'string' || question[key].trim() === '') {
        errors.push(`${where}: missing/empty ${key}`);
      }
    }
    if (!subjects.has(question.subject)) errors.push(`${where}: invalid subject ${question.subject}`);
    if (!difficulties.has(question.difficulty)) errors.push(`${where}: invalid difficulty ${question.difficulty}`);
    if (question.examType !== 'JEE Main') errors.push(`${where}: examType must be JEE Main`);
    if (question.year !== 2022) errors.push(`${where}: year must be 2022`);
    if (!Array.isArray(question.options) || question.options.length !== 4 || question.options.some((option) => typeof option !== 'string' || !option.trim())) {
      errors.push(`${where}: exactly four non-empty string options are required`);
    }
    if (question.answerStatus === 'DROP' ? question.correctOptionIndex !== -1 : (!Number.isInteger(question.correctOptionIndex) || question.correctOptionIndex < 0 || question.correctOptionIndex > 3)) {
      errors.push(`${where}: correctOptionIndex must be -1 for DROP, otherwise an integer from 0 to 3`);
    }
    if (question.imageUrl !== undefined) {
      imageCount += 1;
      if (!/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view$/.test(question.imageUrl)) {
        errors.push(`${where}: invalid Drive imageUrl`);
      }
    }
    const usesImagePlaceholder = question.options.some((option) => option.includes('see attached question image'));
    if (usesImagePlaceholder && !question.imageUrl) errors.push(`${where}: visual option placeholder has no imageUrl`);
    const fingerprint = question.questionText.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (seen.has(fingerprint)) errors.push(`${where}: duplicate question text in this shift`);
    seen.add(fingerprint);
    if (subjects.has(question.subject)) {
      perSubject[question.subject] += 1;
      totalsBySubject[question.subject] += 1;
    }
  });

  for (const subject of subjects) {
    const expectedSubjectCount = 30;
    if (perSubject[subject] !== expectedSubjectCount) {
      errors.push(`${file}: expected ${expectedSubjectCount} ${subject} questions, got ${perSubject[subject]}`);
    }
  }
  total += rows.length;
}

if (total !== 1890) errors.push(`Expected 1,890 total questions, got ${total}`);
if (totalsBySubject.Physics !== 630 || totalsBySubject.Chemistry !== 630 || totalsBySubject.Mathematics !== 630) {
  errors.push(`Unexpected subject totals: ${JSON.stringify(totalsBySubject)}`);
}
if (imageCount !== 69) errors.push(`Expected 69 image-backed questions, got ${imageCount}`);

if (errors.length) {
  console.error(`JEE 2022 bank validation failed with ${errors.length} error(s):`);
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}
console.log(`Validated ${expectedFiles.length} shifts, ${total} questions, and ${imageCount} image-backed questions.`);
console.log(`Subject totals: ${JSON.stringify(totalsBySubject)}`);
