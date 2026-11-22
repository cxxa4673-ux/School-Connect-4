/**
 * The text half of the AI-answer pipeline: normalise the LaTeX a model wrote,
 * delete the "printed twice" echo, and split the reply into typed blocks.
 *
 * Why this exists as a module of its own: the renderer used to walk the reply
 * LINE BY LINE, which broke in exactly the two ways students reported —
 *
 *   • a multi-line display block (`\[` … `\]`, `$$` … `$$`) was sliced across
 *     lines, so the delimiters never matched and the student read raw TeX with
 *     `\boxed{-6}` still inside it;
 *   • the structure a modern assistant writes (`### (b)`, `| a | b |`, `---`,
 *     `**Answer: 64**`) had no handler at all, so a well-formatted answer arrived
 *     as a wall of text with `**` and `|` showing.
 *
 * Both are structural, not cosmetic, so the fix lives here — pure, no React, no
 * KaTeX, no CSS import — and `richBlocks.tsx` only paints what this returns.
 * Every rule in this file is unit-tested without a DOM.
 */

import { tokenizeMath } from './mathTokenizer';

// ---------------------------------------------------------------------------
// 1. Delimiters
// ---------------------------------------------------------------------------

/**
 * Providers trained on different corpora return different math delimiters.
 * KaTeX's own `renderToString` accepts both, but the TOKENIZER only looks for
 * `$` — so `\\( \\)` / `\\[ \\]` from a model arrives as literal backslash
 * noise in the chat bubble (exactly what a student reads as "the bot shows me
 * code"). Normalising to `$` before tokenising means whichever delimiter the
 * model chose, the student sees rendered maths.
 */
/**
 * Spans the model already wrote as math (inline or display). Atom-wrapping must
 * never fire inside these — a `\sum` inside `$\sum_{i}$` re-wrapping would nest
 * dollars, so the wrapper splits on them and leaves the math untouched.
 */
const MATH_SPAN_RE = /\$\$[\s\S]*?\$\$|\$[^\n$]*?\$/g;

/**
 * One bare TeX atom: a command plus any immediately following arguments or
 * sub/superscripts. One level of brace nesting is supported so
 * `\frac{1}{\sqrt{LC}}` survives as ONE math span instead of stranding KaTeX an
 * unterminated `\frac{1}`. Atoms wrap individually (not the whole sentence)
 * because KaTeX renders each on its own: "use $\omega_0$ always" is readable,
 * "$use omega_0 always$" would render the prose as italic gibberish.
 */
const TEX_ATOM_RE =
  /\\[a-zA-Z]+(?:\s*\{(?:[^{}\n]|\{[^{}\n]*\})*\}|\s*_\{(?:[^{}\n]|\{[^{}\n]*\})*\}|\s*_[A-Za-z0-9]|\s*\^\{(?:[^{}\n]|\{[^{}\n]*\})*\}|\s*\^[A-Za-z0-9])*/g;

/**
 * Wrap every bare TeX atom that sits OUTSIDE an existing $…$ span in its own
 * dollar pair.
 *
 * Models regularly write `\omega_0 = 1/\sqrt{LC}` inline in prose despite the
 * prompt asking for dollars; the tokenizer then finds no `$`, KaTeX never runs,
 * and the student reads backslash-soup — or worse, a markdown `*` pass eats the
 * text on both sides. One atom per span renders "ω₀ = 1/√LC" cleanly.
 */
export function wrapBareTexAtoms(text: string): string {
  const src = String(text || '');
  if (!src.includes('\\')) return src;
  let out = '';
  let last = 0;
  for (const match of src.matchAll(MATH_SPAN_RE)) {
    const idx = match.index ?? 0;
    out += src.slice(last, idx).replace(TEX_ATOM_RE, (atom) => `$${atom.trim()}$`);
    out += match[0];
    last = idx + match[0].length;
  }
  out += src.slice(last).replace(TEX_ATOM_RE, (atom) => `$${atom.trim()}$`);
  return out;
}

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
  const delimitersFixed =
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
      );
  // Last pass: atoms with no delimiters at all get their own dollar pair. Runs
  // after the delimiter passes so it only sees text, never a half-rewritten
  // match from above.
  return wrapBareTexAtoms(delimitersFixed);
}

// ---------------------------------------------------------------------------
// 2. The "printed twice" echo
// ---------------------------------------------------------------------------

/**
 * Fold an expression to the letters/digits/punctuation that survive a trip
 * through plain text, so `y = f(x)` and `$y=f(x)$` compare equal.
 * `\frac{a}{b}` is rewritten to `a/b` (not `ab`) because a model that echoes
 * maths in plain text writes it the same way a reader would.
 */
