import { describe, expect, it } from 'vitest';
import { NOTES_MARKDOWN_TEMPLATE, QUESTION_CSV_TEMPLATE, parseCsv, parseNotesUpload, parseQuestionUpload } from '../bulkUpload';

const defaults = { examType: 'JEE Main', authorId: 'tch_1', authorName: 'Ms. Rao' };

describe('parseCsv', () => {
  it('handles quoted commas, doubled quotes and embedded newlines', () => {
    const rows = parseCsv('a,b\n"x, y","say ""hi""\nthere"\r\n');
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ]);
  });
});

describe('parseQuestionUpload (CSV)', () => {
  it('parses the shipped template completely', () => {
    const r = parseQuestionUpload(QUESTION_CSV_TEMPLATE, 'template.csv', defaults);
    expect(r.issues).toEqual([]);
    expect(r.questions.length).toBe(3);
    const [phy, chem, math] = r.questions;
    expect(phy.subject).toBe('Physics');
    expect(phy.correctOptionIndex).toBe(1);
    expect(phy.examType).toBe('JEE Main');
    expect(phy.authorId).toBe('tch_1');
    expect(phy.tags).toContain('Faculty Upload');
    expect(chem.examType).toBe('NEET UG');
    expect(chem.correctOptionIndex).toBe(1); // "option b"
    expect(math.questionType).toBe('numerical');
    expect(math.numericalAnswer).toBe(1);
    expect(math.numericalTolerance).toBe(0.01);
    expect(math.options).toEqual([]);
  });

  it('accepts header aliases, 1-based numeric answers and option-text answers; reports bad rows', () => {
    const csv = [
      'Subject,Chapter,Question,Option A,Option B,Option C,Option D,Correct Answer,Solution',
      'maths,Limits,lim x→0 sin x / x,0,1,∞,−1,2,Standard limit.',
      'Bio,Cell,Powerhouse of the cell,Nucleus,Mitochondria,Ribosome,Golgi,Mitochondria,Text answer.',
      'Physics,Waves,Missing answer row,1,2,3,4,,',
      'History,Waves,Bad subject,1,2,3,4,a,',
      ',Waves,No subject but default applies,1,2,3,4,a,',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'sheet.csv', { ...defaults, subject: 'Chemistry' });
    expect(r.total).toBe(5);
    expect(r.questions.map((q) => [q.subject, q.correctOptionIndex])).toEqual([
      ['Mathematics', 1],
      ['Biology', 1],
      ['Chemistry', 0],
    ]);
    expect(r.issues.map((i) => i.row)).toEqual([4, 5]);
    expect(r.issues[0].message).toMatch(/Answer must be/);
    expect(r.issues[1].message).toMatch(/not recognised/);
  });

  it('gives identical rows the same id so re-uploads never duplicate', () => {
    const csv = 'subject,chapter,question,option_a,option_b,answer\nPhysics,Optics,Same,1,2,a\nPhysics,Optics,Same,1,2,a\n';
    const r = parseQuestionUpload(csv, 'dup.csv', defaults);
    expect(r.questions.length).toBe(1);
    expect(r.duplicates).toBe(1);
    const again = parseQuestionUpload(csv, 'dup.csv', defaults);
    expect(again.questions[0].id).toBe(r.questions[0].id);
    expect(r.questions[0].id.startsWith('q_up_')).toBe(true);
  });
});

