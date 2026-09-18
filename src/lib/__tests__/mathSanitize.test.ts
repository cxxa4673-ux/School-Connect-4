/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import {
  sanitizeMathText,
  deMangleModelNote,
  detectGarbledMath,
  detectSubParts,
  subPartsModelNote,
  GARBLE_MODEL_NOTE,
} from '../mathSanitize';

/** A real PDF copy-paste of a functional-equation question: PUA glyphs where the
 *  maths used to be, a middot for ×, an en-dash for −, reordered tokens. */
const PUA = '\uF070\uF0A0\uF04C\uF066';

describe('sanitizeMathText', () => {
  it('strips PDF private-use glyphs and reports how many', () => {
    const { text, removedJunk } = sanitizeMathText(`the property that ${PUA} )x( f ${PUA} = -f(x)`);
    expect(text).not.toMatch(/[\uE000-\uF8FF]/);
    expect(removedJunk).toBe(PUA.length * 2);
    expect(text).toContain('the property that');
    // real maths survives untouched
    expect(text).toContain('= -f(x)');
  });

  it('normalises dashes, middots and curly quotes without touching maths', () => {
    const { text } = sanitizeMathText('f(2\u20133)\u00A0=\u00A0-\u22125 \u00B7 \u22C5 \u201Cwhy\u201D');
    expect(text).toBe('f(2-3) = -5 * * "why"');
  });

  it('keeps line breaks so (a)/(b)/(c) part markers and $$ blocks survive', () => {
    const src = 'solve:  (a)  f(1)=4\n\n\n\n(b)   find   f(21)';
    const { text } = sanitizeMathText(src);
    // three blank newlines collapse to one paragraph break — the marker lines
    // themselves (and KaTeX's `$$…$$` display blocks) stay on their own lines
    expect(text.split('\n')).toHaveLength(3);
    expect(text).toMatch(/f\(1\)=4\n\n\(b\)/);
    expect(text).toContain('(a) f(1)=4');
    expect(text).toContain('(b) find f(21)');
  });

  it('turns a paste of ONLY junk into empty text (so the caller can say "unreadable")', () => {
    const { text } = sanitizeMathText(`\uF070\uF071 \u200B ${PUA}`);
    expect(text).toBe('');
  });

  it('never mangles a normal sentence', () => {
    const src = 'What is the derivative of x^2 + 3x at x = 2? Give me option A/B/C/D.';
    expect(sanitizeMathText(src).text).toBe(src);
    expect(sanitizeMathText(src).removedJunk).toBe(0);
  });

  it('is idempotent and tolerates non-strings', () => {
    const once = sanitizeMathText(`a ${PUA} \u2013 b`).text;
    expect(sanitizeMathText(once).text).toBe(once);
    expect(sanitizeMathText(undefined).text).toBe('');
    expect(sanitizeMathText(null).text).toBe('');
    expect(sanitizeMathText(42).text).toBe('');
  });
});

describe('detectGarbledMath', () => {
  it('flags a PDF formula paste and names the reason', () => {
    const { text, removedJunk } = sanitizeMathText(`${PUA}${PUA}${PUA} f(x) + 1 = )x(f`);
    const report = detectGarbledMath(text, removedJunk);
    expect(report.garbled).toBe(true);
    expect(report.reasons.join(' ')).toMatch(/invisible|font characters/);
  });

  it('leaves a hand-typed equation alone', () => {
    const clean = sanitizeMathText('f(x + f(x)) = 4 f(x), f(1) = 4. Find f(21).');
    expect(detectGarbledMath(clean.text, clean.removedJunk).garbled).toBe(false);
  });

  it('does not flag unbalanced parentheses in a multi-part question stem', () => {
    // "(a) … (b) … (c) …" is unbalanced by construction; flagging that would nag
    // on every paste a student actually sends.
    const src = 'Solve: (a) find f(3) (b) find f(21) (c) find f(50) — no equation here';
    const clean = sanitizeMathText(src);
    expect(detectGarbledMath(clean.text, clean.removedJunk).garbled).toBe(false);
  });

  it('flags box-drawing glyphs left by a two-column PDF', () => {
    const report = detectGarbledMath('f(x) \u2502 1/f(x) = f(x) - f(x)');
    expect(report.garbled).toBe(true);
    expect(report.reasons.join(' ')).toMatch(/box|drawing/);
  });

  it('flags a broken equation whose parens no longer close', () => {
    const report = detectGarbledMath('f(x + 1/f(x = f(x - f(x)', 0);
    expect(report.garbled).toBe(true);
    expect(report.reasons.join(' ')).toMatch(/parentheses/);
  });

  it('asks the model not to guess, and to restate', () => {
    expect(GARBLE_MODEL_NOTE).toMatch(/Do NOT guess/i);
    expect(GARBLE_MODEL_NOTE).toMatch(/restate/i);
  });
});

