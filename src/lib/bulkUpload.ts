/**
 * Parsers for staff bulk uploads: questions (CSV / JSON) and study material
 * (Markdown / plain text / JSON). Pure functions — the UI decides what to do
 * with the result, AppContext persists it.
 */
import type { ExamType, Question, ResourceItem, SubjectName, SyllabusChapter, SyllabusTopic } from '../types';
import { normalizeIndices } from './multiCorrect';
import { validateQuestion } from './validate';
import { detectReducedStatus } from './syllabusAiExtractor';

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

/** RFC-4180-style CSV parser: quoted fields, doubled quotes, embedded newlines, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Header aliases → canonical field. */
const HEADER_ALIASES: Record<string, string> = {
  question: 'questionText', questiontext: 'questionText', text: 'questionText', statement: 'questionText', prompt: 'questionText',
  optiona: 'a', option1: 'a', a: 'a', opt1: 'a', choicea: 'a',
  optionb: 'b', option2: 'b', b: 'b', opt2: 'b', choiceb: 'b',
  optionc: 'c', option3: 'c', c: 'c', opt3: 'c', choicec: 'c',
  optiond: 'd', option4: 'd', d: 'd', opt4: 'd', choiced: 'd',
  options: 'options', choices: 'options',
  answer: 'answer', correct: 'answer', correctanswer: 'answer', correctoption: 'answer', correctoptionindex: 'answer', key: 'answer', ans: 'answer',
  numericalanswer: 'numericalAnswer', numeric: 'numericalAnswer', value: 'numericalAnswer',
  tolerance: 'numericalTolerance', numericaltolerance: 'numericalTolerance',
  subject: 'subject', chapter: 'chapter', unit: 'chapter', topic: 'topic', subtopic: 'topic',
  exam: 'examType', examtype: 'examType', examname: 'examType',
  year: 'year', session: 'shiftOrSet', shift: 'shiftOrSet', shiftorset: 'shiftOrSet', paper: 'shiftOrSet', set: 'shiftOrSet',
  difficulty: 'difficulty', level: 'difficulty',
  explanation: 'explanation', solution: 'explanation', explain: 'explanation',
  type: 'questionType', questiontype: 'questionType',
  formula: 'formulaUsed', formulaused: 'formulaUsed', concept: 'keyConcept', keyconcept: 'keyConcept',
  tags: 'tags', marks: 'marks',
};

const SUBJECT_ALIASES: Record<string, SubjectName> = {
  physics: 'Physics', phy: 'Physics', chemistry: 'Chemistry', chem: 'Chemistry',
  mathematics: 'Mathematics', maths: 'Mathematics', math: 'Mathematics',
  biology: 'Biology', bio: 'Biology', botany: 'Biology', zoology: 'Biology',
  science: 'Science', sci: 'Science',
};

function normalizeSubject(v: unknown): SubjectName | null {
  const key = norm(String(v ?? ''));
  return SUBJECT_ALIASES[key] || null;
}

function normalizeDifficulty(v: unknown): Question['difficulty'] {
  const key = norm(String(v ?? ''));
  if (key.startsWith('e') || key === '1') return 'Easy';
  if (key.startsWith('h') || key === '3' || key.startsWith('d')) return 'Hard';
  return 'Medium';
}

function hash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** "A,C" / "A C" / "A;C" / "AC" → the full answer set (multi-correct sheets write several letters). */
function resolveAnswerIndices(raw: unknown, options: string[]): number[] | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' || Array.isArray(raw)) {
    const list = Array.isArray(raw) ? raw : [raw];
    const indices = normalizeIndices(list.map((v) => (typeof v === 'number' ? v : 'ABCDE'.indexOf(String(v).trim().toUpperCase()[0]))));
    return indices.length ? indices.filter((i) => i < options.length) : null;
  }
  const s = String(raw).trim();
  // Only an answer that is NOTHING BUT option letters can be a set: "A,C",
  // "A C", "AC". "Option B" / option text must keep flowing to
  // resolveAnswerIndex below (its letter extraction would otherwise read
  // "Option B" as the letters O,P,T,I,O,N,B).
  const lettersOnly = /^[A-Ea-e](?:\s*[,;|/&+-]\s*[A-Ea-e])*$/.test(s) || /^[A-Ea-e]{2,}$/.test(s);
  if (lettersOnly) {
    const letters = s.toUpperCase().match(/[A-E]/g) || [];
    const key = normalizeIndices(letters.map((L) => 'ABCDE'.indexOf(L))).filter((i) => i >= 0 && i < options.length);
    return key.length ? key : null;
  }
  const single = resolveAnswerIndex(raw, options);
  return single === null ? null : [single];
}

