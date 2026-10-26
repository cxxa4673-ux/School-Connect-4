/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import katex from 'katex';
import { hasTexUnsafeCharacters, normalizeTexCharacters } from '../mathTex';
import { renderTex } from '../mathRenderer';

/**
 * `No character metrics for ' ' in style 'Main-Regular' and mode 'text'` is
 * KaTeX's warning, and the invisible character behind it is a typographic space
 * (U+2009 THIN SPACE and friends) pasted in from Word / a PDF / a website. The
 * student wrote perfectly reasonable maths; the console should stay quiet.
 */
describe('normalizeTexCharacters', () => {
  it('maps the typographic space family onto a plain space', () => {
    for (const ch of ['\u2009', '\u202F', '\u200A', '\u2003', '\u2000', '\u2005', '\u205F', '\u3000']) {
      expect(normalizeTexCharacters(`a${ch}b`)).toBe('a b');
    }
  });

  it('drops zero-width characters instead of turning them into spaces', () => {
    // A zero-width joiner between two digits is not a space in the author's
    // intent, and turning it into one would change "12" into "1 2".
    expect(normalizeTexCharacters('1\u200B2')).toBe('12');
    expect(normalizeTexCharacters('x\uFEFF+1')).toBe('x+1');
  });

  it('leaves ordinary maths byte-identical', () => {
    for (const tex of ['x^2+1', '\\frac{a}{b}', '\\text{speed = 5 m/s}', '\\int_0^1 x\\,dx']) {
      expect(normalizeTexCharacters(tex)).toBe(tex);
      expect(hasTexUnsafeCharacters(tex)).toBe(false);
    }
  });

  it('still accepts the non-breaking space KaTeX does have metrics for', () => {
    expect(normalizeTexCharacters('a\u00A0b')).toBe('a\u00A0b');
  });

  it('is idempotent', () => {
    const once = normalizeTexCharacters('a\u2009b\u200B\u202Fc');
    expect(normalizeTexCharacters(once)).toBe(once);
  });
});

describe('renderTex', () => {
  it('renders a pasted formula without a KaTeX warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});

    // U+2009 + U+202F are exactly the characters that produced the warning.
    renderTex('a\u2009=\u202Fb', false, 'k1');

    expect(warn).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    warn.mockRestore();
    log.mockRestore();
  });

  it('still renders the expression it was given', () => {
    // Sanity: normalising must not empty the output.
    const html = katex.renderToString(normalizeTexCharacters('x\u2009=\u202F2'), {
      throwOnError: false,
      strict: false,
    });
    expect(html).toContain('katex');
    expect(html).toContain('2');
  });
});
