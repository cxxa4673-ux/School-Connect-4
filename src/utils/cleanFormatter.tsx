import React from 'react';

/**
 * `CleanMessageContent` renders the AI assistant's replies with a small
 * markdown-lite formatter (bold, italic, inline code, numbered/bulleted
 * lists and paragraph breaks) so long LLM answers read cleanly inside the
 * WhatsApp-style chat bubbles instead of dumping raw `**` markers.
 */

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);

  parts.forEach((part, i) => {
    if (part === undefined || part === '') return;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(
        <strong key={i} className="font-bold text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(
        <code
          key={i}
          className="font-mono text-[0.9em] bg-slate-800/70 text-emerald-300 px-1 py-0.5 rounded"
        >
          {part.slice(1, -1)}
        </code>
      );
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(
        <em key={i} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(part);
    }
  });

  return nodes;
}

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
              <span className="min-w-0">{renderInline(numbered[2])}</span>
            </div>
          );
        }

        const bullet = trimmed.match(/^[-•*]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500">•</span>
              <span className="min-w-0">{renderInline(bullet[1])}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="whitespace-pre-wrap break-words">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
};

export default CleanMessageContent;
