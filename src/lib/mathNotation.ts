/**
 * "Those symbols the AI could not recognise" — the notation vocabulary.
 *
 * A student does not type `x^2` and `\sqrt`. They copy from a PDF or a board photo
 * and send `𝑥²`, `√x`, `Δ`, `α`, `f′(x)`, `0.2̅7̅`, fullwidth `（x）`, `3 × 10⁸`, or a
 * Hindi sentence with English maths inside it. Each of those arrives as a codepoint a
 * model handles unreliably *in the middle of an equation* — and rather than say "I do
 * not know this glyph" it guesses, because being helpful is what it was trained to do.
 * A guess inside an `Answer:` block is exactly what the student then writes down.
 *
 * So the server learns the vocabulary: every symbol below is TRANSLITERATED into the
 * ASCII spelling the model reads reliably, and whatever is still left that can only be
 * an unknown math symbol is reported to the caller — which turns it into "name the
 * symbol you cannot read, do not invent one", plus an offer to send a photo.
 *
 * Rules of the house:
 *   - Transliteration, never interpretation. `√` → `sqrt`, `α` → `alpha`. Nothing here
 *     reorders an expression or repairs a PDF (that is `deMangleMath`).
 *   - Only characters with ONE unambiguous ASCII reading are translated. `~`, `'`,
 *     `-`, `₹` and Devanagari are left exactly as they are.
 *   - Idempotent and byte-identical for ordinary typed text: plain English with `x^2`
 *     comes back unchanged with `rewrites: []`, `unrecognised: []`.
 *
 * Pure, dependency-free, unit-tested without a model or a server.
 */

import { SUPERSCRIPT_MAP, SUBSCRIPT_MAP } from './mathGlyphMaps';

/**
 * Symbols a PDF/board export hands over in place of an ASCII operator or word.
 * A multi-letter replacement is padded with spaces by the loop below (so `sqrt` never
 * glues onto a neighbour); a pure-symbol replacement is inserted as-is.
 */
const GLYPHS: Record<string, string> = {
  // multiplication / division
  '\u00D7': '*', // ×
  '\u22C5': '*', // ⋅
  '\u00B7': '*', // ·
  '\u2022': '*', // •
  '\u2219': '*', // ∙
  '\u2217': '*', // ∗
  '\u00F7': '/', // ÷
  '\u2044': '/', // ⁄ fraction slash
  // comparison
  '\u2212': '-', // −
  '\u2213': '+/-', // ±
  '\u2214': '-/+', // ∓
  '\u2264': '<=', // ≤
  '\u2265': '>=', // ≥
  '\u2260': '!=', // ≠
  '\u2248': '~~', // ≈
  '\u2243': '~~', // ≃
  '\u223C': '~', // ∼
  '\u2261': '==', // ≡
  // calculus / algebra words that no model reliably reads from a glyph
  '\u221D': ' proportional to ', // ∝
  '\u222B': ' int ', // ∫
  '\u222C': ' int ', // ∬
  '\u2211': ' sum ', // ∑
  '\u220F': ' prod ', // ∏
  '\u221A': ' sqrt', // √
  '\u221B': ' cbrt', // ∛
  '\u221E': ' infinity ', // ∞
  '\u2032': "'", // ′ prime — f′ and 5′ both mean exactly this in ASCII
  '\u2033': "''", // ″
  '\u2030': ' per thousand ', // ‰
  // sets and logic
  '\u211D': ' R ', // ℝ
  '\u2115': ' N ', // ℕ
  '\u2124': ' Z ', // ℤ
  '\u211A': ' Q ', // ℚ
  '\u2102': ' C ', // ℂ
  '\u2208': ' in ', // ∈
  '\u2209': ' not in ', // ∉
  '\u222A': ' cup ', // ∪
  '\u2229': ' cap ', // ∩
  '\u2205': ' empty set ', // ∅
  '\u2227': ' and ', // ∧
  '\u2228': ' or ', // ∨
  '\u00AC': ' not ', // ¬
  '\u21D2': ' => ', // ⇒
  '\u21D4': ' <=> ', // ⇔
  '\u2192': ' -> ', // →
  '\u2190': ' <- ', // ←
  '\u2234': ' therefore ', // ∴
  '\u2235': ' because ', // ∵
  '\u2203': ' there exists ', // ∃
  '\u2200': ' for all ', // ∀
  // geometry
  '\u25A1': ' square ', // □
  '\u25B3': ' triangle ', // △
  '\u2220': ' angle ', // ∠
  '\u2221': ' angle ', // ∡
  '\u2225': ' parallel to ', // ∥
  '\u22A5': ' perpendicular ', // ⊥
  '\u25CA': ' degree ', // ◊
  // punctuation that a PDF swaps in
  '\u2026': '...', // …
  '\u22EF': '...', // ⋯
  '\u22EE': '...', // ⋮
  '\u2025': '..', // ‥
  '\u201C': '"',
  '\u201D': '"',
  '\u2018': "'",
  '\u2019': "'",
  '\u2013': '-', // –
  '\u2014': '-', // —
  '\u2010': '-',
  '\u2011': '-',
  '\u2043': '-', // ⁃
  '\uFF0D': '-', // fullwidth hyphen-minus
  '\u02C6': '^', // ˆ
  '\u02DC': '~', // ˜
  '\uFF5E': '~', // ～
  // invisible spacing junk that splits a number in two (`3 10^8`)
  '\u00A0': ' ',
  '\u2007': ' ', // figure space
  '\u2009': ' ',
  '\u200A': ' ',
  '\u202F': ' ',
  '\u200B': ' ',
  '\uFEFF': ' ',
  // combining diacritics used as transliteration noise; dropped (never a vowel mark
  // of a real Indic script, which are in the Devanagari/Bengali blocks below)
  '\u0300': '',
  '\u0301': '',
  '\u0302': '',
  '\u0306': '',
  '\u030C': '',
};

