/**
 * Parsers for staff bulk uploads: questions (CSV / JSON) and study material
 * (Markdown / plain text / JSON). Pure functions — the UI decides what to do
 * with the result, AppContext persists it.
 */
import type { ExamType, Question, ResourceItem, SubjectName } from '../types';
import { validateQuestion } from './validate';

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
  // Figure-based questions: JEE/NEET papers are full of them. The image cannot
  // live inside a CSV cell, so a URL column is accepted and folded into the
  // question text using the same `[Figure: … — url]` convention the shipped
  // question banks use (see data/question-banks/README.md).
  figure: 'figureUrl', figureurl: 'figureUrl', image: 'figureUrl', imageurl: 'figureUrl',
  diagram: 'figureUrl', img: 'figureUrl', picture: 'figureUrl',
  figurecaption: 'figureCaption', imagecaption: 'figureCaption', caption: 'figureCaption',
};

/** Only http(s) — a `javascript:` or `data:` "image" must never reach a student. */
function safeFigureUrl(raw: unknown): string {
  const url = String(raw ?? '').trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) return '';
  return url.slice(0, 500);
}

const SUBJECT_ALIASES: Record<string, SubjectName> = {
  physics: 'Physics', phy: 'Physics', chemistry: 'Chemistry', chem: 'Chemistry',
  mathematics: 'Mathematics', maths: 'Mathematics', math: 'Mathematics',
  biology: 'Biology', bio: 'Biology', botany: 'Biology', zoology: 'Biology',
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
  /**
   * "2025 Jan 22 Shift 1" for a whole sheet. A PYQ paper is uploaded one shift
   * at a time, and repeating the same value in 75 rows is how sheets end up
   * with three spellings of the same shift.
   */
  shiftOrSet?: string;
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

  let rawOptions: string[] = [];
  if (Array.isArray(raw.options)) rawOptions = raw.options.map((o) => String(o ?? '').trim());
  else if (raw.options && typeof raw.options === 'object') rawOptions = Object.values(raw.options as Raw).map((o) => String(o ?? '').trim());
  else if (typeof raw.options === 'string' && raw.options.trim()) rawOptions = raw.options.split(/\s*\|\s*|\s*;\s*/).map((o) => o.trim());
  else rawOptions = ['a', 'b', 'c', 'd'].map((k) => String(raw[k] ?? '').trim());
  // `rawOptions` keeps the SPREADSHEET's column positions; `options` is what we
  // store. The answer letter is resolved against the positions, because a sheet
  // with an empty option_b still means "answer c" = the third column — reading
  // the key off the compacted list shifted it one option to the left.
  const options = rawOptions.filter((o) => o !== '');

  const typeRaw = norm(String(raw.questionType ?? ''));
  const numericalGiven = raw.numericalAnswer !== undefined && raw.numericalAnswer !== '' && raw.numericalAnswer !== null;
  const isNumerical = typeRaw.startsWith('num') || typeRaw === 'integer' || (options.length === 0 && numericalGiven) || (options.length === 0 && /^-?\d+(\.\d+)?$/.test(String(raw.answer ?? '').trim()));

  const subjectRaw = String(raw.subject ?? '').trim();
  const subject = subjectRaw ? normalizeSubject(subjectRaw) : defaults.subject || null;
  if (!subject) return { error: subjectRaw ? `Subject "${subjectRaw}" is not recognised — use Physics, Chemistry, Mathematics or Biology.` : 'Subject is missing (set a default subject or add a subject column).' };
  const chapter = String(raw.chapter ?? defaults.chapter ?? '').trim();
  if (!chapter) return { error: 'Chapter is missing.' };

  let correctOptionIndex = 0;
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
    const slot = resolveAnswerIndex(raw.answer, rawOptions);
    if (slot === null || !rawOptions[slot]) {
      return { error: 'Answer must be a, b, c, d (or 1–4, or the option text) and must point at a filled option.' };
    }
    correctOptionIndex = rawOptions.slice(0, slot).filter((o) => o !== '').length;
  }

  const yearRaw = Number(raw.year ?? defaults.year ?? new Date().getFullYear());
  const year = Number.isInteger(yearRaw) && yearRaw >= 1990 && yearRaw <= new Date().getFullYear() + 1 ? yearRaw : defaults.year || new Date().getFullYear();
  const examType = String(raw.examType ?? '').trim() || defaults.examType;
  const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : typeof raw.tags === 'string' && raw.tags.trim() ? raw.tags.split(/\s*[|;,]\s*/) : [];

  // Fold an image column into the text so the question is still complete when
  // it reaches the PYQ explorer / CBT engine.
  const figureUrl = safeFigureUrl(raw.figureUrl);
  const figureCaption = String(raw.figureCaption ?? '').trim().slice(0, 200);
  if (raw.figureUrl && !figureUrl) return { error: 'Figure URL must start with http:// or https://.' };
  const textWithFigure = figureUrl
    ? `${text}\n\n[Figure: ${figureCaption || 'see image'} — ${figureUrl}]`
    : text;

  const question: Question = {
    id: `q_up_${hash(`${defaults.authorId}|${examType}|${text}|${options.join('|')}|${numericalAnswer ?? ''}`)}`,
    subject,
    chapter,
    topic: String(raw.topic ?? '').trim() || chapter,
    examType: examType as ExamType,
    year,
    // A sheet without a shift column used to be stamped
    // `2026 JEE Main — Ms. Rao`, which READS like a real paper: the PYQ
    // explorer groups by this field, so a teacher's practice questions showed
    // up as a shift of that year's exam. Use the sheet's value, else the
    // teacher's chosen default, else a label that cannot be mistaken for NTA's.
    shiftOrSet:
      String(raw.shiftOrSet ?? '').trim() ||
      String(defaults.shiftOrSet ?? '').trim() ||
      'Faculty Practice Set',
    questionText: textWithFigure,
    questionType: isNumerical ? 'numerical' : 'single_correct',
    options: isNumerical ? [] : options,
    correctOptionIndex,
    numericalAnswer,
    numericalTolerance,
    explanation: String(raw.explanation ?? '').trim(),
    formulaUsed: raw.formulaUsed ? String(raw.formulaUsed).trim() : undefined,
    keyConcept: raw.keyConcept ? String(raw.keyConcept).trim() : undefined,
    difficulty: normalizeDifficulty(raw.difficulty),
    authorId: defaults.authorId,
    teacherId: defaults.authorId,
    authorName: defaults.authorName,
    tags: Array.from(new Set(['Faculty Upload', subject, examType, ...(figureUrl ? ['Figure-based'] : []), ...tags.map((t) => String(t).trim()).filter(Boolean)])),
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
  'subject,chapter,topic,exam,year,shift,difficulty,type,question,option_a,option_b,option_c,option_d,answer,numerical_answer,tolerance,figure,explanation',
  'Physics,Laws of Motion,Friction,JEE Main,2025,2025 Jan 22 Shift 1,Medium,mcq,"A block of mass 2 kg rests on a rough surface (μ = 0.5). The minimum horizontal force to start motion is (g = 10 m/s²)",5 N,10 N,20 N,2 N,b,,,,"Limiting friction f = μN = μmg = 0.5 × 2 × 10 = 10 N. Any force above 10 N starts the motion, so the minimum is 10 N."',
  'Chemistry,Structure of Atom,Bohr model,NEET UG,2025,2025 May 05 Paper 1,Easy,mcq,"The energy of an electron in the n = 2 orbit of hydrogen is",−13.6 eV,−3.4 eV,−1.51 eV,−0.85 eV,option b,,,,"E_n = −13.6/n² eV. For n = 2: E = −13.6/4 = −3.4 eV."',
  'Mathematics,Definite Integrals,King property,JEE Main,2025,2025 Jan 22 Shift 2,Hard,numerical,"Evaluate ∫₀^π x·sin x /(1 + cos² x) dx and give the value of (4/π²) × the integral",,,,,,1,0.01,,"Apply f(x) = f(π − x): 2I = π ∫₀^π sin x/(1 + cos² x) dx = π[−tan⁻¹(cos x)]₀^π = π(π/2) so I = π²/4, hence (4/π²)·I = 1."',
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
