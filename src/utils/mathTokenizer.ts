/**
 * Pure text tokenizer for math spans (no KaTeX, no React, no CSS).
 *
 * Splits a string into math / text tokens:
 *   - `$$ ... $$`  → display LaTeX
 *   - `$ ... $`    → inline LaTeX
 *
 * Currency like "$5 and $10" is deliberately NOT treated as math: inline math
 * must not start or end with a space. Kept dependency-free so it can be
 * unit-tested without pulling in KaTeX's fonts.
 */

export type MathToken = { type: 'text' | 'inline' | 'display'; value: string };

export function tokenizeMath(text: string): MathToken[] {
  const tokens: MathToken[] = [];
  const src = text || '';
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    // Display math: $$ ... $$
    if (ch === '$' && src[i + 1] === '$') {
      const end = src.indexOf('$$', i + 2);
      if (end !== -1) {
        const math = src.slice(i + 2, end);
        if (math.trim()) {
          tokens.push({ type: 'display', value: math });
          i = end + 2;
          continue;
        }
      }
      // No closing '$$' → treat as literal text and move on.
      tokens.push({ type: 'text', value: '$$' });
      i += 2;
      continue;
    }

    // Inline math: $ ... $
    if (ch === '$') {
      let j = i + 1;
      let end = -1;
      while (j < src.length) {
        if (src[j] === '\n') break; // inline math cannot span lines
        if (src[j] === '$') {
          if (src[j + 1] === '$') {
            j += 2; // skip a '$$' pair inside the scan
            continue;
          }
          end = j;
          break;
        }
        j += 1;
      }
      if (end !== -1) {
        const math = src.slice(i + 1, end);
        // Reject currency-like matches: no leading/trailing space.
        if (math.trim() && !math.startsWith(' ') && !math.endsWith(' ')) {
          tokens.push({ type: 'inline', value: math });
          i = end + 1;
          continue;
        }
      }
      // Unmatched or currency-like '$' → literal text.
      tokens.push({ type: 'text', value: '$' });
      i += 1;
      continue;
    }

    // Plain text up to the next '$'.
    const next = src.indexOf('$', i);
    if (next === -1) {
      tokens.push({ type: 'text', value: src.slice(i) });
      break;
    }
    if (next > i) {
      tokens.push({ type: 'text', value: src.slice(i, next) });
    }
    i = next;
  }

  return tokens;
}

/**
 * A model that wanted to emphasize its own math writes `**$\sqrt{LC}$**` or
 * `*$\omega_0$*`: the `$…$` pair becomes a math token and the asterisks
 * polarise out into the text tokens stuck to its boundary. Rendered literally,
 * a stray `*` prints on both sides of a perfectly good equation — exactly what
 * a student reads as "the bot leaked its markup".
 *
 * Rule: a text token whose boundary touches a math token loses a
 * leading/trailing run of one or two asterisks (they were the delimiters of an
 * emphasis that could no longer pair once the math was lifted out). A lone
 * `*` mid-sentence ("5 * 3") survives — it carries no adjacent math token.
 */
export function dropStrayEmphasisMarkers(tokens: MathToken[]): MathToken[] {
  const out: MathToken[] = [];
  tokens.forEach((token, index) => {
    if (token.type !== 'text') {
      out.push(token);
      return;
    }
    const prevMath = index > 0 && tokens[index - 1].type !== 'text';
    const nextMath = index < tokens.length - 1 && tokens[index + 1].type !== 'text';
    let value = token.value;
    if (prevMath) value = value.replace(/^\s*\*{1,2}\s*/, '');
    if (nextMath) value = value.replace(/\s*\*{1,2}\s*$/, '');
    // `**Answer: $\omega_0$…` — the bold marker sits at the START of the text
    // chunk before the math it bolds. Same rule, other side of the boundary.
    // Guarded: if the rest of the chunk still contains an asterisk, that's a
    // COMPLETE pair (`**Bold** before $x$`) and the opening marker belongs
    // to it — only a dangling marker with nothing to pair against may go.
    if (nextMath) {
      const lead = value.match(/^\s*\*{1,2}\s*/);
      if (lead && !value.slice(lead[0].length).includes('*')) {
        value = value.slice(lead[0].length);
      }
    }
    if (value.trim() === '' && (prevMath || nextMath)) return; // pure emphasis residue
    out.push({ ...token, value });
  });
  return out;
}
