/**
 * Turning a question paper PDF into questions — without OCR and without magic.
 *
 * The realistic input is not a clean dataset. It is what a school already has:
 * a Word/LaTeX paper exported to PDF, usually numbered `1.` `2.` with options
 * `(a)–(d)` and, if the teacher is organised, an answer key at the end. Some
 * papers print an empty answer box instead of the answer (a workbook), and some
 * have no key at all — hence the third state, `needs_verification`, which sends
 * the question to the teacher's queue instead of inventing a key.
 *
 * Splitting is by NUMBERING, not by blank lines: PDF text extraction loses
 * layout, so a question easily wraps over four lines and two questions can sit
 * in one paragraph. `^\s*(?:Q\s*)?(\d{1,3})[.)]\s+` is the anchor that survives
 * that.
 *
 * Everything here is pure text processing, so it is testable without a PDF and
 * the same code runs on text extracted in the browser.
 */

import type { Question } from '../types';
import { questionFingerprint } from './questionBank';

/** One question as it came out of the paper, before a teacher confirms it. */
export interface ParsedQuestion {
  /** The number printed on the paper (kept so a teacher can find it again). */
  number: number;
  stem: string;
  options: string[];
  /** Index into `options` for a single answer; −1 when unknown. */
  correctOptionIndex: number;
  /** Indices for a multi-correct answer; empty when unknown. */
  correctOptionIndices: number[];
  /** A typed numeric answer (JEE-Advanced style), null when absent. */
  numericalAnswer: number | null;
  /**
   * The paper had an answer box and nothing in it, or no key at all. The
   * question is still imported — a teacher verifying it is far cheaper than
   * retyping it — but it cannot be published until the key is confirmed.
   */
  needsVerification: boolean;
  /** Where the key came from, so the review screen can say so. */
  keySource: 'inline' | 'answer_key_page' | 'none';
}

export interface ParseOptions {
  /**
   * `true` when the paper prints `Ans. ______` boxes (a workbook). A blank box
   * is a verification item; a filled one is a key.
   */
  answerBoxes?: boolean;
  /** Treat these stems as instructions and drop them (e.g. "Read the passage"). */
  dropStemsShorterThan?: number;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  /** Lines that looked like neither a question nor an option (headers, page numbers). */
  ignoredLines: string[];
  /** Problems worth showing, e.g. "question 7 has no options". */
  warnings: string[];
}

