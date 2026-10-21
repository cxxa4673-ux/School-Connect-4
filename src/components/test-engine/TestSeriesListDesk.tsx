import { CustomTestBuilder } from '../preparation/CustomTestBuilderDesk';
import { StructuredSeries } from '../preparation/StructuredSeriesDesk';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Lock, Play, Search } from 'lucide-react';
import {
  embargoCountdown,
  embargoOpensAt,
  formatEmbargoTime,
  isTestEmbargoed,
} from '../../lib/testEmbargo';
import { PageLoadFade, StaggerList, StaggerItem } from '../ui/animations';

import { Pager } from '../ui/Pager';
import { Button } from '../ui/Button';
import { useClientPage } from '../../lib/useClientPage';
import { examMatches } from '../../lib/pyqExamMatch';
import { isSchoolLinked, testFeedFor, type TestFeedSource } from '../../lib/trackRules';
import {
  attemptsLabel,
  attemptsLeft,
  audienceLabel,
  audienceReasonText,
  paperStatus,
  resolveAudience,
} from '../../lib/testAudience';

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

  /*
   * WHO MAY SEE WHICH PAPER — `src/lib/testAudience.ts`, not this file.
   *
   * A paper can target a class and, inside it, specific batches (12A but not
   * 12B) or a batch the campus admin assigned it to. Before this, the feed only
   * matched `institutionId` (and a `standardClass` that the database never
   * stored), so every batch saw every paper.
   */
  const viewerBatches = React.useMemo(() => {
    const fromProfile = Array.isArray(currentUser.enrolledBatches) ? [...currentUser.enrolledBatches] : [];
    const roster = Array.isArray(institution?.enrolledStudents) ? institution.enrolledStudents : [];
    const code = String(currentUser.schoolConnectId || '').trim().toUpperCase();
    for (const row of roster) {
      if (!row?.batchId) continue;
      if (code && String(row.studentId || '').trim().toUpperCase() === code && !fromProfile.includes(row.batchId)) {
        fromProfile.push(row.batchId);
      }
    }
    return fromProfile;
  }, [currentUser.enrolledBatches, currentUser.schoolConnectId, institution?.enrolledStudents]);

  const viewer = {
    id: currentUser.id,
    role: currentUser.role,
    institutionId: currentUser.institutionId,
    standardClass: currentUser.standardClass,
    schoolConnectId: currentUser.schoolConnectId,
    batchIds: viewerBatches,
  };

  /** Batches the campus admin explicitly assigned this paper to. */
  const assignedBatchesFor = (testId: string): string[] =>
    (Array.isArray(institution?.batches) ? institution.batches : [])
      .filter((batch) => Array.isArray(batch.assignedTests) && batch.assignedTests.includes(testId))
      .map((batch) => batch.id);

  /** Only a student is gated by the new rule; staff/parent paths are unchanged. */
  const canSee = (test: (typeof tests)[number]): boolean => {
    if (currentUser.role !== 'student') return true;
    return resolveAudience({
      paper: test,
      viewer,
      assignedBatchIds: assignedBatchesFor(test.id),
    }).visible;
  };

  /** How many attempts this student has already recorded for a paper. */
  const attemptsUsed = (testId: string): number =>
    (testAttempts || []).filter((attempt) => attempt.testId === testId && attempt.userId === currentUser.id).length;
  const [searchQuery, setSearchQuery] = useState('');

  const isOwnInstitutionTest = (t: (typeof tests)[number]) =>
    affiliated && Boolean(t.institutionId) && t.institutionId === currentUser.institutionId;
  const matchesClass = (t: (typeof tests)[number]) =>
    Boolean(t.standardClass && currentUser.standardClass && t.standardClass === currentUser.standardClass);

  const feedScope = (t: (typeof tests)[number]) => {
    if (!canSee(t)) return false;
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
  const startable = tests.filter((t) => !t.id.startsWith('practice_') && feedScope(t));
  // 24 cards a page: the catalogue now carries hundreds of PYQ papers.
  const testPage = useClientPage(filteredTests, 24, `${feed}|${currentExam}|${selectedType}|${visibility}|${searchQuery}`);

  return (
    <PageLoadFade>
    <div className="space-y-6 pb-10">
      <div className="page-head">
        <div className="page-head-text">
          <span className="eyebrow">
            {feed === 'prep' ? 'Mock Tests & Series' : feed === 'school' ? 'Classroom Tests' : 'Test Series'}
          </span>
          <h1>
            {feed === 'prep'
              ? 'Standard Mock Tests & AI Boosters'
              : feed === 'school'
                ? affiliated
                  ? "Your school's tests, series & CBT engine"
                  : 'Your class & board practice papers'
                : 'Every published test you can see'}
          </h1>
          <p className="lede">
            {feed === 'school'
              ? 'Papers your school (or a class-tagged public paper) publishes, in the same NTA CBT interface — timer, +4 / -1 marking and a full analysis afterwards.'
              : 'Real-time timer countdowns, negative marking simulation (+4 / -1), and instant AI weakness diagnosis.'}
          </p>
          <p className="gb-note mt-2 font-mono">Authentic NTA CBT Interface</p>
        </div>
        <div className="page-head-actions">
          {isParent ? (
            <button type="button" className="btn btn-success" onClick={() => setCurrentView('parent-mirror')}>
              View Child&apos;s Results
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!startable.length}
              title={startable.length ? 'Start an available paper' : feed === 'school' ? 'No school / class paper is open to you yet.' : 'No published tests for this exam yet. Use the custom-test builder below.'}
              onClick={() => {
                const fullMock = startable.find(t => t.testType === 'Full Mock') || startable[0];
                if (fullMock) startCBTTest(fullMock);
              }}
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{feed === 'school' ? 'Launch a School Paper' : 'Launch Quick Mock Test'}</span>
            </button>
          )}
        </div>
      </div>

      {/* NH4: role-note — tests are taken from the child's login; the scorecards live on the Parent Mirror. */}
      {isParent && (
        <div className="gb-alert-card">
          <p className="gb-alert-title">Signed in as a parent</p>
          <p className="gb-note mt-1">
            Mock tests are taken from your child&apos;s login, so there&apos;s nothing to start here. Review their
            scorecards and AI diagnostics on the{' '}
            <button
              type="button"
              className="gb-inline-link"
              onClick={() => setCurrentView('parent-mirror')}
            >
              Parent Mirror dashboard
            </button>
            .
          </p>
        </div>
      )}

      {affiliated && (
        <div className="seg" role="group" aria-label="Test visibility">
          {['All', 'My Institution', 'Public'].map(v => (
            <button
              type="button"
              key={v}
              className="seg-btn"
              aria-pressed={visibility === v}
              onClick={() => setVisibility(v)}
            >
              {v}
            </button>
          ))}
        </div>
      )}

      {/* Exam-side tools. The custom builder assembles a paper from the EXAM
          question bank, so it belongs to the prep feed only (that is also how
          it was gated as `context === 'prep'` before). */}
      {feed === 'prep' && <div className="gb-legacy"><CustomTestBuilder /></div>}
      {/* "Explore test collections" groups papers by the CURRENT EXAM label —
          exam content, so it is hidden in the school feed and lives with the
          mocks instead (PYQ → Mocks renders this component with source="prep"). */}
      {feed !== 'school' && <div className="gb-legacy"><StructuredSeries /></div>}

      {/* Filter & Search */}
      <section className="card-desk">
        <div className="toolbar toolbar-inset">
          <div className="seg seg-sm" role="group" aria-label="Test type">
            {(['All', 'Full Mock', 'Chapter Test', 'Topic Test', 'Part Test', 'PYQ Paper', 'AI Booster'] as const).map((type) => (
              <button
                type="button"
                key={type}
                className="seg-btn"
                aria-pressed={selectedType === type}
                onClick={() => setSelectedType(type)}
              >
                {type}
              </button>
            ))}
          </div>
          <div className="toolbar-field toolbar-grow">
            <label htmlFor="test-search">Search test name</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="test-search"
                type="text"
                placeholder="Search test name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="form-control pl-9"
              />
            </div>
          </div>
        </div>
        <p className="gb-note">
          {filteredTests.length} paper{filteredTests.length === 1 ? '' : 's'} in this feed
        </p>
      </section>

      {testPaperNotice && (
        <div className="gb-alert-card flex items-start justify-between gap-3" role="status">
          <span className="gb-note">{testPaperNotice}</span>
          <button type="button" className="btn btn-outline btn-sm" onClick={clearTestPaperNotice}>
            Dismiss
          </button>
        </div>
      )}

      {/* Test Cards Grid — ZERO-FAKE */}
      {filteredTests.length === 0 ? (
        <section className="card-desk">
          <p className="card-title">
            {feed === 'prep'
              ? `${currentExam} ke liye abhi koi test publish nahi hua`
              : feed === 'school' && !affiliated
                ? 'Koi school paper nahi mila — aur ye account kisi school se juda nahi hai'
                : feed === 'school'
                  ? 'Abhi koi school / class paper publish nahi hua'
                  : 'Test Series khali hai — koi fake test nahi'}
          </p>
          <p className="gb-note mt-2">
            {feed === 'prep'
              ? 'Mock bank sirf published papers dikhata hai — fresh deploy me 0. Exam ya chapter choose karke apna custom paper banao (Custom Test Builder upar hai).'
              : feed === 'school' && !affiliated
                ? 'Classroom Tests usi paper ko dikhate hain jo aapke school ne aapke batch ke liye publish kiya ho. School-Connect ID se school join karne par wo papers yahan aa jayenge.'
                : feed === 'school'
                  ? 'Aapke school ne abhi is class ke liye koi paper publish nahi kiya. Publish hote hi yahan dikhega — fresh deploy = 0.'
                  : 'Aapne koi test publish nahi kiya. Admin console → Test Composer se test publish hote hi yahan dikhega. Fresh deploy = 0.'}
          </p>
        </section>
      ) : (
      <>
      <StaggerList className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {testPage.visible.map((test) => {
          const isAIBooster = test.testType === 'AI Booster';
          // A scheduled paper is announced but not openable until its time —
          // the author and staff preview it as before (see lib/testEmbargo).
          const locked = isTestEmbargoed(test, currentUser);
          const opensAt = embargoOpensAt(test);
          // Lifecycle + attempt policy (migration 20261020110000). A closed
          // paper stays on the card with its reason; it just cannot be started.
          const status = paperStatus(test);
          const closeMs = test.closesAt ? Date.parse(test.closesAt) : NaN;
          const closed = status === 'closed' || (Number.isFinite(closeMs) && closeMs < Date.now());
          const used = attemptsUsed(test.id);
          const left = attemptsLeft(test.maxAttempts, used);
          const exhausted = left !== null && left <= 0;
          const scopeLabel = audienceLabel(test, (id) => institution?.batches?.find((b) => b.id === id)?.name);
          return (
            <StaggerItem key={test.id} className="h-full">
            <article className="class-card h-full flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className={`chip ${isAIBooster ? 'chip-marking' : 'chip-emerald'}`}>
                    {test.testType}
                  </span>
                  <span className="class-meta font-mono">{test.targetExam}</span>
                </div>

                <h3 className="class-name leading-snug">{test.title}</h3>
                {scopeLabel && (
                  <p className="class-meta" data-testid="paper-scope">{scopeLabel}</p>
                )}
                {affiliated && (
                  <div className="flex flex-wrap gap-2">
                    {test.institutionId === currentUser.institutionId && (
                      <span className="chip chip-quiet">🏫 Your institution</span>
                    )}
                    {test.isPublic === true && <span className="chip chip-quiet">Public</span>}
                  </div>
                )}

                <p className="gb-note line-clamp-2">
                  {Array.isArray(test.instructions) && test.instructions.length > 0
                    ? test.instructions.join(' • ')
                    : 'Standard examination format with real-time timer countdown.'}
                </p>
              </div>

              <div className="pt-3 border-t border-[color:var(--line-soft)]">
                <div className="grid grid-cols-3 gap-2 text-center mb-3">
                  <div className="p-2 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                    <span className="class-meta block">Questions</span>
                    <span className="font-bold font-mono">{test.questions?.length || test.questionCount || 0}</span>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                    <span className="class-meta block">Time</span>
                    <span className="font-bold font-mono">{test.durationMinutes}m</span>
                  </div>
                  <div className="p-2 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                    <span className="class-meta block">Total Marks</span>
                    <span className="font-bold font-mono">{test.totalMarks}</span>
                  </div>
                </div>

                {closed ? (
                  <Button
                    variant="secondary"
                    fullWidth
                    disabled
                    title={audienceReasonText('closed')}
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Closed</span>
                  </Button>
                ) : exhausted ? (
                  <Button
                    variant="secondary"
                    fullWidth
                    disabled
                    title={`This paper allows ${test.maxAttempts} attempt${test.maxAttempts === 1 ? '' : 's'} and you have used them.`}
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All attempts used</span>
                  </Button>
                ) : locked && opensAt !== null ? (
                  <button
                    type="button"
                    disabled
                    title={`This paper opens ${formatEmbargoTime(opensAt)}`}
                    className="btn btn-outline w-full"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Locked · {formatEmbargoTime(opensAt)} ({embargoCountdown(opensAt)})</span>
                  </button>
                ) : isParent ? (
                  <button type="button" className="btn btn-success w-full" onClick={() => setCurrentView('parent-mirror')}>
                    View Child&apos;s Results
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary w-full" onClick={() => startCBTTest(test)}>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Start CBT Test</span>
                  </button>
                )}
                {!closed && !exhausted && attemptsLabel(test.maxAttempts, used) && (
                  <p className="class-meta text-center mt-1">{attemptsLabel(test.maxAttempts, used)}</p>
                )}
              </div>
            </article>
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
