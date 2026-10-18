import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { PrepSyncNotice } from './PrepUI';
import { computeReadiness, READINESS_PERIODS } from '../../lib/readiness';
import {
  AnalyticsCard,
  PeriodSelect,
  Pill,
  StatTile,
  TileGroup,
} from '../analytics/AnalyticsUI';
import { BarChart3, ArrowRight, AlertTriangle, CircleCheck as CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { seesPYQ } from '../../lib/trackRules';

/**
 * Exam readiness — Study Analytics ka hissa, alag page nahi.
 *
 * Pehle ye ek alag blue `Panel` tha jo Study Analytics ke upar chipka hota tha,
 * aur uske neeche indigo hero + slate tiles shuru hote the — do design, do page
 * jaisa lagta tha. Ab wahi data Study Analytics ke apne tiles/cards me baithta
 * hai (`AnalyticsUI`), aur page wahi ek hero + ek tile grid dikhata hai.
 *
 * Do hisse:
 *   • `ReadinessTiles`   — chaar numbers (coverage, accuracy, tests, speed)
 *   • `ReadinessDetails` — kamzor chapters + "aage kya karo" CTA
 * Dono ko Study Analytics khud compose karta hai; akela use karna ho to
 * `ReadinessOverview` neeche wala wrapper hai (state khud rakhta hai).
 *
 * Honesty: sirf actual activity. Koi predicted percentile/rank nahi.
 */

export const useReadiness = (days: number) => {
  const { currentExam, currentUser, questions, testAttempts } = useApp();
  const { events } = usePreparation();
  const readiness = useMemo(
    () =>
      computeReadiness({
        questions,
        events,
        attempts: testAttempts,
        exam: currentExam,
        userId: currentUser.id,
        days,
      }),
    [questions, events, testAttempts, currentExam, currentUser.id, days],
  );
  // Track check, not in `computeReadiness` (that module is pure): the weakest
  // chapter is reviewed in the PYQ bank for a prep-track student, and a
  // school-only student has no PYQ view at all — so the same button used to
  // redirect them to their dashboard with a "screen stayed locked" notice. Send
  // them to their own class/board scope instead.
  const pyqAllowed = seesPYQ(currentUser);
  return useMemo(
    () =>
      !pyqAllowed && readiness.nextAction.view === 'pyq'
        ? { ...readiness, nextAction: { ...readiness.nextAction, view: 'syllabus' as const } }
        : readiness,
    [readiness, pyqAllowed],
  );
};

const metric = (value: number | null, suffix = '%') => (value === null ? '—' : `${value}${suffix}`);

/** Chaar readiness numbers — page ke baaki tiles ke saath ek hi design. */
export const ReadinessTiles: React.FC<{
  days: number;
  onDaysChange?: (days: number) => void;
  showPeriod?: boolean;
  columns?: string;
  showHeading?: boolean;
}> = ({ days, onDaysChange, showPeriod = false, columns = 'grid-cols-2 md:grid-cols-4', showHeading = true }) => {
  const r = useReadiness(days);

  const tiles = (
    <>
      <StatTile
        label="PYQ coverage"
        value={r.bankSize ? `${r.coveragePct}%` : '—'}
        icon={BarChart3}
        tone="text-[var(--phys)]"
        hint={r.bankSize ? `of ${r.bankSize} questions in your bank` : 'no question bank yet'}
      />
      <StatTile
        label="Latest-answer accuracy"
        value={metric(r.accuracyPct)}
        icon={CheckCircle2}
        tone="text-[var(--brand-ink)]"
        hint="most recent verdict per question"
      />
      <StatTile
        label="Submitted tests"
        value={r.submittedTests}
        icon={AlertTriangle}
        tone="text-[var(--warn-ink)]"
        hint={r.periodLabel.toLowerCase()}
      />
      <StatTile
        label="Test time / attempted Q"
        value={r.secondsPerQuestion === null ? '—' : `${r.secondsPerQuestion}s`}
        icon={ArrowRight}
        tone="text-[var(--brand-ink)]"
        hint="unanswered time included"
      />
    </>
  );

  if (!showHeading) return <div className={`grid gap-3 ${columns}`}>{tiles}</div>;

  return (
    <TileGroup
      id="readiness-tiles"
      icon={BarChart3}
      title="Exam readiness"
      tone="text-[var(--phys)]"
      hint={`${r.periodLabel} · actual activity only — not a predicted percentile or rank`}
      columns={columns}
      right={
        showPeriod && onDaysChange ? (
          <PeriodSelect value={days} onChange={onDaysChange} options={READINESS_PERIODS} />
        ) : undefined
      }
    >
      {tiles}
    </TileGroup>
  );
};

/** Kamzor chapters + next action — wahi `card` design jo baaki analytics me hai. */
export const ReadinessDetails: React.FC<{ days: number; className?: string }> = ({ days, className = '' }) => {
  const { setCurrentView } = useApp();
  const r = useReadiness(days);

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <AnalyticsCard>
        <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--warn-ink)]" aria-hidden="true" />
          Chapters to review first
        </h3>
        {r.chapters.length ? (
          <ul className="mt-3 divide-y divide-[var(--line-soft)]">
            {r.chapters.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-[var(--ink)] truncate" title={c.name}>
                  {c.name}
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-bold ${
                      (c.accuracy ?? 100) < 60 ? 'text-[var(--danger)]' : 'text-[var(--brand-ink)]'
                    }`}
                  >
                    {c.accuracy ?? '—'}%
                  </span>
                  <Pill tone="slate">{c.attempted} Q</Pill>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--muted)] mt-3">
            Complete some practice to reveal chapter-level insights.
          </p>
        )}
      </AnalyticsCard>

      <AnalyticsCard className="border-[var(--line-2)] bg-[var(--brand-soft)]">
        <h3 className="text-sm font-bold text-[var(--ink)]">Your next action</h3>
        <p className="text-sm my-3 text-[var(--ink-2)]">{r.nextAction.text}</p>
        <Button variant="ghost"
          onClick={() => setCurrentView(r.nextAction.view)}
          className="btn btn-primary"
        >
          {r.nextAction.label}
        </Button>
      </AnalyticsCard>
      </div>
      {/* Honesty footnote — dono jagah (page par bhi, akela use par bhi) same. */}
      <p className="text-xs text-[var(--muted)]">
        Coverage refers only to your available question bank. Test time includes time on unanswered
        questions. Small samples are not proof of mastery.
      </p>
    </div>
  );
};

/**
 * Akela use karne ke liye section — storage notice + dono hisse (apna period
 * state). Study Analytics iske tukde seedha compose karta hai (`ReadinessTiles`
 * + `ReadinessDetails`) taaki tiles ek hi grid me rahein; koi bhi naya page
 * jise sirf readiness chahiye, yeh use kare.
 */
export function ReadinessOverview() {
  const { currentExam } = useApp();
  const [days, setDays] = useState<number>(30);

  return (
    <div className="space-y-4" id="readiness-overview">
      <PrepSyncNotice />
      <ReadinessTiles days={days} onDaysChange={setDays} showPeriod />
      <ReadinessDetails days={days} />
      <p className="text-xs text-[var(--muted)]">{currentExam} · readiness sirf isi exam ke attempts/events se.</p>
    </div>
  );
}