/** Greek letters, transliterated — `Δ` in a physics stem must read `Delta`. */
const GREEK: Record<string, string> = {
  '\u03B1': 'alpha', '\u0391': 'Alpha',
  '\u03B2': 'beta', '\u0392': 'Beta',
  '\u03B3': 'gamma', '\u0393': 'Gamma',
  '\u03B4': 'delta', '\u0394': 'Delta',
  '\u03B5': 'epsilon', '\u0395': 'Epsilon',
  '\u03B6': 'zeta', '\u0396': 'Zeta',
  '\u03B7': 'eta', '\u0397': 'Eta',
  '\u03B8': 'theta', '\u0398': 'Theta',
  '\u03B9': 'iota', '\u0399': 'Iota',
  '\u03BA': 'kappa', '\u039A': 'Kappa',
  '\u03BB': 'lambda', '\u039B': 'Lambda',
  '\u03BC': 'mu', '\u039C': 'Mu',
  '\u03BD': 'nu', '\u039D': 'Nu',
  '\u03BE': 'xi', '\u039E': 'Xi',
  '\u03C0': 'pi', '\u03A0': 'Pi',
  '\u03C1': 'rho', '\u03A1': 'Rho',
  '\u03C3': 'sigma', '\u03A3': 'Sigma',
  '\u03C4': 'tau', '\u03A4': 'Tau',
  '\u03C5': 'upsilon', '\u03A5': 'Upsilon',
  '\u03C6': 'phi', '\u03A6': 'Phi',
  '\u03C7': 'chi', '\u03A7': 'Chi',
  '\u03C8': 'psi', '\u03A8': 'Psi',
  '\u03C9': 'omega', '\u03A9': 'Omega',
  '\u03D5': 'phi', '\u03D1': 'theta',
  '\u2206': 'Delta', // ∆ "increment", what a PDF prints when it means Δ
};

/**
 * Math blocks that carry NO safe reading. Deliberately not translated:
 * a double-struck/fraktur letter may be a set name or a different variable, and
 * `ℓ` is a symbol, not an "el". They are reported instead — an honest "I cannot read
 * this one character" costs one round trip, a confident wrong translation costs the
 * student the marks.
 */
const UNKNOWN_MATH =
  /[\u2100-\u214F\u2190-\u2328\u2370-\u23FF\u27C0-\u27FF\u2900-\u297F\u2A00-\u2AFF\u0300-\u036F]/;

/** Devanagari and other Indic scripts, ₹, and degrees-in-Devanagari: real text, not junk. */
const NOT_A_BROKEN_SYMBOL =
  /[\u0900-\u097F\u0980-\u09FF\u0A00-\u0AFF\u0B00-\u0B7F\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u20B9\u2113\u2034-\u2037\u02DA]/;

export interface NotationResult {
  text: string;
  /** What was transliterated, as human-readable bullets (empty for typed ASCII). */
  rewrites: string[];
  /** Characters still unreadable — the model must name these, not guess them. */
  unrecognised: string[];
}

