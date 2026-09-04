import React from 'react';
import { renderRichText } from './mathRenderer';

/**
 * `CleanMessageContent` renders the AI assistant's replies cleanly inside the
 * WhatsApp-style chat bubbles. It handles:
 *   - markdown-lite (bold, italic, inline code)
 *   - LaTeX math (inline `$...$` and display `$$...$$`) via KaTeX
 *   - numbered / bulleted lists and paragraph breaks
 */

export const CleanMessageContent: React.FC<{ text: string }> = ({ text }) => {
  const source = text || '';
  const lines = source.split('\n');

  return (
    <div className="space-y-1">
      {lines.map((line, idx) => {
        const trimmed = line.trim();

        if (trimmed === '') {
          return <div key={idx} className="h-1.5" />;
        }

        const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
        if (numbered) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500 font-mono">{numbered[1]}.</span>
              <span className="min-w-0">{renderRichText(numbered[2])}</span>
            </div>
          );
        }

        const bullet = trimmed.match(/^[-•*]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500">•</span>
              <span className="min-w-0">{renderRichText(bullet[1])}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-wrap break-words">
            {renderRichText(line)}
          </p>
        );
      })}
    </div>
  );
};

export default CleanMessageContent;
