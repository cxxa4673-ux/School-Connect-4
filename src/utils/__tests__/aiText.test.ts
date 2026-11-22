import { describe, expect, it } from 'vitest';
import {
  dedupeMathEchoes,
  foldMathForCompare,
  normalizeMathDelimiters,
  parseAiBlocks,
  plainMath,
  prepareAiMarkdown,
  type AiBlock,
} from '../aiText';

/**
 * These tests are written against the reply a student actually pasted back at us
 * — a five-part functional-equations question that arrived as one undifferentiated
 * block ("ajib se likha hai, samajh nahi aa raha, koi highlight nahi"). Every
 * artifact in `RAW_REPLY` is one that was visible in that paste: `\( y=f(x) \)`
 * followed by a plain-text copy of itself, `\[ … \]` display blocks spread over
 * three lines, `---` separators, `### (b)` headings, and `\boxed{-6}`.
 */
const RAW_REPLY = String.raw`Let \( y=f(x) \)y=f(x). The relation becomes
\[
f(y) = -2y
\]
so at \( y = 3 \):
\[
f(3) = -2 \cdot 3 = \boxed{-6}
\]
**Answer: -6**

---

### (b) Given $f(x + f(x)) = 4 f(x)$, $f(1) = 4$

1. Put $x = 1$: $f(5) = 4 f(1) = 16$.
2. Put $x = 5$: $f(21) = 4 f(5) = 64$.

**Answer: 64**

| Part | Relation | Value |
| --- | --- | --- |
| (a) | $f(f(x)) = -2f(x)$ | $-6$ |
| (b) | $f(x+f(x)) = 4f(x)$ | $64$ |`;

const blockTypes = (blocks: AiBlock[]): string[] => blocks.map((b) => b.type);

describe('foldMathForCompare', () => {
  it('makes a model’s LaTeX and its plain-text echo compare equal', () => {
    expect(foldMathForCompare('y=f(x)')).toBe(foldMathForCompare('$y = f(x)$'));
    expect(foldMathForCompare(String.raw`\frac{a}{b}`)).toBe(foldMathForCompare('a/b'));
    expect(foldMathForCompare('\u2212 2 y')).toBe(foldMathForCompare('-2y'));
  });
});

describe('dedupeMathEchoes — the "printed twice" artifact', () => {
  it('drops a plain-text copy glued to its LaTeX original', () => {
    expect(dedupeMathEchoes('Let $y=f(x)$y=f(x). Then')).toBe('Let $y=f(x)$. Then');
    expect(dedupeMathEchoes('cost $f(3)$f(3) is fixed')).toBe('cost $f(3)$ is fixed');
  });

  it('still drops a copy that follows one space, and keeps the spacing readable', () => {
    expect(dedupeMathEchoes('substitute $x = 2$ x = 2 again')).toBe('substitute $x = 2$ again');
  });

  it('leaves a repeat in another sentence or block alone', () => {
    // Two spaces, or a word in between, means the model is restating something
    // deliberately — deleting it would be worse than the duplication.
    expect(dedupeMathEchoes('the value $x^2$  x^2 is unknown')).toBe('the value $x^2$  x^2 is unknown');
    expect(dedupeMathEchoes('so $x^2$ and later x^2 must hold')).toBe('so $x^2$ and later x^2 must hold');
  });

  it('never eats a longer word that merely starts with the expression', () => {
    expect(dedupeMathEchoes('let $x$xyz be defined')).toBe('let $x$xyz be defined');
  });

  it('is a no-op on text with no maths, including currency', () => {
    expect(dedupeMathEchoes('cost is $5 and $10 here')).toBe('cost is $5 and $10 here');
    expect(dedupeMathEchoes('plain sentence')).toBe('plain sentence');
  });
});