/** Accepts index (0-based or 1-based), a letter (a–d / A–D / "Option B"), or the option text itself. */
function resolveAnswerIndex(raw: unknown, options: string[]): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    // Numeric JSON values are 0-based indices (the shape our banks use); a value
    // equal to the option count can only be 1-based, so accept that too.
    if (raw >= 0 && raw < options.length) return raw;
    if (raw === options.length) return raw - 1;
    return null;
  }
  const s = String(raw).trim();
  const letter = s.match(/^(?:option\s*|opt\s*|\()?([a-dA-D])\)?$/);
  if (letter) return letter[1].toLowerCase().charCodeAt(0) - 97;
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    // Spreadsheets almost always number options 1..4.
    if (n >= 1 && n <= options.length) return n - 1;
    if (n === 0) return 0;
    return null;
  }
  const idx = options.findIndex((o) => o.trim().toLowerCase() === s.toLowerCase());
  return idx >= 0 ? idx : null;
}

export interface UploadDefaults {
  examType: string;
  authorId: string;
  authorName: string;
  subject?: SubjectName;
  chapter?: string;
  year?: number;
}

export interface UploadIssue {
  row: number;
  message: string;
}

export interface QuestionUploadResult {
  questions: Question[];
  issues: UploadIssue[];
  total: number;
  /** Rows that were valid but duplicates (same text + options) inside the file. */
  duplicates: number;
}

type Raw = Record<string, unknown>;

function canonicalize(obj: Raw): Raw {
  const out: Raw = {};
  Object.entries(obj).forEach(([k, v]) => {
    const canon = HEADER_ALIASES[norm(k)] || k;
    if (out[canon] === undefined || out[canon] === '') out[canon] = v;
  });
  return out;
}

