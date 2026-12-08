import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight,
  ClipboardList, Download, FlaskConical, SlidersHorizontal, Trophy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { formatAppDate, formatAppTime } from '../../lib/appDate';
import { canUserAccessView } from '../../lib/viewRoute';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../data/sampleScorecard';
import type { Test, TestAttempt } from '../../types';

/**
 * My Tests History — the supplied phone design
 * (student/mobile/TestsHistory.tsx).
 *
 * The mockup's three rows are exactly the desktop `.th-attempt` articles:
 * title, "date · minutes", and the score chip. The phone keeps the desktop's
 * own filter/sort/search model and opens the same `viewAttemptResult`
 * scorecard, so a row means the same thing on both sizes.
 *
 * The parent branch stays identical in intent: a parent account never lists a
 * child's attempts here (they belong to the child's login) and is pointed at
 * Parent Mirror. The embedded variant (inside another screen) never shows the
 * portal chrome.
 */

type Category = 'All' | 'Mock Tests' | 'Classroom Tests' | 'Practice Tests';
type Sort = 'Latest' | 'Highest Score' | 'Lowest Score';

const categories: Category[] = ['All', 'Mock Tests', 'Classroom Tests', 'Practice Tests'];
const sorts: Sort[] = ['Latest', 'Highest Score', 'Lowest Score'];

const stamp = (a: TestAttempt) => { const n = Date.parse(a.completedAt || ''); return Number.isFinite(n) ? n : 0; };
const scorePercent = (a: TestAttempt) => Number.isFinite(Number(a.score)) && Number(a.maxScore) > 0 ? (100 * Number(a.score)) / Number(a.maxScore) : null;
const accuracyOf = (a: TestAttempt) => typeof a.accuracy === 'number' && Number.isFinite(a.accuracy) ? Math.max(0, Math.min(100, a.accuracy)) : null;

interface StudentTestHistoryMobileProps {
  /** The desktop screen's own derived list — never recomputed differently. */
  own: TestAttempt[];
  papers: Map<string, Test>;
  query: string;
  setQuery: (value: string) => void;
  category: Category;
  setCategory: (value: Category) => void;
  sort: Sort;
  setSort: (value: Sort) => void;
  page: number;
  setPage: (value: number) => void;
  filtered: TestAttempt[];
}

