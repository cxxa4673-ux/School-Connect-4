import React, { useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { formatAppDate, formatAppTime } from '../../lib/appDate';
import { attemptKind } from '../../lib/preparation';
import { examMatches } from '../../lib/pyqExamMatch';
import { isSchoolLinked, prepExamsFor } from '../../lib/trackRules';
import { field, secondary } from '../preparation/PrepUI';
import { useApp } from '../../context/AppContext';
import { ArrowRight, Eye, FlaskConical } from 'lucide-react';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../data/sampleScorecard';
import { PageLoadFade, AnimatedCard, StaggerList, StaggerItem } from '../ui/animations';
import { Button } from '../ui/Button';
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
  const isMobileViewport = useIsMobileViewport();
  const own = testAttempts.filter(a => a.userId === currentUser.id && !a.isSample);
  /**
   * Search / date / sort read fields defensively.
   *
   * A row that reached this screen from an older client or a hand-imported
   * backup can be missing `testTitle` or `completedAt`; `.toLowerCase()` on
   * `undefined` threw inside render and blanked the WHOLE history screen (the
   * error boundary, not "no attempts"). A missing title is simply a row that
   * does not match a search, and a missing date sorts as "oldest", never as a
   * crash.
   */
  const titleOf = (a: typeof own[number]) => String(a.testTitle || '');
  const stampOf = (a: typeof own[number]) => String(a.completedAt || '');
  const filtered = own.filter(a => (kind === 'All' || attemptKind(a, tests) === kind) && (exam === 'All' || a.targetExam === exam) &&
    titleOf(a).toLowerCase().includes(search.toLowerCase()) && (!from || new Date(a.completedAt) >= new Date(from + 'T00:00:00')) && (!to || new Date(a.completedAt) <= new Date(to + 'T23:59:59.999')))
    .sort((a,b) => sort === 'score' ? (Number(b.score) || 0)-(Number(a.score) || 0) : sort === 'oldest' ? stampOf(a).localeCompare(stampOf(b)) : stampOf(b).localeCompare(stampOf(a)));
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Test history</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{filtered.length} matching attempts · Raw scores across different papers</p>
        <MobilePillStrip items={['All','PYQ','Mock','Custom','Other'].map(k => ({ id: k, label: k, active: kind === k }))} onSelect={(id) => { setKind(id); setPage(1); }} />
        <select value={exam} onChange={(e) => { setExam(e.target.value); setPage(1); }} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 sc-text-11 dark:border-slate-700">
          <option value="All">All exams</option>
          {Array.from(new Set(own.map((a) => a.targetExam).filter(Boolean))).map((ex) => <option key={ex} value={ex}>{ex}</option>)}
        </select>
        <MobileInput tone="student" placeholder="Search papers" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <div className="flex gap-2">
          <MobileInput tone="student" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <MobileInput tone="student" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </div>
        {own.length > 0 && !filtered.length && <p className="sc-text-11" role="status">No attempts match these filters.</p>}
        {own.length === 0 && (
          <MobileCard tone="student" className="space-y-2">
            <p className="sc-text-11">Take a CBT to create your first real scorecard and analytics record.</p>
            <MobileButton tone="student" variant="solid" onClick={() => setCurrentView('test-series' as never)}>Open test series</MobileButton>
            <MobileCard tone="student"><p className="text-sm font-bold">See how a completed scorecard works</p><MobileButton tone="student" variant="ghost" onClick={() => viewAttemptResult(SAMPLE_SCORECARD_ATTEMPT)}>Open sample scorecard</MobileButton></MobileCard>
          </MobileCard>
        )}
        {visible.map((attempt) => (
          <MobileRowCard key={attempt.id} tone="student" title={attempt.testTitle || 'Untitled paper'} sub={`${attempt.targetExam || ''} · ${attempt.correctAnswers} correct · ${attempt.incorrectAnswers} wrong · ${attempt.accuracy}% acc`} right={
            <MobileButton tone="student" variant="ghost" onClick={() => viewAttemptResult(attempt)}>View result</MobileButton>
          }>
            <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{attempt.score}/{attempt.maxScore} · {Math.round(attempt.timeSpentSeconds / 60)} min{attempt.percentile != null ? ` · ${attempt.percentile} %ile` : ''}</p>
          </MobileRowCard>
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 border border-slate-800 text-white shadow-lg flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              CBT Test Logs
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            {isParent ? "Child's Tests History & Scorecards" : 'My Tests History & Scorecards'}
          </h1>
          <p className="text-xs text-slate-300">
            {isParent
              ? 'Your child’s scorecards live on the Parent Mirror — tests are taken from their login.'
              : 'Review detailed solutions, accuracy trends, and percentile growth over time.'}
          </p>
        </div>

        <Button
          variant={isParent ? 'success' : 'primary'}
          onClick={() => setCurrentView(isParent ? 'parent-mirror' : 'test-series')}
        >
          {isParent ? 'Open Parent Mirror' : 'Take New Test'}
        </Button>
      </div>

      {!isParent && own.length > 0 && <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-200">
        <div className="flex flex-wrap gap-2">{['All','PYQ','Mock','Custom','Other'].map(k => <Button variant="ghost" key={k} aria-pressed={kind===k} className={secondary + (kind===k?' ring-2 ring-blue-500':'')} onClick={()=>{setKind(k);setPage(1);}}>{k}</Button>)}</div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="text-xs">Search history<input className={field} value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label>
          <label className="text-xs">Exam<select className={field} value={exam} onChange={e=>{setExam(e.target.value);setPage(1);}}><option value="All">All exams</option>{[...new Set(own.map(a=>a.targetExam))].map(e=><option key={e}>{e}</option>)}</select></label>
          <label className="text-xs">From date<input className={field} type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(1);}}/></label>
          <label className="text-xs">To date<input className={field} type="date" value={to} onChange={e=>{setTo(e.target.value);setPage(1);}}/></label>
          <label className="text-xs">Sort<select className={field} value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="score">Highest raw score</option></select></label>
        </div><p className="text-xs text-slate-400">{filtered.length} matching attempts · Raw scores across different papers are not directly comparable.</p>
        {from && to && from > to && <p role="alert" className="text-amber-300 text-sm">From date must not be after To date.</p>}
        {own.length > 0 && !filtered.length && <p role="status">No attempts match these filters.</p>}
      </section>}
      {isParent ? (
        <div className="p-8 text-center bg-slate-900 border border-emerald-500/30 rounded-xl space-y-3">
          <p className="text-emerald-100 text-xs leading-relaxed">
            You’re signed in as a parent — mock tests are taken from your child’s login. Their scorecards, accuracy
            trends, and AI diagnostics are on the Parent Mirror dashboard.
          </p>
          <Button variant="success" onClick={() => setCurrentView('parent-mirror')}>
            View Child's Scorecards
          </Button>
        </div>
      ) : own.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
            <p className="text-sm font-bold text-white">No completed tests yet</p>
            <p className="text-slate-400 text-xs">Take a CBT to create your first real scorecard and analytics record.</p>
            <Button variant="primary" onClick={() => setCurrentView('test-series')}>
              Explore Test Series
            </Button>
          </div>

          <div className="p-6 bg-slate-900 border border-purple-500/30 rounded-xl space-y-3" data-testid="sample-scorecard-card">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-300" />
              <span className="text-xs uppercase tracking-wider font-bold text-purple-300">Labelled sample — not your result</span>
            </div>
            <h2 className="text-sm font-bold text-white">See how a completed scorecard works</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Preview analytics, subject insights, targeted practice and detailed solutions. This sample is never added to your history or progress.
            </p>
            <Button variant="primary" onClick={() => viewAttemptResult(SAMPLE_SCORECARD_ATTEMPT)}>
              <Eye className="w-4 h-4" /> Open Sample Scorecard
            </Button>
          </div>
        </div>
      ) : (
        <StaggerList className="space-y-4">
          {visible.map((attempt) => (
            <StaggerItem key={attempt.id}>
            <AnimatedCard
              className="p-5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-blue-400 font-mono">
                    {attempt.targetExam}
                  </span>
                  {trackBadge(attempt.testId) && (
                    <span className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-300">
                      {trackBadge(attempt.testId)}
                    </span>
                  )}
                  <span className="text-slate-500">•</span>
                  <span className="text-xs text-slate-400 font-mono">
                    {formatAppDate(attempt.completedAt)} at{' '}
                    {formatAppTime(attempt.completedAt)}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{attempt.testTitle || 'Untitled paper'}</h3>
                <div className="flex items-center gap-3 text-xs text-slate-400 pt-1">
                  <span>Correct: <strong className="text-emerald-400">{attempt.correctAnswers}</strong></span>
                  <span>Wrong: <strong className="text-rose-400">{attempt.incorrectAnswers}</strong></span>
                  <span>Unattempted: {attempt.unattempted}</span>
                </div>
              </div>

              <div className="flex items-center gap-6">
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Score</span>
                  <div className="text-xl font-black text-blue-400">
                    {attempt.score} <span className="text-xs text-slate-400 font-normal">/ {attempt.maxScore}</span>
                  </div>
                  <span className="text-xs text-emerald-400 font-bold">{attempt.accuracy}% Accuracy</span>
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Percentile</span>
                  <div className="text-xl font-black text-purple-400 font-mono">
                    {attempt.percentile != null ? `${attempt.percentile} %ile` : 'N/A'}
                  </div>
                  <span className="text-xs text-slate-400 font-mono">{Math.round(attempt.timeSpentSeconds / 60)} min spent</span>
                </div>

                <Button variant="secondary" onClick={() => viewAttemptResult(attempt)}>
                  <span>Scorecard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </AnimatedCard>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
      {!isParent && filtered.length > 0 && <Pager page={safePage - 1} pageSize={10} total={filtered.length} noun="attempts" onPageChange={(p) => setPage(p + 1)} />}
    </div>
    </PageLoadFade>
    </DesktopShell>
  </>);
};
