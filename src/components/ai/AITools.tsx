import React from 'react';
import { Sparkles } from 'lucide-react';
import { AIStudyTools } from './AIStudyTools';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MOBILE_TONES } from '../mobile/MobileLayout';
import { useApp } from '../../context/AppContext';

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
export const AITools: React.FC = () => {
  const { currentUser } = useApp();
  const parent = currentUser?.role === 'parent';
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  return (
  <>{isMobileViewport && <MobileShell tone={tone}>
    <header className="space-y-1">
      <h1 className="flex items-center gap-2 text-lg font-bold"><Sparkles size={18} className="text-purple-400" aria-hidden="true" /> AI Tools</h1>
      <p className={`text-xs ${MOBILE_TONES[tone].muted}`}>
        {parent ? 'Create learning materials to support your child’s study.' : isDevPanelEnabled()
          ? 'Study tools — free.ai API se (key server par, .env me).'
          : 'Study tools that do the boring part — sab ek jagah.'}
      </p>
    </header>
    <AIStudyTools />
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

    {!isMobileViewport && <AIStudyTools />}
  </div>
  </DesktopShell>
  </>);
};