describe('parseAiBlocks', () => {
  const blocks = parseAiBlocks(RAW_REPLY);

  it('sees the structure the old line-by-line renderer could not', () => {
    const types = blockTypes(blocks);
    expect(types).toContain('heading');
    expect(types).toContain('rule');
    expect(types).toContain('list');
    expect(types).toContain('table');
    // One card per part: the boxed equation and the `**Answer: -6**` line are the
    // same commitment written twice, so they merge instead of stacking up.
    expect(types.filter((t) => t === 'answer')).toHaveLength(2);
  });

  it('keeps a multi-line display block whole, boxed result and all', () => {
    const boxed = blocks.find(
      (b): b is Extract<AiBlock, { type: 'answer' }> => b.type === 'answer' && b.text.includes('boxed')
    );
    expect(boxed).toBeTruthy();
    // One block, not three lines: the delimiters are gone and the TeX is intact.
    expect(boxed!.text).toContain(String.raw`\boxed{-6}`);
    expect(boxed!.text).not.toContain(String.raw`\[`);
  });

  it('reads `### (b)` as a heading and keeps the maths inside it', () => {
    const heading = blocks.find((b): b is Extract<AiBlock, { type: 'heading' }> => b.type === 'heading');
    expect(heading?.level).toBe(3);
    expect(heading?.text).toContain('(b)');
    expect(heading?.text).toContain('$f(x + f(x)) = 4 f(x)$');
  });

  it('turns `**Answer: 64**` into an answer card holding just the value', () => {
    const answers = blocks.filter((b): b is Extract<AiBlock, { type: 'answer' }> => b.type === 'answer');
    expect(answers.some((a) => a.text === '64')).toBe(true);
    // The emphasis markers are markup, not content.
    expect(answers.every((a) => !a.text.includes('**'))).toBe(true);
  });

  it('does not stack two highlight cards over the same result', () => {
    const merged = parseAiBlocks('$$\\boxed{-6}$$\n\n**Answer: -6**');
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ type: 'answer' });
    expect((merged[0] as Extract<AiBlock, { type: 'answer' }>).text).toContain('\\boxed{-6}');
  });

  it('reads the comparison table instead of showing pipes', () => {
    const table = blocks.find((b): b is Extract<AiBlock, { type: 'table' }> => b.type === 'table');
    expect(table?.head).toEqual(['Part', 'Relation', 'Value']);
    expect(table?.rows).toHaveLength(2);
    expect(table?.rows[1][2]).toBe('$64$');
  });

  it('keeps numbered steps as one ordered list', () => {
    const list = blocks.find((b): b is Extract<AiBlock, { type: 'list' }> => b.type === 'list');
    expect(list?.ordered).toBe(true);
    expect(list?.items).toHaveLength(2);
    expect(list?.items[1]).toContain('f(21)');
  });

  it('merges lines wrapped by the model into one paragraph', () => {
    const paragraph = blocks.find(
      (b): b is Extract<AiBlock, { type: 'paragraph' }> =>
        b.type === 'paragraph' && b.text.includes('The relation becomes')
    );
    expect(paragraph).toBeTruthy();
    expect(paragraph!.text).not.toContain('\n');
  });

  it('promotes a result written after prose, without eating the sentence', () => {
    const [head, card] = parseAiBlocks('Substituting $x = 2$ gives $4$. **Answer: 4**');
    expect(head.type).toBe('paragraph');
    expect((head as Extract<AiBlock, { type: 'paragraph' }>).text.endsWith('gives $4$.')).toBe(true);
    expect(card).toMatchObject({ type: 'answer', text: '**Answer: 4**' });
  });

  it('does not mistake a pipe in prose for a table', () => {
    const out = parseAiBlocks('The range is 0 |x| or more.\n\nNext line.');
    expect(blockTypes(out)).not.toContain('table');
  });

  it('keeps fenced code out of the maths path', () => {
    const out = parseAiBlocks('```python\nprint(1)\n```');
    expect(out).toEqual([{ type: 'code', lang: 'python', code: 'print(1)' }]);
  });

  it('returns nothing for an empty reply', () => {
    expect(parseAiBlocks('   \n  ')).toEqual([]);
  });
});

describe('prepareAiMarkdown — one pass, whole message', () => {
  const prepared = prepareAiMarkdown(RAW_REPLY);

  it('removes every delimiter form the providers emit', () => {
    expect(prepared).not.toContain(String.raw`\(`);
    expect(prepared).not.toContain(String.raw`\[`);
    expect(prepared).toContain('$y=f(x)$');
  });

  it('removes the duplicated expression', () => {
    expect(prepared).not.toContain('y=f(x)y=f(x)');
    expect(prepared).toContain('Let $y=f(x)$. The relation becomes');
  });

  it('is idempotent — a re-render cannot drift the text', () => {
    expect(prepareAiMarkdown(prepared)).toBe(prepared);
  });
});

describe('plainMath — the one-line preview', () => {
  it('flattens a boxed answer to the value, not a TeX command', () => {
    expect(plainMath(String.raw`Therefore $f(3) = \boxed{-6}$`)).toBe('Therefore f(3) = -6');
  });

  it('normalises provider delimiters before flattening', () => {
    expect(plainMath(String.raw`so \( \frac{a}{b} \) holds`)).toBe('so a/b holds');
  });

  it('drops markdown structure so a preview cannot show `###`', () => {
    expect(plainMath('### (b) $f(21)=64$')).toBe('(b) f(21)=64');
  });
});

describe('normalizeMathDelimiters — multi-line display blocks', () => {
  it('rewrites a `\\[ … \\]` block spread over lines', () => {
    expect(normalizeMathDelimiters('\\[\nf(3) = -6\n\\]')).toBe('$$f(3) = -6$$');
  });
});

describe('wrapBareTexAtoms — TeX without delimiters', () => {
  it('wraps a bare formula run in dollar signs so KaTeX can see it', () => {
    expect(
      normalizeMathDelimiters(String.raw`Use the simple formula \omega_0 = 1/\sqrt{LC}; just plug in the values`)
    ).toBe(String.raw`Use the simple formula $\omega_0$ = 1/$\sqrt{LC}$; just plug in the values`);
  });

  it('keeps a nested \\frac argument inside one math span', () => {
    expect(normalizeMathDelimiters(String.raw`resonance is \frac{1}{\sqrt{LC}} always`))
      .toBe(String.raw`resonance is $\frac{1}{\sqrt{LC}}$ always`);
  });

  it('never re-wraps TeX already inside dollar math', () => {
    expect(normalizeMathDelimiters(String.raw`$x = \frac{a}{b}$ and \mu_0 c^2`))
      .toBe(String.raw`$x = \frac{a}{b}$ and $\mu_0$ c^2`);
  });

  it('handles two bare commands in one line independently', () => {
    expect(normalizeMathDelimiters(String.raw`\alpha decays, \beta decays faster`))
      .toBe(String.raw`$\alpha$ decays, $\beta$ decays faster`);
  });

  it('leaves currency text untouched', () => {
    expect(normalizeMathDelimiters('cost $5 and $10 total')).toBe('cost $5 and $10 total');
  });

  it('does nothing when there is no backslash at all', () => {
    expect(normalizeMathDelimiters('plain sentence with ω0 = 1/sqrtLC')).toBe(
      'plain sentence with ω0 = 1/sqrtLC'
    );
  });
});
