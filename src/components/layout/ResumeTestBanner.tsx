/**
 * ResumeTestBanner — "You were in the middle of a paper."
 *
 * The CBT engine keeps answers + clock in localStorage per test id, and the
 * paper itself (questions, never answers) is kept in IndexedDB while a test is
 * open. After a refresh, a closed tab or a crash the student is offered the
 * paper back — one tap, no second download — instead of landing on the
 * dashboard with a lost attempt.
 */
import React from 'react';
import { PlayCircle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';

const fmt = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const ResumeTestBanner: React.FC = () => {
  const { resumablePaper, resumePaper, discardResumablePaper, currentView, currentUser } = useApp();
  if (!resumablePaper) return null;
  if (currentView === 'cbt-engine' || currentView === 'cbt-live' || currentView === 'test-result') return null;
  if (currentUser.role === 'parent') return null;
  const { test, secondsRemaining } = resumablePaper;
  return (
    <div
      role="status"
      className="mx-3 mt-2 flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-950/50 px-3 py-2 text-sm text-blue-100"
    >
      <PlayCircle className="w-4 h-4 shrink-0 text-blue-300" aria-hidden="true" />
      <p className="flex-1 min-w-0">
        <span className="font-semibold text-white">Resume your test?</span>{' '}
        <span className="text-blue-200/90 truncate">
          “{test.title}” · {Array.isArray(test.questions) ? test.questions.length : test.questionCount || 0} Qs
          {typeof secondsRemaining === 'number' ? ` · ${fmt(secondsRemaining)} left` : ''}
        </span>
      </p>
      <div className="flex items-center gap-1.5">
        <Button variant="primary" size="sm" onClick={resumePaper}>
          Resume
        </Button>
        <Button variant="ghost" size="sm" onClick={discardResumablePaper} aria-label="Discard saved test">
          <X className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
};
