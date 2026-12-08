import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, BarChart3, Clock3, Download, FileText, Target, TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { useReadiness } from '../preparation/ReadinessOverview';
import { StudyAnalyticsView } from './StudyAnalyticsView';
import { consumeAnalyticsOpen } from '../../lib/studyHandoff';
import { ownAttempts } from '../../lib/preparation';
import { dayKey } from '../../lib/studyKit';
import { formatAppDate } from '../../lib/appDate';
import type { TestAttempt } from '../../types';

/**
 * Analytics & Readiness — the supplied phone design
 * (student/mobile/StudyAnalytics.tsx).
 *
 * The mockup's four KPI cards, the trend chart, the subject bars and the
 * "peak study hour" grid are all derived from data this page already computes:
 *
 *   Overall accuracy       → mean of the student's own recorded test accuracies
 *   Avg speed / Q          → time spent ÷ attempted questions on timed tests
 *   Strongest / weakest    → subject accuracy across all recorded tests
 *   Projected readiness    → the same `useReadiness(30)` gauge as the desktop
 *   30-day trend           → the same accuracy series, with the period filter
 *   Study-hour heat map    → recorded study sessions by weekday × start hour
 *
 * "Export PDF" calls the exact `exportPdf()` implementation the desktop header
 * uses (it is passed down from the parent), so the file is identical.
 */

