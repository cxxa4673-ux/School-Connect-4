import React from 'react';
import { AIStudyTools } from './AIStudyToolsDesk';
import { isDevPanelEnabled } from '../../lib/devPanel';

// AI Tools — the study tools surface (desk/grid shell).
//
// The "More AI tools" section (Text-to-Speech, Image Generator, Translator) was
// removed from the product for EVERY role (owner decision, 2026-10-23). This is
// the desk twin of `AITools.tsx`; both render the study tools and nothing else,
// so the two shells cannot drift apart again.
export const AITools: React.FC = () => (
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

    <div className="gb-legacy">
      <AIStudyTools />
    </div>
  </div>
);