const QUESTION_START = /^\s*(?:Q(?:uestion)?\s*)?[（(]?(\d{1,3})[.)\]]\s+/i;
const OPTION_MARKER = /^\s*[（(]?([a-hA-H])[).\]]\s+/;
const INLINE_OPTION_SPLIT = /(?=\s[（(][a-hA-H][).\]]\s)/g;
const ANSWER_INLINE = /(?:^|\s)(?:Ans(?:wer)?|उत्तर|ANS)\s*[.:\-–]?\s*[（(]?([a-hA-H])(?:[).\]]|\s|$)/i;
const ANSWER_NUMERIC = /(?:^|\s)(?:Ans(?:wer)?|उत्तर|ANS)\s*[.:\-–]?\s*[（(]?(-?\d+(?:\.\d+)?)/i;
const ANSWER_MULTI = /(?:^|\s)(?:Ans(?:wer)?|उत्तर|ANS)\s*[.:\-–]?\s*[（(]?([a-hA-H](?:\s*[,&/]\s*[a-hA-H])+)/i;
const BLANK_BOX = /_{3,}|\.{4,}|\bAns(?:wer)?\s*[.:\-–]\s*$/i;

/** `(a)` → 0. Returns −1 for anything that is not a single letter a–h. */
export function optionIndexFromLetter(letter: string): number {
  const code = String(letter || '').trim().toUpperCase().charCodeAt(0);
  if (code < 65 || code > 72) return -1;
  return code - 65;
}

/** Normalise the whitespace a PDF leaves behind without touching the maths. */
export function cleanPdfText(raw: string): string {
  return String(raw || '')
    // Non-breaking spaces and soft hyphens are invisible traps in extracted text.
    .replace(/\u00a0/g, ' ')
    .replace(/\u00ad/g, '')
    // A hyphen at a line end is a word broken by the layout, not a minus sign.
    .replace(/(\w)-\s*\n\s*(\w)/g, '$1$2')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * The answer key is often a page of nothing but `1. (b) 2. (d) 3. (a) …`, or a
 * table-like column of pairs. Parse every pair it can find; a pair never
 * overrides an inline key (the inline one sits next to the question).
 */
export function parseAnswerKey(text: string): Map<number, string> {
  const map = new Map<number, string>();
  const source = cleanPdfText(text);
  const pair = /(\d{1,3})\s*[.)\-:]?\s*[（(]?([a-hA-H]|\d+(?:\.\d+)?|[a-hA-H](?:\s*[,&/]\s*[a-hA-H])*)[).\]]?(?=\s|$)/g;
  let match: RegExpExecArray | null;
  while ((match = pair.exec(source))) {
    const number = Number(match[1]);
    if (!Number.isInteger(number) || number <= 0) continue;
    if (!map.has(number)) map.set(number, match[2]);
  }
  return map;
}

function parseKey(raw: string): {
  single: number;
  multi: number[];
  numeric: number | null;
} {
  const value = String(raw || '').trim();
  if (!value) return { single: -1, multi: [], numeric: null };

  // "b, d" / "b&d" / "bd" → multi-correct
  const letters = value.match(/[a-hA-H]/g) || [];
  if (letters.length > 1) {
    const indices = Array.from(new Set(letters.map(optionIndexFromLetter))).filter((i) => i >= 0);
    return { single: indices[0] ?? -1, multi: indices, numeric: null };
  }
  if (letters.length === 1 && !/\d/.test(value.replace(/[a-hA-H]/g, ''))) {
    return { single: optionIndexFromLetter(letters[0]), multi: [], numeric: null };
  }
  const numeric = Number(value.replace(/[^\d.-]/g, ''));
  if (Number.isFinite(numeric) && /\d/.test(value)) {
    return { single: -1, multi: [], numeric };
  }
  return { single: -1, multi: [], numeric: null };
}

/** Split a block into stem + options, tolerating both `(a)` lines and one long line. */
function splitStemAndOptions(block: string): { stem: string; options: string[] } {
  const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
  const stemLines: string[] = [];
  const options: string[] = [];
  let inOptions = false;

  for (const line of lines) {
    const marker = line.match(OPTION_MARKER);
    if (marker) {
      inOptions = true;
      options.push(line.slice(marker[0].length).trim());
      continue;
    }
    if (!inOptions) {
      stemLines.push(line);
      continue;
    }
    // A wrapped option continues on the next line.
    if (options.length) options[options.length - 1] = `${options[options.length - 1]} ${line}`.trim();
    else stemLines.push(line);
  }

  // Options printed on one line: "Which is true? (a) x (b) y (c) z (d) w"
  if (!options.length) {
    const joined = stemLines.join(' ');
    const parts = joined.split(INLINE_OPTION_SPLIT).filter(Boolean);
    if (parts.length >= 3) {
      options.push(...parts.slice(1).map((part) => part.replace(/^\s*[（(]?[a-hA-H][).\]]\s*/, '').trim()));
      return { stem: parts[0].trim(), options };
    }
  }

  return { stem: stemLines.join(' ').trim(), options };
}

/**
 * Pull the answer out of the stem (papers usually print `Ans. (b)` at the end
 * of the question) and say whether a key was there at all.
 */
/**
 * Pull the answer out of a block BEFORE the options are split.
 *
 * Order matters: `Ans. (b)` on its own line looks exactly like an option line to
 * the option splitter, which then swallows it as the tail of option (b). The key
 * is removed first, and what remains is a clean stem + options.
 */
