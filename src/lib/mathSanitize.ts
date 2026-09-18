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

import { normalizeNotation } from './mathNotation';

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
  /**
   * Mechanical re-reads applied to make a PDF formula legible (see `deMangleMath`).
   * Empty for typed text — that is the important property: normal input must come
   * back byte-identical apart from trimming.
   */
  rewrites: string[];
  /**
   * Characters no rule could read (see `normalizeNotation`). Non-empty means the
   * answer may be partial *by design*: the caller must tell the model not to guess
   * them and tell the student which symbol was unreadable.
   */
  unrecognised: string[];
}

export function sanitizeMathText(raw: unknown): MathSanitizeResult {
  // Only ever stringify what the route already proved was a string. `String(42)`
  // turning a stray number into "readable text" would let a question that is
  // actually missing reach the model as a one-character prompt.
  if (typeof raw !== 'string') {
    return { text: '', removedJunk: 0, rewrites: [], unrecognised: [] };
  }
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

  // Transliterate odd-but-recognisable glyphs (× √ Δ ⁸ （） ′ ° …) into the ASCII
  // spelling the model actually reads, BEFORE the de-mangler runs: the de-mangler's
  // rules are written against ASCII brackets, and a fullwidth `（` would simply not
  // match them. Everything unrecognisable is left alone and returned instead.
  const notation = normalizeNotation(out.trim());
  out = notation.text;

  // De-mangle only once the junk is gone: the bracket-order rule keys off the
  // absence of a matching forward form, and stray PUA bytes would defeat that.
  const demangled = deMangleMath(out);
  return {
    text: demangled.text,
    removedJunk,
    rewrites: [...notation.rewrites, ...demangled.rewrites],
    unrecognised: notation.unrecognised,
  };
}

/**
 * ---------------------------------------------------------------------------
 * De-mangling
 * ---------------------------------------------------------------------------
 *
 * Stripping the junk is only half the job: after `sanitizeMathText()` a real PDF
 * paste still reads `f 2 (xy)] = x 2 (y)f` — the extraction reversed the tokens of
 * each `f(x)` group and split exponents off from their brackets. Sent like that,
 * the model has to guess, and a guess is what produced the wrong answers being
 * complained about.
 *
 * So we invert the two mechanical, provable artifacts, and ONLY those:
 *   - a parenthesised group written backwards — `)x(`, `)x + 1(` — where the
 *     forward form is a legal single group and the reversed one is not;
 *   - Unicode superscript digits (PDF math fonts encode `²` as the superscript
 *     codepoint and the fallback glyph then comes out as `2`).
 *
 * Both are reported in `rewrites` so the caller can hand the model a note
 * ("this was re-read mechanically, verify against the image"), instead of
 * silently presenting a reconstructed question as if the student wrote it.
 * Anything it is not confident about it leaves ALONE — that is the point: a
 * conservative rewriter either fixes the notation or says nothing.
 */
const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '\u2070': '0', '\u00B9': '1', '\u00B2': '2', '\u00B3': '3', '\u2074': '4',
  '\u2075': '5', '\u2076': '6', '\u2077': '7', '\u2078': '8', '\u2079': '9',
  '\u207A': '+', '\u207B': '-', '\u207F': 'n',
};

/** Standard ligatures that survive some PDF paths as single codepoints. */
const LIGATURES: Record<string, string> = {
  '\uFB01': 'fi', '\uFB02': 'fl', '\uFB00': 'ff', '\uFB03': 'ffi', '\uFB04': 'ffl', '\uFB05': 'st', '\uFB06': 'st',
};

/** Inside a group only maths-ish tokens may sit for us to trust a reversal. */
const SAFE_GROUP = /^[A-Za-z0-9_+\-*/^.,=\s]{1,24}$/;

export interface DeMangleResult {
  text: string;
  /** Human-readable record of every mechanical rewrite that was applied. */
  rewrites: string[];
}