const count = (flags: Record<string, number>, key: string): void => {
  flags[key] = (flags[key] || 0) + 1;
};

export function normalizeNotation(raw: unknown): NotationResult {
  if (typeof raw !== 'string') return { text: '', rewrites: [], unrecognised: [] };

  const flags: Record<string, number> = {};
  let out = '';

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const code = ch.charCodeAt(0);

    // Surrogate pair: math-alphabetic styles (𝑥, 𝐴, ℝ-ish bold) and emoji.
    if (code >= 0xd800 && code <= 0xdbff) {
      const pair = raw.slice(i, i + 2);
      const cp = pair.codePointAt(0) ?? 0;
      const folded = foldMathAlphabetic(cp);
      if (folded) {
        out += folded;
        count(flags, 'fold');
        i += 1;
        continue;
      }
      out += pair;
      i += 1;
      continue;
    }

    // Fullwidth ASCII: `（𝑥＋１）`, digits from a Japanese-font PDF export.
    if (code >= 0xff01 && code <= 0xff5e) {
      out += String.fromCharCode(code - 0xfee0);
      count(flags, 'fullwidth');
      continue;
    }

    // A superscript RUN. Consumed whole because `^` binds to everything after it:
    // per-character emission would turn `x¹²` into `x^^12`, and `f²⁽ˣ⁾` into
    // `f^2^(x)`. `x²y³` becomes `x^2 y^3` (space, not nothing) so the second base is
    // not read as part of the first exponent.
    if (SUPERSCRIPT_MAP[ch] !== undefined) {
      let run = '';
      let j = i;
      while (j < raw.length && SUPERSCRIPT_MAP[raw[j]] !== undefined) {
        run += SUPERSCRIPT_MAP[raw[j]];
        j += 1;
      }
      // `^` binds to everything after it, so a run that contains a bracket or an
      // operator is re-grouped: `e⁻ⁿ` → `e^-(n)` is unreadable, `e^-n` is not, and
      // `⁽ⁿ⁾` alone is a group and must keep its parens.
      // Group only when it helps: `e⁻ⁿ` → `e^-n` (a bare run reads fine), `x¹⁺²` →
      // `x^(1+2)`. `⁽ⁿ⁾` is ALREADY parenthesised, and wrapping it again produced the
      // nonsense `e^((n))` — a model reads that as a different expression.
      const alreadyGrouped = run.startsWith('(') && run.endsWith(')');
      // A leading sign already binds to the whole exponent (`^-2`), so wrapping it
      // would only produce the noisier `^(-2)`. Parentheses are added for an inner
      // operator between two operands (`1+2` as an exponent) where the reading is
      // genuinely ambiguous.
      const grouped = !alreadyGrouped && (run.length > 2 && /[+=*/]/.test(run.slice(1)) || /^[+-]?.*[+=*/]/.test(run) && /[0-9n][+=*/][0-9n]/.test(run));
      out += '^' + (grouped ? `(${run})` : run) + ' ';
      count(flags, 'sup');
      i = j - 1;
      continue;
    }

    // Subscripts → `_c`, the ASCII spelling every model reads as a subscript.
    if (SUBSCRIPT_MAP[ch] !== undefined) {
      let run = '';
      let j = i;
      while (j < raw.length && SUBSCRIPT_MAP[raw[j]] !== undefined) {
        run += SUBSCRIPT_MAP[raw[j]];
        j += 1;
      }
      out += '_' + run;
      count(flags, 'sub');
      i = j - 1;
      continue;
    }

    if (GREEK[ch] !== undefined) {
      out += ' ' + GREEK[ch] + ' ';
      count(flags, 'greek');
      continue;
    }

    if (GLYPHS[ch] !== undefined) {
      out += GLYPHS[ch];
      count(flags, 'glyph');
      continue;
    }

    out += ch;
  }

  // A repeating decimal arrives as `0.2̅7̅` — digit, bar, digit, bar, ALTERNATING, not a
  // run of digits followed by a run of bars. (My first attempt matched
  // `(digits)(barred-pair)(?=next barred-pair)` per pair and produced `0.27` for the
  // first case and nothing for the last — a whole-run match is both simpler and right.)
  // Only "every digit after the decimal point carries a bar" is read as repeating: a bar
  // over `AB` is a line segment and a bar over `x` is a mean, and neither gets
  // reinterpreted here.
  const bars = out.replace(/(\d*\.)(\d(\u0305)?)+/g, (all, head: string) => {
    const tail = all.slice(head.length); // digits AFTER the point only
    const digits = tail.match(/\d/g) || [];
    const barred = (tail.match(/\d\u0305/g) || []).length;
    // `0.2̅7̅` has THREE digits and TWO bars — counting all digits instead of only the
    // fractional ones made every repeating decimal look "partly barred" and silently
    // fell through to the drop branch.
    if (digits.length && barred === digits.length) {
      count(flags, 'bar');
      return `${head}${digits.join('')} (repeating)`;
    }
    count(flags, 'bardropped');
    return all;
  });
  // A bar we could not read as a repeating decimal is still removed: it is a combining
  // mark with no ASCII meaning and keeping it only adds noise — but the rewrite is
  // recorded, so the model is told the notation was ambiguous rather than being handed
  // text that looks clean.
  out = bars.replace(/\u0305/g, '');


  out = out
    // A word injected for a glyph (sqrt, degree, therefore) lands before whatever
    // followed the glyph: `√(x)` → ` sqrt(x)`, `30°.` → `30 degree .`. Only that
    // spacing is fixed here — nothing else is closed up (see the note below).

    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    // `3 x 10 ^ 8` → `3 x 10^8`: a caret with spaces around it is an exponent written
    // by a PDF. Split apart, models read it as three facts and lose the power of ten.
    //
    // NOTHING ELSE IS CLOSED UP. An earlier revision also deleted the spaces around
    // `=`, which turned `at x = 2` into `at x=2`; harmless for a model, but it broke
    // the one guarantee this module exists for — typed text must come back identical.
    // Every other spacing rule here is a *substitution* side effect, never a cleanup.
    // Order matters and cost me a debugging cycle: `x ^ 2` has to become `x^2`
    // BEFORE runs of spaces are collapsed, otherwise the collapse leaves `x ^ 2`
    // exactly as it was and the rule silently never fires.
    .replace(/\s*\^\s*/g, '^')
    .replace(/\s+([.,;:!?])/g, '$1') // an injected word (sqrt, degree) before punctuation
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  const rewrites: string[] = [];
  if (flags.fullwidth) rewrites.push('fullwidth PDF brackets/digits to normal ASCII');
  if (flags.glyph) rewrites.push('operator and geometry glyphs to their ASCII/word spelling (× ÷ √ ∠ ∞ ′ …)');
  if (flags.greek) rewrites.push('Greek letters to their names (Delta, theta, alpha, …)');
  if (flags.sup) rewrites.push('superscript glyphs to ^ form');
  if (flags.sub) rewrites.push('subscript glyphs to _ form');
  if (flags.fold) rewrites.push('decorated math letters (math-bold, double-struck) to plain letters');
  if (flags.bar) rewrites.push('an overline read as a repeating decimal');
  if (flags.bardropped) rewrites.push('dropped an overline that was not a repeating decimal (a mean or a segment — NOT reinterpreted)');

  let unrecognised: string[] = [];
  if (UNKNOWN_MATH.test(out) || NOT_A_BROKEN_SYMBOL.test(out)) {
    const found = out.match(/[\u2000-\u2FFF\u3000-\u303F\u{1D000}-\u{1D7FF}]/gu) || [];
    // `found` is scanned over the whole General Punctuation / Symbols range, then the
    // table below filters; the class above only decides whether to look at all.
    unrecognised = Array.from(
      new Set(found.filter((ch) => GLYPHS[ch] === undefined && !NOT_A_BROKEN_SYMBOL.test(ch)))
    ).slice(0, 8);
  }

  return { text: out, rewrites, unrecognised };
}

