import React, { useMemo } from 'react';
import { parseAiBlocks, type AiBlock } from './aiText';
import { renderRichText, renderTex, type InlineTone } from './mathRenderer';

/**
 * The renderer for AI-written answers.
 *
 * What a student reported about the old one: *"ajib se likha hai, samajh nahi aa
 * raha, koi highlight nahi"* — the answer came back as one undifferentiated wall
 * of text with `**`, `###`, `|` and `\boxed{-6}` visible, because the bubble
 * renderer only knew paragraphs, bullets and single-line `$…$`.
 *
 * `aiText.parseAiBlocks()` decides WHAT the reply contains (headings, steps,
 * tables, display maths, the committed answer); this file decides how it LOOKS.
 * The target is the shape students already read every day in ChatGPT/Gemini:
 *
 *   • a section heading per part, with the app's cyan accent bar;
 *   • numbered steps and bullets, KaTeX for every formula;
 *   • the final answer in a highlighted card instead of buried in prose;
 *   • tables when cases are compared, rules between worked parts.
 *
 * `tone` picks the palette: `auto` follows the app's light/dark theme (chat
 * bubbles), `dark` is for the panels that are dark in both themes (AI Tools).
 */

export type AiBodyTone = InlineTone;

interface ToneClasses {
  body: string;
  heading: string;
  bar: string;
  muted: string;
  answerCard: string;
  answerLabel: string;
  answerText: string;
  rule: string;
  quote: string;
  code: string;
  codeLang: string;
  math: string;
  tableWrap: string;
  tableHead: string;
  tableRow: string;
  listMarker: string;
}

const TONES: Record<AiBodyTone, ToneClasses> = {
  auto: {
    body: 'text-slate-800 dark:text-slate-100',
    heading: 'text-slate-900 dark:text-white',
    bar: 'bg-[#20a3ba]',
    muted: 'text-slate-500 dark:text-slate-400',
    answerCard: 'border-cyan-300 bg-cyan-50/80 dark:border-cyan-500/40 dark:bg-cyan-500/10',
    answerLabel: 'text-cyan-700 dark:text-cyan-300',
    answerText: 'text-slate-900 dark:text-cyan-50',
    rule: 'border-slate-200 dark:border-slate-700',
    quote: 'border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300',
    code: 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-950/70 dark:text-emerald-300 dark:border-slate-700',
    codeLang: 'text-slate-500 dark:text-slate-400',
    math: 'bg-slate-50 dark:bg-slate-950/40',
    tableWrap: 'border-slate-200 dark:border-slate-700',
    tableHead: 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200',
    tableRow: 'border-slate-200 dark:border-slate-700/70',
    listMarker: 'text-cyan-700 dark:text-cyan-400',
  },
  dark: {
    body: 'text-slate-200',
    heading: 'text-white',
    bar: 'bg-[#20a3ba]',
    muted: 'text-slate-400',
    answerCard: 'border-cyan-500/40 bg-cyan-500/10',
    answerLabel: 'text-cyan-300',
    answerText: 'text-cyan-50',
    rule: 'border-slate-700',
    quote: 'border-slate-600 text-slate-300',
    code: 'bg-slate-950/70 text-emerald-300 border-slate-700',
    codeLang: 'text-slate-400',
    math: 'bg-slate-900/60',
    tableWrap: 'border-slate-700',
    tableHead: 'bg-slate-900/80 text-slate-200',
    tableRow: 'border-slate-700/70',
    listMarker: 'text-cyan-400',
  },
};

/** `**Answer: 64**` already says "Answer" — the card must not say it twice. */
const SELF_LABELLED_RE = /^(?:\*\*|__)?\s*(?:final\s+answer|answer|ans|result)\b/i;

const HEADING_SIZE = (level: number): string =>
  level <= 1 ? 'text-[15px] sm:text-base' : level === 2 ? 'text-[13.5px] sm:text-sm' : 'text-[13px] sm:text-[13.5px]';

/**
 * Paint a parsed reply. Pure function of `blocks` so the same output can be
 * snapshot-tested and reused by the docs preview generator.
 */