function extractAnswer(block: string, optionsCount: number, opts: ParseOptions): {
  block: string;
  rawKey: string | null;
  blankBox: boolean;
} {
  const multi = block.match(ANSWER_MULTI);
  if (multi) {
    return { block: block.replace(ANSWER_MULTI, ' ').trim(), rawKey: multi[1], blankBox: false };
  }
  const inline = block.match(ANSWER_INLINE);
  if (inline) {
    return { block: block.replace(ANSWER_INLINE, ' ').trim(), rawKey: inline[1], blankBox: false };
  }
  const numeric = block.match(ANSWER_NUMERIC);
  if (numeric && optionsCount === 0) {
    return { block: block.replace(ANSWER_NUMERIC, ' ').trim(), rawKey: numeric[1], blankBox: false };
  }
  if (opts.answerBoxes && BLANK_BOX.test(block)) {
    return { block: block.replace(BLANK_BOX, ' ').trim(), rawKey: null, blankBox: true };
  }
  return { block, rawKey: null, blankBox: false };
}

/**
 * Parse a whole paper.
 *
 * `answerKeyText` is optional and separate on purpose: many PDFs put the key on
 * the last page, and forcing the caller to concatenate the two would make the
 * numbering ambiguous.
 */
export function parseQuestionSheet(
  text: string,
  options: ParseOptions = {},
  answerKeyText?: string,
): ParseResult {
  const minStem = options.dropStemsShorterThan ?? 8;
  const source = cleanPdfText(text);
  const lines = source.split('\n');

  type Block = { number: number; lines: string[] };
  const blocks: Block[] = [];
  const ignoredLines: string[] = [];
  const warnings: string[] = [];

  for (const line of lines) {
    if (!line.trim()) continue;
    const start = line.match(QUESTION_START);
    if (start) {
      blocks.push({ number: Number(start[1]), lines: [line.slice(start[0].length).trim()] });
      continue;
    }
    if (blocks.length) blocks[blocks.length - 1].lines.push(line.trim());
    else ignoredLines.push(line.trim());
  }

  const keyMap = answerKeyText ? parseAnswerKey(answerKeyText) : new Map<number, string>();
  const questions: ParsedQuestion[] = [];

  for (const block of blocks) {
    // 1. take the key out of the block, 2. split stem/options, 3. validate.
    const { options: previewOptions } = splitStemAndOptions(block.lines.join('\n'));
    const extracted = extractAnswer(block.lines.join('\n'), previewOptions.length, options);
    const { stem, options: parsedOptions } = splitStemAndOptions(extracted.block);
    const { rawKey, blankBox } = extracted;
    if (!stem || stem.length < minStem) {
      ignoredLines.push(`${block.number}. ${stem}`.trim());
      continue;
    }

    // A key page wins only when the question itself carries no answer.
    const keyFromPage = !rawKey ? keyMap.get(block.number) : undefined;
    const effectiveKey = rawKey ?? keyFromPage ?? null;
    const parsedKey = parseKey(effectiveKey || '');

    const cleanOptions = parsedOptions.map((option) => option.trim()).filter(Boolean);

    if (parsedKey.single >= cleanOptions.length && cleanOptions.length > 0) {
      warnings.push(`Question ${block.number}: answer "$key" points at an option that is not there.`);
    }
    if (!cleanOptions.length && parsedKey.numeric === null) {
      warnings.push(`Question ${block.number}: no options and no numeric answer — it will need a key.`);
    }

    // A key that points at an option the paper does not print is not a key —
    // it is a misprint, and the question belongs in the queue until a teacher
    // says which option was meant.
    const keyOutOfRange =
      cleanOptions.length > 0 &&
      (parsedKey.single >= cleanOptions.length ||
        parsedKey.multi.some((index) => index >= cleanOptions.length));
    const needsVerification =
      (parsedKey.single < 0 && parsedKey.multi.length === 0 && parsedKey.numeric === null) ||
      keyOutOfRange ||
      blankBox;

    questions.push({
      number: block.number,
      stem: stem.replace(/\s+/g, ' ').trim(),
      options: cleanOptions,
      correctOptionIndex: parsedKey.single,
      correctOptionIndices: parsedKey.multi,
      numericalAnswer: parsedKey.numeric,
      needsVerification,
      keySource: rawKey ? 'inline' : keyFromPage ? 'answer_key_page' : 'none',
    });
  }

  if (!questions.length && source.trim()) {
    warnings.push(
      'No numbered question was found. The parser looks for "1.", "2)" or "Q1." at the start of a line — scanned PDFs with no text layer need OCR first.',
    );
  }

  return { questions, ignoredLines, warnings };
}

