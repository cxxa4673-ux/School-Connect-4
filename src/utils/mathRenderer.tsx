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
 * Render a block of text with LaTeX math + markdown-lite. Safe for use in any
 * component that shows AI output, question explanations, etc.
 */
export function renderRichText(text: string): React.ReactNode[] {
  const tokens = tokenizeMath(text);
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