export function renderAiBlocks(blocks: AiBlock[], tone: AiBodyTone = 'auto'): React.ReactNode[] {
  const t = TONES[tone] || TONES.auto;

  return blocks.map((block, index) => {
    const key = `${block.type}-${index}`;

    switch (block.type) {
      case 'heading':
        return (
          <div key={key} className="flex items-center gap-2 pt-1 first:pt-0" data-ai-block="heading">
            <span className={`h-3.5 w-1 shrink-0 rounded-full ${t.bar}`} aria-hidden="true" />
            <h4 className={`${HEADING_SIZE(block.level)} font-bold tracking-tight ${t.heading}`}>
              {renderRichText(block.text, tone)}
            </h4>
          </div>
        );

      case 'answer':
        return (
          <div
            key={key}
            data-ai-block="answer"
            className={`rounded-xl border px-3 py-2 shadow-sm ${t.answerCard}`}
          >
            {!SELF_LABELLED_RE.test(block.text) && (
              <div className={`mb-1 text-[10px] font-bold uppercase tracking-wider ${t.answerLabel}`}>
                Answer
              </div>
            )}
            <div className={`font-semibold leading-relaxed ${t.answerText}`} data-ai-answer>
              {renderRichText(block.text, tone)}
            </div>
          </div>
        );

      case 'math':
        return (
          <div
            key={key}
            data-ai-block="math"
            className={`overflow-x-auto rounded-lg border border-transparent px-2 py-1.5 ${t.math}`}
          >
            {renderTex(block.tex, true, key)}
          </div>
        );

      case 'list':
        return block.ordered ? (
          <ol key={key} data-ai-block="list" className="ml-1 space-y-1.5">
            {block.items.map((item, n) => (
              <li key={n} className="flex gap-2">
                <span className={`shrink-0 font-semibold tabular-nums ${t.listMarker}`}>{n + 1}.</span>
                <span className="min-w-0 leading-relaxed">{renderRichText(item, tone)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <ul key={key} data-ai-block="list" className="ml-1 space-y-1.5">
            {block.items.map((item, n) => (
              <li key={n} className="flex gap-2">
                <span className={`shrink-0 ${t.listMarker}`} aria-hidden="true">
                  •
                </span>
                <span className="min-w-0 leading-relaxed">{renderRichText(item, tone)}</span>
              </li>
            ))}
          </ul>
        );

      case 'table':
        return (
          <div key={key} data-ai-block="table" className="overflow-x-auto">
            <table className={`w-full border-collapse overflow-hidden rounded-lg border text-[12px] ${t.tableWrap}`}>
              <thead>
                <tr className={t.tableHead}>
                  {block.head.map((cell, n) => (
                    <th key={n} className="px-2.5 py-1.5 text-left font-semibold">
                      {renderRichText(cell, tone)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className={`border-t ${t.tableRow}`}>
                    {row.map((cell, c) => (
                      <td key={c} className="px-2.5 py-1.5 align-top">
                        {renderRichText(cell, tone)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'code':
        return (
          <div key={key} data-ai-block="code" className={`overflow-hidden rounded-lg border ${t.code}`}>
            {block.lang && (
              <div className={`border-b px-3 py-1 text-[10px] font-semibold uppercase tracking-wide ${t.codeLang}`}>
                {block.lang}
              </div>
            )}
            <pre className="overflow-x-auto p-3 font-mono text-[11.5px] leading-relaxed">{block.code}</pre>
          </div>
        );

      case 'rule':
        return <hr key={key} data-ai-block="rule" className={`my-1 border-t ${t.rule}`} />;

      case 'quote':
        return (
          <blockquote
            key={key}
            data-ai-block="quote"
            className={`border-l-2 pl-3 leading-relaxed italic ${t.quote}`}
          >
            {renderRichText(block.text, tone)}
          </blockquote>
        );

      case 'paragraph':
      default:
        return (
          <p key={key} data-ai-block="paragraph" className="leading-relaxed">
            {renderRichText(block.text, tone)}
          </p>
        );
    }
  });
}

/**
 * The body of an AI answer. Drop this in wherever a model's reply is shown — it
 * is the only renderer that handles every shape the provider chain emits.
 */
export const AiAnswerBody: React.FC<{ text: string; tone?: AiBodyTone }> = ({ text, tone = 'auto' }) => {
  const nodes = useMemo(() => renderAiBlocks(parseAiBlocks(text || ''), tone), [text, tone]);
  const t = TONES[tone] || TONES.auto;
  return (
    <div className={`space-y-2.5 text-[13px] leading-relaxed sm:text-sm ${t.body}`} data-ai-answer-body>
      {nodes}
    </div>
  );
};

export default AiAnswerBody;