const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n)}%`);
const accuracy = (a: TestAttempt) =>
  typeof a.accuracy === 'number' && Number.isFinite(a.accuracy) && a.accuracy >= 0 && a.accuracy <= 100 && a.attemptedQuestions > 0
    ? a.accuracy
    : null;
const timeLabel = (seconds: number | null) =>
  seconds === null ? '—' : `${Math.floor(Math.round(seconds) / 60)}m ${Math.round(seconds) % 60}s`;
const periods = [7, 30, 90];
const SUBJECT_BAR = ['var(--smp-brand)', 'var(--smp-emerald)', 'var(--smp-violet)', '#14b8a6'];

export function StudentAnalyticsMobile({
  onExport,
  exportError,
}: {
  onExport: () => void | Promise<void>;
  exportError: string;
}) {
  const { currentUser, testAttempts, currentExam, setCurrentView } = useApp();
  const { allSessions } = useStudy();
  const [handoff] = useState(() => consumeAnalyticsOpen(false));
  const [details, setDetails] = useState(Boolean(handoff));
  const [trendDays, setTrendDays] = useState(30);
  const [studyDays, setStudyDays] = useState(30);
  const readiness = useReadiness(30);

  const attempts = useMemo(
    () => ownAttempts(testAttempts, currentUser.id)
      .filter((a) => Number.isFinite(Date.parse(a.completedAt)))
      .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)),
    [testAttempts, currentUser.id],
  );

  const summary = useMemo(() => {
    const scored = attempts.map(accuracy).filter((x): x is number => x !== null);
    const timed = attempts.filter((a) => Number.isFinite(a.timeSpentSeconds) && a.timeSpentSeconds > 0 && Number.isFinite(a.attemptedQuestions) && a.attemptedQuestions > 0);
    const buckets = new Map<string, { correct: number; attempted: number }>();
    for (const attempt of attempts) {
      for (const [subject, row] of Object.entries(attempt.subjectScores || {})) {
        if (!row || !Number.isFinite(row.attempted) || !Number.isFinite(row.correct) || row.attempted <= 0 || row.correct < 0 || row.correct > row.attempted) continue;
        const bucket = buckets.get(subject) || { correct: 0, attempted: 0 };
        bucket.correct += row.correct;
        bucket.attempted += row.attempted;
        buckets.set(subject, bucket);
      }
    }
    const subjects = [...buckets].map(([name, v]) => ({ name, value: (100 * v.correct) / v.attempted })).sort((a, b) => b.value - a.value);
    return {
      average: scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null,
      seconds: timed.length
        ? timed.reduce((n, a) => n + a.timeSpentSeconds, 0) / timed.reduce((n, a) => n + a.attemptedQuestions, 0)
        : null,
      subjects,
    };
  }, [attempts]);

  const trend = useMemo(
    () => attempts
      .filter((a) => {
        const ms = Date.parse(a.completedAt);
        return ms >= Date.now() - trendDays * 86400000 && ms <= Date.now() && accuracy(a) !== null;
      })
      .reverse(),
    [attempts, trendDays],
  );

  const heat = useMemo(() => {
    const end = dayKey();
    const start = new Date();
    start.setDate(start.getDate() - (studyDays - 1));
    const since = dayKey(start);
    const sampleIds = new Set(testAttempts.filter((a) => a.isSample).map((a) => `ss_${a.id}`));
    const cells = Array.from({ length: 24 }, () => Array<number>(7).fill(0));
    for (const session of allSessions) {
      if (session.userId !== currentUser.id || sampleIds.has(session.id)) continue;
      if (session.day < since || session.day > end) continue;
      if (!Number.isInteger(session.weekday) || session.weekday < 0 || session.weekday > 6) continue;
      if (!Number.isInteger(session.startHour) || session.startHour < 0 || session.startHour > 23) continue;
      if (!Number.isFinite(session.minutes) || session.minutes <= 0) continue;
      cells[session.startHour][(session.weekday + 6) % 7] += session.minutes;
    }
    const peakRow = cells.reduce((best, row, hour) => (row.reduce((a, b) => a + b, 0) > best.total ? { hour, total: row.reduce((a, b) => a + b, 0) } : best), { hour: -1, total: 0 });
    return { cells, max: Math.max(0, ...cells.flat()), peakRow };
  }, [allSessions, currentUser.id, studyDays, testAttempts]);

  const recent = attempts.slice(0, 5);

  if (details) {
    return (
      <StudentNavigationPortal title="Detailed Report" active="analytics">
        <div className="smp-page">
          <Button type="button" variant="ghost" className="smp-btn smp-btn--outline mb-3" onClick={() => setDetails(false)}>
            <ArrowLeft size={15} aria-hidden="true" /> Analytics overview
          </Button>
          <StudyAnalyticsView initialRequest={handoff} />
        </div>
      </StudentNavigationPortal>
    );
  }

  return (
    <StudentNavigationPortal
      title="Study Analytics"
      active="analytics"
      actions={
        <Button type="button" variant="secondary" className="smp-btn smp-btn--soft smp-btn--sm" onClick={() => void onExport()}>
          <Download size={13} aria-hidden="true" /> Export PDF
        </Button>
      }
    >
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <p className="smp-note">{currentExam} · all figures come from your own recorded tests and study sessions.</p>
          {exportError && <p role="alert" className="smp-error">{exportError}</p>}

          {/* Four KPI cards, exactly the mockup's 2×2 grid. */}
          <div className="grid grid-cols-2 gap-3">
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">Overall Accuracy</p>
              <p className="mt-0.5 text-2xl font-extrabold leading-none text-smp-emerald">{summary.average === null ? '—' : `${summary.average.toFixed(1)}%`}</p>
              <p className="mt-1 text-xs font-semibold text-smp-ink3">{attempts.length} test{attempts.length === 1 ? '' : 's'} recorded</p>
            </div>
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">Avg Speed / Q</p>
              <p className="mt-0.5 text-2xl font-extrabold leading-none text-smp-brand">{summary.seconds === null ? '—' : `${Math.round(summary.seconds)} sec`}</p>
              <p className="mt-1 text-xs font-semibold text-smp-brand">Target: &lt; 90 sec</p>
            </div>
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">Strongest Subject</p>
              <p className="mt-0.5 truncate text-xl font-extrabold leading-none text-smp-ink">{summary.subjects[0]?.name || '—'}</p>
              <p className="mt-1 text-xs text-smp-ink3">
                {summary.subjects[0] ? `${pct(summary.subjects[0].value)} test accuracy` : 'No subject data yet'}
              </p>
            </div>
            <div className="smp-card smp-card--tight">
              <p className="text-xs text-smp-ink3">Readiness</p>
              <p className="mt-0.5 text-2xl font-extrabold leading-none text-smp-violet">
                {readiness.bankSize ? pct(readiness.coveragePct) : '—'}
              </p>
              <p className="mt-1 text-xs font-semibold text-smp-violet">Question-bank coverage</p>
            </div>
          </div>

          {/* Trend — same series and period filter as the desktop chart. */}
          <section className="smp-card smp-card--pad" aria-label="Performance trend">
            <div className="smp-card-head">
              <h2>Accuracy Trend</h2>
              <select
                aria-label="Performance trend period"
                className="smp-select !min-h-8 !w-auto !px-2 !py-1 !text-xs"
                value={trendDays}
                onChange={(event) => setTrendDays(Number(event.target.value))}
              >
                {periods.map((d) => <option key={d} value={d}>Last {d} Days</option>)}
              </select>
            </div>
            {trend.length ? (
              <>
                <svg viewBox="0 0 300 80" className="mt-2 w-full" role="img" aria-label="Recorded test accuracy trend">
                  <polyline
                    fill="none"
                    stroke="var(--smp-brand)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={trend.map((a, i) => `${trend.length === 1 ? 150 : 8 + (i * 284) / (trend.length - 1)},${72 - (accuracy(a) || 0) * 0.64}`).join(' ')}
                  />
                  <circle
                    cx={trend.length === 1 ? 150 : 292}
                    cy={72 - (accuracy(trend[trend.length - 1]) || 0) * 0.64}
                    r="4.5"
                    fill="var(--smp-brand)"
                  />
                </svg>
                <div className="flex justify-between text-xs text-smp-ink4">
                  <span>{formatAppDate(trend[0].completedAt)}</span>
                  <span>{trend.length} test{trend.length === 1 ? '' : 's'}</span>
                </div>
              </>
            ) : (
              <p className="mt-2 smp-empty">No recorded test accuracy in this period.</p>
            )}
          </section>

          {/* Subject mastery — the mockup's labelled progress bars. */}
          <section className="smp-card smp-card--pad" aria-label="Subject mastery">
            <h2 className="smp-section-title">Subject Mastery &amp; Focus</h2>
            {summary.subjects.length ? (
              <div className="mt-2.5 space-y-2.5">
                {summary.subjects.map((subject, index) => (
                  <div key={subject.name}>
                    <div className="flex justify-between gap-2 text-xs font-bold text-smp-ink">
                      <span className="truncate">{subject.name}</span>
                      <span style={{ color: SUBJECT_BAR[index % SUBJECT_BAR.length] }}>{pct(subject.value)}</span>
                    </div>
                    <span className="smp-track smp-track--lg mt-1">
                      <i style={{ width: `${subject.value}%`, background: SUBJECT_BAR[index % SUBJECT_BAR.length] }} />
                    </span>
                  </div>
                ))}
                {summary.subjects.length > 1 && (
                  <p className="flex items-center gap-1 text-xs text-smp-ink3">
                    <TrendingDown size={12} aria-hidden="true" />
                    Focus next on {summary.subjects[summary.subjects.length - 1].name}.
                    <TrendingUp size={12} aria-hidden="true" />
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 smp-empty">No subject scores recorded yet.</p>
            )}
          </section>

          {/* Peak study hours — real session minutes, weekday × hour. */}
          <section className="smp-card smp-card--pad" aria-label="Peak study hour consistency">
            <div className="smp-card-head">
              <h2>Peak Study Hours</h2>
              <select
                aria-label="Study time period"
                className="smp-select !min-h-8 !w-auto !px-2 !py-1 !text-xs"
                value={studyDays}
                onChange={(event) => setStudyDays(Number(event.target.value))}
              >
                {periods.map((d) => <option key={d} value={d}>Last {d} Days</option>)}
              </select>
            </div>
            {heat.max ? (
              <>
                <p className="mt-1 smp-note">
                  {heat.peakRow.hour >= 0
                    ? `Most focused around ${String(heat.peakRow.hour).padStart(2, '0')}:00 on the sessions you recorded.`
                    : 'Recorded session minutes by weekday and start hour.'}
                </p>
                <div className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-smp-ink4">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
                </div>
                <div className="mt-1 space-y-1">
                  {heat.cells.map((row, hour) => (
                    row.some((m) => m > 0) ? (
                      <div key={hour} className="flex items-center gap-1">
                        <span className="w-8 shrink-0 text-xs text-smp-ink4">{String(hour).padStart(2, '0')}:00</span>
                        <div className="grid flex-1 grid-cols-7 gap-1">
                          {row.map((minutes, day) => (
                            <i
                              key={day}
                              className="smp-heat"
                              data-level={minutes >= heat.max * 0.75 ? 4 : minutes >= heat.max * 0.4 ? 3 : minutes > 0 ? 2 : 1}
                              title={`${minutes} minutes · ${hour}:00`}
                              aria-label={`${minutes} minutes on ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day]} at ${hour}:00`}
                            />
                          ))}
                        </div>
                      </div>
                    ) : null
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 smp-empty">No study sessions recorded in this period.</p>
            )}
          </section>

          {/* Recent tests — tappable rows instead of the desktop table. */}
          <section className="smp-card smp-card--pad" aria-label="Recent tests">
            <div className="smp-card-head">
              <h2>Recent Tests</h2>
              <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={() => setCurrentView('history')}>
                View All Tests
              </Button>
            </div>
            {recent.length ? (
              <div className="mt-1">
                {recent.map((attempt) => (
                  <div key={attempt.id} className="smp-row">
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-smp-brand-tint text-smp-brand" aria-hidden="true">
                      <FileText size={16} />
                    </span>
                    <div className="smp-row__main">
                      <strong>{attempt.testTitle || 'Untitled test'}</strong>
                      <small>{formatAppDate(attempt.completedAt)} · {attempt.score}/{attempt.maxScore} marks</small>
                    </div>
                    <span className="text-xs font-bold text-smp-emerald">{pct(accuracy(attempt))}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 smp-empty">No tests completed yet. Your first result will appear here.</p>
            )}
            <Button
              type="button"
              variant="primary"
              className="smp-btn smp-btn--primary smp-btn--block mt-2"
              onClick={() => setDetails(true)}
            >
              <BarChart3 size={15} aria-hidden="true" /> View Detailed Report
            </Button>
          </section>

          <p className="smp-note flex items-start gap-1.5">
            <Clock3 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            {timeLabel(summary.seconds)} per attempted question on timed tests. Accuracy is the mean of
            your recorded test accuracies.
          </p>
          <p className="smp-note flex items-start gap-1.5">
            <Target size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            Readiness uses the last 30 days of your question-bank coverage and latest-answer accuracy.
          </p>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudentAnalyticsMobile;
