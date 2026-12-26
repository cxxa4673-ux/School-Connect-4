import React from 'react';
import { useApp } from '../../context/AppContext';
import { renderRichText } from '../../utils/mathRenderer';

/**
 * Desk twin of AITools' phone InlineAIChat: the same thread, quota and AI
 * (shared AppContext state), rendered with the desk vocabulary. Used by the
 * segmented "Connect AI Chat" mode on desktop so chat and the study tools
 * are one tap apart on every viewport — exactly like the phone design.
 */
export const DeskInlineAIChat: React.FC = () => {
  const { aiMessages = [], isAILoading, triggerAIQuickPrompt, setIsAIAssistantOpen } = useApp();
  const [draft, setDraft] = React.useState('');
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [aiMessages.length, isAILoading]);
  const send = (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isAILoading || !triggerAIQuickPrompt) return;
    setDraft('');
    triggerAIQuickPrompt(text, { fresh: false, stay: true });
  };
  return (
    <div className="space-y-3" data-testid="desk-inline-ai-chat">
      <section className="card-desk">
        <div ref={box} className="max-h-[52dvh] space-y-2.5 overflow-y-auto" aria-live="polite">
          {aiMessages.slice(-20).map((message) => message.sender === 'user' ? (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-sm text-[#ffffff]">{message.text}</div>
            </div>
          ) : (
            <div key={message.id} className="inset-panel space-y-1.5 p-3 text-sm">
              <div className="text-xs font-semibold text-[var(--brand-ink)]">Connect AI</div>
              <div className="whitespace-pre-line break-words leading-relaxed">{renderRichText(message.text)}</div>
              {message.note && <div className="text-xs text-[var(--muted)]">{message.note}</div>}
            </div>
          ))}
          {isAILoading && <p role="status" className="text-sm text-[var(--muted)]">Connect AI is thinking…</p>}
          {aiMessages.length === 0 && !isAILoading && (
            <p className="text-sm text-[var(--muted)]">Ask any Physics, Chemistry or Maths doubt to start.</p>
          )}
        </div>
      </section>
      <form onSubmit={send} className="flex gap-2">
        <input
          value={draft}
          maxLength={4000}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask any Physics, Chem, Maths doubt..."
          aria-label="Ask Connect AI"
          className="form-control min-w-0 flex-1"
        />
        <button type="submit" className="btn btn-primary" disabled={!draft.trim() || Boolean(isAILoading)}>
          Send
        </button>
      </form>
      <button
        type="button"
        className="btn btn-quiet btn-sm"
        onClick={() => setIsAIAssistantOpen?.(true)}
      >
        Photo, voice and chat history: open full assistant
      </button>
    </div>
  );
};