function toQuestion(rawIn: Raw, rowNo: number, defaults: UploadDefaults): { question?: Question; error?: string } {
  const raw = canonicalize(rawIn);
  const text = String(raw.questionText ?? '').trim();
  if (!text) return { error: 'Question text is missing.' };

  let options: string[] = [];
  if (Array.isArray(raw.options)) options = raw.options.map((o) => String(o ?? '').trim());
  else if (raw.options && typeof raw.options === 'object') options = Object.values(raw.options as Raw).map((o) => String(o ?? '').trim());
  else if (typeof raw.options === 'string' && raw.options.trim()) options = raw.options.split(/\s*\|\s*|\s*;\s*/).map((o) => o.trim());
  else options = ['a', 'b', 'c', 'd'].map((k) => String(raw[k] ?? '').trim());
  options = options.filter((o) => o !== '');

  const typeRaw = norm(String(raw.questionType ?? ''));
  const numericalGiven = raw.numericalAnswer !== undefined && raw.numericalAnswer !== '' && raw.numericalAnswer !== null;
  const isNumerical = typeRaw.startsWith('num') || typeRaw === 'integer' || (options.length === 0 && numericalGiven) || (options.length === 0 && /^-?\d+(\.\d+)?$/.test(String(raw.answer ?? '').trim()));

  const subjectRaw = String(raw.subject ?? '').trim();
  const subject = subjectRaw ? normalizeSubject(subjectRaw) : defaults.subject || null;
  if (!subject) return { error: subjectRaw ? `Subject "${subjectRaw}" is not recognised — use Physics, Chemistry, Mathematics or Biology.` : 'Subject is missing (set a default subject or add a subject column).' };
  const chapter = String(raw.chapter ?? defaults.chapter ?? '').trim();
  if (!chapter) return { error: 'Chapter is missing.' };

  let correctOptionIndex = 0;
  let correctOptionIndices: number[] | undefined;
  let numericalAnswer: number | undefined;
  let numericalTolerance: number | undefined;
  if (isNumerical) {
    const val = Number(numericalGiven ? raw.numericalAnswer : raw.answer);
    if (!Number.isFinite(val)) return { error: 'Numerical answer must be a number.' };
    numericalAnswer = val;
    if (raw.numericalTolerance !== undefined && raw.numericalTolerance !== '') {
      const tol = Number(raw.numericalTolerance);
      if (!Number.isFinite(tol) || tol < 0) return { error: 'Tolerance must be a number ≥ 0.' };
      numericalTolerance = tol;
    }
  } else {
    if (options.length < 2) return { error: 'At least two options are required (columns option_a … option_d).' };
    const declaredSingle = typeRaw === 'singlecorrect' || typeRaw === 'single';
    const declaredMulti = typeRaw === 'multicorrect' || typeRaw === 'multiplecorrect' || (typeRaw.startsWith('multi') && !declaredSingle);
    const set = resolveAnswerIndices(raw.answer, options);
    if (set === null || !set.length) {
      return { error: declaredMulti
        ? 'Multi-correct answer must list one or more letters (e.g. "A,C").'
        : 'Answer must be a, b, c, d (or 1–4, or the option text).' };
    }
    if (declaredMulti || (set.length > 1 && !declaredSingle)) {
      // Either the row says multi_correct, or the answer itself lists several
      // options and nothing contradicts it — a sheet with no type column still
      // imports as the multi-correct question it obviously is. The set is kept
      // even with one entry: the question is graded as a set (Category III).
      correctOptionIndices = set;
      correctOptionIndex = set[0];
    } else if (set.length > 1) {
      // Explicitly single_correct + several letters is a contradiction the
      // author must resolve — silently dropping options would ship a wrong key.
      return { error: 'This question is single-correct but the answer lists several options — set the type to multi_correct.' };
    } else {
      correctOptionIndex = set[0];
    }
  }

  const yearRaw = Number(raw.year ?? defaults.year ?? new Date().getFullYear());
  const year = Number.isInteger(yearRaw) && yearRaw >= 1990 && yearRaw <= new Date().getFullYear() + 1 ? yearRaw : defaults.year || new Date().getFullYear();
  const examType = String(raw.examType ?? '').trim() || defaults.examType;
  const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : typeof raw.tags === 'string' && raw.tags.trim() ? raw.tags.split(/\s*[|;,]\s*/) : [];

  const question: Question = {
    id: `q_up_${hash(`${defaults.authorId}|${examType}|${text}|${options.join('|')}|${numericalAnswer ?? ''}`)}`,
    subject,
    chapter,
    topic: String(raw.topic ?? '').trim() || chapter,
    examType: examType as ExamType,
    year,
    shiftOrSet: String(raw.shiftOrSet ?? '').trim() || `${year} ${examType} — ${defaults.authorName}`,
    questionText: text,
    questionType: isNumerical ? 'numerical' : correctOptionIndices ? 'multi_correct' : 'single_correct',
    options: isNumerical ? [] : options,
    correctOptionIndex,
    correctOptionIndices,
    numericalAnswer,
    numericalTolerance,
    explanation: String(raw.explanation ?? '').trim(),
    formulaUsed: raw.formulaUsed ? String(raw.formulaUsed).trim() : undefined,
    keyConcept: raw.keyConcept ? String(raw.keyConcept).trim() : undefined,
    difficulty: normalizeDifficulty(raw.difficulty),
    authorId: defaults.authorId,
    teacherId: defaults.authorId,
    authorName: defaults.authorName,
    tags: Array.from(new Set(['Faculty Upload', subject, examType, ...tags.map((t) => String(t).trim()).filter(Boolean)])),
  };
  const check = validateQuestion(question);
  if (!check.valid) return { error: check.message };
  void rowNo;
  return { question };
}

