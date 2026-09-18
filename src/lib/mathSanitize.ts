/**
 * Input hygiene for math/question text that arrives from a PDF or a website.
 *
 * Why this exists: a student copies a question out of a coaching module and the
 * formula arrives as `)x( 1· )x( f f f + = – f (x)`. That is not the student's
 * fault — PDF text extraction reorders tokens and leaves Private-Use-Area
 * glyphs (U+E000–U+F8FF) where a symbol used to be. Sent to a model verbatim it
 * does the worst possible thing: it *guesses* the relation and solves the
 * invented one, confidently, and the student writes down a wrong method.
 *
 * Two jobs:
 *   1. `sanitizeMathText()` — drop what is provably junk (PUA/control/zero-width),
 *      normalise what is merely a different-charset dash/quote/dot. Never rewrites
 *      maths, never deletes parentheses — that would break `(x+1)` counting.
 *   2. `detectGarbledMath()` — decide whether the text is still unreadable after
 *      cleaning, so the caller can tell the model "do not guess" (or ask the
 *      student for a photo) instead of feeding it noise.
 *
 * Pure, dependency-free, runs on the server and in tests.
 */

/** PUA, CJK-compatibility PUA, bidi isolates and C0 control chars (tab/LF kept). */
const JUNK_CHARS =
  /[\uE000-\uF8FF\uFFF9-\uFFFB\u2060-\u2064\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
/** Zero-width and BOM. */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;
/** Non-breaking / thin spaces → ordinary space (they break tokenizer matching). */
const WEIRD_SPACES = /[\u00A0\u2002-\u200A\u202F\u205F\u3000]/g;

/**
 * Substitutions limited to characters that only ever appear as typography.
 * `-` for the math minus and both dash lengths; `*` for the middle dot PDFs use
 * for multiplication; straight quotes for curly ones. Left deliberately small:
 * every entry here runs on *all* chat text, so anything ambiguous stays out.
 */
const REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/[\u2010-\u2015\u2212\uFF0D]/g, '-'],
  [/\u00B7/g, '*'],
  [/\u2022/g, '*'],
  [/\u22C5/g, '*'],
  [/\u00D7/g, 'x'],
  [/\u2018|\u2019/g, "'"],
  [/\u201C|\u201D/g, '"'],
  [/\u2026/g, '...'],
];

export interface MathSanitizeResult {
  /** Cleaned text, trimmed. Control/PUA junk is gone; spacing is normalised. */
  text: string;
  /** How many characters were junk (PUA/control/zero-width). */
  removedJunk: number;
}

