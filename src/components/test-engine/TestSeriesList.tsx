import { CustomTestBuilder } from '../preparation/CustomTestBuilder';
import { StructuredSeries } from '../preparation/StructuredSeries';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Lock, Play, Search } from 'lucide-react';
import {
  embargoCountdown,
  embargoOpensAt,
  formatEmbargoTime,
  isTestEmbargoed,
} from '../../lib/testEmbargo';
// ✨ Animation: page fade, spring buttons, lift cards, stagger list
import { PageLoadFade, AnimatedCard, StaggerList, StaggerItem } from '../ui/animations';
import { Button } from '../ui/Button';
import { Pager } from '../ui/Pager';
import { useClientPage } from '../../lib/useClientPage';
import { examMatches } from '../../lib/pyqExamMatch';

export const TestSeriesList: React.FC<{
  /** 'classroom' = school-side scheduled tests; 'prep' = independent exam prep. */
  context?: 'classroom' | 'prep';
}> = ({ context = 'classroom' }) => {
  const { tests, startCBTTest, currentUser, currentExam, setCurrentView, testPaperNotice, clearTestPaperNotice } = useApp();
  // NH4: a parent can open this screen via URL even though it is not in the
  // sidebar — the old Start buttons silently bounced back to the dashboard.
  const isParent = currentUser.role === 'parent';

  const [selectedType, setSelectedType] = useState<'All' | 'Full Mock' | 'Chapter Test' | 'Topic Test' | 'Part Test' | 'PYQ Paper' | 'AI Booster'>('All');
  const [visibility, setVisibility] = useState('All');
  const affiliated = !!currentUser.institutionId && currentUser.institutionId !== 'indep';
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTests = tests.filter((t) => {
    if (t.id.startsWith('practice_')) return false;
    const isOwnInstitutionTest =
      affiliated && Boolean(t.institutionId) && t.institutionId === currentUser.institutionId;
    const matchesClass =
      Boolean(t.standardClass && currentUser.standardClass && t.standardClass === currentUser.standardClass);
    const matchesExamOrSchool =
      examMatches(t.targetExam, currentExam) ||
      (context === 'classroom' && isOwnInstitutionTest) ||
      matchesClass;
    if (!matchesExamOrSchool) return false;
    if (affiliated && visibility === 'My Institution' && t.institutionId !== currentUser.institutionId) return false;
    if (affiliated && visibility === 'Public' && t.isPublic !== true && Boolean(t.institutionId)) return false;
    if (selectedType !== 'All' && t.testType !== selectedType) return false;
    if (searchQuery) {
      const text = (t.title + ' ' + t.targetExam).toLowerCase();
      if (!text.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });
  // 24 cards a page: the catalogue now carries hundreds of PYQ papers.
  const testPage = useClientPage(filteredTests, 24, `${currentExam}|${selectedType}|${visibility}|${searchQuery}`);

  return (
    // ✨ Animation: page load — fade in + slide up (0.5s)
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950 border border-blue-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              {context === 'prep' ? 'Mock Tests & Series' : 'Classroom Tests'}
            </span>
            <span className="text-xs text-slate-400 font-mono">Authentic NTA CBT Interface</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            {context === 'prep'
              ? 'Standard Mock Tests & AI Boosters'
              : "Your school's tests, series & CBT engine"}
          </h1>
          <p className="text-xs text-slate-300">
            Real-time timer countdowns, negative marking simulation (+4 / -1), and instant AI weakness diagnosis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* ✨ Animation: spring CTA button (shared restrained hover/press feedback) */}
          {isParent ? (
            <Button variant="success" onClick={() => setCurrentView('parent-mirror')}>
              <span>View Child's Results</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={!tests.some(t => examMatches(t.targetExam, currentExam) && !t.id.startsWith('practice_'))}
              title={tests.some(t => examMatches(t.targetExam, currentExam) && !t.id.startsWith('practice_')) ? 'Start an available mock' : 'No published tests for this exam yet. Use the custom-test builder below.'}
              onClick={() => {
                const available = tests.filter(t => examMatches(t.targetExam, currentExam) && !t.id.startsWith('practice_'));
                const fullMock = available.find(t => t.testType === 'Full Mock') || available[0];
                if (fullMock) startCBTTest(fullMock);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/30"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Launch Quick Mock Test</span>
            </Button>
          )}
        </div>
      </div>

      {/* NH4: role-note — tests are taken from the child's login; the scorecards live on the Parent Mirror. */}
      {isParent && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-100 leading-relaxed">
          You’re signed in as a parent — mock tests are taken from your child’s login, so there’s nothing to start
          here. Review their scorecards and AI diagnostics on the{' '}
          <Button variant="ghost"
            onClick={() => setCurrentView('parent-mirror')}
            className="font-bold underline underline-offset-2 hover:text-emerald-50"
          >
            Parent Mirror dashboard
          </Button>.
        </div>
      )}

      {affiliated && <div className="flex gap-2" role="group" aria-label="Test visibility">{['All', 'My Institution', 'Public'].map(v => <Button variant="ghost" type="button" key={v} aria-pressed={visibility === v} onClick={() => setVisibility(v)} className={`rounded-full px-4 py-2 text-xs border ${visibility === v ? 'bg-amber-950 border-amber-400 text-amber-200' : 'border-slate-700 text-slate-300'}`} stateful>{v}</Button>)}</div>}
      {context === 'prep' && <CustomTestBuilder />}
      <StructuredSeries />
      {/* Filter & Search Bar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* ✨ Animation: spring filter chips (shared restrained hover/press feedback) */}
          {(['All', 'Full Mock', 'Chapter Test', 'Topic Test', 'Part Test', 'PYQ Paper', 'AI Booster'] as const).map((type) => (
            <Button
              variant="ghost"
              size="sm"
              stateful
              key={type}
              onClick={() => setSelectedType(type)}
              className={`px-3 py-1.5 rounded-lg font-medium ${
                selectedType === type
                  ? 'bg-blue-600 text-white font-bold shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {type}
            </Button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search test name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {testPaperNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 p-3 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs"
        >
          <span>{testPaperNotice}</span>
          <Button variant="ghost" type="button" onClick={clearTestPaperNotice} className="font-bold text-amber-300">
            Dismiss
          </Button>
        </div>
      )}

      {/* Test Cards Grid — ZERO-FAKE */}
      {filteredTests.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-2">
          <p className="text-slate-200 text-sm font-bold">Test Series khali hai — koi fake test nahi</p>
          <p className="text-slate-500 text-xs">Aapne koi test publish nahi kiya. Admin console → Test Composer se test publish hote hi yahan dikhega. Fresh deploy = 0.</p>
        </div>
      ) : (
      <>
      <StaggerList className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {testPage.visible.map((test) => {
          const isAIBooster = test.testType === 'AI Booster';
          // A scheduled paper is announced but not openable until its time —
          // the author and staff preview it as before (see lib/testEmbargo).
          const locked = isTestEmbargoed(test, currentUser);
          const opensAt = embargoOpensAt(test);
          return (
            <StaggerItem key={test.id} className="h-full">
            <AnimatedCard
              className={`p-5 rounded-xl border flex flex-col justify-between space-y-4 h-full ${
                isAIBooster
                  ? 'bg-gradient-to-br from-amber-950/30 to-slate-900 border-amber-500/40 hover:border-amber-500/60'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${
                      isAIBooster
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                    }`}
                  >
                    {test.testType}
                  </span>
                  <span className="text-xs font-mono text-slate-400">{test.targetExam}</span>
                </div>

                <h3 className="text-sm font-bold text-white leading-snug">{test.title}</h3>
                {affiliated && <div className="flex gap-2 text-[10px] mt-1">{test.institutionId === currentUser.institutionId && <span className="rounded bg-amber-950 text-amber-200 px-2 py-1">🏫 Your Institution</span>}{test.isPublic === true && <span className="rounded bg-slate-700 text-slate-200 px-2 py-1">Public</span>}</div>}

                <p className="text-xs text-slate-400 line-clamp-2">
                  {/* `instructions` is a string[] (e.g. ['Read carefully', 'Equal
                      marks']) — rendering the array directly glued the items
                      together with no separator, and an empty array is truthy
                      so the fallback text never showed either. Join with a
                      separator and fall back only when there's nothing to show. */}
                  {Array.isArray(test.instructions) && test.instructions.length > 0
                    ? test.instructions.join(' • ')
                    : 'Standard examination format with real-time timer countdown.'}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded bg-slate-800/80 border border-slate-700/80">
                    <span className="text-[10px] text-slate-400 block">Questions</span>
                    <span className="font-bold text-white font-mono">{test.questions?.length || test.questionCount || 0}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-800/80 border border-slate-700/80">
                    <span className="text-[10px] text-slate-400 block">Time</span>
                    <span className="font-bold text-emerald-400 font-mono">{test.durationMinutes}m</span>
                  </div>
                  <div className="p-2 rounded bg-slate-800/80 border border-slate-700/80">
                    <span className="text-[10px] text-slate-400 block">Total Marks</span>
                    <span className="font-bold text-blue-400 font-mono">{test.totalMarks}</span>
                  </div>
                </div>

                {/* ✨ Animation: spring start button (shared restrained hover/press feedback) */}
                {locked && opensAt !== null ? (
                  <Button variant="ghost"
                    type="button"
                    disabled
                    title={`This paper opens ${formatEmbargoTime(opensAt)}`}
                    className="w-full py-2.5 rounded-lg font-bold text-xs flex items-center justify-center gap-2 bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      Locked · {formatEmbargoTime(opensAt)} ({embargoCountdown(opensAt)})
                    </span>
                  </Button>
                ) : isParent ? (
                  <Button variant="success" fullWidth onClick={() => setCurrentView('parent-mirror')}>
                    <span>View Child's Results</span>
                  </Button>
                ) : (
                  <Button variant="primary" fullWidth onClick={() => startCBTTest(test)}>
                    <Play className={`w-3.5 h-3.5 ${isAIBooster ? 'fill-slate-950' : 'fill-white'}`} />
                    <span>Start CBT Test</span>
                  </Button>
                )}
              </div>
            </AnimatedCard>
            </StaggerItem>
          );
        })}
      </StaggerList>
      <Pager
        page={testPage.page}
        pageSize={testPage.pageSize}
        total={testPage.total}
        noun="tests"
        onPageChange={(p) => { testPage.setPage(p); if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        className="mt-4"
      />
      </>
      )}
    </div>
    </PageLoadFade>
  );
};
