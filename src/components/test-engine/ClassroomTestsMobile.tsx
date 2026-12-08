import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Lock, Play, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import {
  embargoCountdown, embargoOpensAt, formatEmbargoTime, isTestEmbargoed,
} from '../../lib/testEmbargo';
import { attemptsLabel, audienceReasonText, paperStatus } from '../../lib/testAudience';
import type { Test } from '../../types';

/**
 * Classroom Tests — the supplied phone design
 * (student/mobile/ClassroomTests.tsx).
 *
 * The mockup is one card: "LIVE WINDOW OPEN → DPS Unit Test #3 · 30 Qs ·
 * 60 mins → Enter Proctored CBT Exam". That is exactly one row of this screen's
 * catalogue, so the phone layout keeps the SAME live/scheduled/closed rules the
 * desktop applies (`isTestEmbargoed`, `paperStatus`, the audience gate and
 * attempt caps) and the SAME `startCBTTest` action — it only re-flows the card
 * list into one column with a big primary action.
 *
 * Parents keep the desktop branch: they see "View Child's Results" instead of
 * a Start button, never a paper's questions.
 */

interface ClassroomTestsMobileProps {
  tests: Test[];
  affiliated: boolean;
  feed: 'school' | 'prep' | 'all';
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
  pageSize: number;
  totalTests: number;
  audience: {
    canSee: (test: Test) => boolean;
    attemptsUsed: (id: string) => number;
    attemptsLeftFor: (test: Test) => number | null;
  };
  startable: Test[];
}

