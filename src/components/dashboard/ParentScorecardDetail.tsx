import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileBar, MobileCard, MobileButton, MobileMiniStat, MobileRing, MOBILE_TONES } from '../mobile/MobileLayout';
import React from 'react';
import { Award, Download, MessageCircle, Target, Timer, TrendingUp } from 'lucide-react';
import { formatAppDate } from '../../lib/appDate';
import type { TestAttempt } from '../../types';
import { Button } from '../ui/Button';
import './ParentScorecardDetail.css';

type Props = { attempt: TestAttempt; onPdf: () => void; onShare: () => void; onDashboard: () => void };
const valid = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const nonnegative = (n: unknown): n is number => valid(n) && n >= 0;

const BAR_TONE = ['bg-emerald-500', 'bg-rose-500', 'bg-slate-400/40'];
const TEXT_TONE = ['text-emerald-700 dark:text-emerald-400', 'text-rose-700 dark:text-rose-400', ''];

function duration(seconds: number): string {
  const rounded = Math.floor(seconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  return [hours ? `${hours}h` : '', minutes ? `${minutes}m` : '', !hours && !minutes ? `${secs}s` : ''].filter(Boolean).join(' ');
}

export function ParentScorecardDetail({ attempt, onPdf, onShare, onDashboard }: Props) {
  const { correctAnswers, incorrectAnswers, unattempted, totalQuestions } = attempt;
  const values = [correctAnswers, incorrectAnswers, unattempted];
  // Never draw a plausible-looking chart from incomplete or inconsistent rows.
  const hasBreakdown = values.every(n => nonnegative(n) && Number.isInteger(n)) && nonnegative(totalQuestions) && totalQuestions > 0 && values.reduce((a, b) => a + b, 0) === totalQuestions;
  const labels = ['Correct', 'Incorrect', 'Unattempted'];
  const circumference = 2 * Math.PI * 44;
  let preceding = 0;
  const subjects = Object.entries(attempt.subjectScores || {});
  const isMobileViewport = useIsMobileViewport();
  const t = MOBILE_TONES.parent;
  const scorePercent = valid(attempt.score) && valid(attempt.maxScore) && attempt.maxScore > 0 ? Math.max(0, attempt.score / attempt.maxScore * 100) : null;
  const metrics = [
    { label: 'Total Score', value: valid(attempt.score) && valid(attempt.maxScore) ? `${attempt.score} / ${attempt.maxScore}` : 'Not available', icon: Award, tone: 'orange' },
    { label: 'Percentile', value: valid(attempt.percentile) ? `${attempt.percentile} %ile` : 'Not available', icon: TrendingUp, tone: 'green' },
    { label: 'Accuracy', value: valid(attempt.accuracy) && attempt.attemptedQuestions > 0 ? `${attempt.accuracy}%` : 'Not measured yet', icon: Target, tone: 'blue' },
    { label: 'Time Taken', value: nonnegative(attempt.timeSpentSeconds) ? duration(attempt.timeSpentSeconds) : 'Not available', icon: Timer, tone: 'purple' },
  ];
  return (<>
    {isMobileViewport && (
      <MobileShell tone="parent">
        <MobileCard className="space-y-3">
          <div className="flex items-center gap-3">
            <MobileRing percent={scorePercent} size={64} label={scorePercent === null ? 'Score not available' : `Score ${Math.round(scorePercent)}%`} />
            <div className="min-w-0">
              <h1 className="text-sm font-bold">{attempt.testTitle || 'Test'}</h1>
              <p className={`sc-text-11 ${t.muted}`}>{attempt.userName || 'Student'} · {formatAppDate(attempt.completedAt)}</p>
              <p className="mt-0.5 text-xs font-semibold">{metrics[0].value}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {metrics.slice(1).map(({ label, value }) => <MobileMiniStat key={label} label={label} value={value === 'Not available' || value === 'Not measured yet' ? '—' : value} />)}
          </div>
          <div className="flex gap-1.5">
            <MobileButton className="flex-1" onClick={onPdf}>Download PDF</MobileButton>
            <MobileButton variant="ghost" onClick={onShare}>Share</MobileButton>
            <MobileButton variant="ghost" onClick={onDashboard}>Dashboard</MobileButton>
          </div>
        </MobileCard>
        <MobileCard className="space-y-3 text-xs">
          <h2 className="text-sm font-bold">Subject-wise Breakdown</h2>
          {subjects.map(([name, score]) => {
            const pct = valid(score.score) && valid(score.total) && score.total > 0 ? score.score / score.total * 100 : null;
            const accuracy = nonnegative(score.attempted) && score.attempted > 0 && nonnegative(score.correct) && score.correct <= score.attempted ? `${Math.round(score.correct / score.attempted * 100)}% accuracy` : 'Accuracy unavailable';
            return <div key={name} className="space-y-1.5"><div className="flex justify-between gap-2"><strong>{name}</strong><span className={t.muted}>{valid(score.score) && valid(score.total) ? `${score.score} / ${score.total}` : 'Score unavailable'} · {accuracy}</span></div>{pct !== null && <MobileBar percent={pct} color="currentColor" className={t.accent} />}</div>;
          })}
          {!subjects.length && <p className={t.muted}>No subject breakdown was recorded for this attempt.</p>}
        </MobileCard>
        <MobileCard className="space-y-2.5 text-xs">
          <h2 className="text-sm font-bold">Question Accuracy Breakdown</h2>
          {hasBreakdown ? (
            <div className="flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">{values.map((value, i) => <span key={labels[i]} className={BAR_TONE[i]} style={{ width: `${value / totalQuestions * 100}%` }} />)}</div>
          ) : <p className={t.muted}>Question breakdown is unavailable or incomplete for this attempt.</p>}
          <div className="grid grid-cols-3 gap-1.5">{values.map((value, i) => <MobileMiniStat key={labels[i]} label={labels[i]} value={nonnegative(value) ? value : '—'} valueClass={TEXT_TONE[i]} />)}</div>
          {hasBreakdown && <p className={`sc-text-10 ${t.muted}`}>{totalQuestions} questions in total</p>}
        </MobileCard>
      </MobileShell>
    )}
    <DesktopShell className="h-full">
  <div className="parent-scorecard-detail" data-testid="parent-scorecard-detail">
    <header className="pd-heading">
      <div><h1>{attempt.testTitle || 'Test'} — Scorecard</h1><p>Attempted by {attempt.userName || 'Student'} on {formatAppDate(attempt.completedAt)}{nonnegative(attempt.timeSpentSeconds) ? ` · ${duration(attempt.timeSpentSeconds)} taken` : ''}</p></div>
      <div className="pd-actions"><Button variant="secondary" onClick={onPdf}><Download size={16}/> Download Scorecard PDF</Button><Button variant="success" onClick={onShare}><MessageCircle size={16}/> Share</Button><Button variant="ghost" onClick={onDashboard}>Back to Dashboard</Button></div>
    </header>
    <section className="pd-metrics" aria-label="Scorecard metrics">{metrics.map(({ label, value, icon: Icon, tone }) => <article className={`pd-metric pd-${tone}`} key={label}><span className="pd-metric-icon"><Icon size={20}/></span><div><h2>{label}</h2><strong>{value}</strong></div></article>)}</section>
    <p className="pd-attempted">Attempted: {nonnegative(attempt.attemptedQuestions) ? attempt.attemptedQuestions : '—'} / {nonnegative(totalQuestions) ? totalQuestions : '—'}</p>
    <div className="pd-breakdowns">
      <section className="pd-card"><h2>Subject-wise Breakdown</h2>{subjects.length ? <div className="pd-subjects">{subjects.map(([name, score], index) => {
        const accuracy = nonnegative(score.attempted) && score.attempted > 0 && nonnegative(score.correct) && score.correct <= score.attempted ? Math.round(score.correct / score.attempted * 100) : null;
        const hasScore = valid(score.score) && valid(score.total);
        const pct = hasScore && score.total > 0 ? Math.max(0, Math.min(100, score.score / score.total * 100)) : null;
        return <article className="pd-subject" key={name}><div><strong>{name}</strong><span>{hasScore ? `${score.score} / ${score.total}` : 'Score unavailable'} · {accuracy === null ? 'Accuracy unavailable' : `${accuracy}% accuracy`}</span></div>{pct !== null && <div className="pd-track" role="progressbar" aria-label={`${name} score as a percentage of maximum`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><span className={`pd-bar pd-bar-${index % 3}`} style={{ width: `${pct}%` }}/></div>}</article>;
      })}</div> : <p className="pd-empty">No subject breakdown was recorded for this attempt.</p>}</section>
      <section className="pd-card"><h2>Question Accuracy Breakdown</h2>{hasBreakdown ? <><div className="pd-chart"><svg viewBox="0 0 120 120" aria-hidden="true">{values.map((value, index) => { const offset = preceding; preceding += value / totalQuestions * circumference; return <circle key={labels[index]} cx="60" cy="60" r="44" fill="none" strokeWidth="20" stroke={['#a5dfb2','#c7a8e8','#9dc3eb'][index]} strokeDasharray={`${value / totalQuestions * circumference} ${circumference}`} strokeDashoffset={-offset}/>; })}</svg><div><strong>{totalQuestions}</strong><span>Questions</span></div></div><ul className="pd-legend">{values.map((value, i) => <li key={labels[i]}><span className={`pd-dot pd-dot-${i}`}/>{value} {labels[i]}</li>)}</ul></> : <><p className="pd-empty">Question breakdown is unavailable or incomplete for this attempt.</p><ul className="pd-legend pd-legend-fallback">{values.map((value, i) => <li key={labels[i]}><span className={`pd-dot pd-dot-${i}`}/>{nonnegative(value) ? value : '—'} {labels[i]}</li>)}</ul></>}</section>
    </div>
  </div>
    </DesktopShell>
  </>);
}
