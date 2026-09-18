/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { normalizeMathDelimiters, plainMath, renderRichText } from '../mathRenderer';

/**
 * The renderer used to recognise only `$…$` / `$$…$$`. Models that were fine-tuned
 * on textbook markup answer in `\( … \)` / `\[ … \]` instead, and the tokenizer's
 * dollar-only scan passed those through verbatim — so the student read
 * `\(\frac{a}{b}\)` in a chat bubble and reported it as "the bot is showing code".
 * Pin both forms, and pin that a plain sentence is not swallowed as maths.
 */
const render = (text: string) => renderToStaticMarkup(React.createElement(React.Fragment, null, renderRichText(text)));

describe('normalizeMathDelimiters', () => {
  it('rewrites \\( \\) and \\[ \\] to $ forms', () => {
    expect(normalizeMathDelimiters('so \\\\( \\\\frac{a}{b} \\\\) holds')).toBe('so $\\\\frac{a}{b}$ holds');
    expect(normalizeMathDelimiters('\\\\[ x^2 \\\\]')).toBe('$$x^2$$');
  });

  it('is a no-op on text that already uses $', () => {
    expect(normalizeMathDelimiters('cost is $5 and $10')).toBe('cost is $5 and $10');
    expect(normalizeMathDelimiters('$$E=mc^2$$')).toBe('$$E=mc^2$$');
  });

  it('trims a spaced dollar pair but never spans the words between two pairs', () => {
    // The guard that matters: `$5 and $10` and `$a$ and $b$` are the same shape to
    // a regex, and the second one must survive with its sentence spacing.
    expect(normalizeMathDelimiters('  $ x^2 + 1 $  ')).toBe('  $x^2 + 1$  ');
    expect(normalizeMathDelimiters('Cost is $5 and $10 here')).toBe('Cost is $5 and $10 here');
    const raw = 'Use \\(\\frac{a}{b}\\) and \\(\\sqrt{x^2+1}\\).';
    expect(normalizeMathDelimiters(raw)).toBe('Use $\\frac{a}{b}$ and $\\sqrt{x^2+1}$.');
    expect(renderToStaticMarkup(<>{renderRichText(raw)}</>)).toContain(' and ');
  });
});

describe('renderRichText with provider-returned delimiters', () => {
  it('renders \\( … \\) as KaTeX, not as literal backslashes', () => {
    const html = render('Therefore \\\\( f(3) = 3 \\\\) is the answer.');
    expect(html).toContain('katex');
    expect(html).not.toContain('\\(');
  });

  it('renders a display \\[ … \\] block', () => {
    const html = render('\\\\[ x^2 + y^2 \\\\]');
    expect(html).toContain('katex-display');
  });

  it('keeps bold and inline code working next to the maths', () => {
    const html = render('**Answer: 18** and `f(1)=4`');
    expect(html).toContain('<strong');
    expect(html).toContain('<code');
  });
});

describe('plainMath — the truncated preview must not show markup', () => {
  it('flattens delimiters and markdown for a one-line preview', () => {
    const out = plainMath('**Answer:** The value is \\(f(21)=20\\) newtons.');
    expect(out).toBe('Answer: The value is f(21)=20 newtons.');
    expect(out).not.toMatch(/[$\\*]/);
  });

  it('rewrites the commands that carry meaning instead of deleting them', () => {
    expect(plainMath('Use \\(\\frac{a}{b}\\) and \\(\\sqrt{x^2+1}\\).')).toBe('Use a/b and sqrt(x^2+1).');
  });

  it('drops code fences and inline maths alike', () => {
    const out = plainMath('```js\nconst x = 1;\n```\n\nSo $x = 1$ holds.');
    expect(out).not.toContain('```');
    expect(out).not.toContain('$');
    expect(out).toContain('x = 1 holds.');
  });

  it('survives empty and non-string input', () => {
    expect(plainMath('')).toBe('');
    expect(plainMath(undefined as any)).toBe('');
  });
});
