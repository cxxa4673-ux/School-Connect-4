import React from 'react';
import { Sparkles } from 'lucide-react';
import { AIStudyTools } from './AIStudyTools';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MOBILE_TONES, MobileShell, DesktopShell, MobileButton, MobileCard, MobileInput, MobileSegmented } from '../mobile/MobileLayout';
import { renderRichText } from '../../utils/mathRenderer';
import { useApp } from '../../context/AppContext';
import { STUDY_TOOL_IDS } from '../../lib/studyTools';
import { DeskInlineAIChat } from './DeskInlineAIChat';

// AI Tools — the study tools surface.
//
// The page used to end with a "More AI tools" section holding three single-shot
// utilities: Text-to-Speech, Image Generator and Translator. The owner had them
// removed from the product for EVERY role (2026-10-23), so the study tools are
// the only thing this page offers now: no section, no cards, and no
// freeaiImage()/freeaiTranslate() wrappers or /api/freeai/image|translate
// proxies behind them.
//
// Reading a generated study result aloud is still available INSIDE the study
// tools (`freeaiTts` on an answer) — that is a control on a result, not a
// standalone tool, and it is covered by its own tests.
/** The phone design's inline chat: the same thread, quota and AI as the full assistant. */
const InlineAIChat: React.FC<{ tone: ReturnType<typeof roleToMobileTone> }> = ({ tone }) => {
  const { aiMessages = [], isAILoading, triggerAIQuickPrompt, setIsAIAssistantOpen } = useApp();
  const t = MOBILE_TONES[tone];
  const [draft, setDraft] = React.useState('');
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [aiMessages.length, isAILoading]);
  const send = (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isAILoading) return;
    setDraft('');
    triggerAIQuickPrompt(text, { fresh: false, stay: true });
  };
  return (
    <>
      <MobileCard tone={tone} className="!p-3">
        <div ref={box} className="max-h-[52dvh] space-y-2.5 overflow-y-auto [scrollbar-width:none]" aria-live="polite">
          {aiMessages.slice(-20).map((message) => message.sender === 'user' ? (
            <div key={message.id} className="flex justify-end"><div className="max-w-[85%] whitespace-pre-line break-words rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-xs text-[#ffffff]">{message.text}</div></div>
          ) : (
            <div key={message.id} className={`space-y-1.5 !rounded-2xl !rounded-bl-sm p-3 text-xs ${t.cardSoft}`}>
              <div className={`sc-text-10 font-semibold ${t.accent}`}>Connect AI</div>
              <div className="whitespace-pre-line break-words leading-relaxed">{renderRichText(message.text)}</div>
              {message.note && <div className={`sc-text-11 ${t.muted}`}>{message.note}</div>}
            </div>
          ))}
          {isAILoading && <p role="status" className={`text-xs ${t.muted}`}>Connect AI is thinking…</p>}
        </div>
      </MobileCard>
      <form onSubmit={send} className="flex gap-2">
        <MobileInput tone={tone} value={draft} maxLength={4000} onChange={(event) => setDraft(event.target.value)} placeholder="Ask any Physics, Chem, Maths doubt..." aria-label="Ask Connect AI" className="min-w-0 flex-1 !py-2.5" />
        <MobileButton tone={tone} type="submit" disabled={!draft.trim() || Boolean(isAILoading)} className="!px-3.5 !text-xs">Send</MobileButton>
      </form>
      <MobileButton tone={tone} variant="plain" full onClick={() => setIsAIAssistantOpen(true)} className="!py-1">Photo, voice and chat history: open full assistant</MobileButton>
    </>
  );
};

export const AITools: React.FC = () => {
  const { currentUser } = useApp();
  const parent = currentUser?.role === 'parent';
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  // Every role opens on the Connect AI chat, with the study tools one tap away
  // (the design's segmented control, shared by student, teacher, parent and
  // campus).
  // Phones open on chat (the design's segmented control); the desk opens on
  // the study tools it showed before, with chat one click away — the same
  // control on both viewports instead of two different AI pages.
  const [mode, setMode] = React.useState<'chat' | 'tools'>(() => (isMobileViewport ? 'chat' : 'tools'));
  return (
  <>{isMobileViewport && <MobileShell tone={tone}>
    <MobileSegmented tone={tone} items={[{ id: 'chat', label: 'Connect AI Chat', active: mode === 'chat' }, { id: 'tools', label: `${STUDY_TOOL_IDS.length} Study Tools`, active: mode === 'tools' }]} onSelect={(id) => setMode(id as typeof mode)} />
    {mode === 'chat' ? <InlineAIChat tone={tone} /> : <AIStudyTools />}
  </MobileShell>}
  <DesktopShell className="w-full">
  <div className="space-y-6 max-w-7xl mx-auto pb-10">
    <div className="ai-tools-header">
      <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
        <Sparkles className="text-purple-400" aria-hidden="true" /> AI Tools
      </h1>
      <p className="text-sm text-slate-400 mt-1">
        {parent ? 'Create learning materials to support your child’s study.' : isDevPanelEnabled()
          ? 'Study tools — free.ai API se (key server par, .env me).'
          : 'Study tools that do the boring part — sab ek jagah.'}
      </p>
    </div>

    {!isMobileViewport && (
      <>
        <div className="flex flex-wrap gap-2" role="group" aria-label="AI mode">
          <button
            type="button"
            className={`btn ${mode === 'chat' ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={mode === 'chat'}
            onClick={() => setMode('chat')}
          >
            Connect AI Chat
          </button>
          <button
            type="button"
            className={`btn ${mode === 'tools' ? 'btn-primary' : 'btn-outline'}`}
            aria-pressed={mode === 'tools'}
            onClick={() => setMode('tools')}
          >
            {STUDY_TOOL_IDS.length} Study Tools
          </button>
        </div>
        {mode === 'chat' ? <DeskInlineAIChat /> : <AIStudyTools />}
      </>
    )}
  </div>
  </DesktopShell>
  </>);
};