export function StudentTestHistoryMobile({
  own, papers, query, setQuery, category, setCategory, sort, setSort, page, setPage, filtered,
}: StudentTestHistoryMobileProps) {
  const { currentUser, setCurrentView, viewAttemptResult } = useApp();
  const isParent = currentUser.role === 'parent';
  const canExploreTests = canUserAccessView(currentUser, 'test-series');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const pages = Math.max(1, Math.ceil(filtered.length / 5));
  const safePage = Math.min(page, pages);
  const shown = filtered.slice((safePage - 1) * 5, safePage * 5);

  const summary = useMemo(() => {
    const scored = own.map(accuracyOf).filter((value): value is number => value !== null);
    return {
      tests: own.length,
      average: scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null,
      best: own.reduce<{ attempt: TestAttempt; percent: number } | null>((best, attempt) => {
        const percent = scorePercent(attempt);
        if (percent === null) return best;
        return !best || percent > best.percent ? { attempt, percent } : best;
      }, null),
    };
  }, [own]);

  if (isParent) {
    return (
      <StudentNavigationPortal title="Tests History" active="history">
        <div className="smp-page">
          <section className="smp-card smp-card--pad">
            <h2 className="smp-section-title">Child&apos;s Tests History &amp; Scorecards</h2>
            <p className="mt-1 text-xs text-smp-ink3">
              Tests are taken from your child&apos;s login. Open Parent Mirror to see their recorded scorecards and progress.
            </p>
            <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={() => setCurrentView('parent-mirror')}>
              View Child&apos;s Scorecards
            </Button>
          </section>
        </div>
      </StudentNavigationPortal>
    );
  }

  return (
    <StudentNavigationPortal
      title="My Tests History"
      active="history"
      actions={(
        <Button
          type="button"
          variant="ghost"
          className="smp-iconbtn smp-iconbtn--outline"
          aria-label="Search or filter tests"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
        </Button>
      )}
    >
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {/* The mockup's always-visible list with the desktop's totals above it. */}
          <div className="grid grid-cols-3 gap-2">
            <div className="smp-card smp-card--tight text-center">
              <p className="text-lg font-extrabold leading-none text-smp-ink">{summary.tests}</p>
              <p className="smp-eyebrow mt-1 text-smp-ink3">Tests</p>
            </div>
            <div className="smp-card smp-card--tight text-center">
              <p className="text-lg font-extrabold leading-none text-smp-brand">{summary.average === null ? '—' : `${summary.average.toFixed(1)}%`}</p>
              <p className="smp-eyebrow mt-1 text-smp-ink3">Avg accuracy</p>
            </div>
            <div className="smp-card smp-card--tight text-center">
              <p className="text-lg font-extrabold leading-none text-smp-emerald">{summary.best ? `${Math.round(summary.best.percent)}%` : '—'}</p>
              <p className="smp-eyebrow mt-1 text-smp-ink3">Best score</p>
            </div>
          </div>

          {filtersOpen && (
            <section className="smp-card smp-card--pad" aria-label="Search and filters">
              <label className="smp-field">
                <span>Search</span>
                <input
                  aria-label="Search tests, subjects, topics"
                  className="smp-input"
                  placeholder="Search tests, subjects, topics…"
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                />
              </label>
              <div className="smp-tabs mt-2" aria-label="Test category">
                {categories.map((name) => (
                  <Button key={name} type="button" variant="ghost" className="smp-tab" aria-pressed={category === name} onClick={() => { setCategory(name); setPage(1); }}>
                    {name}
                  </Button>
                ))}
              </div>
              <div className="smp-tabs mt-2" aria-label="Sort tests">
                {sorts.map((name) => (
                  <Button key={name} type="button" variant="ghost" className="smp-tab" aria-pressed={sort === name} onClick={() => { setSort(name); setPage(1); }}>
                    {name === 'Latest' ? <SlidersHorizontal size={12} aria-hidden="true" /> : name === 'Highest Score' ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
                    {name}
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                variant="secondary"
                className="smp-btn smp-btn--soft smp-btn--block mt-2"
                disabled={!filtered.length}
                onClick={() => downloadCsv(filtered)}
              >
                <Download size={14} aria-hidden="true" /> Export Scorecard
              </Button>
            </section>
          )}

          {own.length === 0 ? (
            <section className="smp-card smp-card--pad smp-empty">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-smp-brandtint text-smp-brand" aria-hidden="true">
                <ClipboardList size={26} />
              </span>
              <h2 className="mt-2 block text-sm font-bold text-smp-ink">No tests yet</h2>
              <p className="mt-1">You haven&apos;t attempted any tests yet. Start practising to see your performance here.</p>
              {canExploreTests && (
                <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={() => setCurrentView('test-series')}>
                  Explore Tests
                </Button>
              )}
              <div className="mt-3 border-t border-smp-line2 pt-3 text-left">
                <p className="smp-eyebrow flex items-center gap-1 text-smp-ink3">
                  <FlaskConical size={12} aria-hidden="true" /> See how a scorecard works
                </p>
                <p className="mt-1 text-xs text-smp-ink3">Preview a labelled sample. It won&apos;t be added to your history or progress.</p>
                <Button type="button" variant="secondary" className="smp-btn smp-btn--soft smp-btn--block mt-2" onClick={() => viewAttemptResult(SAMPLE_SCORECARD_ATTEMPT)}>
                  Open Sample Scorecard
                </Button>
              </div>
            </section>
          ) : shown.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">No attempts match these filters.</strong>
              <p className="mt-1">Try another category or search term.</p>
            </div>
          ) : (
            <>
              {shown.map((attempt) => {
                const accuracy = accuracyOf(attempt);
                const subjects = Object.keys(attempt.subjectScores || {}).join(' • ')
                  || (papers.get(attempt.testId)?.subject && papers.get(attempt.testId)?.subject !== 'All' ? papers.get(attempt.testId)!.subject : attempt.targetExam || '');
                return (
                  <Button
                    type="button"
                    variant="ghost"
                    data-glyph-cell=""
                    key={attempt.id}
                    className="smp-card smp-card--tight smp-card--tap text-left"
                    aria-label={`Open scorecard for ${attempt.testTitle || 'Untitled paper'}`}
                    onClick={() => viewAttemptResult(attempt)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-smp-ink">{attempt.testTitle || 'Untitled paper'}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-smp-ink3">
                          <CalendarDays size={11} aria-hidden="true" />
                          {formatAppDate(attempt.completedAt)} · {formatAppTime(attempt.completedAt)}
                        </p>
                        {subjects && <p className="mt-0.5 truncate text-xs text-smp-ink4">{subjects}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block text-sm font-extrabold text-smp-brand">{attempt.score ?? '—'} / {attempt.maxScore ?? '—'}</span>
                        <span className="mt-0.5 block text-xs font-bold text-smp-ink3">{accuracy === null ? '—' : `${accuracy.toFixed(1)}%`}</span>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-4 gap-1 border-t border-smp-line2 pt-2 text-center">
                      <div><span className="smp-eyebrow block text-smp-ink4">Q</span><span className="text-xs font-bold text-smp-ink2">{attempt.totalQuestions ?? '—'}</span></div>
                      <div><span className="smp-eyebrow block text-smp-ink4">✓</span><span className="text-xs font-bold text-smp-emerald">{attempt.correctAnswers ?? '—'}</span></div>
                      <div><span className="smp-eyebrow block text-smp-ink4">✗</span><span className="text-xs font-bold text-smp-amber">{attempt.incorrectAnswers ?? '—'}</span></div>
                      <div><span className="smp-eyebrow block text-smp-ink4">%ile</span><span className="text-xs font-bold text-smp-ink2">{attempt.percentile ?? '—'}</span></div>
                    </div>
                  </Button>
                );
              })}

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-smp-ink3">
                  {(safePage - 1) * 5 + 1}–{Math.min(safePage * 5, filtered.length)} of {filtered.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Previous page" disabled={safePage === 1} onClick={() => setPage(safePage - 1)}>
                    <ChevronLeft size={15} aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Next page" disabled={safePage === pages} onClick={() => setPage(safePage + 1)}>
                    <ChevronRight size={15} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </>
          )}

          {canExploreTests && (
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={() => setCurrentView('test-series')}>
              <Trophy size={14} aria-hidden="true" /> Explore more tests
            </Button>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

function downloadCsv(attempts: TestAttempt[]) {
  const cell = (value: unknown) => {
    let s = String(value ?? '');
    if (/^[\s]*[=+@\-\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = [
    ['Test', 'Completed at', 'Exam', 'Total questions', 'Correct', 'Incorrect', 'Accuracy (%)', 'Percentile', 'Score', 'Maximum score'],
    ...attempts.map((a) => [a.testTitle, a.completedAt, a.targetExam, a.totalQuestions, a.correctAnswers, a.incorrectAnswers, a.accuracy, a.percentile, a.score, a.maxScore]),
  ];
  const url = URL.createObjectURL(new Blob([rows.map((row) => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'test-history.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export default StudentTestHistoryMobile;
