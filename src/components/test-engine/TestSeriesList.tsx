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
import { PageLoadFade, AnimatedCard, StaggerList, StaggerItem } from '../ui/animations';
import { Button } from '../ui/Button';
import { Pager } from '../ui/Pager';
import { useClientPage } from '../../lib/useClientPage';
import { examMatches } from '../../lib/pyqExamMatch';
import { isSchoolLinked, testFeedFor, type TestFeedSource } from '../../lib/trackRules';
import { createTestAudienceGate } from '../../lib/testListAudience';
import { attemptsLabel, audienceReasonText, paperStatus } from '../../lib/testAudience';
import { ClassroomTestsMobile } from './ClassroomTestsMobile';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';

/**
 * The test catalogue is TWO feeds, and they must not be merged.
 *
 * School feed  — the papers a school publishes for its batches + class-tagged
 *                practice. Matched by INSTITUTION and CLASS.
 * Prep feed    — exam mocks / PYQ papers for the exam the student is working in.
 *                Matched by EXAM.
 * All          — staff and parents previewing everything (previous behaviour).
 *
 * They used to be one list filtered by `examMatches(...) || school || class`, so
 * a school-only student was served another exam's public papers, and the mock
 * builder sat on the classroom screen. `source` picks the feed; leaving it out
 * asks `trackRules.testFeedFor` for the one this account belongs to.
 */