/** What the import summary shows before anything is saved. */
export interface ImportSummary {
  total: number;
  ready: number;
  needsVerification: number;
  singleCorrect: number;
  multiCorrect: number;
  numerical: number;
}

export function summariseImport(questions: ParsedQuestion[]): ImportSummary {
  return {
    total: questions.length,
    ready: questions.filter((row) => !row.needsVerification).length,
    needsVerification: questions.filter((row) => row.needsVerification).length,
    singleCorrect: questions.filter((row) => row.options.length > 0 && row.correctOptionIndices.length <= 1).length,
    multiCorrect: questions.filter((row) => row.correctOptionIndices.length > 1).length,
    numerical: questions.filter((row) => row.options.length === 0).length,
  };
}

export interface ImportDefaults {
  subject: Question['subject'];
  chapter: string;
  topic?: string;
  examType: Question['examType'];
  difficulty?: Question['difficulty'];
  year?: number;
}

/**
 * Turn a parsed row into the app's `Question`. Returns null when the row still
 * has no key — those go to the verification queue as PARSED rows, never into
 * the bank, so a student can never be shown a question without an answer.
 */
export function toQuestion(
  parsed: ParsedQuestion,
  defaults: ImportDefaults,
  meta: { id: string; authorId: string; authorName?: string },
): Question | null {
  if (parsed.needsVerification) return null;
  const isNumerical = parsed.options.length === 0 && parsed.numericalAnswer !== null;
  const isMulti = parsed.correctOptionIndices.length > 1;
  const options = parsed.options.length ? parsed.options : [];

  return {
    id: meta.id,
    subject: defaults.subject,
    chapter: defaults.chapter,
    topic: defaults.topic || defaults.chapter,
    examType: defaults.examType,
    year: defaults.year || new Date().getFullYear(),
    shiftOrSet: `${defaults.year || new Date().getFullYear()} ${defaults.examType} — PDF import`,
    questionText: parsed.stem,
    questionType: isNumerical ? 'numerical' : isMulti ? 'multi_correct' : 'single_correct',
    options,
    correctOptionIndex: isNumerical ? 0 : isMulti ? parsed.correctOptionIndices[0] : parsed.correctOptionIndex,
    correctOptionIndices: isMulti ? parsed.correctOptionIndices : undefined,
    numericalAnswer: isNumerical ? (parsed.numericalAnswer as number) : undefined,
    numericalTolerance: isNumerical ? 0 : undefined,
    explanation: '',
    formulaUsed: '',
    difficulty: defaults.difficulty || 'Medium',
    tags: ['PDF Import'],
    authorId: meta.authorId,
    teacherId: meta.authorId,
    authorName: meta.authorName,
    // Imported rows are marked as such and carry the same dedupe hash the
    // authoring form writes, so re-importing the same paper is recognisable.
    source: 'import' as const,
    contentHash: questionFingerprint({
      questionText: parsed.stem,
      options,
      questionType: isNumerical ? 'numerical' : isMulti ? 'multi_correct' : 'single_correct',
    }),
  } as Question;
}

/**
 * The teacher verification queue is a plain array of parsed rows with their
 * paper number — no storage, no server. It lives in the composer's state until
 * every row has a key; a queue that survives a refresh would need a table, and
 * an unanswered import is cheap to redo.
 */
export function pendingCount(queue: ParsedQuestion[]): number {
  return queue.filter((row) => row.needsVerification).length;
}

/** Give a queued row the key a teacher just typed. */
export function confirmParsedKey(
  row: ParsedQuestion,
  answer: string,
): ParsedQuestion {
  const parsed = parseKey(answer);
  return {
    ...row,
    correctOptionIndex: parsed.single,
    correctOptionIndices: parsed.multi,
    numericalAnswer: parsed.numeric,
    needsVerification:
      parsed.single < 0 && parsed.multi.length === 0 && parsed.numeric === null,
    keySource: 'inline',
  };
}
