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
    expect(q.difficulty).toBe('Moderate');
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

  /**
   * An answer cell the parser cannot read is the most dangerous row in a bulk
   * import: it used to fall back to index 0, so the bank silently filled up
   * with questions whose key said "option A" for no reason, and nobody could
   * tell those apart from real keys. Refusing the row is the only safe answer.
   */
  it('refuses a row whose answer cannot be read instead of guessing option A', () => {
    const raw = [
      HEADER,
      '"",a,b,A,JEE,Ph,Ch',
      '"Q3?","a","b","Z,JEE,Ph,Ch', // broken quoting — extra column, answer "Z"
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(errors.some((e) => e.includes('Row 2') && e.includes('questionText khali'))).toBe(true);
    // Row 3's broken quoting swallows the answer cell — it is refused too.
    expect(errors).toHaveLength(2);
    expect(items).toHaveLength(0);
  });

  it('refuses a row with no answer at all', () => {
    const { items, errors } = parseBulkImport([HEADER, '"Q?","a","b",,,,JEE,Ph,Ch'].join('\n'));
    expect(items).toHaveLength(0);
    expect(errors.some((e) => e.includes('answer column khali'))).toBe(true);
  });

  /**
   * A spreadsheet with an empty option B still means "answer C" = the third
   * column. Compacting the options before reading the key shifted the answer
   * one option to the left — a wrong key on every such row.
   */
  it('keeps the key pointing at the right option when an option column is blank', () => {
    const { items, errors } = parseBulkImport([HEADER, '"Q?","alpha",,"gamma",,C,JEE,Ph,Ch'].join('\n'));
    expect(errors).toEqual([]);
    expect(items[0].options).toEqual(['alpha', 'gamma']);
    expect(items[0].options[items[0].correctOptionIndex]).toBe('gamma');
  });

  /**
   * The JSON path already carried `formulaUsed` / `keyConcept`; the CSV path
   * never read them, so a spreadsheet import silently dropped two fields the
   * edit UI then showed blank — with no error to explain why.
   */
  it('reads formula and key-concept columns from a CSV', () => {
    const header = 'questionText,optionA,optionB,answer,examType,subject,chapter,formula,keyConcept';
    const row = '"Find v","10","20",A,JEE Main,Physics,Kinematics,"v = u + at","Uniform acceleration"';
    const { items, errors } = parseBulkImport([header, row].join('\n'));
    expect(errors).toEqual([]);
    expect(items[0]).toMatchObject({ formulaUsed: 'v = u + at', keyConcept: 'Uniform acceleration' });
  });

  it('rejects a header without the required columns and a header-only paste', () => {
    expect(parseBulkImport('foo,bar\n1,2').errors[0]).toContain('Header me');
    expect(parseBulkImport(HEADER).errors[0]).toContain('header + kam se kam 1 question');
  });
});