describe('parseQuestionUpload (JSON)', () => {
  it('accepts an array, a {questions:[…]} bundle and our bank shape (0-based correctOptionIndex)', () => {
    const arr = JSON.stringify([
      { subject: 'Physics', chapter: 'Gravitation', questionText: 'g at height h', options: ['a', 'b', 'c', 'd'], correctOptionIndex: 3, explanation: 'x' },
      { subject: 'Chemistry', chapter: 'Mole', question: 'Moles in 18 g water', options: { a: '0.5', b: '1', c: '2', d: '18' }, answer: 'B' },
      { subject: 'Physics', chapter: 'Units', question: 'Dimensionless?', type: 'numerical', numericalAnswer: 0 },
    ]);
    const r = parseQuestionUpload(arr, 'bank.json', defaults);
    expect(r.issues).toEqual([]);
    expect(r.questions.map((q) => q.correctOptionIndex)).toEqual([3, 1, 0]);
    expect(r.questions[2].questionType).toBe('numerical');

    const bundle = parseQuestionUpload(JSON.stringify({ tests: [], questions: JSON.parse(arr) }), 'bundle.json', defaults);
    expect(bundle.questions.length).toBe(3);
  });

  it('rejects invalid JSON and wrong shapes clearly', () => {
    expect(parseQuestionUpload('{oops', 'x.json', defaults).issues[0].message).toMatch(/not valid JSON/);
    expect(parseQuestionUpload('{"foo":1}', 'x.json', defaults).issues[0].message).toMatch(/"questions" array/);
  });
});

describe('parseNotesUpload', () => {
  const base = { title: 'Laws of Motion notes', subject: 'Physics' as const, contentType: 'Notes' as const, authorId: 'tch_1', authorName: 'Ms. Rao' };

  it('splits markdown into sections with points and body', () => {
    const { item, error } = parseNotesUpload(NOTES_MARKDOWN_TEMPLATE, 'notes.md', base);
    expect(error).toBeUndefined();
    expect(item).not.toBeNull();
    expect(item!.sections!.map((s) => s.heading)).toEqual(["Newton's laws", 'Friction', 'Common mistakes']);
    expect(item!.sections![0].points!.length).toBe(3);
    expect(item!.sections![1].body).toMatch(/Static friction/);
    expect(item!.sections![1].points).toEqual(['Angle of repose: tan θ = μs.', 'Check whether the block moves before using μk.']);
    expect(item!.contentType).toBe('Notes');
    expect(item!.subject).toBe('Physics');
    expect(item!.authorId).toBe('tch_1');
    expect(item!.price).toBe('Free');
    expect(item!.topics).toEqual(["Newton's laws", 'Friction', 'Common mistakes']);
  });

  it('accepts plain text without headings and JSON sections', () => {
    const plain = parseNotesUpload('First point here.\n- bullet one\n- bullet two', 'notes.txt', base);
    expect(plain.item!.sections).toEqual([{ heading: 'Laws of Motion notes', body: 'First point here.', points: ['bullet one', 'bullet two'] }]);
    const json = parseNotesUpload(JSON.stringify({ sections: [{ heading: 'A', points: ['x'] }, { title: 'B', body: 'y' }] }), 'n.json', base);
    expect(json.item!.sections!.map((s) => s.heading)).toEqual(['A', 'B']);
    expect(parseNotesUpload('   ', 'e.md', base).error).toMatch(/empty/);
  });

  it('takes the title from a leading # heading or JSON title when none is typed', () => {
    const untitled = { ...base, title: '' };
    const md = parseNotesUpload(NOTES_MARKDOWN_TEMPLATE, 'notes.md', untitled);
    expect(md.detectedTitle).toBe('Laws of Motion — quick notes');
    expect(md.item!.title).toBe('Laws of Motion — quick notes');
    // The H1 is the title, not an empty first section.
    expect(md.item!.sections!.map((s) => s.heading)).toEqual(["Newton's laws", 'Friction', 'Common mistakes']);
    const json = parseNotesUpload(JSON.stringify({ title: 'Thermo sheet', sections: [{ heading: 'A', points: ['x'] }] }), 'n.json', untitled);
    expect(json.item!.title).toBe('Thermo sheet');
    // A typed title still wins.
    expect(parseNotesUpload(NOTES_MARKDOWN_TEMPLATE, 'notes.md', base).item!.title).toBe('Laws of Motion notes');
    // No title anywhere → explicit error the form can recover from.
    expect(parseNotesUpload('- a\n- b', 'x.txt', untitled).error).toMatch(/title/);
  });
});

