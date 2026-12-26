import React from 'react';
import { useApp } from '../../context/AppContext';
import { renderRichText } from '../../utils/mathRenderer';
import { Button } from '../ui/Button';

/**
 * Desk twin of AITools' phone InlineAIChat: the same thread, quota and AI
 * (shared AppContext state). Used by the segmented "Connect AI Chat" mode
 * on desktop so chat and the study tools are one tap apart on every
 * viewport — exactly like the phone design.
 *
 * Styling is deliberately self-contained Tailwind, NOT the gb-portal
 * template classes (.card-desk / .inset-panel / .form-control): those only
 * exist inside .gb-portal, but this component also renders on the student
 * and shared-secondary desktops where that wrapper is absent — there the
 * template classes silently did nothing and the chat came up unstyled.
 * The slate classes below are also the ones SharedSecondaryPage.css
 * re-themes per role (bg-slate-900/60|70, text-white), so inside the
 * institution/parent/teacher shared pages the chat follows their light
 * card tokens instead of staying dark — matching the surrounding page.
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
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div ref={box} className="max-h-[52dvh] space-y-2.5 overflow-y-auto" aria-live="polite">
          {aiMessages.slice(-20).map((message) => message.sender === 'user' ? (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-sm text-[#ffffff]">{message.text}</div>
            </div>
          ) : (
            <div key={message.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 space-y-1.5 p-3 text-sm text-white">
              <div className="text-xs font-semibold text-white">Connect AI</div>
              <div className="whitespace-pre-line break-words leading-relaxed">{renderRichText(message.text)}</div>
              {message.note && <div className="text-xs text-slate-400">{message.note}</div>}
            </div>
          ))}
          {isAILoading && <p role="status" className="text-sm text-slate-400">Connect AI is thinking…</p>}
          {aiMessages.length === 0 && !isAILoading && (
            <p className="text-sm text-slate-400">Ask any Physics, Chemistry or Maths doubt to start.</p>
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
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
        />
        <Button type="submit" variant="primary" disabled={!draft.trim() || Boolean(isAILoading)}>
          Send
        </Button>
      </form>
      <Button type="button" variant="ghost" size="sm" onClick={() => setIsAIAssistantOpen?.(true)}>
        Photo, voice and chat history: open full assistant
      </Button>
    </div>
  );
};