/** Parses a CSV or JSON upload into questions, reporting every row that was skipped and why. */
export function parseQuestionUpload(text: string, fileName: string, defaults: UploadDefaults): QuestionUploadResult {
  const issues: UploadIssue[] = [];
  const questions: Question[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  let records: Raw[] = [];
  const trimmed = text.trim();
  const looksJson = /\.json$/i.test(fileName) || trimmed.startsWith('[') || trimmed.startsWith('{');

  if (looksJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { questions: [], issues: [{ row: 0, message: 'The file is not valid JSON.' }], total: 0, duplicates: 0 };
    }
    if (Array.isArray(parsed)) records = parsed.filter((r): r is Raw => !!r && typeof r === 'object');
    else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Raw;
      const list = (obj.questions || obj.items || obj.data || obj.rows) as unknown;
      if (Array.isArray(list)) records = list.filter((r): r is Raw => !!r && typeof r === 'object');
      else return { questions: [], issues: [{ row: 0, message: 'JSON must be an array of questions or an object with a "questions" array.' }], total: 0, duplicates: 0 };
    }
  } else {
    const rows = parseCsv(text);
    if (rows.length < 2) return { questions: [], issues: [{ row: 0, message: 'The CSV needs a header row and at least one question row.' }], total: 0, duplicates: 0 };
    const headers = rows[0].map((h) => h.trim());
    records = rows.slice(1).map((cells) => {
      const rec: Raw = {};
      headers.forEach((h, i) => {
        if (h) rec[h] = cells[i] ?? '';
      });
      return rec;
    });
  }

  records.forEach((rec, i) => {
    const rowNo = i + (looksJson ? 1 : 2);
    const { question, error } = toQuestion(rec, rowNo, defaults);
    if (!question) {
      issues.push({ row: rowNo, message: error || 'Invalid row.' });
      return;
    }
    if (seen.has(question.id)) {
      duplicates += 1;
      return;
    }
    seen.add(question.id);
    questions.push(question);
  });

  return { questions, issues, total: records.length, duplicates };
}

export const QUESTION_CSV_TEMPLATE = [
  'subject,chapter,topic,exam,year,difficulty,type,question,option_a,option_b,option_c,option_d,answer,numerical_answer,tolerance,explanation',
  'Physics,Laws of Motion,Friction,JEE Main,2025,Medium,mcq,"A block of mass 2 kg rests on a rough surface (μ = 0.5). The minimum horizontal force to start motion is (g = 10 m/s²)",5 N,10 N,20 N,2 N,b,,,"Limiting friction f = μN = μmg = 0.5 × 2 × 10 = 10 N. Any force above 10 N starts the motion, so the minimum is 10 N."',
  'Chemistry,Structure of Atom,Bohr model,NEET UG,2025,Easy,mcq,"The energy of an electron in the n = 2 orbit of hydrogen is",−13.6 eV,−3.4 eV,−1.51 eV,−0.85 eV,option b,,,"E_n = −13.6/n² eV. For n = 2: E = −13.6/4 = −3.4 eV."',
  'Mathematics,Definite Integrals,King property,JEE Main,2025,Hard,numerical,"Evaluate ∫₀^π x·sin x /(1 + cos² x) dx and give the value of (4/π²) × the integral",,,,,,1,0.01,"Apply f(x) = f(π − x): 2I = π ∫₀^π sin x/(1 + cos² x) dx = π[−tan⁻¹(cos x)]₀^π = π(π/2) so I = π²/4, hence (4/π²)·I = 1."',
].join('\n');

/* ------------------------------------------------------------------ */
/* Study material (Markdown / text / JSON)                             */
/* ------------------------------------------------------------------ */

export interface NotesUploadDefaults {
  title: string;
  subject?: SubjectName;
  contentType: ResourceItem['contentType'];
  authorId: string;
  authorName: string;
  topics?: string[];
  description?: string;
  classLevel?: string;
  chapter?: string;
  audience?: ResourceItem['audience'];
  schoolId?: string;
  institutionId?: string;
}

/**
 * Turns Markdown/plain text into resource sections: every `#`/`##` heading (or
 * an underlined/ALL-CAPS line) starts a section; `-`, `*`, `•`, `1.` lines become
 * points; other lines join the body. A JSON file of `{sections:[...]}` or an
 * array of sections is accepted as-is.
 */
