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
        shiftOrSet: '2023-05-07 | NEET-UG | Main',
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
      shiftOrSet: '2023-05-07 | NEET-UG | Main',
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
    expect(errors.some((e) => e.includes('#2') && e.includes('2–5 nonempty options'))).toBe(true);
  });

  it('rejects missing/invalid answer keys in JSON rather than silently making them A', () => {
    const raw = JSON.stringify([
      { questionText: 'Missing?', options: ['a', 'b'] },
      { questionText: 'Bad?', options: ['a', 'b'], correctOptionIndex: 5 },
      { questionText: 'Null key?', options: ['a', 'b'], correctOptionIndex: null },
      { questionText: 'Empty key?', options: ['a', 'b'], correctOptionIndex: '' },
      { questionText: 'Good?', options: ['a', 'b'], correctOptionIndex: 0 },
    ]);
    const { items, errors } = parseBulkImport(raw);
    expect(items).toHaveLength(1);
    expect(items[0].questionText).toBe('Good?');
    expect(errors).toHaveLength(4);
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

  it('never assumes answer A when correctOption is empty, invalid or out of range', () => {
    const raw = [
      'questionText,optionA,optionB,correctOption,examType,subject,chapter',
      ',a,b,A,NEET UG,Biology,Cell',
      'Invalid answer,a,b,Z,NEET UG,Biology,Cell',
      'Missing answer,a,b,,NEET UG,Biology,Cell',
      'Out of range,a,b,D,NEET UG,Biology,Cell',
      'Good answer,a,b,B,NEET UG,Biology,Cell',
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(items).toHaveLength(1);
    expect(items[0].correctOptionIndex).toBe(1);
    expect(errors).toHaveLength(4);
    expect(errors[0]).toContain('Row 2: questionText khali');
    expect(errors.slice(1).every((e) => e.includes('correctOption'))).toBe(true);
  });

  it('rejects a gap in option columns rather than changing answer alignment', () => {
    const raw = `${HEADER}\nGap,a,,c,d,C,NEET UG,Physics,Mechanics,,2023,Moderate,`;
    const { items, errors } = parseBulkImport(raw);
    expect(items).toHaveLength(0);
    expect(errors[0]).toContain('bina gap');
  });

  it('retains the same paper label in CSV with a quoted multi-line question', () => {
    const raw = [
      `${HEADER},shiftOrSet`,
      '"Which statement is true?\nSee diagram, then choose.",a,b,c,d,B,NEET UG,Physics,Mechanics,Motion,2022,Moderate,"line 1\nline 2",2022-09-04 | NEET-UG | Re-test',
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(errors).toEqual([]);
    expect(items).toHaveLength(1);
    expect(items[0].shiftOrSet).toBe('2022-09-04 | NEET-UG | Re-test');
    expect(items[0].questionText).toContain('See diagram');
    expect(items[0].explanation).toContain('line 2');
  });

  it('requires answer, chapter/topic and detailed solution for a dated NEET paper', () => {
    const columns = 'questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shiftOrSet,explanation';
    const sitting = '2015-07-25 | AIPMT | Re-test';
    const raw = [columns,
      `Valid stem,a,b,c,d,B,NEET UG,Biology,Cell,Cytology,2015,${sitting},Verified step-by-step solution`,
      `No topic,a,b,c,d,B,NEET UG,Biology,Cell,,2015,${sitting},A solution`,
      `No solution,a,b,c,d,B,NEET UG,Biology,Cell,Cytology,2015,${sitting},`,
      `Wrong year,a,b,c,d,B,NEET UG,Biology,Cell,Cytology,2016,${sitting},A solution`,
    ].join('\n');
    const { items, errors } = parseBulkImport(raw);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ topic: 'Cytology', chapter: 'Cell', year: 2015, explanation: 'Verified step-by-step solution', correctOptionIndex: 1 });
    expect(errors).toHaveLength(3);
    expect(errors[0]).toContain('topic');
    expect(errors[1]).toContain('explanation');
    expect(errors[2]).toContain('year');
  });

  it('rejects dated NEET JSON without a verified explanation but not ordinary practice', () => {
    const draft = {
      questionText: 'Verified stem?', options: ['a', 'b', 'c', 'd'], correctOptionIndex: 1,
      examType: 'NEET UG', subject: 'Chemistry', chapter: 'Molecules', topic: 'Bonding',
      year: 2024, shiftOrSet: '2024-06-23 | NEET-UG | Re-test',
    };
    const { items, errors } = parseBulkImport(JSON.stringify([draft, { ...draft, shiftOrSet: 'Practice', questionText: 'Practice?' }]));
    expect(items).toHaveLength(1);
    expect(items[0].questionText).toBe('Practice?');
    expect(errors[0]).toContain('explanation');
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

describe('parseBulkImport — diagram/graph link (image_url)', () => {
  it('reads the JSON aliases a sheet exported from elsewhere is likely to use', () => {
    const base = { questionText: 'Q?', options: ['a', 'b'], correctOptionIndex: 0 };
    for (const key of ['imageUrl', 'image_url', 'diagramUrl', 'figureUrl', 'image', 'figure']) {
      const { items, errors } = parseBulkImport(JSON.stringify([{ ...base, [key]: 'https://img.example/x.png' }]));
      expect(errors).toEqual([]);
      expect(items[0].imageUrl).toBe('https://img.example/x.png');
    }
  });

  it('leaves the field undefined when a row has no figure — not an empty string', () => {
    const { items } = parseBulkImport(JSON.stringify([{ questionText: 'Q?', options: ['a', 'b'], correctOptionIndex: 0 }]));
    expect(items[0].imageUrl).toBeUndefined();
  });

  it('takes the link from a CSV column, whichever header spelling the sheet used', () => {
    for (const headerName of ['imageUrl', 'image_url', 'diagramUrl']) {
      const out = parseBulkImport([
        `questionText,optionA,optionB,correctOption,${headerName}`,
        `"Q1",A,B,A,https://img.example/fig.png`,
      ].join('\n'));
      expect(out.errors).toEqual([]);
      expect(out.items[0].imageUrl).toBe('https://img.example/fig.png');
    }
  });

  it('passes a raw Drive Share link through untouched — normalizing is the server job', () => {
    const share = 'https://drive.google.com/file/d/abc123/view?usp=sharing';
    const { items } = parseBulkImport(JSON.stringify([{
      questionText: 'Q?', options: ['a', 'b'], correctOptionIndex: 0, imageUrl: share,
    }]));
    // The admin can paste the Share link anywhere (form, JSON, CSV); the server
    // rewrites it once, on write. The parser must not half-do the same job.
    expect(items[0].imageUrl).toBe(share);
  });
});