describe('answer key vs blank option columns', () => {
  /**
   * A teacher's sheet routinely has a gap: three-option questions still carry
   * an empty `option_b`. The parser used to compact the options first and then
   * read "answer: c" as index 2 of the SHORT list — silently marking the wrong
   * option correct on every such row.
   */
  it('reads the answer letter against the original columns, not the compacted list', () => {
    const csv = [
      'subject,chapter,question,option_a,option_b,option_c,option_d,answer',
      'Physics,Optics,"Which lens converges light?",convex,,concave,,a',
      'Physics,Optics,"Which lens diverges light?",convex,,concave,,c',
    ].join('\n');
    const result = parseQuestionUpload(csv, 'q.csv', defaults);

    expect(result.issues).toEqual([]);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].options).toEqual(['convex', 'concave']);
    expect(result.questions[0].options[result.questions[0].correctOptionIndex]).toBe('convex');
    expect(result.questions[1].options[result.questions[1].correctOptionIndex]).toBe('concave');
  });

  it('refuses an answer that points at an empty column', () => {
    const csv = [
      'subject,chapter,question,option_a,option_b,option_c,option_d,answer',
      'Physics,Optics,"Which lens converges light?",convex,,concave,,b',
    ].join('\n');
    const result = parseQuestionUpload(csv, 'q.csv', defaults);

    expect(result.questions).toHaveLength(0);
    expect(result.issues.map((i) => i.message).join(' ')).toMatch(/Answer must be/i);
  });

  it('accepts an http image column and tags the question as figure-based', () => {
    const csv = [
      'subject,chapter,question,option_a,option_b,answer,figure',
      'Physics,Optics,"Find the ray path.",left,right,a,https://cdn.example.com/ray.png',
    ].join('\n');
    const result = parseQuestionUpload(csv, 'q.csv', defaults);

    expect(result.issues).toEqual([]);
    expect(result.questions[0].questionText).toContain('https://cdn.example.com/ray.png');
    expect(result.questions[0].tags).toContain('Figure-based');
  });

  it('refuses a non-http image URL so a script URL can never reach a student', () => {
    const csv = [
      'subject,chapter,question,option_a,option_b,answer,figure',
      'Physics,Optics,"Find the ray path.",left,right,a,javascript:alert(1)',
    ].join('\n');
    const result = parseQuestionUpload(csv, 'q.csv', defaults);

    expect(result.questions).toHaveLength(0);
    expect(result.issues.map((i) => i.message).join(' ')).toMatch(/Figure URL/i);
  });
});

describe('paper identity on a teacher sheet', () => {
  const sheet = (rows: string[]) => ['subject,chapter,question,option_a,option_b,answer', ...rows].join('\n');

  /**
   * The parser used to stamp `2026 JEE Main — Ms. Rao` on any sheet without a
   * shift column. The PYQ explorer groups papers by exactly this field, so a
   * teacher's practice questions appeared as a shift of that year's real exam.
   */
  it('never invents a shift label that reads like a real paper', () => {
    const r = parseQuestionUpload(sheet(['Physics,Optics,"Q?",a,b,a']), 'q.csv', defaults);

    expect(r.questions[0].shiftOrSet).toBe('Faculty Practice Set');
    expect(r.questions[0].shiftOrSet).not.toContain(defaults.authorName);
  });

  it('uses the shift and year the teacher set for the whole sheet', () => {
    const r = parseQuestionUpload(sheet(['Physics,Optics,"Q?",a,b,a']), 'q.csv', {
      ...defaults,
      shiftOrSet: '2019 Apr 08 Shift 1',
      year: 2019,
    });

    expect(r.questions[0].shiftOrSet).toBe('2019 Apr 08 Shift 1');
    // A 2019 paper must not be filed under the current year.
    expect(r.questions[0].year).toBe(2019);
  });

  it('lets a row override the sheet default', () => {
    const csv = [
      'subject,chapter,question,option_a,option_b,answer,shift,year',
      'Physics,Optics,"Q?",a,b,a,2020 Sep 02 Shift 2,2020',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'q.csv', { ...defaults, shiftOrSet: '2019 Apr 08 Shift 1', year: 2019 });

    expect(r.questions[0].shiftOrSet).toBe('2020 Sep 02 Shift 2');
    expect(r.questions[0].year).toBe(2020);
  });
});
