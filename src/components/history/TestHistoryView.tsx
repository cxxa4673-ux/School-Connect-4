import React, { useState } from 'react';
import { attemptKind } from '../../lib/preparation';
import { examMatches } from '../../lib/pyqExamMatch';
import { isSchoolLinked, prepExamsFor } from '../../lib/trackRules';
import { useApp } from '../../context/AppContext';
import { ArrowRight, Eye } from 'lucide-react';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../data/sampleScorecard';
import { PageLoadFade } from '../ui/animations';
import { Pager } from '../ui/Pager';

export const TestHistoryView: React.FC = () => {
  const { tests, testAttempts, viewAttemptResult, setCurrentView, currentUser } = useApp();
  // NH4: this list reads the viewer's OWN attempts bucket — for a parent that
  // bucket is never the child's, so the old screen showed a misleading "you
  // haven't completed any tests yet" plus a Take-Test button that silently
  // bounced. Parents get a role-note + a link to the real scorecards instead.
  const isParent = currentUser.role === 'parent';
  const [kind, setKind] = useState('All'), [exam, setExam] = useState('All'), [search, setSearch] = useState('');
  const [from, setFrom] = useState(''), [to, setTo] = useState(''), [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const own = testAttempts.filter(a => a.userId === currentUser.id && !a.isSample);
  const filtered = own.filter(a => (kind === 'All' || attemptKind(a, tests) === kind) && (exam === 'All' || a.targetExam === exam) &&
    a.testTitle.toLowerCase().includes(search.toLowerCase()) && (!from || new Date(a.completedAt) >= new Date(from + 'T00:00:00')) && (!to || new Date(a.completedAt) <= new Date(to + 'T23:59:59.999')))
    .sort((a,b) => sort === 'score' ? b.score-a.score : sort === 'oldest' ? a.completedAt.localeCompare(b.completedAt) : b.completedAt.localeCompare(a.completedAt));
  const pages = Math.max(1, Math.ceil(filtered.length/10));
  const safePage = Math.min(page, pages);
  const visible = filtered.slice((safePage-1)*10, safePage*10);

  /**
   * Which track a scorecard came from — shown next to the paper's own exam
   * label.
   *
   * The exam label alone was ambiguous: a SCHOOL paper can be tagged "JEE Main"
   * by whoever published it, so a school-only student's history could read like
   * a pile of entrance-exam mocks. The badge is derived from the paper itself
   * (found by id) and from the viewer's own tracks, and it stays silent when
   * neither applies rather than guessing.
   */
  const papersById = new Map(tests.map((t) => [t.id, t]));
  const trackBadge = (testId: string): string | null => {
    const paper = papersById.get(testId);
    if (!paper) return null;
    if (isSchoolLinked(currentUser) && paper.institutionId === currentUser.institutionId) {
      return '🏫 School paper';
    }
    if (prepExamsFor(currentUser).some((exam) => examMatches(paper.targetExam, exam))) {
      return 'Exam prep';
    }
    return null;
  };

  return (
    <PageLoadFade>
    <div className="space-y-6 pb-10">
      <div className="page-head">
        <div className="page-head-text">
          <span className="eyebrow">Scorecards</span>
          <h1>{isParent ? "Child's Tests History & Scorecards" : 'My Tests History & Scorecards'}</h1>
          <p className="lede">
            {isParent
              ? 'Your child’s scorecards live on the Parent Mirror — tests are taken from their login.'
              : 'Review detailed solutions, accuracy trends, and percentile growth over time.'}
          </p>
        </div>
        <div className="page-head-actions">
          <button
            type="button"
            className={isParent ? 'btn btn-success' : 'btn btn-primary'}
            onClick={() => setCurrentView(isParent ? 'parent-mirror' : 'test-series')}
          >
            {isParent ? 'Open Parent Mirror' : 'Take New Test'}
          </button>
        </div>
      </div>

      {!isParent && own.length > 0 && (
        <section className="card-desk">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Filters</p>
              <h2 className="card-title">Find an attempt</h2>
            </div>
            <p className="gb-note">
              {filtered.length} matching attempts · Raw scores across different papers are not directly comparable.
            </p>
          </header>

          <div className="seg seg-sm mb-3" role="group" aria-label="Attempt kind">
            {['All', 'PYQ', 'Mock', 'Custom', 'Other'].map((k) => (
              <button
                key={k}
                type="button"
                className="seg-btn"
                aria-pressed={kind === k}
                onClick={() => { setKind(k); setPage(1); }}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="toolbar">
            <div className="toolbar-field toolbar-grow">
              <label htmlFor="hist-search">Search history</label>
              <input
                id="hist-search"
                className="form-control"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="toolbar-field">
              <label htmlFor="hist-exam">Exam</label>
              <select
                id="hist-exam"
                className="form-select"
                value={exam}
                onChange={(e) => { setExam(e.target.value); setPage(1); }}
              >
                <option value="All">All exams</option>
                {[...new Set(own.map((a) => a.targetExam))].map((e) => <option key={e}>{e}</option>)}
              </select>
            </div>
            <div className="toolbar-field">
              <label htmlFor="hist-from">From date</label>
              <input
                id="hist-from"
                className="form-control"
                type="date"
                value={from}
                onChange={(e) => { setFrom(e.target.value); setPage(1); }}
              />
            </div>
            <div className="toolbar-field">
              <label htmlFor="hist-to">To date</label>
              <input
                id="hist-to"
                className="form-control"
                type="date"
                value={to}
                onChange={(e) => { setTo(e.target.value); setPage(1); }}
              />
            </div>
            <div className="toolbar-field">
              <label htmlFor="hist-sort">Sort</label>
              <select
                id="hist-sort"
                className="form-select"
                value={sort}
                onChange={(e) => { setSort(e.target.value); setPage(1); }}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="score">Highest raw score</option>
              </select>
            </div>
          </div>

          {from && to && from > to && (
            <p role="alert" className="gb-note">From date must not be after To date.</p>
          )}
          {own.length > 0 && !filtered.length && <p role="status" className="empty-note">No attempts match these filters.</p>}
        </section>
      )}

      {isParent ? (
        <section className="card-desk">
          <div className="empty-note">
            <p>
              You’re signed in as a parent — mock tests are taken from your child’s login. Their scorecards, accuracy
              trends, and AI diagnostics are on the Parent Mirror dashboard.
            </p>
            <button type="button" className="btn btn-success mt-3" onClick={() => setCurrentView('parent-mirror')}>
              View Child's Scorecards
            </button>
          </div>
        </section>
      ) : own.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="card-desk">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">History</p>
                <h2 className="card-title">No completed tests yet</h2>
              </div>
            </header>
            <p className="gb-note">Take a CBT to create your first real scorecard and analytics record.</p>
            <button type="button" className="btn btn-primary mt-3" onClick={() => setCurrentView('test-series')}>
              Explore Test Series
            </button>
          </section>

          <section className="card-desk" data-testid="sample-scorecard-card">
            <header className="card-desk-head">
              <div>
                <p className="card-eyebrow">How it works</p>
                <h2 className="card-title">See how a completed scorecard works</h2>
              </div>
              <span className="chip chip-marking">Labelled sample — not your result</span>
            </header>
            <p className="gb-note">
              Preview analytics, subject insights, targeted practice and detailed solutions. This sample is never added to your history or progress.
            </p>
            <button type="button" className="btn btn-primary mt-3" onClick={() => viewAttemptResult(SAMPLE_SCORECARD_ATTEMPT)}>
              <Eye className="w-4 h-4" aria-hidden="true" /> Open Sample Scorecard
            </button>
          </section>
        </div>
      ) : (
        <section className="card-desk">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr>
                  <th scope="col">Paper</th>
                  <th scope="col">Completed</th>
                  <th scope="col" className="text-end">Correct</th>
                  <th scope="col" className="text-end">Wrong</th>
                  <th scope="col" className="text-end">Unattempted</th>
                  <th scope="col" className="text-end">Score</th>
                  <th scope="col" className="text-end">Accuracy</th>
                  <th scope="col" className="text-end">Percentile</th>
                  <th scope="col" className="text-end"><span className="visually-hidden">Scorecard</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>
                      <span className="chip chip-quiet">{attempt.targetExam}</span>{' '}
                      {trackBadge(attempt.testId) && (
                        <span className="chip chip-quiet">{trackBadge(attempt.testId)}</span>
                      )}
                      <span className="d-block fw-semibold mt-1">{attempt.testTitle}</span>
                    </td>
                    <td className="gb-note">
                      {new Date(attempt.completedAt).toLocaleDateString()}{' '}
                      {new Date(attempt.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="text-end">{attempt.correctAnswers}</td>
                    <td className="text-end">{attempt.incorrectAnswers}</td>
                    <td className="text-end">{attempt.unattempted}</td>
                    <td className="text-end fw-semibold">
                      {attempt.score} <span className="gb-note">/ {attempt.maxScore}</span>
                    </td>
                    <td className="text-end">{attempt.accuracy}%</td>
                    <td className="text-end font-mono">
                      {attempt.percentile != null ? `${attempt.percentile} %ile` : 'N/A'}
                    </td>
                    <td className="text-end">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => viewAttemptResult(attempt)}>
                        Scorecard <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="gb-note d-block">{Math.round(attempt.timeSpentSeconds / 60)} min spent</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {!isParent && filtered.length > 0 && <Pager page={safePage - 1} pageSize={10} total={filtered.length} noun="attempts" onPageChange={(p) => setPage(p + 1)} />}
    </div>
    </PageLoadFade>
  );
};