export function foldMathForCompare(input: string): string {
  return String(input || '')
    .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$1/$2')
    .replace(/\\(?:cdot|times|div|ast)\b/g, '*')
    .replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)')
    .replace(/\\(?:left|right)\s*/g, '')
    .replace(/\\[a-zA-Z]+\s*/g, '')
    .replace(/[{}$]/g, '')
    .replace(/[\u2212\u2013\u2014]/g, '-')
    .replace(/[\u00b7\u22c5\u00d7]/g, '*')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, '')
    .toLowerCase();
}

/** Characters that may follow an echo and still mean "that copy was redundant". */
function isEchoBoundary(ch: string | undefined): boolean {
  return ch === undefined || /[\s.,;:!?)\]}]/.test(ch);
}

/**
 * Where a plain-text copy of `foldedMath` ends inside `text`, or null when there
 * is no copy. `prefix` is the whitespace the copy was preceded by, so removing the
 * copy cannot glue two words together.
 *
 * This is the fingerprint of the reply the student pasted back at us:
 * `Let \( y=f(x) \)y=f(x).` — the model (some Gemini/Qwen free tiers do this)
 * emits the LaTeX AND a plain-text rendering of the same expression, because it
 * cannot know whether the reader can display maths. With KaTeX in the bubble the
 * second copy is pure noise, and worse, it looks like a typo.
 *
 * Deliberately conservative — deleting text a model wrote is only safe when the
 * two strings are unambiguously the same expression:
 *   • the copy sits immediately after the maths (at most one space or newline, so
 *     a repeat in a separate sentence is left alone);
 *   • the folded maths must be at least 3 characters, so `$x$ x-axis` is safe;
 *   • the copy must end at a boundary (space, newline, `.` `,` `)` …), so
 *     `$x$xyz` is not read as an echo of `$x$`.
 */
function echoCut(text: string, foldedMath: string): { cut: number; prefix: string } | null {
  let folded = '';
  let i = 0;
  let start = 0;
  let seenContent = false;
  const limit = Math.min(text.length, foldedMath.length * 3 + 16);

  while (i < limit) {
    const ch = text[i];
    const piece = foldMathForCompare(ch);
    if (piece) {
      if (!seenContent) {
        seenContent = true;
        start = i;
      }
      folded += piece;
      if (folded.length > foldedMath.length) return null;
      if (folded === foldedMath) {
        return isEchoBoundary(text[i + 1]) ? { cut: i + 1, prefix: text.slice(0, start) } : null;
      }
    } else if (ch === ' ' || ch === '\t' || ch === '\n') {
      // Whitespace inside the copy is fine (`-2 y`), but leading whitespace of
      // more than one character means this is a new block, not a glued echo.
      if (!seenContent && i >= 1) return null;
    } else {
      // Real punctuation inside a candidate copy: not the same expression.
      return null;
    }
    i += 1;
  }
  return null;
}

/**
 * Remove plain-text copies that sit immediately after their LaTeX original.
 * Tokenising first (instead of regexing) means the currency guard and the
 * display/inline split are shared with the renderer, so this can never disagree
 * with what the student actually sees.
 */
export function dedupeMathEchoes(text: string): string {
  const src = String(text || '');
  if (!src.includes('$')) return src;
  const tokens = tokenizeMath(src);
  let out = '';
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const previous = tokens[i - 1];
    if (token.type === 'text' && previous && previous.type !== 'text') {
      const folded = foldMathForCompare(previous.value);
      if (folded.length >= 3) {
        const echo = echoCut(token.value, folded);
        if (echo) {
          const rest = token.value.slice(echo.cut);
          // `prefix` is the whitespace the copy sat behind. Re-adding it after a
          // remainder that already starts with whitespace would double the space
          // ("value  again"), and dropping it when the remainder starts with a word
          // would glue two words together ("valueagain").
          out += /^\s/.test(rest) ? rest : echo.prefix + rest;
          continue;
        }
      }
    }
    out += rewrapToken(token);
  }
  return out;
}

/**
 * Rebuild a token exactly as it was written. The tokenizer hands back the INSIDE
 * of a math span, so re-emitting `token.value` verbatim deleted the `$` (and with
 * them every rendered equation in the reply).
 */
function rewrapToken(token: { type: 'text' | 'inline' | 'display'; value: string }): string {
  if (token.type === 'display') return `$$${token.value}$$`;
  if (token.type === 'inline') return `$${token.value}$`;
  return token.value;
}

