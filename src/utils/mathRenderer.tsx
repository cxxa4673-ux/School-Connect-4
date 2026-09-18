import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { tokenizeMath } from './mathTokenizer';

/**
 * Math + markdown-lite renderer.
 *
 * Splits text into math spans and plain text, then renders:
 *   - `$$ ... $$`  → display-style LaTeX (block, centered)
 *   - `$ ... $`    → inline LaTeX
 *   - `**bold**`, `*italic*`, `` `code` ``  → markdown-lite on the text parts
 *
 * The tokenizer lives in mathTokenizer.ts (pure, dependency-free) so it can be
 * unit-tested without loading KaTeX's fonts.
 */

/** Render a single LaTeX expression with KaTeX (never throws). */
export function renderTex(tex: string, displayMode: boolean, key: string | number): React.ReactNode {
  try {
    const html = katex.renderToString(tex, {
      throwOnError: false,
      displayMode,
      strict: false,
      // Model output goes straight into innerHTML here. trust:false is KaTeX's
      // default today; pinning it means a future default change cannot turn an
      // AI-authored \href into a scriptable link on a student's screen.
      trust: false,
      maxExpand: 1000,
    });
    if (displayMode) {
      return (
        <div
          key={key}
          className="my-2 overflow-x-auto overflow-y-hidden py-1 text-center"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
    return <span key={key} dangerouslySetInnerHTML={{ __html: html }} />;
  } catch {
    // Even throwOnError:false can throw on hard failures — fall back to raw text.
    return <span key={key}>{tex}</span>;
  }
}

/** markdown-lite inline renderer for plain-text segments. */
export function renderMarkdownInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);

  parts.forEach((part, i) => {
    if (part === undefined || part === '') return;
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(
        <strong key={key} className="font-bold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(
        <code key={key} className="font-mono text-[0.9em] bg-slate-800/70 text-emerald-300 px-1 py-0.5 rounded">
          {part.slice(1, -1)}
        </code>
      );
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(part);
    }
  });

  return nodes;
}

/**
 * Providers trained on different corpora return different math delimiters.
 * KaTeX's own `renderToString` accepts both, but the TOKENIZER only looks for
 * `$` — so `\\( \\)` / `\\[ \\]` from a model arrives as literal backslash
 * noise in the chat bubble (exactly what a student reads as "the bot shows me
 * code"). Normalising to `$` before tokenising means whichever delimiter the
 * model chose, the student sees rendered maths.
 */
export function normalizeMathDelimiters(text: string): string {
  // Callbacks, not replacement strings: `$` is an escape character inside a
  // replacement string (and `$$` collapses to `\$` before KaTeX ever sees it),
  // while a function's return value is used verbatim. Inner whitespace is trimmed
  // because the tokenizer rejects `$ x $` — that shape is how currency is told
  // apart from maths — so a spaced pair would survive in the bubble as literal
  // text. One pass per form: a pre-pass that halved the backslashes would make
  // the delimiter regex mis-attach the opening `\` to the content.
  const wrap = (open: string, close: string) => (_all: string, inner: string) =>
    open + inner.trim() + close;
  return (
    String(text || '')
      // Display: `\[ … \]` (tolerating a double-escaped `\\[ … \\]`).
      .replace(/\\{1,2}\s*\[([\s\S]*?)\s*\\{1,2}\]/g, wrap('$$', '$$'))
      // Inline: `\( … \)` on one line only. Nothing around the delimiters is
      // consumed — not the space after `\)`, not the backslash of the next `\\(`:
      // a model that writes `$\frac{a}{b}$ and $\sqrt{x}$` has its next closer
      // sitting right after that space, and an optional-`\s?` there glued the
      // prose to the maths ("a/bandsqrt") in every flattened preview.
      .replace(/\\{1,2}\s*\(([^\n]*?)\s*\\{1,2}\)/g, wrap('$', '$'))
      // A model that left a space just inside a dollar pair: `$ x $` → `$x$`.
      //
      // Restricted to content that actually looks like maths, and this guard is
      // load-bearing: the scan cannot tell `$5 and $10` (currency, leave alone)
      // from `$ \frac{a}{b} $ and $ x $ ` (two spaced pairs) by shape alone. Without
      // it, the greedy match spanned the prose between two pairs and rewrote
      // "$a$ and $b$" into "$a$and$b$" — gluing the sentence together in the bubble
      // and in every flattened preview.
      .replace(/\$ +([^$\n]+?) +\$/g, (all, inner) =>
        /[=+_\\^\d(\[]|[a-zA-Z]\d|\d[a-zA-Z]/.test(inner.trim()) ? wrap('$', '$')(all, inner) : all
      )
  );
}

/**
 * Render a block of text with LaTeX math + markdown-lite. Safe for use in any
 * component that shows AI output, question explanations, etc.
 *//**
 * Single-line, math-free rendering of an AI reply.
 *
 * A truncated preview cannot run KaTeX — the delimiters survive truncation more
 * often than the maths does, so `$f(x + f(x)) = 4f` used to show up in the widget
 * exactly as typed. This flattens to readable text instead: delimiters, markup and
 * TeX commands are dropped, and a command that carries meaning (`\frac{a}{b}` →
 * `a/b`, `\sqrt{x}` → `sqrt(x)`) is rewritten rather than deleted.
 */
export function plainMath(text: string): string {
  return normalizeMathDelimiters(String(text || ''))
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$?/g, '')
    // Stray `\.` and `\,` spacing commands → a single space. Brackets are NOT
    // touched here: a half-normalised `\(f(x)\)` still has meaningful parens, and
    // deleting the closer first would turn `f(x)` into `(x)` before the \frac and
    // \sqrt rules below ever get a chance to match it.
    .replace(/\\(?:left|right|,|;|!|quad|qquad|cdot|times)/g, ' ')
    .replace(/\\(?:text|mathrm|mathbf|operatorname)\{([^{}]*)\}/g, '$1')
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2')
    .replace(/\\sqrt\{([^{}]*)\}/g, 'sqrt($1)')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/\\/g, ' ')
    .replace(/[*_`#>]+/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function renderRichText(text: string): React.ReactNode[] {
  const tokens = tokenizeMath(normalizeMathDelimiters(text));
  return tokens.map((token, idx) => {
    if (token.type === 'display') return renderTex(token.value, true, `math-d-${idx}`);
    if (token.type === 'inline') return renderTex(token.value, false, `math-i-${idx}`);
    return <React.Fragment key={`text-${idx}`}>{renderMarkdownInline(token.value, `t${idx}`)}</React.Fragment>;
  });
}

/** Convenience component: <RichText text="..." /> */
export const RichText: React.FC<{ text: string }> = ({ text }) => (
  <>{renderRichText(text || '')}</>
);

export default RichText;