/**
 * 52 codepoints per style block starting at U+1D400: 26 capitals, then 26 lowercase
 * (𝐀…𝐳, 𝑨…𝒛, 𝒂…𝒛 …). Digit styles sit above U+1D7CE and are NOT folded — 𝟙 read as
 * "1" and 𝟙 read as an indicator variable are different things — so they are reported
 * instead. Callers must pass `codePointAt` of the whole pair: a JS loop walks UTF-16
 * code units, and a lone high surrogate (0xD835) would silently become "d".
 */
function foldMathAlphabetic(codePoint: number): string {
  // Letters only: 0x1D400–0x1D7CB covers every style's A–Z/a–z, and 0x1D7CE onward
  // is the digit styles. Using a real range beats a modulo test here — I tried
  // `%52 ∈ [26,36)` for the digits first and it was wrong for three of the eleven blocks.
  if (codePoint < 0x1d400 || codePoint > 0x1d7cb) return '';
  const within = (codePoint - 0x1d400) % 52;
  if (within < 26) return String.fromCharCode(0x41 + within); // A-Z
  if (within < 52) return String.fromCharCode(0x61 + (within - 26)); // a-z
  return ''; // digits and everything else: not folded, reported instead
}

/**
 * Instruction for the model. Two very different notes on purpose: a transliterated
 * `√` needs only "this is a character-level reading, not an interpretation", while an
 * unreadable character must actively stop the model from inventing an equation.
 */
