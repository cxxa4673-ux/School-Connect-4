/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AiAnswerBody, renderAiBlocks } from '../richBlocks';
import { parseAiBlocks } from '../aiText';

/**
 * The student-facing contract: whatever a provider writes, the bubble must show
 * STRUCTURE and rendered maths — never the markup.
 *
 * The failure this locks down, in the student's words: *"ajib se likha hai,
 * samajh nahi aa raha, koi highlight nahi"*. The reply below is the same shape as
 * the one they pasted (functional equations, parts (a)-(c)), including the
 * artifacts the model itself produced.
 */
const REPLY = String.raw`Let \( y=f(x) \)y=f(x). Then the relation becomes
$$
f(y) = -2y
$$
so at \( y = 3 \):
$$
f(3) = -2 \cdot 3 = \boxed{-6}
$$
**Answer: -6**

---

### (b) Given $f(x + f(x)) = 4f(x)$ and $f(1) = 4$

1. Put $x = 1$: $f(5) = 16$.
2. Put $x = 5$: $f(21) = 64$.

**Answer: 64**

| Part | Value |
| --- | --- |
| (a) | $-6$ |
| (b) | $64$ |

> Check the sign before you write the answer down.`;

const html = renderToStaticMarkup(React.createElement(AiAnswerBody, { text: REPLY }));

describe('AiAnswerBody — the answer a student actually reads', () => {
  it('renders the maths with KaTeX instead of delimiters', () => {
    expect(html).toContain('katex');
    expect(html).not.toContain('\\(');
    // KaTeX echoes the source TeX inside a hidden <annotation> (the existing
    // mathRenderer tests pin the same thing) — what must never show is a TeX
    // command in the VISIBLE output.
    const visible = html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');
    expect(visible).not.toContain('\\boxed');
    expect(visible).not.toContain('\\cdot');
  });

  it('shows no raw markdown — `**`, `###`, `|` and `---` are structure, not text', () => {
    expect(html).not.toContain('**');
    expect(html).not.toContain('###');
    expect(html).not.toContain('---');
    expect(html).not.toContain('| --- |');
  });

  it('highlights the results in answer cards', () => {
    expect(html).toContain('data-ai-block="answer"');
    expect(html).toContain('data-ai-answer');
    // Both parts carry their card — (a) through the boxed equation, (b) through
    // its `**Answer: 64**` line — and neither is doubled up.
    expect((html.match(/data-ai-answer=/g) || []).length).toBe(2);
  });

  it('keeps the structure a modern assistant produces', () => {
    expect(html).toContain('data-ai-block="heading"');
    expect(html).toContain('data-ai-block="list"');
    expect(html).toContain('data-ai-block="table"');
    expect(html).toContain('data-ai-block="rule"');
    expect(html).toContain('data-ai-block="quote"');
    expect(html).toContain('<table');
    expect(html).toContain('(a)');
  });

  it('removes the duplicated expression the model printed twice', () => {
    expect(html).not.toContain('y=f(x)y=f(x)');
    expect(html.match(/y=f\(x\)/g)?.length).toBe(1);
  });

  it('makes emphasis visible in light mode', () => {
    // The old inline renderer hard-coded `text-slate-100` for bold — invisible on
    // the white bubble, which is why "no highlights" was the actual complaint.
    const bold = renderToStaticMarkup(React.createElement(AiAnswerBody, { text: 'The value is **64** exactly.' }));
    expect(bold).toContain('<strong');
    expect(bold).toContain('<strong class="font-bold text-slate-900');
    expect(bold).not.toContain('font-bold text-slate-100');
  });

  it('does not paint the whole paragraph as the answer when it is long working', () => {
    const long = `We substitute back into the relation and simplify both sides carefully ${'x'.repeat(
      120
    )} and only then do we compare: $\\boxed{7}$.`;
    const markup = renderToStaticMarkup(React.createElement(AiAnswerBody, { text: long }));
    expect(markup).toContain('data-ai-block="paragraph"');
    expect(markup).not.toContain('data-ai-block="answer"');
  });
});

describe('renderAiBlocks — tone', () => {
  it('uses the dark palette for the always-dark AI Tools panels', () => {
    const markup = renderToStaticMarkup(
      React.createElement(AiAnswerBody, { text: '# Title\n\ntext', tone: 'dark' })
    );
    expect(markup).toContain('text-white');
    expect(markup).toContain('text-slate-200');
    expect(markup).not.toContain('dark:text-slate-100');
  });

  it('renders blocks directly, for callers that already own the wrapper', () => {
    const blocks = renderAiBlocks(parseAiBlocks('| a | b |\n| --- | --- |\n| 1 | 2 |'), 'dark');
    expect(renderToStaticMarkup(React.createElement(React.Fragment, null, blocks))).toContain('<table');
  });
});
