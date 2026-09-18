import React from 'react';
import { AiAnswerBody, type AiBodyTone } from './richBlocks';

/**
 * `CleanMessageContent` renders the AI assistant's replies inside the chat
 * bubbles. It is a thin name over `richBlocks.AiAnswerBody`, which is the single
 * renderer for AI text in this app:
 *
 *   • markdown structure (headings, numbered steps, bullets, tables, quotes,
 *     rules) instead of a wall of text with `###` and `|` visible;
 *   • LaTeX (`$…$`, `$$…$$`, and the `\(…\)` / `\[…\]` some providers emit);
 *   • multi-line display blocks, which the old line-by-line renderer sliced in
 *     half — the reason `\boxed{-6}` used to reach the student as raw TeX;
 *   • the committed result (`**Answer: 64**`, `\boxed{…}`) in a highlighted card,
 *     so the number the student actually needs is not buried mid-paragraph.
 *
 * Kept as its own name because the chat surfaces import it by this path.
 */
export const CleanMessageContent: React.FC<{ text: string; tone?: AiBodyTone }> = ({ text, tone = 'auto' }) => (
  <AiAnswerBody text={text} tone={tone} />
);

export default CleanMessageContent;
