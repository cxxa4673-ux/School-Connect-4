/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import {
  inputCleaningModelNote,
  normalizeNotation,
  notationModelNote,
  notationStudentNote,
} from '../mathNotation';
import { sanitizeMathText } from '../mathSanitize';

/**
 * Every odd character here is built from a NUMERIC codepoint. This suite previously
 * held the glyphs as literals and one re-encoding pass turned `²` into `Â²`, after
 * which every expectation silently described a different string and I spent an hour
 * "fixing" code that was already right. `c(0x00b2)` cannot rot like that.
 */
const c = (...codes: number[]) => String.fromCharCode(...codes);
const SUP2 = c(0x00b2); // ²
const SUP8 = c(0x2078); // ⁸
const SUP_MINUS = c(0x207b); // ⁻
const SUP_N = c(0x207f); // ⁿ
const SUP_OPEN = c(0x207d); // ⁽
const SUP_CLOSE = c(0x207e); // ⁾
const SUP_ONE = c(0x00b9); // ¹
const TIMES = c(0x00d7); // ×
const DIV = c(0x00f7); // ÷
const RAD = c(0x221a); // √
const DELTA = c(0x0394); // Δ
const DELTA_INC = c(0x2206); // ∆ — what a PDF prints when it means Δ
const THETA = c(0x03b8); // θ
const PRIME = c(0x2032); // ′
const BAR = c(0x0305); // combining overline
const FW_OPEN = c(0xff08); // （
const FW_X = c(0xff58); // ｘ
const FW_CLOSE = c(0xff09); // ）
const RE = c(0x211d); // ℝ
const ELEMENT = c(0x2208); // ∈
const INFINITY = c(0x221e); // ∞
const LE = c(0x2264); // ≤
const LIG_FF = c(0xfb00); // ff ligature
const DEGREE = c(0x00b0); // °
const COMMAND = c(0x2318); // ⌘ — a keyboard mark: genuinely not maths
const BOLD_B = String.fromCodePoint(0x1d41b); // math-bold lowercase b
const BOLD_ZERO = String.fromCodePoint(0x1d7ce); // math-bold digit 0 (a digit STYLE, not a 0)

describe('normalizeNotation — teaching the model the symbols it met', () => {
  it('leaves typed text byte-identical, with nothing claimed', () => {
    for (const src of [
      'What is the derivative of x^2 + 3x at x = 2? Give me option A/B/C/D.',
      'f(x) = x^2, find f(3) and tell me why the cost is $5 + $10',
      'If 3 is in the domain and range of f, compute the value of f(3).',
      'Bhojpur ke MP kaun hain? ₹500 kitna hai',
      `A = 30${DEGREE}, find the reflex angle`, // ° is readable as-is: no rewrite, no "fix"
    ]) {
      const { text, rewrites, unrecognised } = normalizeNotation(src);
      expect(text, src).toBe(src);
      expect(rewrites, src).toEqual([]);
      expect(unrecognised, src).toEqual([]);
    }
  });

  it('superscripts become ^ as one run, never one caret per character', () => {
    expect(normalizeNotation(`x${SUP2} + y${SUP2} = 9`).text).toBe('x^2 + y^2 = 9');
    expect(normalizeNotation(`x${SUP_ONE}${SUP2}`).text).toBe('x^12');
    expect(normalizeNotation(`10${SUP8} and 2${SUP2}${SUP8}`).text).toBe('10^8 and 2^28');
    expect(normalizeNotation(`x${SUP2}y${SUP2}`).text).toBe('x^2 y^2'); // glued would read as one exponent
    expect(normalizeNotation(`e${SUP_OPEN}${SUP_N}${SUP_CLOSE}`).text).toBe('e^(n)'); // not e^((n))
    expect(normalizeNotation(`a${SUP_MINUS}${SUP2}`).text).toBe('a^-2');
    expect(normalizeNotation(`x${SUP2} + 1`).rewrites).toContain('superscript glyphs to ^ form');
  });

  it('operators and geometry glyphs become ASCII/words the model reads', () => {
    const m = normalizeNotation(`3 ${TIMES} 4 ${DIV} 2`);
    expect(m.text).toBe('3 * 4 / 2');
    expect(m.rewrites.join(' ')).toMatch(/operator and geometry glyphs/);
    expect(normalizeNotation(`f${PRIME}(x) = ${RAD}(x^2+1)`).text).toBe("f'(x) = sqrt(x^2+1)");
    expect(normalizeNotation(`x ${LE} 5`).text).toBe('x <= 5'); // translated; spacing left alone
    expect(normalizeNotation(`n ${INFINITY}`).text).toBe('n infinity');
  });

  it('spells Greek letters, and reads both Delta codepoints as Delta', () => {
    expect(normalizeNotation(`${DELTA}s = u + v`).text).toContain('Delta');
    const both = normalizeNotation(`${THETA} = 30 and ${DELTA_INC} = 5`);
    expect(both.text).toContain('theta');
    expect(both.text).toContain('Delta');
    expect(both.rewrites).toContain('Greek letters to their names (Delta, theta, alpha, …)');
  });

  it('reads sets and fullwidth PDF brackets, and leaves a letter ligature to the sanitiser', () => {
    expect(normalizeNotation(`x ${ELEMENT} ${RE}`).text).toBe('x in R');
    expect(normalizeNotation(`find ${FW_X}${SUP2} in ${FW_OPEN}0,1${FW_CLOSE}`).text).toBe('find x^2 in (0,1)');
    // The `ff` ligature is the sanitiser's ligature rule; here it must at minimum not
    // be counted as an unreadable symbol.
    expect(normalizeNotation(`the ${LIG_FF}ndamental theorem`).unrecognised).toEqual([]);
  });

  it('turns a repeating-decimal overline into words and refuses to guess the others', () => {
    // A PDF alternates them: digit, bar, digit, bar — not a run of digits then a run of bars.
    expect(normalizeNotation(`0.2${BAR}7${BAR} as a fraction`).text).toBe('0.27 (repeating) as a fraction');
    expect(normalizeNotation(`0.1${BAR}2${BAR}3${BAR}`).text).toBe('0.123 (repeating)');
    // AB with a bar is a line segment and x̄ is a mean: no safe ASCII reading, so the
    // bar is dropped rather than reinterpreted as "repeating".
    expect(normalizeNotation(`AB${BAR} = CD${BAR}`).text).toBe('AB = CD');
  });

  it('folds a math-styled LETTER to the plain letter and reports it', () => {
    const { text, rewrites } = normalizeNotation(`if ${BOLD_B} = 2 then x`);
    expect(text).toBe('if b = 2 then x');
    expect(rewrites).toContain('decorated math letters (math-bold, double-struck) to plain letters');
    // A digit in a math style is NOT folded: a styled 0 read as the number 0 and as an index are different claims
    // are different claims. It survives untouched instead of becoming a guess.
    expect(normalizeNotation(`count = ${BOLD_ZERO} + 1`).text).toContain(BOLD_ZERO);
  });

  it('keeps Devanagari and ₹ intact — they are text, not a broken symbol', () => {
    const src = 'जड़त्व क्या है? Bhojpur me ₹500 ka kya rate hai';
    const { text, unrecognised } = normalizeNotation(src);
    expect(text).toBe(src);
    expect(unrecognised).toEqual([]);
  });

  it('is idempotent: a second pass claims nothing and changes nothing', () => {
    const src = `x${SUP2} ${TIMES} ${RAD}2 + ${THETA} = 90${DEGREE}`;
    const once = normalizeNotation(src);
    const twice = normalizeNotation(once.text);
    expect(twice.text).toBe(once.text);
    expect(twice.rewrites).toEqual([]);
    expect(twice.unrecognised).toEqual([]);
  });

  it('reports a character it cannot read instead of translating it', () => {
    const { text, unrecognised } = normalizeNotation(`find the area ${COMMAND} of the circle`);
    expect(text).toContain(COMMAND);
    expect(unrecognised).toEqual([COMMAND]);
  });
});