export function parseNotesUpload(text: string, fileName: string, defaults: NotesUploadDefaults): { item: ResourceItem | null; error?: string; detectedTitle?: string } {
  const trimmed = text.trim();
  if (!trimmed) return { item: null, error: 'The file is empty.' };
  let sections: NonNullable<ResourceItem['sections']> = [];
  // A single leading `# Title` line (Markdown) or a JSON `title` names the
  // material when the teacher has not typed a title themselves.
  let detectedTitle = '';
  const isJson = /\.json$/i.test(fileName) || trimmed.startsWith('{') || trimmed.startsWith('[');
  if (isJson) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? (parsed as Raw).sections : null;
      if (parsed && !Array.isArray(parsed) && typeof parsed === 'object' && typeof (parsed as Raw).title === 'string') detectedTitle = String((parsed as Raw).title).trim().slice(0, 140);
      if (!Array.isArray(list)) return { item: null, error: 'JSON must be an array of sections or an object with a "sections" array.' };
      sections = list
        .filter((s): s is Raw => !!s && typeof s === 'object')
        .map((s) => ({
          heading: String(s.heading ?? s.title ?? 'Section').slice(0, 160),
          body: s.body ? String(s.body).slice(0, 6000) : undefined,
          points: Array.isArray(s.points) ? s.points.map((p) => String(p).slice(0, 600)).slice(0, 60) : undefined,
        }))
        .filter((s) => s.body || (s.points && s.points.length));
    } catch {
      return { item: null, error: 'The file is not valid JSON.' };
    }
  } else {
    const lines = trimmed.split(/\r?\n/);
    let current: { heading: string; body: string[]; points: string[] } | null = null;
    const flush = () => {
      if (!current) return;
      const body = current.body.join(' ').replace(/\s+/g, ' ').trim();
      if (body || current.points.length) sections.push({ heading: current.heading.slice(0, 160), body: body ? body.slice(0, 6000) : undefined, points: current.points.length ? current.points.slice(0, 60) : undefined });
      current = null;
    };
    lines.forEach((lineRaw, lineNo) => {
      const line = lineRaw.replace(/\t/g, ' ').trimEnd();
      const heading = line.match(/^\s{0,3}(#{1,4})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        // The first line being an H1 is the document title, not a section.
        if (heading[1].length === 1 && lineNo === 0 && !detectedTitle) {
          detectedTitle = heading[2].trim().slice(0, 140);
          return;
        }
        flush();
        current = { heading: heading[2].trim(), body: [], points: [] };
        return;
      }
      if (!current) current = { heading: defaults.title, body: [], points: [] };
      const bullet = line.match(/^\s*(?:[-*•▪]|\d+[.)])\s+(.+)$/);
      if (bullet) {
        current.points.push(bullet[1].trim().slice(0, 600));
        return;
      }
      if (line.trim()) current.body.push(line.trim());
    });
    flush();
  }
  if (!sections.length) return { item: null, error: 'No content could be read — add headings (## Title) and bullet points or paragraphs.', detectedTitle };
  const title = (defaults.title.trim() || detectedTitle).slice(0, 140);
  if (!title) return { item: null, error: 'Give the material a title.', detectedTitle };
  const item: ResourceItem = {
    id: `res_up_${hash(`${defaults.authorId}|${title}|${sections.length}|${sections[0].heading}`)}`,
    title,
    tag: defaults.subject ? `${defaults.subject} · ${defaults.contentType}` : defaults.contentType,
    price: 'Free',
    downloads: 0,
    rating: 0,
    authorName: defaults.authorName,
    authorId: defaults.authorId,
    createdAt: new Date().toISOString(),
    contentType: defaults.contentType,
    subject: defaults.subject,
    description: (defaults.description || sections[0].body || sections[0].points?.slice(0, 2).join(' · ') || '').slice(0, 300),
    topics: defaults.topics && defaults.topics.length ? defaults.topics : sections.slice(0, 8).map((s) => s.heading),
    sections,
    ...(defaults.classLevel ? { classLevel: defaults.classLevel } : {}),
    ...(defaults.chapter ? { chapter: defaults.chapter } : {}),
    ...(defaults.audience ? { audience: defaults.audience } : {}),
    ...(defaults.schoolId ? { schoolId: defaults.schoolId } : {}),
    ...(defaults.institutionId ? { institutionId: defaults.institutionId } : {}),
  };
  return { item, detectedTitle };
}

export const NOTES_MARKDOWN_TEMPLATE = `# Laws of Motion — quick notes

## Newton's laws
- First law: a body keeps its state of rest / uniform motion unless a net external force acts (inertia).
- Second law: F = dp/dt = ma for constant mass; direction of acceleration = direction of net force.
- Third law: action–reaction pairs act on different bodies and never cancel.

## Friction
Static friction adjusts itself up to the limiting value f_max = μs N; kinetic friction fk = μk N is roughly constant.
- Angle of repose: tan θ = μs.
- Check whether the block moves before using μk.

## Common mistakes
- Using μk when the block is at rest.
- Forgetting the pseudo force in an accelerating frame.
`;

