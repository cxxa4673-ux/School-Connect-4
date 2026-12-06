import { Button } from '../ui/Button';
import React from 'react';
import { ArrowLeft, MessageCircle, Play, RotateCcw, Sparkles } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { formatAppDateTime } from '../../lib/appDate';

/**
 * Test Scorecard — the supplied phone design (student/mobile/TestScorecard.tsx).
 *
 * Design: a score hero card — green percentile/rank chip, "216 / 300" big, an
 * 84% ring — then a purple "Connect AI Post-Test Diagnostic" callout, then the
 * per-question review.
 *
 * Every number here is the same `TestAttempt` field the desktop prints (score,
 * maxScore, percentile, accuracy, attempted/correct/wrong). The AI card uses the
 * SAME diagnostic prompt the desktop's insights section builds, and review
 * filters/solutions are the desktop's state, passed straight through.
 */

export interface ScorecardSummary {
  title: string;
  exam: string;
  completedAt: string;
  score: number;
  maxScore: number;
  percentile: number | null;
  accuracy: number;
  attempted: number;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  isSample: boolean;
}

interface TestScorecardMobileProps {
  summary: ScorecardSummary;
  summaryText: string;
  strongest: string;
  priority: string;
  pacing: string;
  canRetake: boolean;
  onRetake: () => void;
  onShare: () => void;
  onPdf: () => void;
  onBack: () => void;
  onTargetedPractice: (() => void) | null;
  targetedCount: number;
  onDiagnostic: () => void;
  doubtErr: string | null;
  onDismissDoubt: () => void;
  subjectOptions: string[];
  filterSubject: string;
  setFilterSubject: (value: string) => void;
  filterStatus: 'All' | 'Correct' | 'Incorrect' | 'Unattempted';
  setFilterStatus: (value: 'All' | 'Correct' | 'Incorrect' | 'Unattempted') => void;
  review: React.ReactNode;
}

export function TestScorecardMobile({
  summary, summaryText, strongest, priority, pacing, canRetake, onRetake, onShare, onPdf,
  onBack, onTargetedPractice, targetedCount, onDiagnostic, doubtErr, onDismissDoubt,
  subjectOptions, filterSubject, setFilterSubject, filterStatus, setFilterStatus, review,
}: TestScorecardMobileProps) {
  const pct = summary.maxScore > 0 ? Math.round((summary.score / summary.maxScore) * 100) : 0;

  let rankLine = 'Percentile pending';
  if (summary.percentile !== null && summary.percentile !== undefined) {
    rankLine = `${summary.percentile} percentile`;
  }

  return (
    <StudentNavigationPortal title="Test scorecard" active="test-result">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Back" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-smp-ink">Test scorecard &amp; analysis</h1>
              <p className="truncate text-xs text-smp-ink3">{summary.title}</p>
            </div>
          </div>

          {summary.isSample && (
            <p className="smp-note">
              <strong>Sample scorecard walkthrough — not your result.</strong> It is not included in your
              history, percentile, streak or analytics.
            </p>
          )}
          {doubtErr && (
            <div role="alert" className="smp-card smp-card--tight flex items-start justify-between gap-2 text-xs text-smp-red">
              <span>{doubtErr}</span>
              <Button type="button" variant="ghost" className="shrink-0" aria-label="Dismiss" onClick={onDismissDoubt}>
                ×
              </Button>
            </div>
          )}

          <section className="smp-card smp-card--pad" aria-label="Score">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className={`smp-pill ${summary.accuracy >= 60 ? 'smp-pill--emerald' : 'smp-pill--amber'}`}>
                  {rankLine} · {summary.exam}
                </span>
                <p className="mt-1 text-2xl font-extrabold leading-none text-smp-ink">
                  {summary.score} <span className="text-sm font-semibold text-smp-ink4">/ {summary.maxScore}</span>
                </p>
                <p className="mt-1 text-xs text-smp-ink3">
                  {summary.correct}C · {summary.incorrect}W · {summary.attempted}/{summary.totalQuestions} attempted
                </p>
                <p className="mt-0.5 text-xs text-smp-ink4">{formatAppDateTime(summary.completedAt)}</p>
              </div>
              <div
                className="smp-ring grid h-16 w-16 shrink-0 place-items-center"
                style={{ ['--smp-ring-pct' as string]: `${pct}%` }}
                role="img"
                aria-label={`${pct} percent scored`}
              >
                <span className="text-sm font-extrabold text-smp-ink">{pct}%</span>
              </div>
            </div>
          </section>

          <section className="smp-card smp-card--pad border-smp-violet/40" aria-label="AI post-test diagnostic">
            <p className="flex items-center gap-1 text-xs font-bold text-smp-violet">
              <Sparkles size={12} aria-hidden="true" /> Connect AI post-test diagnostic
            </p>
            <p className="mt-1 text-xs leading-relaxed text-smp-ink2">{summaryText}</p>
            <ul className="mt-1.5 space-y-1 text-xs text-smp-ink2">
              <li><span className="font-bold text-smp-emerald">Strongest:</span> {strongest}</li>
              <li><span className="font-bold text-smp-red">Review first:</span> {priority}</li>
              <li><span className="font-bold text-smp-brand">Pacing:</span> {pacing}</li>
            </ul>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button type="button" variant="primary" className="smp-btn smp-btn--primary" onClick={onDiagnostic}>
                <Sparkles size={12} aria-hidden="true" /> Deep diagnosis
              </Button>
              {onTargetedPractice && (
                <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onTargetedPractice}>
                  <Play size={12} aria-hidden="true" /> Targeted practice ({targetedCount})
                </Button>
              )}
            </div>
          </section>

          <div className="flex flex-wrap gap-1.5">
            {canRetake && (
              <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onRetake}>
                <RotateCcw size={12} aria-hidden="true" /> Retake
              </Button>
            )}
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onShare}>
              <MessageCircle size={12} aria-hidden="true" /> Share
            </Button>
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onPdf}>
              PDF
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-smp-ink3">
              Subject
              <select
                aria-label="Filter by subject"
                className="smp-select min-w-0 flex-1"
                value={filterSubject}
                onChange={(event) => setFilterSubject(event.target.value)}
              >
                {['All', ...subjectOptions].map((name) => <option key={name} value={name}>{name === 'All' ? 'All subjects' : name}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-smp-ink3">
              Status
              <select
                aria-label="Filter by status"
                className="smp-select min-w-0 flex-1"
                value={filterStatus}
                onChange={(event) => setFilterStatus(event.target.value as 'All' | 'Correct' | 'Incorrect' | 'Unattempted')}
              >
                <option value="All">All</option>
                <option value="Correct">Correct</option>
                <option value="Incorrect">Wrong</option>
                <option value="Unattempted">Skipped</option>
              </select>
            </label>
          </div>

          <section aria-label="Question review">{review}</section>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default TestScorecardMobile;