export const TestSeriesList: React.FC<{ source?: TestFeedSource }> = ({ source }) => {
  const {
    tests,
    startCBTTest,
    currentUser,
    currentExam,
    setCurrentView,
    testPaperNotice,
    clearTestPaperNotice,
    institution,
    testAttempts,
  } = useApp();
  // NH4: a parent can open this screen via URL even though it is not in the
  // sidebar — the old Start buttons silently bounced back to the dashboard.
  const isParent = currentUser.role === 'parent';

  const [selectedType, setSelectedType] = useState<'All' | 'Full Mock' | 'Chapter Test' | 'Topic Test' | 'Part Test' | 'PYQ Paper' | 'AI Booster'>('All');
  const [visibility, setVisibility] = useState('All');
  // ONE school rule (trackRules.isSchoolLinked) — this was a hand-written
  // `!!institutionId && !== 'indep'` copy of it.
  const affiliated = isSchoolLinked(currentUser);
  const feed: TestFeedSource = source ?? testFeedFor(currentUser);
  const [searchQuery, setSearchQuery] = useState('');

  /*
   * WHO MAY SEE WHICH PAPER — the same gate the desk list uses.
   *
   * `filterScopedTests` already keeps a student to their own institution, so
   * this screen never showed another school's paper. Inside that school,
   * though, the card list had no class/batch/draft rule at all, so a paper a
   * teacher had targeted at 12B showed up for 12A as well and could be started
   * (`startCBTTest` checks status and the attempt cap, never targeting). The
   * rule now lives in one place — `lib/testAudience` — and is built once per
   * render here, exactly like the desk.
   */
  const audience = createTestAudienceGate(currentUser, institution, testAttempts);

  const isOwnInstitutionTest = (t: (typeof tests)[number]) =>
    affiliated && Boolean(t.institutionId) && t.institutionId === currentUser.institutionId;
  const matchesClass = (t: (typeof tests)[number]) =>
    Boolean(t.standardClass && currentUser.standardClass && t.standardClass === currentUser.standardClass);

  const feedScope = (t: (typeof tests)[number]) => {
    if (!audience.canSee(t)) return false;
    if (feed === 'school') return isOwnInstitutionTest(t) || matchesClass(t);
    if (feed === 'prep') return examMatches(t.targetExam, currentExam);
    return examMatches(t.targetExam, currentExam) || isOwnInstitutionTest(t) || matchesClass(t);
  };

  const filteredTests = tests.filter((t) => {
    if (t.id.startsWith('practice_')) return false;
    if (!feedScope(t)) return false;
    if (affiliated && visibility === 'My Institution' && t.institutionId !== currentUser.institutionId) return false;
    if (affiliated && visibility === 'Public' && t.isPublic !== true && Boolean(t.institutionId)) return false;
    if (selectedType !== 'All' && t.testType !== selectedType) return false;
    if (searchQuery) {
      const text = (t.title + ' ' + t.targetExam).toLowerCase();
      if (!text.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });
  // What the header's launch button may start — the same feed the student is
  // looking at. It used to look for ANY exam-matching paper in the database,
  // so a school-only student's "quick mock" was another exam's paper.
  // A paper with no attempts left is not "startable": the Start button would
  // only raise a notice. The card still lists it (history stays reachable).
  const startable = tests.filter(
    (t) => !t.id.startsWith('practice_') && feedScope(t) && audience.attemptsLeftFor(t) !== 0,
  );
  // 24 cards a page: the catalogue now carries hundreds of PYQ papers.
  const testPage = useClientPage(filteredTests, 24, `${feed}|${currentExam}|${selectedType}|${visibility}|${searchQuery}`);
  const mobilePortal = useIsMobilePortal();

  if (mobilePortal) {
    return (
      <ClassroomTestsMobile
        tests={testPage.visible}
        affiliated={affiliated}
        feed={feed}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        page={testPage.page + 1}
        totalPages={testPage.totalPages}
        setPage={(next) => testPage.setPage(next - 1)}
        pageSize={testPage.pageSize}
        totalTests={testPage.total}
        audience={{
          canSee: (test) => audience.canSee(test),
          attemptsUsed: (id) => audience.attemptsUsed(id),
          attemptsLeftFor: (test) => audience.attemptsLeftFor(test),
        }}
        startable={startable}
      />
    );
  }

  return (
    <PageLoadFade>
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Banner */}
      <div className="test-catalogue-banner p-5 rounded-xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950 border border-blue-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              {feed === 'prep' ? 'Mock Tests & Series' : feed === 'school' ? 'Classroom Tests' : 'Test Series'}
            </span>
            <span className="text-xs text-slate-400 font-mono">Authentic NTA CBT Interface</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            {feed === 'prep'
              ? 'Standard Mock Tests & AI Boosters'
              : feed === 'school'
                ? affiliated
                  ? "Your school's tests, series & CBT engine"
                  : 'Your class & board practice papers'
                : 'Every published test you can see'}
          </h1>
          <p className="text-xs text-slate-300">
            {feed === 'school'
              ? 'Papers your school (or a class-tagged public paper) publishes, in the same NTA CBT interface — timer, +4 / -1 marking and a full analysis afterwards.'
              : 'Real-time timer countdowns, negative marking simulation (+4 / -1), and instant AI weakness diagnosis.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isParent ? (
            <Button variant="success" onClick={() => setCurrentView('parent-mirror')}>
              <span>View Child's Results</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={!startable.length}
              title={startable.length ? 'Start an available paper' : feed === 'school' ? 'No school / class paper is open to you yet.' : 'No published tests for this exam yet. Use the custom-test builder below.'}
              onClick={() => {
                const fullMock = startable.find(t => t.testType === 'Full Mock') || startable[0];
                if (fullMock) startCBTTest(fullMock);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shadow-blue-600/30"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{feed === 'school' ? 'Launch a School Paper' : 'Launch Quick Mock Test'}</span>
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
      {/* Exam-side tools. The custom builder assembles a paper from the EXAM
          question bank, so it belongs to the prep feed only (that is also how
          it was gated as `context === 'prep'` before). */}
      {feed === 'prep' && <CustomTestBuilder />}
      {/* "Explore test collections" groups papers by the CURRENT EXAM label —
          exam content, so it is hidden in the school feed and lives with the
          mocks instead (PYQ → Mocks renders this component with source="prep"). */}
      {feed !== 'school' && <StructuredSeries />}
      {/* Filter & Search Bar */}
      <div className="test-catalogue-filters p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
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
            aria-label="Search test name"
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
          {/* The old copy ("Aapne koi test publish nahi kiya") was written for the
              PUBLISHER, so a student staring at an empty list was told they had
              not published anything. Say what is actually missing, per feed. */}
          <p className="text-slate-200 text-sm font-bold">
            {feed === 'prep'
              ? `${currentExam} ke liye abhi koi test publish nahi hua`
              : feed === 'school' && !affiliated
                ? 'Koi school paper nahi mila — aur ye account kisi school se juda nahi hai'
                : feed === 'school'
                  ? 'Abhi koi school / class paper publish nahi hua'
                  : 'Test Series khali hai — koi fake test nahi'}
          </p>
          <p className="text-slate-500 text-xs">
            {feed === 'prep'
              ? 'Mock bank sirf published papers dikhata hai — fresh deploy me 0. Exam ya chapter choose karke apna custom paper banao (Custom Test Builder upar hai).'
              : feed === 'school' && !affiliated
                ? 'Classroom Tests usi paper ko dikhate hain jo aapke school ne aapke batch ke liye publish kiya ho. School-Connect ID se school join karne par wo papers yahan aa jayenge.'
                : feed === 'school'
                  ? 'Aapke school ne abhi is class ke liye koi paper publish nahi kiya. Publish hote hi yahan dikhega — fresh deploy = 0.'
                  : 'Aapne koi test publish nahi kiya. Admin console → Test Composer se test publish hote hi yahan dikhega. Fresh deploy = 0.'}
          </p>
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
          // Lifecycle + attempt policy. A closed or capped-out paper keeps its
          // card (the reason is useful) but its Start control must be disabled:
          // the attempt cannot be created, and a live button that always fails
          // is a dead end.
          const closeMs = test.closesAt ? Date.parse(test.closesAt) : NaN;
          const closed =
            paperStatus(test) === 'closed' || (Number.isFinite(closeMs) && closeMs < Date.now());
          const used = audience.attemptsUsed(test.id);
          const left = audience.attemptsLeftFor(test);
          const exhausted = left !== null && left <= 0;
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
                    className={`text-xs font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${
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
                {affiliated && <div className="flex gap-2 text-xs mt-1">{test.institutionId === currentUser.institutionId && <span className="rounded bg-amber-950 text-amber-200 px-2 py-1">🏫 Your Institution</span>}{test.isPublic === true && <span className="rounded bg-slate-700 text-slate-200 px-2 py-1">Public</span>}</div>}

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
                    <span className="text-xs text-slate-400 block">Questions</span>
                    <span className="font-bold text-white font-mono">{test.questions?.length || test.questionCount || 0}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-800/80 border border-slate-700/80">
                    <span className="text-xs text-slate-400 block">Time</span>
                    <span className="font-bold text-emerald-400 font-mono">{test.durationMinutes}m</span>
                  </div>
                  <div className="p-2 rounded bg-slate-800/80 border border-slate-700/80">
                    <span className="text-xs text-slate-400 block">Total Marks</span>
                    <span className="font-bold text-blue-400 font-mono">{test.totalMarks}</span>
                  </div>
                </div>

                {closed ? (
                  <Button variant="ghost"
                    type="button"
                    disabled
                    title={audienceReasonText('closed')}
                    className="w-full py-2.5 rounded-lg font-bold text-xs flex items-center justify-center gap-2 bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Closed</span>
                  </Button>
                ) : exhausted ? (
                  <Button variant="ghost"
                    type="button"
                    disabled
                    title={`This paper allows ${test.maxAttempts} attempt${test.maxAttempts === 1 ? '' : 's'} and you have used them.`}
                    className="w-full py-2.5 rounded-lg font-bold text-xs flex items-center justify-center gap-2 bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All attempts used</span>
                  </Button>
                ) : locked && opensAt !== null ? (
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
                {!closed && !exhausted && attemptsLabel(test.maxAttempts, used) && (
                  <p className="text-xs text-center text-slate-400">{attemptsLabel(test.maxAttempts, used)}</p>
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