describe('notes built from the notation result', () => {
  it('tells the model this was a character reading, not an interpretation', () => {
    const note = notationModelNote(['fullwidth PDF brackets/digits to normal ASCII'], [COMMAND]);
    expect(note).toMatch(/transliterated character-by-character/);
    expect(note).toMatch(/do NOT guess what they stand for/);
    expect(note).toMatch(/retype that one line or attach a photo/);
    expect(notationModelNote([], [])).toBe('');
  });

  it('tells the student which symbols could not be read', () => {
    expect(notationStudentNote([COMMAND])).toMatch(/could not be read/);
    expect(notationStudentNote([COMMAND])).toMatch(/photo/);
    expect(notationStudentNote([])).toBe('');
  });
});

describe('sanitizeMathText with the vocabulary wired in', () => {
  it('cleans a real PDF paste end to end: PUA, glyphs, spacing, mangled groups', () => {
    const raw =
      `\uF070\uF0A0 f (x + f (x)) = 4 f (x) and f (1) = 4. Find f (21). (a) prove (b) find (c) evaluate`;
    const { text, rewrites, unrecognised } = sanitizeMathText(raw);
    expect(text).not.toMatch(/[\uE000-\uF8FF]/);
    // one-token arguments are joined; the multi-token argument `(x + f (x))` is left
    // alone rather than half-rewritten, which is the conservative-but-correct outcome.
    expect(text).toContain('= 4 f(x) and f(1) = 4. Find f(21).');
    expect(rewrites.length).toBeGreaterThan(0);
    expect(unrecognised).toEqual([]);
  });

  it('does not invent part markers that were not in the message', () => {
    // Regression: an over-eager "reversed group" rule turned `(a) prove (b) find (c)`
    // into `(ab(prove)c(find))`. Reversal now needs `)` and `(` to be adjacent.
    const { text } = sanitizeMathText('(a) prove (b) find (c) evaluate');
    expect(text).toBe('(a) prove (b) find (c) evaluate');
  });
});

describe('inputCleaningModelNote — certain reading vs structural guess', () => {
  it('does not dress a superscript up as a guess', () => {
    const note = inputCleaningModelNote(['superscript glyphs to ^ form', 'fullwidth PDF brackets/digits to normal ASCII']);
    expect(note).toMatch(/faithful reading of what the file contained/);
    expect(note).not.toMatch(/RE-READ/);
    expect(note).not.toMatch(/a question you invented/);
  });

  it('says OUT LOUD when the structure itself was guessed', () => {
    const note = inputCleaningModelNote([
      'superscript glyphs to ^ form',
      'joined a function name to its argument (f (x) → f(x))',
    ]);
    expect(note).toMatch(/RE-READ/);
    expect(note).toMatch(/Restate the equation you are solving in one line/);
    expect(note).toMatch(/instead of answering a question you invented/);
  });

  it('stays silent for untouched text and never repeats itself', () => {
    expect(inputCleaningModelNote([])).toBe('');
    const only = inputCleaningModelNote(['superscript glyphs to ^ form']);
    expect(only.match(/transliterated/g)).toHaveLength(1); // the same fact, said once
    expect(only).not.toMatch(/RE-READ/);
  });
});