/* ------------------------------------------------------------------ */
/* Syllabus CSV / JSON                                                */
/* ------------------------------------------------------------------ */

export const SYLLABUS_CSV_TEMPLATE = `standardClass,subject,chapter,topic,weightagePercent,expectedQuestions,difficulty,isHighYield,syllabusStatus,targetExam,exams
Class 11,Physics,Units & Measurements,Dimensional Analysis & Error Propagation,8,2,Easy,true,in,JEE Main,JEE Main|NEET UG
Class 11,Physics,Units & Measurements,Significant Figures & Vernier Calipers,8,2,Medium,true,in,JEE Main,JEE Main|NEET UG
Class 11,Physics,Thermodynamics & KTG,First Law of Thermodynamics & PV Work,7,2,Medium,true,in,JEE Main,JEE Main|NEET UG
Class 11,Physics,Thermodynamics & KTG,Carnot Engine & Second Law,7,1,Hard,true,reduced,JEE Main,JEE Main
Class 12,Physics,Ray Optics & Optical Instruments,Reflection & Spherical Mirrors,8,2,Easy,true,in,JEE Main,JEE Main|NEET UG
Class 12,Physics,Ray Optics & Optical Instruments,Prism Dispersion & Angle of Minimum Deviation,8,1,Medium,true,in,JEE Main,JEE Main
Class 12,Physics,Ray Optics & Optical Instruments,Van de Graaff Generator,8,0,Easy,false,out,JEE Main,JEE Main
Class 11,Chemistry,Chemical Bonding & Molecular Structure,VSEPR Theory & Molecular Geometry,8,2,Medium,true,in,JEE Main,JEE Main|NEET UG
Class 11,Chemistry,Chemical Bonding & Molecular Structure,Hybridisation & Bond Order,8,1,Hard,true,in,JEE Main,JEE Main
Class 12,Chemistry,Aldehydes Ketones & Carboxylic Acids,Nucleophilic Addition Reactions,8,2,Medium,true,in,JEE Main,JEE Main|NEET UG
Class 11,Mathematics,Quadratic Equations & Sequences,Location of Roots & Common Roots,7,2,Hard,true,in,JEE Main,JEE Main
Class 12,Mathematics,Definite Integrals & Differential Equations,King Property & Standard Forms,12,2,Medium,true,in,JEE Main,JEE Main|WBJEE
Class 11,Biology,Cell Biology & Biomolecules,Cell Organelles & Mitosis Meiosis,9,2,Medium,true,in,NEET UG,NEET UG
Class 12,Biology,Principles of Inheritance & Variation,Mendelian Genetics & Pedigree Analysis,10,3,Easy,true,in,NEET UG,NEET UG|Boards
`;

/** 'JEE Main|NEET UG' / 'JEE Main, NEET UG' / ['JEE Main'] → trimmed exam list. */
function toExamList(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((e) => String(e).trim()).filter(Boolean);
  return String(raw ?? '')
    .split(/[,;|]/)
    .map((e) => e.trim())
    .filter(Boolean);
}

/**
 * Exams for one chapter row: the row's own exam cells win, otherwise the
 * "Default Exam" picked in the upload box applies. That default used to be
 * ignored completely, so every bulk upload landed with no exam at all.
 */
function resolveExamList(raw: unknown, fallback?: string): string[] {
  const own = toExamList(raw);
  const list = own.length ? own : fallback ? [String(fallback).trim()] : [];
  return Array.from(new Set(list.filter(Boolean)));
}

/** Union a later row's exams into the chapter already collected (multi-exam tagging). */
function mergeChapterExams(chapter: SyllabusChapter, exams: string[]): void {
  if (!exams.length) return;
  const merged = Array.from(new Set([...(chapter.exams || []), ...exams]));
  chapter.exams = merged;
  chapter.targetExam = chapter.targetExam || merged[0];
}

/** 0 / blank → undefined (server default 1); otherwise 1–200. */
function clampExpectedQuestions(raw: unknown): number | undefined {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.max(1, Math.min(200, n));
}

