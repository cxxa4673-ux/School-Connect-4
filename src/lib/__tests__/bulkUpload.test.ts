import { describe, expect, it } from 'vitest';
import {
  NOTES_MARKDOWN_TEMPLATE,
  QUESTION_CSV_TEMPLATE,
  SYLLABUS_CSV_TEMPLATE,
  parseCsv,
  parseNotesUpload,
  parseQuestionUpload,
  parseSyllabusUpload,
} from '../bulkUpload';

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

  it('imports a WBJEE Category III multi-correct row (several letters)', () => {
    const csv = [
      'questionText,optionA,optionB,optionC,optionD,correctOption,questionType,subject,chapter,examType',
      'Which are vectors?,"displacement","speed","velocity","mass","A,C",multi_correct,Physics,Kinematics,WBJEE',
      'Pick one,"one","two","three","four",B,single_correct,Physics,Kinematics,WBJEE',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'multi.csv', defaults);
    expect(r.issues).toEqual([]);
    const [multi, single] = r.questions;
    expect(multi.questionType).toBe('multi_correct');
    expect(multi.correctOptionIndices).toEqual([0, 2]);
    expect(multi.correctOptionIndex).toBe(0);
    expect(single.questionType).toBe('single_correct');
    expect(single.correctOptionIndices).toBeUndefined();
  });

  it('treats a multi-letter answer as multi when no type column says single_correct', () => {
    const csv = [
      'questionText,optionA,optionB,optionC,optionD,answer,subject,chapter,examType',
      'Choose all correct ones,"1","2","3","4",AC,Chemistry,Equilibrium,WBJEE',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'multi.csv', defaults);
    expect(r.issues).toEqual([]);
    expect(r.questions[0].questionType).toBe('multi_correct');
    expect(r.questions[0].correctOptionIndices).toEqual([0, 2]);
  });

  it('keeps a single-correct row single when its answer names one option', () => {
    const csv = [
      'questionText,optionA,optionB,optionC,optionD,answer,subject,chapter,examType',
      'Only one is right,"1","2","3","4",option b,Physics,Kinematics,WBJEE',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'single.csv', defaults);
    expect(r.issues).toEqual([]);
    expect(r.questions[0].questionType).toBe('single_correct');
    expect(r.questions[0].correctOptionIndex).toBe(1);
  });

  it('rejects several letters when the row explicitly says single_correct', () => {
    const csv = [
      'questionText,optionA,optionB,optionC,optionD,answer,questionType,subject,chapter,examType',
      'Contradiction,"1","2","3","4",\"A,C\",single_correct,Physics,Kinematics,WBJEE',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'contradiction.csv', defaults);
    expect(r.questions).toHaveLength(0);
    expect(r.issues[0].message).toMatch(/single-correct but the answer lists several/);
  });

  it('rejects a multi-correct row whose answer set is empty or out of range', () => {
    const csv = [
      'questionText,optionA,optionB,optionC,optionD,correctOption,questionType,subject,chapter,examType',
      'Bad multi,"1","2","3","4",,multi_correct,Physics,Kinematics,WBJEE',
    ].join('\n');
    const r = parseQuestionUpload(csv, 'bad.csv', defaults);
    expect(r.questions).toHaveLength(0);
    expect(r.issues).toHaveLength(1);
    expect(r.issues[0].message).toMatch(/multi-correct|answer/i);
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

  it('stamps classLevel, chapter and school/global audience metadata on uploaded notes', () => {
    const res = parseNotesUpload(NOTES_MARKDOWN_TEMPLATE, 'notes.md', {
      ...base,
      classLevel: 'Class 10',
      chapter: 'Light — Reflection and Refraction',
      audience: 'school',
      schoolId: 'inst_dps',
      institutionId: 'inst_dps',
    });
    expect(res.item?.classLevel).toBe('Class 10');
    expect(res.item?.chapter).toBe('Light — Reflection and Refraction');
    expect(res.item?.audience).toBe('school');
    expect(res.item?.schoolId).toBe('inst_dps');
    expect(res.item?.institutionId).toBe('inst_dps');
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

describe('parseSyllabusUpload (CSV & JSON)', () => {
  it('parses the shipped syllabus template completely and groups topics into chapters', () => {
    const r = parseSyllabusUpload(SYLLABUS_CSV_TEMPLATE, 'csv');
    expect(r.errors).toEqual([]);
    expect(r.chapters.length).toBeGreaterThan(5);
    expect(r.totalTopics).toBeGreaterThan(10);
    const optics = r.chapters.find((c) => c.name.includes('Ray Optics'));
    expect(optics).toBeDefined();
    expect(optics?.standardClass).toBe('Class 12');
    expect(optics?.subject).toBe('Physics');
    expect(optics?.topics.length).toBe(3);
    // Add Chapter ke jo fields hain wahi CSV se aate hain: multi-exam tags,
    // expected questions aur topic ka syllabus status.
    expect(optics?.exams).toEqual(['JEE Main', 'NEET UG']);
    expect(optics?.targetExam).toBe('JEE Main');
    expect(optics?.expectedQuestions).toBe(2);
    expect(optics?.topics.find((t) => t.name.includes('Van de Graaff'))?.syllabusStatus).toBe('out');
  });

  it('reads expectedQuestions, multi-exam lists and the in/reduced/out topic status', () => {
    const csv = [
      'Class,Subject,Chapter,Topic,Difficulty,syllabusStatus,Weightage,Expected Questions,High Yield,Target Exam,Exams',
      'Class 12,Physics,Thermodynamics,Carnot Engine (Reduced in NEET),Hard,reduced,7,2,yes,JEE Main,"JEE Main|NEET UG"',
      'Class 12,Physics,Thermodynamics,Van de Graaff Generator (Deleted),Easy,out,7,2,no,JEE Main,JEE Main',
      'Class 12,Physics,Thermodynamics,Second Law,Medium,,7,2,,JEE Main,JEE Main',
      'Class 12,Physics,Thermodynamics,,Medium,,7,,,WBJEE,WBJEE',
    ].join('\n');
    const r = parseSyllabusUpload(csv, 'csv');
    expect(r.errors).toEqual([]);
    const ch = r.chapters.find((c) => c.name === 'Thermodynamics');
    expect(ch?.expectedQuestions).toBe(2);
    expect(ch?.isHighYield).toBe(true);
    // Har row ke apne exams union hote hain (multi-exam tagging).
    expect(ch?.exams).toEqual(['JEE Main', 'NEET UG', 'WBJEE']);
    expect(ch?.targetExam).toBe('JEE Main');
    expect(ch?.topics.map((t) => [t.name, t.syllabusStatus])).toEqual([
      ['Carnot Engine (Reduced in NEET)', 'reduced'],
      ['Van de Graaff Generator (Deleted)', 'out'],
      ['Second Law', 'in'],
    ]);
  });

  it('falls back to the Default Exam picked in the upload box and auto-detects status from the topic text', () => {
    const csv = [
      'Class,Subject,Chapter,Topic',
      'Class 11,Chemistry,Mole Concept,Deleted: Percentage Yield',
      'Class 11,Chemistry,Mole Concept,Stoichiometry',
    ].join('\n');
    const r = parseSyllabusUpload(csv, 'csv', { targetExam: 'NEET UG' });
    const ch = r.chapters[0];
    expect(ch.exams).toEqual(['NEET UG']);
    expect(ch.targetExam).toBe('NEET UG');
    expect(ch.expectedQuestions).toBeUndefined();
    expect(ch.topics.map((t) => t.syllabusStatus)).toEqual(['out', 'in']);
  });

  it('keeps exams + expectedQuestions from a JSON syllabus payload too', () => {
    const json = JSON.stringify([
      {
        standardClass: 'Class 11',
        subject: 'Physics',
        chapter: 'Kinematics',
        expectedQuestions: 3,
        exams: ['JEE Main', 'WBJEE'],
        topics: [{ name: 'Motion in 1D', syllabusStatus: 'reduced' }],
      },
    ]);
    const r = parseSyllabusUpload(json, 'json');
    expect(r.chapters[0].expectedQuestions).toBe(3);
    expect(r.chapters[0].exams).toEqual(['JEE Main', 'WBJEE']);
    expect(r.chapters[0].targetExam).toBe('JEE Main');
    expect(r.chapters[0].topics[0].syllabusStatus).toBe('reduced');
  });

  it('accepts JSON syllabus structures', () => {
    const json = JSON.stringify([
      {
        standardClass: 'Class 11',
        subject: 'Physics',
        chapter: 'Kinematics',
        weightagePercent: 8,
        topics: [
          { name: 'Motion in 1D', difficulty: 'Easy' },
          { name: 'Projectile Motion', difficulty: 'Hard' },
        ],
      },
    ]);
    const r = parseSyllabusUpload(json, 'json');
    expect(r.errors).toEqual([]);
    expect(r.chapters.length).toBe(1);
    expect(r.chapters[0].name).toBe('Kinematics');
    expect(r.chapters[0].topics.length).toBe(2);
  });
});
