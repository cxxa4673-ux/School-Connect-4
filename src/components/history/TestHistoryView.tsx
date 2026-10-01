import React, { useState } from 'react';
import { attemptKind } from '../../lib/preparation';
import { field, secondary } from '../preparation/PrepUI';
import { useApp } from '../../context/AppContext';
import { ArrowRight, Eye, FlaskConical } from 'lucide-react';
import { SAMPLE_SCORECARD_ATTEMPT } from '../../data/sampleScorecard';
// ✨ Animation: page fade, spring buttons, lift cards, stagger list
import { PageLoadFade, AnimatedButton, AnimatedCard, StaggerList, StaggerItem } from '../ui/animations';
import { Button } from '../ui/Button';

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

  return (
    // ✨ Animation: page load — fade in + slide up (0.5s)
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

        {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95, stiffness 400) */}
        <AnimatedButton
          onClick={() => setCurrentView(isParent ? 'parent-mirror' : 'test-series')}
          className={`px-4 py-2.5 rounded-lg text-white font-bold text-xs shadow-md ${
            isParent ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
          }`}
        >
          {isParent ? 'Open Parent Mirror' : 'Take New Test'}
        </AnimatedButton>
      </div>

      {!isParent && <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-200">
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
          {/* ✨ Animation: spring CTA button (hover 1.05 / tap 0.95) */}
          <AnimatedButton
            onClick={() => setCurrentView('parent-mirror')}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow-md"
          >
            View Child's Scorecards
          </AnimatedButton>
        </div>
      ) : testAttempts.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
            <p className="text-sm font-bold text-white">No completed tests yet</p>
            <p className="text-slate-400 text-xs">Take a CBT to create your first real scorecard and analytics record.</p>
            <AnimatedButton
              onClick={() => setCurrentView('test-series')}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shadow-md"
            >
              Explore Test Series
            </AnimatedButton>
          </div>

          <div className="p-6 bg-slate-900 border border-purple-500/30 rounded-xl space-y-3" data-testid="sample-scorecard-card">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-300" />
              <span className="text-[10px] uppercase tracking-wider font-bold text-purple-300">Labelled sample — not your result</span>
            </div>
            <h2 className="text-sm font-bold text-white">See how a completed scorecard works</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Preview analytics, subject insights, targeted practice and detailed solutions. This sample is never added to your history or progress.
            </p>
            <AnimatedButton
              onClick={() => viewAttemptResult(SAMPLE_SCORECARD_ATTEMPT)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold shadow-md"
            >
              <Eye className="w-4 h-4" /> Open Sample Scorecard
            </AnimatedButton>
          </div>
        </div>
      ) : (
        // ✨ Animation: result scorecards stagger in one-by-one (0.1s) + lift on hover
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
                  <span className="text-slate-500">•</span>
                  <span className="text-xs text-slate-400 font-mono">
                    {new Date(attempt.completedAt).toLocaleDateString()} at{' '}
                    {new Date(attempt.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{attempt.testTitle}</h3>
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
                  <span className="text-[11px] text-emerald-400 font-bold">{attempt.accuracy}% Accuracy</span>
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Percentile</span>
                  <div className="text-xl font-black text-purple-400 font-mono">
                    {attempt.percentile != null ? `${attempt.percentile} %ile` : '—'}
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">{Math.round(attempt.timeSpentSeconds / 60)} min spent</span>
                </div>

                {/* ✨ Animation: spring button (hover 1.05 / tap 0.95) */}
                <AnimatedButton
                  onClick={() => viewAttemptResult(attempt)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <span>Scorecard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </AnimatedButton>
              </div>
            </AnimatedCard>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
      {!isParent && filtered.length > 0 && <nav aria-label="History pages" className="flex items-center justify-between gap-3 text-sm text-slate-300"><Button variant="ghost" className={secondary} disabled={safePage<=1} onClick={()=>setPage(safePage-1)}>Previous</Button><span>Page {safePage} of {pages}</span><Button variant="ghost" className={secondary} disabled={safePage>=pages} onClick={()=>setPage(safePage+1)}>Next</Button></nav>}
    </div>
    </PageLoadFade>
  );
};