export function deMangleMath(text: string): DeMangleResult {
  const rewrites: string[] = [];
  let out = String(text || '');

  // 1. ligatures
  if (/[\uFB00-\uFB06]/.test(out)) {
    out = out.replace(/[\uFB00-\uFB06]/g, (c) => LIGATURES[c] ?? c);
    rewrites.push('expanded PDF ligature glyphs');
  }

  // 2. superscript runs → `^n` (a `²` glyph is what a PDF math font leaves behind)
  if (/[\u2070\u00B9\u00B2\u00B3\u2074-\u2079\u207A\u207B\u207F]/.test(out)) {
    out = out.replace(
      /[\u2070\u00B9\u00B2\u00B3\u2074-\u2079\u207A\u207B\u207F]+/g,
      (run) => '^' + run.split('').map((c) => SUPERSCRIPT_DIGITS[c] ?? '').join('')
    );
    rewrites.push('converted superscript glyphs to ^n');
  }

  // 3–5. The shapes a PDF math run actually produces. Each rule requires an
  // adjacent function-name letter or a closing bracket, so a question that merely
  // contains parentheses — "(a) … (b) …", "at x = 2 (approximately)" — is not
  // rewritten. After every rule the bracket balance is re-checked against the
  // original: if a repair made the text LESS balanced, the repair is thrown away.
  // A confidently wrong "helpful" rewrite is worse than weird-but-original text,
  // because then the student cannot even see that the machine mis-read them.
  const balance = (t: string) => {
    const open = (t.match(/\(/g) || []).length + (t.match(/\[/g) || []).length;
    const close = (t.match(/\)/g) || []).length + (t.match(/\]/g) || []).length;
    return Math.abs(open - close);
  };
  const before = out;

  // `f ]2` / `f ] 2` → `f]^2`: an exponent stranded outside a closing bracket.
  let step = out.replace(/([)\]])[ \t]+(\d)(?=$|[\s.,;:=)])/g, '$1^$2');
  if (step !== out && balance(step) <= balance(out)) {
    out = step;
    rewrites.push('reattached an exponent stranded after a closing bracket');
  }

  // `²(xy)f]` → `[f(xy)]²`: a name written after its own group.
  step = out.replace(/\(([^()\n]{1,16})\)[ \t]*([A-Za-z])[ \t]*\]/g, (_all, inner: string, name: string) => `[${name}(${inner.trim()})]`);
  if (step !== out && balance(step) <= balance(out)) {
    out = step;
    rewrites.push('un-reversed a function group written name-after-argument');
  }

  // `)x(f` → `f(x)`: the whole group is reversed. The `)` and `(` must be adjacent
  // (inner spacing optional) — `(y)f` on its own is NOT a reversal, and matching it
  // would silently rewrite `x2 (y)f` into `x2 (yf)`. Repeated because a right-to-left
  // run has one group per symbol, so a single global pass still leaves `)y(g` behind.
  step = out;
  for (let pass = 0; pass < 5; pass += 1) {
    // `(` must be IMMEDIATELY followed by the name: the first version allowed a
    // space there and happily "reversed" a normal multi-part stem —
    // `(a) prove (b) find` became `(ab(prove)c(find))`.
    const next = step.replace(/\)[ \t]*([A-Za-z0-9_]{1,6})\(([A-Za-z])\b/g, (_all, arg: string, name: string) => `${name}(${arg})`);
    if (next === step) break;
    step = next;
  }
  if (step !== out && balance(step) <= balance(out)) {
    out = step;
    rewrites.push('un-reversed a whole function group (right-to-left PDF run)');
  }

  // `f (x)` → `f(x)`: name, ONE short token, closing paren. Two constraints earn
  // their keep here:
  //   - a single-letter name, because the earlier 1–3 version "joined" prose —
  //     `(a) prove (b) find` became `(a) prove(b) find`, and a bot that rewrites the
  //     numbering of a question is worse than one that misreads it;
  //   - an argument with no `(`/`)` inside, so `prove (x) + (y)` cannot be braided.
  // The lookbehind is the whole rule: without it the `e` of "prove (b)" is a
  // "single-letter function name" and `(a) prove (b) find` became `(a) prove(b) find` —
  // rewriting the numbering of a question, which is the worst possible edit.
  step = out.replace(/(?<![A-Za-z0-9_])([A-Za-z])[ \t]+\(([A-Za-z0-9_+\-*/^.,]{1,14})\)/g, (_all, name: string, arg: string) => `${name}(${arg})`);
  if (step !== out && balance(step) <= balance(out)) {
    out = step;
    rewrites.push('joined a function name to its argument (f (x) → f(x))');
  }

  if (out === before) {
    // nothing survived the balance check
    rewrites.length = 0;
  }

  return { text: out, rewrites };
}

/**
 * Note handed to the model when we mechanically re-read the notation. It is
 * deliberately not "trust this": it is "this is how the corrupted text was read,
 * check it against the question and say so if it does not match".
 */
export function deMangleModelNote(rewrites: string[]): string {
  if (!rewrites.length) return '';
  return (
    `\n\n[SYSTEM NOTE — the student's text was mechanically re-read before you saw it: ${rewrites.join('; ')}. ` +
    'Treat the reading as a hypothesis, not as the exam question: restate the equation you are solving in one line, ' +
    'solve exactly that, and if the relation still does not look like a well-posed problem, say which symbol is ' +
    'uncertain and ask the student to confirm or attach a photo instead of answering a guessed question.]'
  );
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
/**
 * `rewrites` is passed so the report can say "we repaired X" rather than only
 * "this is broken" — the caller sends both to the model.
 */
export function detectGarbledMath(text: string, junkCount = 0, rewrites: string[] = []): GarbleReport {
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

  // A text that needed mechanical repair is still a text the student should
  // eyeball, even when the junk characters were all removable.
  if (rewrites.length) reasons.push(`notation was re-read (${rewrites.join(', ')})`);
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
