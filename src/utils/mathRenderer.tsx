import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { tokenizeMath, dropStrayEmphasisMarkers } from './mathTokenizer';
import { normalizeMathDelimiters, plainMath } from './aiText';
import { normalizeTexCharacters } from './mathTex';

// The text-side rules (delimiter normalisation, the plain-text echo pass and the
// one-line flattening used by previews) live in `aiText.ts` — pure and unit-tested
// without a DOM. Re-exported here because this module is where callers have always
// imported them from.
export { normalizeMathDelimiters, plainMath };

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

/**
 * Render a single LaTeX expression with KaTeX (never throws).
 *
 * `normalizeTexCharacters` runs first: pasted text carries typographic spaces
 * (U+2009 THIN SPACE and friends) that KaTeX has no glyph metrics for, and each
 * one logs `No character metrics for ' ' in style 'Main-Regular'` — a console
 * full of warnings for what the student typed perfectly reasonably.
 */
export function renderTex(tex: string, displayMode: boolean, key: string | number): React.ReactNode {
  try {
    const html = katex.renderToString(normalizeTexCharacters(tex), {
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

/**
 * markdown-lite inline renderer for plain-text segments.
 *
 * `tone` picks the palette: `auto` follows the app's light/dark theme (the chat
 * bubble), `dark` is for the always-dark AI Tools panels. Bold used to be
 * hard-coded `text-slate-100`, which is why `**Answer: 64**` was invisible in
 * light mode — on a white bubble the strongest emphasis in the answer rendered
 * as near-white text. Emphasis now inherits the bubble's colour unless the tone
 * says otherwise.
 */
export type InlineTone = 'auto' | 'dark';

const INLINE_CLASSES: Record<InlineTone, { strong: string; em: string; code: string }> = {
  auto: {
    strong: 'font-bold text-slate-900 dark:text-white',
    em: 'italic',
    code: 'font-mono text-[0.9em] bg-slate-200/80 text-slate-800 dark:bg-slate-800/70 dark:text-emerald-300 px-1 py-0.5 rounded',
  },
  dark: {
    strong: 'font-bold text-white',
    em: 'italic',
    code: 'font-mono text-[0.9em] bg-slate-950/70 text-emerald-300 px-1 py-0.5 rounded',
  },
};

/**
 * Question figures can come from the bank's trusted ExamGOAL CDN or from this
 * app's own version-controlled `public/question-assets/` directory. Keep this
 * deliberately narrow: arbitrary image hosts can track students or hotlink
 * unexpected content, and the `/blob/` GitHub page is HTML rather than an image.
 *
 * The two extra hosts are not arbitrary: six figures in the shipped NEET PYQ
 * bank live on the ASI/neetprep asset bucket and on Google's image CDN, and the
 * bank cannot be re-hosted without downloading them. Before this, the renderer
 * refused those URLs and printed the raw `![fig](https://…)` markdown into the
 * question — so students saw a URL instead of the figure, and one question whose
 * four OPTIONS are images was unanswerable. Re-hosting into
 * `public/question-assets/` remains the end state; until then these two hosts
 * are allowed, and `scripts/check-question-assets.mjs` checks the same list.
 */
const IMAGE_HOST_ALLOWLIST =
  /(^|\.)(cdn\.examgoal\.net|d1rhszi3q7ul2h\.cloudfront\.net|blogger\.googleusercontent\.com)$/i;
const LOCAL_QUESTION_ASSET_ROOT = '/question-assets/';
const LOCAL_QUESTION_ASSET_ORIGIN = 'https://school-connect-assets.invalid';

function allowedLocalQuestionAssetSrc(url: string): string | null {
  // Only same-origin root-relative paths from the public question asset folder
  // are accepted. In particular, reject protocol-relative URLs (`//host/...`)
  // and all other local app paths.
  if (!url.startsWith('/') || url.startsWith('//') || url.includes('\\')) return null;

  try {
    const parsed = new URL(url, LOCAL_QUESTION_ASSET_ORIGIN);
    if (parsed.origin !== LOCAL_QUESTION_ASSET_ORIGIN || !parsed.pathname.startsWith(LOCAL_QUESTION_ASSET_ROOT)) {
      return null;
    }

    const segments = parsed.pathname.slice(LOCAL_QUESTION_ASSET_ROOT.length).split('/');
    if (!segments.length || segments.some((segment) => {
      if (!segment) return true;
      try {
        const decoded = decodeURIComponent(segment);
        return decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\') || decoded.includes('\0');
      } catch {
        return true;
      }
    })) {
      return null;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

function allowedImageSrc(url: string): string | null {
  const localSrc = allowedLocalQuestionAssetSrc(url);
  if (localSrc) return localSrc;

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    return IMAGE_HOST_ALLOWLIST.test(parsed.hostname) ? parsed.href : null;
  } catch {
    return null;
  }
}

export function renderMarkdownInline(
  text: string,
  keyPrefix: string,
  tone: InlineTone = 'auto'
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // The bank build writes some figures as `[Figure: label — url]`; same rules as markdown images.
  const source = text.replace(/\[Figure:\s*([^\]]*?)\s*—\s*(https?:\/\/[^\s\])]+)\]/g, '![$1]($2)');
  const parts = source.split(/(!\[[^\]]*\]\([^)\s]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  const classes = INLINE_CLASSES[tone] || INLINE_CLASSES.auto;

  parts.forEach((part, i) => {
    if (part === undefined || part === '') return;
    const key = `${keyPrefix}-${i}`;
    const image = part.startsWith('![') ? part.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/) : null;
    if (image) {
      const src = allowedImageSrc(image[2]);
      if (!src) {
        /**
         * A figure from a host we refuse used to fall through to
         * `nodes.push(part)` — i.e. the literal text
         * `![fig](https://…)` was rendered inside the question, options
         * included. Say what happened instead of leaking a URL into the paper.
         */
        nodes.push(
          <span
            key={key}
            role="note"
            data-figure-blocked=""
            className="my-2 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-500/60 bg-slate-500/10 px-2 py-1 align-middle text-xs text-slate-400"
          >
            <span aria-hidden="true">🖼️</span>
            {image[1] ? `Figure “${image[1]}” unavailable` : 'Figure unavailable'}
          </span>
        );
        return;
      }
      nodes.push(
        // White backing on purpose: the figures are PNGs with dark strokes on
        // a transparent background — invisible on the app's dark cards.
        <img
          key={key}
          src={src}
          alt={image[1] || 'Question figure'}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="my-2 inline-block max-w-full rounded-lg bg-white p-1.5 align-middle"
          style={{ maxHeight: '22rem' }}
        />
      );
      return;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(
        <strong key={key} className={classes.strong}>
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(
        <code key={key} className={classes.code}>
          {part.slice(1, -1)}
        </code>
      );
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(
        <em key={key} className={classes.em}>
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
export function renderRichText(text: string, tone: InlineTone = 'auto'): React.ReactNode[] {
  const tokens = dropStrayEmphasisMarkers(tokenizeMath(normalizeMathDelimiters(text)));
  return tokens.map((token, idx) => {
    if (token.type === 'display') return renderTex(token.value, true, `math-d-${idx}`);
    if (token.type === 'inline') return renderTex(token.value, false, `math-i-${idx}`);
    return <React.Fragment key={`text-${idx}`}>{renderMarkdownInline(token.value, `t${idx}`, tone)}</React.Fragment>;
  });
}

/** Convenience component: <RichText text="..." /> */
export const RichText: React.FC<{ text: string }> = ({ text }) => (
  <>{renderRichText(text || '')}</>
);

export default RichText;