// ---------------------------------------------------------------------------
// 3. Flattening for one-line previews
// ---------------------------------------------------------------------------

/**
 * Single-line, math-free rendering of an AI reply.
 *
 * A truncated preview cannot run KaTeX — the delimiters survive truncation more
 * often than the maths does, so `$f(x + f(x)) = 4f` used to show up in the widget
 * exactly as typed. This flattens to readable text instead: delimiters, markup and
 * TeX commands are dropped, and a command that carries meaning (`\frac{a}{b}` →
 * `a/b`, `\sqrt{x}` → `sqrt(x)`, `\boxed{64}` → `64`) is rewritten rather than
 * deleted.
 */
export function plainMath(text: string): string {
  return normalizeMathDelimiters(String(text || ''))
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$+?/g, '')
    // `\boxed{…}` is a highlight, not a symbol: without this rule the preview of
    // a finished answer read "boxed64".
    .replace(/\\boxed\s*\{([^{}]*)\}/g, '$1')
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

// ---------------------------------------------------------------------------
// 4. Reply → blocks
// ---------------------------------------------------------------------------

export type AiBlock =
  /** `#`–`######` heading, one per sub-part or section. */
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'rule' }
  | { type: 'quote'; text: string }
  /** Display maths, already de-delimited — `tex` goes straight to KaTeX. */
  | { type: 'math'; tex: string }
  /** The result of a step or the final answer: gets the highlighted card. */
  | { type: 'answer'; text: string };

const HEADING_RE = /^(#{1,6})\s*(.+?)\s*#*$/;
const RULE_RE = /^ {0,3}([-*_])(?:\s*\1){2,}$/;
const BULLET_RE = /^[-*+\u2022]\s+(.*)$/;
const ORDERED_RE = /^\d{1,2}[.)]\s+(.*)$/;
const QUOTE_RE = /^>\s?(.*)$/;
const FENCE_RE = /^```\s*([\w+-]*)\s*$/;
/**
 * A committed result. `answerCheck.extractClaimedAnswer()` reads the same shape
 * server-side, so the card the student sees and the value the app verifies can
 * never drift apart — and note the label is required, so a sentence that merely
 * contains the word "answer" is not promoted to a result.
 */
const ANSWER_LINE_RE = /^(?:\*\*|__)?\s*(?:final\s+answer|answer|ans|result)\s*(?:\*\*|__)?\s*[:：=]\s*(.+?)\s*$/i;
/** The same label mid-paragraph, so a result written after prose still gets its card. */
const ANSWER_TAIL_RE = /(?:^|[.!?]\s+)((?:\*\*|__)?\s*(?:final\s+answer|answer|ans|result)\s*(?:\*\*|__)?\s*[:：=]\s*[\s\S]+)$/i;
const BOXED_RE = /\\boxed\s*\{/;
/** Four-space indented fences, as some providers still emit them. */
const INDENTED_CODE_RE = /^(?: {4}|\t)\S/;

const isTableSeparator = (line: string): boolean =>
  line.includes('|') && /^[\s|:-]+$/.test(line) && line.includes('-');

const splitTableRow = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

/** A single line that is entirely one display-math span (`$$…$$`). */
function singleLineDisplayMath(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('$$') || !trimmed.endsWith('$$') || trimmed.length < 5) return null;
  const tex = trimmed.slice(2, -2).trim();
  return tex || null;
}

/**
 * Prepare a raw model reply for block parsing.
 *
 * Order matters: delimiters first (so the echo scan and the block splitter both
 * look at `$`-form maths), then the echo pass, then whitespace tidy-up that
 * removes the ragged blank runs a stripped echo leaves behind.
 */
export function prepareAiMarkdown(text: string): string {
  const normalized = normalizeMathDelimiters(String(text || ''));
  const deduped = dedupeMathEchoes(normalized);
  return deduped
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Turn a prepared reply into blocks the renderer can paint.
 *
 * Everything here is driven by what the models in the chain actually emit:
 * `### (a)` from the math-solve prompt, `**Answer: 64**` per part, `| x | f(x) |`
 * tables when comparing cases, `---` between worked parts, fenced code for
 * pseudocode, and multi-line `$$ … $$` for a derivation.
 */
