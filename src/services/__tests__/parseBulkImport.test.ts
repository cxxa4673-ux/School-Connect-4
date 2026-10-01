/**
 * parseBulkImport — the Bulk Import engine behind the admin Question Bank.
 *
 * The owner pastes an Excel-derived CSV or a JSON array; this parser is the
 * first gate (the server re-validates everything). These tests pin the
 * contract: quoted CSV fields, header aliases, A–D or 1-based correct
 * answers, per-row errors that never abort the whole batch.
 */
import { describe, expect, it } from 'vitest';
import { parseBulkImport } from '../platformContentService';

const HEADER = 'questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,difficulty,explanation';

describe('parseBulkImport — JSON mode', () => {
  it('parses a plain array of drafts', () => {
    const raw = JSON.stringify([
      {
        questionText: 'SI unit of force?',
        options: ['newton', 'joule', 'watt', 'pascal'],
        correctOptionIndex: 0,
        examType: 'JEE Main',
        subject: 'Physics',
        chapter: 'Laws of Motion',
        year: 2023,
        difficulty: 'Easy',
        explanation: 'N = kg·m/s²',
      },
    ]);
    const { items, errors } = parseBulkImport(raw);
    expect(errors).toEqual([]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      questionText: 'SI unit of force?',
      correctOptionIndex: 0,
      examType: 'JEE Main',
      chapter: 'Laws of Motion',
      year: 2023,
    });
  });

  it('accepts the { items: […] } wrapper', () => {
    const raw = JSON.stringify({
      items: [{ questionText: 'Q?', options: ['a', 'b'], correctOptionIndex: 1 }],
    });
    const { items } = parseBulkImport(raw);
    expect(items).toHaveLength(1);
    expect(items[0].correctOptionIndex).toBe(1);
  });

  it('reports per-row problems without dropping valid rows', () => {
    const raw = JSON.stringify([
      { options: ['a', 'b'], correctOptionIndex: 0 }, // no text
      { questionText: 'ok?', options: ['only'], correctOptionIndex: 0 }, // 1 option
      { questionText: 'fine?', options: ['a', 'b'], correctOptionIndex: 0 },
    ]);
    const { items, errors } = parseBulkImport(raw);
    expect(items).toHaveLength(1);
    expect(items[0].questionText).toBe('fine?');
    expect(errors.some((e) => e.includes('#1') && e.includes('questionText khali'))).toBe(true);
    expect(errors.some((e) => e.includes('#2') && e.includes('2 options'))).toBe(true);
  });

  it('survives broken JSON and empty paste', () => {
    expect(parseBulkImport('[{broken').errors[0]).toContain('JSON parse');
    expect(parseBulkImport('   ').errors[0]).toContain('Kuch paste nahi');
    expect(parseBulkImport('{"items":[]}').errors[0]).toContain('array nahi mili');
  });
});

