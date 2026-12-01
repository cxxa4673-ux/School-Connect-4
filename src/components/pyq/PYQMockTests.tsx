import { TemplateButton } from '../ui/TemplateButton';
import React, { useMemo, useState } from 'react';
import { ClipboardList, Lock, Play, Search, Target, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { examMatches } from '../../lib/pyqExamMatch';
import { createTestAudienceGate } from '../../lib/testListAudience';
import { paperStatus } from '../../lib/testAudience';
import { embargoOpensAt, formatEmbargoTime, isTestEmbargoed } from '../../lib/testEmbargo';
import { useClientPage } from '../../lib/useClientPage';
import { Pager } from '../ui/Pager';
import { StructuredSeries } from '../preparation/StructuredSeries';
import type { Test, TestAttempt } from '../../types';

const FILTERS = ['All Mocks', 'Full Syllabus', 'Part Tests', 'PYQ CBT Mode', 'Completed'] as const;
type Filter = typeof FILTERS[number];

/** A real, exam-scoped catalogue. Paper permissions and attempt caps match TestSeriesList. */
export const PYQMockTests: React.FC = () => {
  const { tests, testAttempts, currentUser, currentExam, institution, startCBTTest,
    viewAttemptResult, resumablePaper, resumePaper, testPaperNotice, clearTestPaperNotice,
    setCurrentView } = useApp();
  const [filter, setFilter] = useState<Filter>('All Mocks');
  const [search, setSearch] = useState('');
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const audience = createTestAudienceGate(currentUser, institution, testAttempts);
  const papers = (tests || []).filter(t => !t.id.startsWith('practice_') && audience.canSee(t) && examMatches(t.targetExam, currentExam));
  const paperIds = new Set(papers.map(t => t.id));
  const attempts = (testAttempts || []).filter(a => a.userId === currentUser.id && paperIds.has(a.testId) && !!a.completedAt);
  const latestByTest = new Map<string, TestAttempt>();
  for (const attempt of attempts) {
    const previous = latestByTest.get(attempt.testId);
    if (!previous || Date.parse(attempt.completedAt) > Date.parse(previous.completedAt)) latestByTest.set(attempt.testId, attempt);
  }
  const filtered = papers.filter(t => {
    const matches = filter === 'All Mocks' || (filter === 'Full Syllabus' && t.testType === 'Full Mock') ||
      (filter === 'Part Tests' && t.testType === 'Part Test') || (filter === 'PYQ CBT Mode' && t.testType === 'PYQ Paper') ||
      (filter === 'Completed' && latestByTest.has(t.id));
    return matches && `${t.title} ${t.targetExam} ${t.testType}`.toLowerCase().includes(search.trim().toLowerCase());
  });
  const page = useClientPage(filtered, 24, `${currentExam}|${filter}|${search}`);
  const best = attempts.reduce<TestAttempt | null>((a, b) => !a || b.score > a.score ? b : a, null);
  const attempted = attempts.reduce((sum, a) => sum + (a.attemptedQuestions || 0), 0);
  const correct = attempts.reduce((sum, a) => sum + (a.correctAnswers || 0), 0);
  const accuracy = attempted ? `${(100 * correct / attempted).toFixed(1)}%` : '—';

  return <section className="pyq-mocks" aria-label="Mock tests">
    <div className="pyq-mock-toolbar">
      <div className="pyq-mock-filters" aria-label="Mock test filters">{FILTERS.map(f => <TemplateButton type="button" key={f} aria-pressed={filter === f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f}</TemplateButton>)}</div>
      <label className="pyq-mock-search"><Search size={17} aria-hidden="true"/><span className="sr-only">Search mock tests</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search mock tests..." /></label>
    </div>
    <div className="pyq-mock-summary" aria-label="Mock test summary">
      <div><span className="pyq-mock-summary-icon cyan"><ClipboardList size={17}/></span><p>Tests Taken: <strong>{attempts.length}</strong></p></div>
      <div><span className="pyq-mock-summary-icon green"><Trophy size={17}/></span><p>Best Score: <strong>{best ? `${best.score} / ${best.maxScore}` : '—'}</strong></p></div>
      <div><span className="pyq-mock-summary-icon purple"><Target size={17}/></span><p>Avg Accuracy: <strong>{accuracy}</strong></p></div>
    </div>
    {testPaperNotice && <div className="pyq-mock-notice" role="status">{testPaperNotice}<TemplateButton type="button" onClick={clearTestPaperNotice}>Dismiss</TemplateButton></div>}
    {filtered.length ? <div className="pyq-mock-grid">{page.visible.map(test => <MockCard key={test.id} test={test} latest={latestByTest.get(test.id)} left={audience.attemptsLeftFor(test)} locked={isTestEmbargoed(test, currentUser)} resumable={resumablePaper?.test.id === test.id} onResume={resumePaper} onStart={() => startCBTTest(test)} onReport={a => viewAttemptResult(a)} isParent={currentUser.role === 'parent'} onParent={() => setCurrentView('parent-mirror')}/>)}</div> : <div className="pyq-mock-empty"><strong>No mock tests match your search or filter.</strong><p>{papers.length ? 'Try another filter or search.' : `Published tests for ${currentExam} will appear here when available.`}</p></div>}
    <Pager page={page.page} pageSize={page.pageSize} total={page.total} onPageChange={page.setPage} noun="tests" className="pyq-mock-pager" />
    <div className="pyq-mock-collections"><TemplateButton type="button" aria-expanded={collectionsOpen} onClick={() => setCollectionsOpen(!collectionsOpen)}>{collectionsOpen ? 'Hide test collections' : 'Explore test collections'}</TemplateButton>{collectionsOpen && <StructuredSeries />}</div>
  </section>;
};

function MockCard({test, latest, left, locked, resumable, onResume, onStart, onReport, isParent, onParent}: {
  test: Test; latest?: TestAttempt; left: number | null; locked: boolean; resumable: boolean;
  onResume: () => void; onStart: () => void; onReport: (a: TestAttempt) => void; isParent: boolean; onParent: () => void;
}) {
  const counts = useMemo(() => {
    const subjects = new Map<string, number>();
    for (const q of test.questions || []) if (q.subject) subjects.set(q.subject, (subjects.get(q.subject) || 0) + 1);
    return [...subjects.entries()];
  }, [test.questions]);
  const closedAt = test.closesAt ? Date.parse(test.closesAt) : NaN;
  const closed = paperStatus(test) === 'closed' || (Number.isFinite(closedAt) && closedAt < Date.now());
  const exhausted = left !== null && left <= 0;
  const opens = embargoOpensAt(test);
  const unavailable = closed ? 'Closed' : exhausted ? 'All attempts used' : locked ? `Locked${opens !== null ? ` · ${formatEmbargoTime(opens)}` : ''}` : null;
  const label = resumable ? 'In Progress' : latest ? 'Completed' : test.testType === 'Full Mock' ? 'Full Syllabus' : test.testType === 'PYQ Paper' ? 'PYQ CBT' : test.testType;
  const tone = resumable ? 'amber' : latest ? 'green' : test.testType === 'PYQ Paper' ? 'purple' : 'cyan';
  const count = test.questions?.length || test.questionCount;
  const progress = latest && latest.maxScore > 0 ? Math.max(0, Math.min(100, latest.score / latest.maxScore * 100)) : 0;
  return <article className="pyq-mock-card">
    <div><h3>{test.title}</h3><span className={`pyq-mock-badge ${tone}`}>{label}</span>
      <p className="pyq-mock-meta">{count == null ? 'Question count unavailable' : `${count} Qs`} · {test.totalMarks} Marks · {test.durationMinutes} mins</p>
      {latest && !resumable ? <div className="pyq-mock-result"><p>Score: {latest.score} / {latest.maxScore}{latest.percentile != null ? ` · ${latest.percentile}%ile` : ''}</p><div className="pyq-mock-progress" role="progressbar" aria-label={`${test.title} score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><span style={{width:`${progress}%`}} /></div></div> : counts.length > 0 ? <div className="pyq-mock-subjects">{counts.map(([subject, n]) => <span key={subject}>{subject} {n}</span>)}</div> : <p className="pyq-mock-status">{resumable ? 'Saved paper ready to resume' : 'Not Attempted'}</p>}
    </div>
    <div className="pyq-mock-actions">{latest && <TemplateButton type="button" className="pyq-secondary" onClick={() => onReport(latest)}>View Report</TemplateButton>}
      {isParent ? <TemplateButton type="button" className="pyq-secondary" onClick={onParent}>View Child's Results</TemplateButton> : resumable ? <TemplateButton type="button" className="pyq-primary" onClick={onResume}><Play size={15}/> Resume</TemplateButton> : unavailable ? <TemplateButton type="button" className="pyq-secondary" disabled><Lock size={15}/>{unavailable}</TemplateButton> : <TemplateButton type="button" className="pyq-primary" onClick={onStart}><Play size={15}/>{latest ? 'Re-attempt' : 'Start CBT'}</TemplateButton>}
    </div>
  </article>;
}