export function parseAiBlocks(text: string): AiBlock[] {
  const source = prepareAiMarkdown(text);
  if (!source) return [];

  const lines = source.split('\n');
  const blocks: AiBlock[] = [];
  let i = 0;

  const flushParagraph = (paragraph: string[]) => {
    if (!paragraph.length) return;
    blocks.push(...paragraphToBlocks(paragraph.join(' ').trim()));
    paragraph.length = 0;
  };

  let paragraph: string[] = [];

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // ---- blank: end of a block ------------------------------------------
    if (!trimmed) {
      flushParagraph(paragraph);
      i += 1;
      continue;
    }

    // ---- fenced code -----------------------------------------------------
    const fence = trimmed.match(FENCE_RE);
    if (fence) {
      flushParagraph(paragraph);
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1; // closing fence (or end of message)
      blocks.push({ type: 'code', lang: (fence[1] || '').trim(), code: code.join('\n') });
      continue;
    }

    // ---- inline "Answer: …" line ----------------------------------------
    const answerLine = trimmed.replace(/^[-*+\u2022]\s+/, '').match(ANSWER_LINE_RE);
    if (answerLine && answerLine[1]) {
      flushParagraph(paragraph);
      blocks.push({ type: 'answer', text: stripEmphasis(answerLine[1]) });
      i += 1;
      continue;
    }

    // ---- display maths ---------------------------------------------------
    const single = singleLineDisplayMath(line);
    if (single) {
      flushParagraph(paragraph);
      blocks.push(produceMath(single));
      i += 1;
      continue;
    }
    if (trimmed.startsWith('$$') || trimmed.startsWith('\\[')) {
      flushParagraph(paragraph);
      const opensWithDollars = trimmed.startsWith('$$');
      const opener = opensWithDollars ? '$$' : '\\[';
      const closer = opensWithDollars ? '$$' : '\\]';
      let body = opensWithDollars ? trimmed.slice(2) : trimmed.replace(/^\\\[\s*/, '');
      const collected: string[] = [];
      let closed = false;
      const closeOnFirstLine = body.includes(closer);
      if (closeOnFirstLine) {
        body = body.slice(0, body.indexOf(closer));
      }
      collected.push(body);
      i += 1;
      if (!closeOnFirstLine) {
        while (i < lines.length) {
          const next = lines[i];
          if (next.includes(closer)) {
            collected.push(next.slice(0, next.indexOf(closer)));
            closed = true;
            i += 1;
            break;
          }
          collected.push(next);
          i += 1;
        }
      } else {
        closed = true;
      }
      const tex = collected.join('\n').trim();
      // An unclosed opener is not maths — it is a typo. Keeping the raw text
      // beats swallowing the rest of the answer into a KaTeX error.
      if (tex && (closed || opensWithDollars)) blocks.push(produceMath(tex));
      else if (tex) blocks.push({ type: 'paragraph', text: `${opener}${tex}` });
      continue;
    }

    // ---- horizontal rule --------------------------------------------------
    if (RULE_RE.test(trimmed)) {
      flushParagraph(paragraph);
      blocks.push({ type: 'rule' });
      i += 1;
      continue;
    }

    // ---- heading ----------------------------------------------------------
    const heading = trimmed.match(HEADING_RE);
    if (heading && heading[2]) {
      flushParagraph(paragraph);
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
      i += 1;
      continue;
    }

    // ---- table ------------------------------------------------------------
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushParagraph(paragraph);
      const head = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', head, rows });
      continue;
    }

    // ---- blockquote -------------------------------------------------------
    const quote = trimmed.match(QUOTE_RE);
    if (quote) {
      flushParagraph(paragraph);
      const body: string[] = [quote[1]];
      i += 1;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        body.push(lines[i].trim().replace(QUOTE_RE, '$1'));
        i += 1;
      }
      blocks.push({ type: 'quote', text: body.join(' ').trim() });
      continue;
    }

    // ---- lists ------------------------------------------------------------
    const bullet = trimmed.match(BULLET_RE);
    const ordered = trimmed.match(ORDERED_RE);
    if (bullet || ordered) {
      flushParagraph(paragraph);
      const isOrdered = Boolean(ordered);
      const items: string[] = [isOrdered ? ordered![1] : bullet![1]];
      i += 1;
      while (i < lines.length) {
        const nextTrimmed = lines[i].trim();
        if (!nextTrimmed) {
          // A list interrupted by a blank line then continued (common in model
          // output) stays ONE list; a blank line followed by prose ends it.
          const after = lines[i + 1]?.trim() || '';
          const continues = isOrdered ? ORDERED_RE.test(after) : BULLET_RE.test(after);
          if (!continues) break;
          i += 1;
          continue;
        }
        const nextOrdered = nextTrimmed.match(ORDERED_RE);
        const nextBullet = nextTrimmed.match(BULLET_RE);
        if (isOrdered && nextOrdered) items.push(nextOrdered[1]);
        else if (!isOrdered && nextBullet) items.push(nextBullet[1]);
        else if (!isOrdered && nextOrdered) items.push(nextOrdered[1]);
        else break;
        i += 1;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }

    // ---- indented code ----------------------------------------------------
    if (INDENTED_CODE_RE.test(line) && !paragraph.length) {
      const code: string[] = [];
      while (i < lines.length && (INDENTED_CODE_RE.test(lines[i]) || !lines[i].trim())) {
        code.push(lines[i].replace(/^(?: {4}|\t)/, ''));
        i += 1;
      }
      while (code.length && !code[code.length - 1].trim()) code.pop();
      blocks.push({ type: 'code', lang: '', code: code.join('\n') });
      continue;
    }

    // ---- ordinary text ----------------------------------------------------
    paragraph.push(trimmed);
    i += 1;
  }

  flushParagraph(paragraph);
  return mergeAnswerCards(blocks);
}

