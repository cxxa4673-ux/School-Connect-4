import React from 'react';
import { AIStudyTools } from './AIStudyToolsDesk';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { DeskInlineAIChat } from './DeskInlineAIChat';
import { STUDY_TOOL_IDS } from '../../lib/studyTools';

// AI Tools — the study tools surface (desk/grid shell).
//
// The "More AI tools" section (Text-to-Speech, Image Generator, Translator) was
// removed from the product for EVERY role (owner decision, 2026-10-23). This is
// the desk twin of `AITools.tsx`: both open on the study tools behind the same
// segmented Connect AI Chat / Study Tools control, on the same shared thread,
// so the two shells cannot drift apart again.
export const AITools: React.FC = () => {
  // Same segmented control as the phone shell (AITools.tsx): the desk opens
  // on the study tools, chat is one click away on the identical thread.
  const [mode, setMode] = React.useState<'chat' | 'tools'>('tools');
  return (
  <div className="space-y-6 max-w-7xl mx-auto pb-10">
    <div className="page-head">
      <div className="page-head-text">
        <span className="eyebrow">AI Tools</span>
        <h1>Study tools that do the boring part</h1>
        <p className="lede">
          {isDevPanelEnabled()
            ? 'Study tools — free.ai API se (key server par, .env me).'
            : 'Study tools that do the boring part — sab ek jagah.'}
        </p>
      </div>
    </div>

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

    {mode === 'chat' ? (
      <DeskInlineAIChat />
    ) : (
      <div className="gb-legacy">
        <AIStudyTools />
      </div>
    )}
  </div>
  );
};