export function notationModelNote(rewrites: string[], unrecognised: string[]): string {
  if (!rewrites.length && !unrecognised.length) return '';
  const parts: string[] = [];
  if (rewrites.length) {
    parts.push(
      `The student's message was transliterated character-by-character before you saw it (${rewrites.join(
        '; '
      )}). That is a faithful reading of the characters, not an interpretation of the maths: if an ` +
        'expression looks like it lost an operator, an exponent or a unit on the way in, say so in one line instead of quietly fixing it.'
    );
  }
  if (unrecognised.length) {
    parts.push(
      `These characters could not be recognised: ${unrecognised.join(
        ' '
      )} — do NOT guess what they stand for. Answer every part of the question that does not depend on them, and for the rest write exactly which symbol you cannot read and ask the student to retype that one line or attach a photo of it.`
    );
  }
  return `\n\n[SYSTEM NOTE — ${parts.join(' ')}]`;
}

/** What the STUDENT sees when there were symbols so odd that the answer skipped them. */
export function notationStudentNote(unrecognised: string[]): string {
  if (!unrecognised.length) return '';
  return (
    `Some characters in your message could not be read (${unrecognised.slice(0, 4).join(' ')}), so the parts ` +
    'depending on them were left for you to retype or photograph — anything else would have been a guess.'
  );
}

export default normalizeNotation;

/**
 * One note for both cleaning stages, because the rewrite list is shared between
 * them: emitting `notationModelNote()` and `deMangleModelNote()` separately made the
 * model read "this text was modified, verify it" twice with the same bullets, which
 * costs tokens and — worse — reads as two different warnings about two different
 * things, when in fact the two differ in how much they can be trusted.
 *
 * So the note splits them: a superscript or a ligature is a READING of a character
 * (certain, no caution needed beyond "this is what the file contained"), while an
 * un-reversed `)x(f` group or a re-attached exponent is a GUESS about the structure
 * (must be checked against the question, and the student asked if it does not fit).
 */
const CHARACTER_LEVEL = /superscript|subscript|ligature|fullwidth|Greek|glyphs|repeating decimal|decorated math letters|dropped an overline/;

export function inputCleaningModelNote(rewrites: string[], unrecognised: string[] = []): string {
  // One list in, two buckets out. Taking a third "mangled" argument here was tempting
  // and wrong: the de-mangler already pushes into `rewrites`, so it would have said
  // the same thing twice — the exact failure this function exists to prevent.
  const certain = rewrites.filter((r) => CHARACTER_LEVEL.test(r));
  const guessed = rewrites.filter((r) => !CHARACTER_LEVEL.test(r));
  if (!certain.length && !guessed.length && !unrecognised.length) return '';
  const parts: string[] = [];
  if (certain.length) {
    parts.push(
      `Characters were transliterated to ASCII before you saw them (${certain.join('; ')}). ` +
        'That is a faithful reading of what the file contained, not an interpretation of the maths.'
    );
  }
  if (guessed.length) {
    parts.push(
      `The structure of the notation was RE-READ, which is a guess, not a transcript (${guessed.join('; ')}). ` +
        'Restate the equation you are solving in one line before solving it; if it is not a well-posed problem, ' +
        'name the symbol you are unsure about and ask the student to confirm or attach a photo instead of ' +
        'answering a question you invented.'
    );
  }
  if (unrecognised.length) {
    parts.push(
      `These characters could not be recognised: ${unrecognised.join(' ')} — do NOT guess what they stand for. ` +
        'Answer every part that does not depend on them, and for the rest say exactly which symbol is unreadable ' +
        'and ask for that one line retyped or photographed.'
    );
  }
  return `\n\n[SYSTEM NOTE — ${parts.join(' ')}]`;
}