export function sanitizeMathText(raw: unknown): MathSanitizeResult {
  // Only ever stringify what the route already proved was a string. `String(42)`
  // turning a stray number into "readable text" would let a question that is
  // actually missing reach the model as a one-character prompt.
  if (typeof raw !== 'string') return { text: '', removedJunk: 0 };
  const source = raw;
  const junkMatches = source.match(JUNK_CHARS);
  const removedJunk = junkMatches ? junkMatches.length : 0;

  let out = source
    .replace(JUNK_CHARS, '')
    .replace(ZERO_WIDTH, ' ')
    .replace(WEIRD_SPACES, ' ');
  for (const [pattern, value] of REPLACEMENTS) out = out.replace(pattern, value);
  // Collapse runs of spaces but never touch newlines: `(a)…\n(b)…` part markers
  // are how the model is told which sub-questions exist, and the LaTeX the
  // prompt asks for (`$$…$$` on its own line) depends on them too.
  out = out
    .replace(/[^\S\n]{2,}/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n');

  // A dash run (`--`, `—-`) is a mangled minus in a PDF formula, never real
  // maths; collapse it. A single `-` is untouched, so `x - y` is safe.
  out = out.replace(/-{2,}/g, '-');

  return { text: out.trim(), removedJunk };
}

/** Characters that survive a PDF formula dump but never appear in typed maths. */
const GARBLED_GLYPHS = /[│|┌┐└┘├┤═║∎◊□◻▯␣\uFFFD]/g;
const MAX_TYPICAL_PAREN_DIFF = 2;

export interface GarbleReport {
  garbled: boolean;
  /** Human reasons, in order of how much they cost the answer. */
  reasons: string[];
}

/**
 * Should this text go to a model at all?
 *
 * Deliberately conservative: false positives cost the student one clarifying
 * question, false negatives cost them a wrong solution. So "unbalanced
 * parentheses" alone never flags — `(a) (b) (c)` in a multi-part question is
 * unbalanced by construction, and students paste those constantly.
 */
export function detectGarbledMath(text: string, junkCount = 0): GarbleReport {
  const reasons: string[] = [];
  const body = text || '';

  if (junkCount > 0) {
    reasons.push(`${junkCount} invisible/embedded font characters removed (PDF extraction artifact)`);
  }
  const glyphs = body.match(GARBLED_GLYPHS);
  if (glyphs && glyphs.length > 0) {
    reasons.push(`${glyphs.length} box/drawing glyphs left in the text`);
  }
  // A run of 3+ consonants with no vowel is not English and not maths: it is
  // what "maths" looks like after a font-mapped PDF mangles it, or leftover
  // ligature bytes. Only trusted when the text also carries symbols.
  const symbolish = /[=+\-*/^_]/.test(body);
  if (symbolish && /[bcdfghjklmnpqrstvwxyz]{5,}/.test(body)) {
    reasons.push('a run of unreadable characters inside the expression');
  }
  const opens = (body.match(/\(/g) || []).length;
  const closes = (body.match(/\)/g) || []).length;
  const diff = Math.abs(opens - closes);
  const hasEquals = /=/.test(body);
  // `(x + 1` type breakage in the middle of an equation is the classic sign of a
  // formula that was extracted out of order. Needs an `=` to count, otherwise
  // question stems like "(a) … (b) …" flag every time.
  if (hasEquals && diff > MAX_TYPICAL_PAREN_DIFF) {
    reasons.push(`parentheses out of balance by ${diff} around an equation`);
  }

  // A PUA char inside what reads as a formula means the actual operator is gone.
  // `removedJunk` already counts them, and that alone is enough to be sure.
  if (reasons.length === 0 && junkCount >= 3 && symbolish) {
    reasons.push('formula operators were lost in the copy-paste');
  }

  return { garbled: reasons.length > 0, reasons };
}

/**
 * Instruction appended for the model when the input looked garbled. Keeps the
 * system prompt untouched (it is shared by four roles) and says the one thing
 * that matters: do not invent the relation — restate what you can read and ask.
 */
export const GARBLE_MODEL_NOTE =
  '\n\n[SYSTEM NOTE — the text above was pasted out of a PDF and its maths notation may be corrupted. ' +
  'First restate the question you can actually read, in plain linear notation, as a single line. ' +
  'Then either solve it or, if a required relation, value or option is unreadable, say exactly which ' +
  'part is unclear and ask the student to type that part or attach a photo. ' +
  'Do NOT guess or repair the missing relation, and do NOT present a solution to an assumed question without saying which reading you used.]';

/**
 * Guard for multi-part questions: students paste (a)…(e) and the input limit
 * silently drops the tail, so the model answers two parts and "forgets" three.
 */
export function detectSubParts(text: string): string[] {
  const found = new Set<string>();
  const letter = /\(\s*([a-eA-E])\s*\)\s*(?=[^a-zA-Z]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = letter.exec(text || '')) !== null) found.add(m[1].toLowerCase());
  return ['a', 'b', 'c', 'd', 'e'].filter((p) => found.has(p));
}

export function subPartsModelNote(parts: string[]): string {
  if (parts.length < 2) return '';
  const list = parts.map((p) => `(${p})`).join(' ');
  return (
    `\n\n[SYSTEM NOTE — this message contains ${parts.length} sub-parts: ${list}. ` +
    'Solve every part you were given, in order, each under its own "(x)" heading. ' +
    'If a part named in the question is not present in the text, write that part and "not received" rather than skipping it silently.]'
  );
}

export default sanitizeMathText;