describe('sub-part awareness', () => {
  it('finds (a)-(e) so a truncated paste cannot silently drop parts', () => {
    expect(detectSubParts('solve (a) one (B) two (c) three (d) four (e) five')).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ]);
    expect(detectSubParts('single question, no parts')).toEqual([]);
    // "(a b)" is a coordinate, not a part marker.
    expect(detectSubParts('point (a b) lies on the curve')).toEqual([]);
  });

  it('tells the model to name missing parts instead of skipping them', () => {
    const note = subPartsModelNote(['a', 'b', 'c']);
    expect(note).toContain('(a) (b) (c)');
    expect(note).toMatch(/not received/);
    expect(subPartsModelNote(['a'])).toBe('');
  });
});

describe('deMangleMath (via sanitizeMathText) — re-reading mangled PDF maths', () => {
  it('joins a function name to its argument and reports the rewrite', () => {
    const { text, rewrites } = sanitizeMathText('If 3 is in the domain and range of f, compute the value of f (3).');
    expect(text).toContain('f(3)');
    expect(text).not.toContain('f (3)');
    expect(rewrites.join('; ')).toMatch(/function name/);
  });

  it('never touches a question that only happens to have parentheses', () => {
    const raw = 'solve:  (a)  f(1)=4\n\n\n\n(b)   find   f(21)';
    const { text, rewrites } = sanitizeMathText(raw);
    expect(text).toBe('solve: (a) f(1)=4\n\n(b) find f(21)');
    expect(rewrites).toEqual([]);
    expect(text.split('\n')).toHaveLength(3); // blank-line collapse keeps (b) on its own line
  });

  it('leaves currency alone', () => {
    const { text } = sanitizeMathText('The cost is $5 and the discount is $10, find the ratio.');
    expect(text).toContain('$5');
    expect(text).toContain('$10');
  });

  it('un-reverses a right-to-left group without wrecking balance', () => {
    const { text, rewrites } = sanitizeMathText(')x(f)1(f + = - f(x)');
    expect(rewrites.join('; ')).toMatch(/right-to-left/);
    expect(text).toContain('f(1)'); // a second reversed group is repaired by the repeat pass
    const open = (text.match(/\(/g) || []).length;
    const close = (text.match(/\)/g) || []).length;
    expect(Math.abs(open - close)).toBeLessThanOrEqual(2);
  });

  it('flags a re-read to the model so the relation gets verified, not trusted', () => {
    const note = deMangleModelNote(['joined a function name to its argument (f (x) → f(x))']);
    expect(note).toMatch(/hypothesis, not as the exam question/);
    expect(note).toMatch(/ask the student/);
    expect(deMangleModelNote([])).toBe('');
  });

  it('adds "notation was re-read" as a reason to stay short', () => {
    const withRewrite = detectGarbledMath('f(3)', 0, ['joined a function name to its argument']);
    expect(withRewrite.reasons.join(' ')).toMatch(/re-read/);
    const clean = detectGarbledMath('f(3)', 0, []);
    expect(clean.reasons).toEqual([]);
  });
});
