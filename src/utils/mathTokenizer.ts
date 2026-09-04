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