describe('parseBulkImport — CSV mode', () => {
  it('parses quoted fields, commas inside text, and A–D correct answers', () => {
    const raw = [
      HEADER,
      '"A body is projected at 45°. Max height?","u²/2g","u²/4g","u²/8g","u²/g",B,JEE Main,Physics,Kinematics,Projectile Motion,2023,Moderate,"H = u²sin²θ/2g, so at 45° it is u²/4g"',
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(errors).toEqual([]);
    expect(items).toHaveLength(1);
    const q = items[0];
    expect(q.questionText).toContain('45°');
    expect(q.options).toEqual(['u²/2g', 'u²/4g', 'u²/8g', 'u²/g']);
    expect(q.correctOptionIndex).toBe(1);
    // The comma inside the quoted explanation must survive the split.
    expect(q.explanation).toContain('so at 45°');
    expect(q.year).toBe(2023);
    // A sheet saying "Moderate" is normalised to the scale the rest of the
    // product reads (Easy/Medium/Hard) instead of being banked verbatim.
    expect(q.difficulty).toBe('Medium');
  });

  it('understands header aliases and 1-based numeric correct answers', () => {
    const raw = [
      'Question,Option1,Option2,Answer,Exam,Subject,Chapter',
      '"Q2?","x","y",1,NEET UG,Biology,Cell',
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(errors).toEqual([]);
    expect(items[0].correctOptionIndex).toBe(0);
    expect(items[0].examType).toBe('NEET UG');
    expect(items[0].options).toEqual(['x', 'y']);
  });

  it('flags empty-text rows and clamps out-of-range correct answers', () => {
    const raw = [
      HEADER,
      '"",a,b,A,JEE,Ph,Ch',
      '"Q3?","a","b","Z,JEE,Ph,Ch', // broken quoting — extra column, answer "Z"
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(errors.some((e) => e.includes('Row 2') && e.includes('questionText khali'))).toBe(true);
    // Unknown answer letter falls back to 0 and is clamped into range.
    expect(items).toHaveLength(1);
    expect(items[0].correctOptionIndex).toBeGreaterThanOrEqual(0);
    expect(items[0].correctOptionIndex).toBeLessThan(items[0].options.length);
  });

  it('rejects a header without the required columns and a header-only paste', () => {
    expect(parseBulkImport('foo,bar\n1,2').errors[0]).toContain('Header me');
    expect(parseBulkImport(HEADER).errors[0]).toContain('header + kam se kam 1 question');
  });
});

/**
 * Duplicate handling — added after an admin could paste the same sheet twice
 * and silently double the bank, with no way afterwards to tell the copies
 * apart. The parser is the first of two gates; the server checks the same
 * fingerprint against rows already stored.
 */
describe('parseBulkImport — duplicates', () => {
  const header = 'questionText,optionA,optionB,correctOption,examType,subject,chapter';

  it('drops a row repeated inside one paste', () => {
    const row = '"What is g?",9.8,9.1,A,JEE Main,Physics,Gravitation';
    const out = parseBulkImport([header, row, row].join('\n'));
    expect(out.items).toHaveLength(1);
    expect(out.duplicates).toBe(1);
  });

  it('treats casing/spacing/punctuation drift as the same question', () => {
    const out = parseBulkImport([
      header,
      '"What is  g?",9.8,9.1,A,JEE Main,Physics,Gravitation',
      '"what is g!",9.8,9.1,A,jee main,Physics,Gravitation',
    ].join('\n'));
    expect(out.items).toHaveLength(1);
    expect(out.duplicates).toBe(1);
  });

  it('keeps the same statement when the exam differs', () => {
    const out = parseBulkImport([
      header,
      '"Define osmosis",A,B,A,NEET UG,Biology,Transport',
      '"Define osmosis",A,B,A,CBSE Class 12,Biology,Transport',
    ].join('\n'));
    expect(out.items).toHaveLength(2);
    expect(out.duplicates).toBe(0);
  });

  it('explains each skip instead of dropping rows silently', () => {
    const row = '"What is g?",9.8,9.1,A,JEE Main,Physics,Gravitation';
    const out = parseBulkImport([header, row, row].join('\n'));
    expect(out.errors.some((e) => e.toLowerCase().includes('duplicate') || e.includes('pehle se'))).toBe(true);
  });
});

describe('parseBulkImport — value hygiene', () => {
  const header = 'questionText,optionA,optionB,correctOption,examType,subject,chapter,year,difficulty';

  it('normalises difficulty to the scale the student UI reads', () => {
    const out = parseBulkImport([header, '"Q1",A,B,A,JEE Main,Physics,Kinematics,2023,Tough'].join('\n'));
    expect(out.items[0].difficulty).toBe('Hard');
  });

  it('throws away an impossible year rather than banking it', () => {
    const out = parseBulkImport([header, '"Q1",A,B,A,JEE Main,Physics,Kinematics,20233,Easy'].join('\n'));
    expect(out.items[0].year).toBeUndefined();
  });

  it('keeps a real year', () => {
    const out = parseBulkImport([header, '"Q1",A,B,A,JEE Main,Physics,Kinematics,2019,Easy'].join('\n'));
    expect(out.items[0].year).toBe(2019);
  });
});