/**
 * Topic syllabus status: the explicit column wins, otherwise the topic text is
 * read the same way the studio's bulk-paste and AI extractor do it
 * ("Van de Graaff Generator (Deleted in CBSE)" → out).
 */
function parseSyllabusStatus(raw: unknown, topicName: string): SyllabusTopic['syllabusStatus'] {
  const key = norm(String(raw ?? ''));
  if (['out', 'outsyllabus', 'outofsyllabus', 'deleted', 'removed', 'dropped', 'notinsyllabus', 'excluded', 'no', 'false'].includes(key)) return 'out';
  if (['reduced', 'partial', 'qualitative', 'reducedsyllabus'].includes(key)) return 'reduced';
  if (['in', 'included', 'insyllabus', 'yes', 'true', 'kept', 'full'].includes(key)) return 'in';
  return detectReducedStatus(`${topicName} ${String(raw ?? '')}`);
}

export interface SyllabusUploadResult {
  chapters: SyllabusChapter[];
  errors: string[];
  totalTopics: number;
}

export function parseSyllabusUpload(
  raw: string,
  format: 'csv' | 'json',
  defaults?: { standardClass?: string; subject?: SubjectName; targetExam?: string }
): SyllabusUploadResult {
  const errors: string[] = [];
  const chaptersMap = new Map<string, SyllabusChapter>();
  let totalTopics = 0;

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { chapters: [], errors: ['Invalid JSON format.'], totalTopics: 0 };
    }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    list.forEach((item, idx) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Row ${idx + 1}: Expected an object.`);
        return;
      }
      const it = item as Record<string, any>;
      const subj = normalizeSubject(it.subject || defaults?.subject) || 'Physics';
      const sClass = String(it.standardClass || it.standard_class || defaults?.standardClass || 'Class 12').trim();
      const chName = String(it.name || it.chapter || '').trim();
      if (!chName) {
        errors.push(`Row ${idx + 1}: Missing chapter name.`);
        return;
      }
      const chKey = `${sClass}|${subj}|${chName}`.toLowerCase();
      const chId = it.id || `ch_${subj.slice(0, 3).toLowerCase()}_${hash(chKey)}`;
      const rowExams = resolveExamList(it.exams ?? it.targetExam ?? it.target_exam, defaults?.targetExam);
      const expectedQuestions = clampExpectedQuestions(it.expectedQuestions ?? it.expected_questions);
      let existing = chaptersMap.get(chKey);
      if (!existing) {
        existing = {
          id: chId,
          subject: subj,
          name: chName,
          standardClass: sClass,
          weightagePercent: Number(it.weightagePercent || it.weightage_percent || 0),
          isHighYield: Boolean(it.isHighYield || it.is_high_yield),
          formulaSheetAvailable: true,
          status: 'Not Started',
          topics: [],
          ...(expectedQuestions ? { expectedQuestions } : {}),
          ...(rowExams.length ? { targetExam: rowExams[0], exams: rowExams } : {}),
        };
        chaptersMap.set(chKey, existing);
      } else {
        mergeChapterExams(existing, rowExams);
        // Pehli row ka value jeetta hai (weightage ki tarah) — kisi row me
        // column khali chhoot gaya to chapter apna value na khoye.
        if (expectedQuestions && !existing.expectedQuestions) existing.expectedQuestions = expectedQuestions;
      }
      const rawTopics = Array.isArray(it.topics) ? it.topics : (it.topic ? [it.topic] : []);
      rawTopics.forEach((tp: any, tIdx: number) => {
        const tpName = typeof tp === 'string' ? tp : String(tp.name || tp.title || '').trim();
        if (!tpName) return;
        totalTopics += 1;
        existing!.topics.push({
          id: (typeof tp === 'object' && tp.id) || `top_${hash(`${chKey}|${tpName}|${tIdx}`)}`,
          name: tpName,
          completed: false,
          difficulty: tp.difficulty === 'Hard' ? 'Hard' : tp.difficulty === 'Easy' ? 'Easy' : 'Medium',
          weightageLevel: tp.weightageLevel === 'Low' ? 'Low' : tp.weightageLevel === 'Medium' ? 'Medium' : 'High',
          syllabusStatus: parseSyllabusStatus(
            typeof tp === 'object' ? tp.syllabusStatus ?? tp.syllabus_status ?? tp.status : '',
            tpName
          ),
        });
      });
    });
    return { chapters: Array.from(chaptersMap.values()), errors, totalTopics };
  }

  // CSV format
  const rows = parseCsv(raw);
  if (!rows.length) return { chapters: [], errors: ['CSV file is empty.'], totalTopics: 0 };

  const header = rows[0].map((h) => norm(h));
  const colIndex = (keys: string[]): number => {
    for (const k of keys) {
      const idx = header.indexOf(norm(k));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const classIdx = colIndex(['standardclass', 'class', 'standard_class', 'grade']);
  const subjIdx = colIndex(['subject', 'subj']);
  const chIdx = colIndex(['chapter', 'chaptername', 'name', 'unit']);
  const topicIdx = colIndex(['topic', 'topicname', 'subtopic']);
  const wtIdx = colIndex(['weightagepercent', 'weightage', 'weightage_percent', 'marks']);
  const expectedQIdx = colIndex(['expectedquestions', 'expected_questions', 'expectedqs', 'questions']);
  const diffIdx = colIndex(['difficulty', 'diff', 'level']);
  const highYieldIdx = colIndex(['ishighyield', 'highyield', 'is_high_yield']);
  const topicStatusIdx = colIndex(['syllabusstatus', 'syllabus_status', 'topicstatus', 'topic_status', 'inclusion']);
  const examIdx = colIndex(['exams', 'targetexam', 'target_exam', 'exam']);

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (!row || !row.some((cell) => cell.trim())) continue;

    const sClass = (classIdx !== -1 ? row[classIdx] : '') || defaults?.standardClass || 'Class 12';
    const subjRaw = (subjIdx !== -1 ? row[subjIdx] : '') || defaults?.subject || 'Physics';
    const subj = normalizeSubject(subjRaw) || 'Physics';
    const chName = (chIdx !== -1 ? row[chIdx] : '').trim();
    const tpName = (topicIdx !== -1 ? row[topicIdx] : '').trim();
    const wt = wtIdx !== -1 ? Number(row[wtIdx]) || 0 : 0;
    const expectedQ = expectedQIdx !== -1 ? clampExpectedQuestions(row[expectedQIdx]) : undefined;
    const diff = diffIdx !== -1 ? row[diffIdx].trim() : 'Medium';
    const isHY = highYieldIdx !== -1 ? /true|yes|1|high/i.test(row[highYieldIdx]) : false;
    const rowExams = resolveExamList(examIdx !== -1 ? row[examIdx] : '', defaults?.targetExam);

    if (!chName) {
      errors.push(`Row ${r + 1}: Chapter name is empty.`);
      continue;
    }

    const chKey = `${sClass}|${subj}|${chName}`.toLowerCase();
    let existing = chaptersMap.get(chKey);
    if (!existing) {
      existing = {
        id: `ch_${subj.slice(0, 3).toLowerCase()}_${hash(chKey)}`,
        subject: subj,
        name: chName,
        standardClass: sClass,
        weightagePercent: wt,
        isHighYield: isHY,
        formulaSheetAvailable: true,
        status: 'Not Started',
        topics: [],
        ...(expectedQ ? { expectedQuestions: expectedQ } : {}),
        ...(rowExams.length ? { targetExam: rowExams[0], exams: rowExams } : {}),
      };
      chaptersMap.set(chKey, existing);
    }
    if (wt > 0 && !existing.weightagePercent) existing.weightagePercent = wt;
    if (isHY) existing.isHighYield = true;
    if (expectedQ && !existing.expectedQuestions) existing.expectedQuestions = expectedQ;
    // Same chapter repeated in later rows (one row per topic) keeps every exam it was tagged for.
    mergeChapterExams(existing, rowExams);

    if (tpName) {
      totalTopics += 1;
      existing.topics.push({
        id: `top_${hash(`${chKey}|${tpName}|${existing.topics.length}`)}`,
        name: tpName,
        completed: false,
        difficulty: /hard/i.test(diff) ? 'Hard' : /easy/i.test(diff) ? 'Easy' : 'Medium',
        weightageLevel: isHY ? 'High' : 'Medium',
        syllabusStatus: parseSyllabusStatus(topicStatusIdx !== -1 ? row[topicStatusIdx] : '', tpName),
      });
    }
  }

  return { chapters: Array.from(chaptersMap.values()), errors, totalTopics };
}