export function ClassroomTestsMobile({
  tests, affiliated, feed, searchQuery, setSearchQuery, page, totalPages,
  setPage, pageSize, totalTests, audience, startable,
}: ClassroomTestsMobileProps) {
  const { currentUser, startCBTTest, setCurrentView, testPaperNotice, clearTestPaperNotice } = useApp();
  const isParent = currentUser.role === 'parent';
  const [liveOnly, setLiveOnly] = useState(false);
  /**
   * Collections, the way the desktop catalogue already groups them.
   *
   * The desktop `StructuredSeries` browse ("Explore test collections") groups a
   * paper by its named teacher series, falling back to its test type. On a phone
   * that browser was simply not on the screen, so a student could only scroll a
   * flat list of every paper — the supplied design's second-level picker had
   * nothing behind it. The same grouping rule is applied here as filter chips,
   * so both layouts name the same collections and neither invents one.
   */
  const [series, setSeries] = useState('All');
  const collectionOf = (test: Test) => test.seriesTitle || test.testType;
  const collections = useMemo(() => {
    const counts = new Map<string, number>();
    tests.forEach((test) => {
      const key = collectionOf(test);
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries());
  }, [tests]);
  // A chip is only pressed while its collection is still in this feed.
  const activeSeries = collections.some(([key]) => key === series) ? series : 'All';

  const rows = useMemo(() => {
    const now = Date.now();
    return tests
      .map((test) => {
        const opensAt = embargoOpensAt(test);
        const closeMs = test.closesAt ? Date.parse(test.closesAt) : NaN;
        const closed = paperStatus(test) === 'closed' || (Number.isFinite(closeMs) && closeMs < now);
        const locked = isTestEmbargoed(test, currentUser);
        const left = audience.attemptsLeftFor(test);
        const exhausted = left !== null && left <= 0;
        // A paper is "live" while it is openable today: scheduled-but-not-yet-open
        // and closed papers are not live. This is the mockup's badge.
        const live = !closed && !exhausted && !locked;
        return { test, opensAt, closed, locked, exhausted, live, used: audience.attemptsUsed(test.id) };
      })
      .filter((row) => (liveOnly ? row.live : true))
      .filter((row) => activeSeries === 'All' || collectionOf(row.test) === activeSeries);
  }, [tests, currentUser, audience, liveOnly, activeSeries]);

  const liveCount = rows.filter((row) => row.live).length;

  return (
    <StudentNavigationPortal title="Classroom Tests" active="test-series">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {testPaperNotice && (
            <div role="alert" className="smp-card smp-card--pad flex items-start justify-between gap-2 border-smp-amberline">
              <p className="text-xs text-smp-ink2">{testPaperNotice}</p>
              <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={clearTestPaperNotice}>
                Dismiss
              </Button>
            </div>
          )}

          <section className="smp-card smp-card--pad" aria-label="Test feed summary">
            <p className="smp-eyebrow text-smp-brand">
              {feed === 'school' ? 'Classroom tests' : feed === 'prep' ? 'Mock tests & series' : 'Test series'}
            </p>
            <h1 className="mt-0.5 text-lg font-extrabold leading-tight text-smp-ink">
              {feed === 'school'
                ? affiliated
                  ? "Your school's tests & CBT engine"
                  : 'Your class & board practice papers'
                : feed === 'prep'
                  ? 'Standard mocks & AI boosters'
                  : 'Every published test you can see'}
            </h1>
            <p className="mt-1 text-xs text-smp-ink3">
              {totalTests} paper{totalTests === 1 ? '' : 's'} · {liveCount} openable now · NTA CBT interface with +4 / −1 marking.
            </p>
          </section>

          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search tests"
              placeholder="Search tests or exam…"
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>

          <div className="smp-tabs" aria-label="Filter tests">
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed={!liveOnly} onClick={() => setLiveOnly(false)}>
              All ({totalTests})
            </Button>
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed={liveOnly} onClick={() => setLiveOnly(true)}>
              Live window open ({liveCount})
            </Button>
          </div>

          {collections.length > 1 && (
            <div className="smp-tabs smp-tabs--wrap" aria-label="Filter by test series">
              <Button
                type="button"
                variant="ghost"
                className="smp-tab"
                aria-pressed={activeSeries === 'All'}
                onClick={() => setSeries('All')}
              >
                Every series ({tests.length})
              </Button>
              {collections.map(([name, count]) => (
                <Button
                  key={name}
                  type="button"
                  variant="ghost"
                  className="smp-tab"
                  aria-pressed={activeSeries === name}
                  onClick={() => setSeries(name)}
                >
                  {name} ({count})
                </Button>
              ))}
            </div>
          )}

          {rows.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">
                {liveOnly
                  ? 'No paper is open right now.'
                  : activeSeries !== 'All'
                    ? `Nothing in ${activeSeries} yet.`
                    : 'No tests in this feed yet.'}
              </strong>
              <p className="mt-1">
                {liveOnly
                  ? 'Scheduled papers appear here when their window opens.'
                  : activeSeries !== 'All'
                    ? 'Pick another series, or Every series to see the whole feed.'
                    : feed === 'school'
                    ? affiliated
                      ? 'Your school has not published a paper for this class yet.'
                      : 'Join your school with a School-Connect ID to receive its papers here.'
                    : 'Published papers appear here as soon as the bank has one.'}
              </p>
              {!isParent && startable.length === 0 && (
                <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block mt-3" onClick={() => setCurrentView('study')}>
                  Browse study material instead
                </Button>
              )}
            </div>
          ) : rows.map(({ test, opensAt, closed, locked, exhausted, live, used }) => (
            <section key={test.id} className="smp-card smp-card--pad" aria-label={test.title}>
              <div className="flex items-start justify-between gap-2">
                <span className={`smp-pill ${live ? 'smp-pill--emerald' : closed ? 'smp-pill--muted' : 'smp-pill--amber'}`}>
                  {live ? 'Live window open' : closed ? 'Closed' : locked && opensAt !== null ? `Opens ${formatEmbargoTime(opensAt)}` : test.testType}
                </span>
                <span className="shrink-0 text-xs font-semibold text-smp-ink3">{test.targetExam}</span>
              </div>

              <h2 className="mt-1.5 text-sm font-bold leading-snug text-smp-ink">{test.title}</h2>
              <p className="mt-0.5 text-xs text-smp-ink3">
                {test.questions?.length || test.questionCount || 0} Qs · {test.durationMinutes} mins · {test.totalMarks} marks
                {affiliated && test.institutionId === currentUser.institutionId ? ' · Your institution' : ''}
              </p>
              {Array.isArray(test.instructions) && test.instructions.length > 0 && (
                <p className="mt-1 line-clamp-2 text-xs text-smp-ink4">{test.instructions.join(' • ')}</p>
              )}

              {closed ? (
                <Button type="button" variant="secondary" disabled title={audienceReasonText('closed')} className="smp-btn smp-btn--outline smp-btn--block mt-3">
                  <Lock size={14} aria-hidden="true" /> Closed
                </Button>
              ) : exhausted ? (
                <Button type="button" variant="secondary" disabled className="smp-btn smp-btn--outline smp-btn--block mt-3">
                  <Lock size={14} aria-hidden="true" /> All attempts used
                </Button>
              ) : locked && opensAt !== null ? (
                <Button type="button" variant="secondary" disabled className="smp-btn smp-btn--outline smp-btn--block mt-3">
                  <Lock size={14} aria-hidden="true" /> Opens {formatEmbargoTime(opensAt)} ({embargoCountdown(opensAt)})
                </Button>
              ) : isParent ? (
                <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={() => setCurrentView('parent-mirror')}>
                  View Child&apos;s Results
                </Button>
              ) : (
                <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={() => startCBTTest(test)}>
                  <Play size={14} aria-hidden="true" /> Enter Proctored CBT Exam
                </Button>
              )}
              {!closed && !exhausted && attemptsLabel(test.maxAttempts, used) && (
                <p className="mt-1 text-center text-xs text-smp-ink4">{attemptsLabel(test.maxAttempts, used)}</p>
              )}
            </section>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-smp-ink3">
                Page {page} of {totalPages} · {pageSize} per page
              </span>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  <ChevronLeft size={15} aria-hidden="true" />
                </Button>
                <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Next page" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                  <ChevronRight size={15} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={() => setCurrentView('history')}>
            View my tests history <ArrowRight size={14} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default ClassroomTestsMobile;
