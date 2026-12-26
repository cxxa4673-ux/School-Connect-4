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
import { MobileButton, MobileIconButton } from '../mobile/MobileLayout';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { Button } from '../ui/Button';

const fmt = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const ResumeTestBanner: React.FC = () => {
  const { resumablePaper, resumePaper, discardResumablePaper, currentView, currentUser } = useApp();
  const isPhone = useIsMobileViewport();
  if (!resumablePaper) return null;
  if (currentView === 'cbt-engine' || currentView === 'cbt-live' || currentView === 'test-result') return null;
  if (currentUser.role === 'parent') return null;
  const { test, secondsRemaining } = resumablePaper;
  if (isPhone) {
    return (
      <div role="status" data-mobile-chrome="" className="mx-3.5 mt-3 flex items-center justify-between gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 sc-text-11 font-bold text-amber-700 dark:text-amber-400"><PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />Resume In-Progress Test</p>
          <p className="mt-0.5 truncate sc-text-11 font-semibold text-slate-900 dark:text-slate-100">{test.title}</p>
          <p className="sc-text-10 text-slate-600 dark:text-slate-400">{Array.isArray(test.questions) ? test.questions.length : test.questionCount || 0} questions{typeof secondsRemaining === 'number' ? ` · ${fmt(secondsRemaining)} left` : ''}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <MobileButton tone="student" variant="ghost" onClick={resumePaper} className="!rounded-lg !border-transparent !bg-amber-400 !px-2.5 !py-1.5 sc-text-11 !text-[#0f172a]">Resume</MobileButton>
          <MobileIconButton tone="student" ariaLabel="Discard saved test" onClick={discardResumablePaper} className="!h-7 !w-7 !rounded-lg"><X size={14} /></MobileIconButton>
        </div>
      </div>
    );
  }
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