/**
 * `**Answer: 64**` / `**Answer:** 64` / `__Answer: 64__` all mean the same thing:
 * the value is `64`, never `64**`. Emphasis markers around the label or the value
 * are markup, not content — leaving them in is what made a highlighted answer
 * card read `Answer: 64**`.
 */
function stripEmphasis(value: string): string {
  return String(value || '')
    .replace(/^[*_]{1,2}\s*/, '')
    .replace(/\s*[*_]{1,2}$/, '')
    .trim();
}

/** `$$…$$` that contains `\boxed{…}` is an answer, not just an equation. */
function produceMath(tex: string): AiBlock {
  return BOXED_RE.test(tex) && tex.length <= 300 ? { type: 'answer', text: `$$${tex}$$` } : { type: 'math', tex };
}

/**
 * Promote the part of a paragraph that carries the result into the answer card.
 *
 * Two shapes reach here, both common in real replies:
 *   • the paragraph IS the result — a short `\boxed{64}` line, or
 *     `**Answer: 64**` on its own line;
 *   • the result is the TAIL of a paragraph that also explains it
 *     ("Substituting $x=2$ gives $4$. **Answer: 4**"), which is split so the
 *     card holds only the result.
 *
 * Only for short results (≤ 220 chars): in a long derivation a boxed line is
 * usually one step of the working, and painting the whole paragraph would make
 * every step look like the conclusion.
 */
function paragraphToBlocks(text: string): AiBlock[] {
  if (!text) return [];
  const tail = text.match(ANSWER_TAIL_RE);
  if (tail && tail.index !== undefined && tail[1] && tail[1].length <= 220) {
    // Index of the label itself, not of the sentence boundary the regex also
    // matched — otherwise the full stop at the end of the prose above is eaten.
    const head = text.slice(0, tail.index + tail[0].length - tail[1].length).trim();
    const card: AiBlock = { type: 'answer', text: tail[1].trim() };
    return head ? [{ type: 'paragraph', text: head }, card] : [card];
  }
  const withoutMath = text.replace(/\$[^$]*\$/g, '');
  const boxed = BOXED_RE.test(text);
  const labelled = /^(?:\*\*|__)?\s*(?:final\s+answer|answer|ans|result)\s*(?:\*\*|__)?\s*[:：=]/i.test(
    withoutMath.trim()
  );
  if ((boxed || labelled) && text.length <= 220) return [{ type: 'answer', text }];
  return [{ type: 'paragraph', text }];
}

/**
 * Two adjacent answer blocks are one result, not two.
 *
 * A model that writes the boxed equation and then `**Answer: -6**` has made ONE
 * commitment in two notations, and two highlight cards in a row is how a
 * "highlighted answer" stops meaning anything. When the two texts say the same
 * thing (folded comparison, so `\boxed{-6}` and `-6` match), the fuller one is
 * kept; when they genuinely differ, the card holds both lines so nothing is
 * silently dropped.
 */
function mergeAnswerCards(blocks: AiBlock[]): AiBlock[] {
  const out: AiBlock[] = [];
  for (const block of blocks) {
    const previous = out[out.length - 1];
    if (block.type === 'answer' && previous?.type === 'answer') {
      const first = foldMathForCompare(previous.text);
      const second = foldMathForCompare(block.text);
      if (first === second || first.includes(second)) continue;
      if (second.includes(first)) {
        out[out.length - 1] = block;
        continue;
      }
      out[out.length - 1] = { type: 'answer', text: `${previous.text}\n${block.text}` };
      continue;
    }
    out.push(block);
  }
  return out;
}

export default parseAiBlocks;
