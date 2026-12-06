import React, { useState } from 'react';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import { TestScorecardMobile } from './TestScorecardMobile';
import { formatAppDate, formatAppDateTime } from '../../lib/appDate';
import { userFacingMessage } from '../../lib/userFacingError';
import {
  evaluateObjectiveAnswer,
  isMultiCorrectQuestion,
  normalizeIndices,
  optionLetters,
  resolveSelectedIndices,
  responseIsAnswered,
} from '../../lib/multiCorrect';
import { SolutionPanel } from '../study/SolutionPanel';
import { useApp } from '../../context/AppContext';
import { TestAttempt } from '../../types';
import { CircleCheck as CheckCircle2, Circle as XCircle, TriangleAlert as AlertTriangle, Sparkles, RotateCcw, BookOpen, ArrowRight, MessageSquare, Circle as HelpCircle, MessageCircle, Play } from 'lucide-react';
import { SAMPLE_SCORECARD_TEST } from '../../data/sampleScorecard';
import { fetchOptionStats, type OptionStats } from '../../services/platformContentService';
import { buildTargetedPracticeTest, deriveScorecardInsights } from '../../lib/scorecardInsights';
import { shareToWhatsApp } from '../../utils/whatsappShare';
import { exportTestResults } from '../../utils/pdfExport';
import { RichText } from '../../utils/mathRenderer';
import { requestRevisionOpen } from '../../lib/studyHandoff';
import { Button } from '../ui/Button';
import { ParentScorecardDetail } from '../dashboard/ParentScorecardDetail';

export const TestResultView: React.FC = () => {
  const { testAttempts, currentAttempt, tests, startCBTTest, setCurrentView, viewAttemptResult, triggerAIQuickPrompt, openChatWithTeacher, openDirectChat, currentUser } = useApp();
  const isParentViewer = currentUser?.role === 'parent';

  const [filterSubject, setFilterSubject] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Correct' | 'Incorrect' | 'Unattempted'>('All');
  const [expandedSolutions, setExpandedSolutions] = useState<{ [qId: string]: boolean }>({});
  const [doubtErr, setDoubtErr] = useState<string | null>(null);

  const latestAttempt: TestAttempt | undefined = currentAttempt || testAttempts[0];

  // ExamGoal-style peer stats: "kitne % logo ne kaunsa option chuna". Aggregate
  // only (server counts every attempt of this paper, no user ids). Bahut kam
  // attempts pe distribution misleading hoti hai, isliye MIN ke neeche hidden.
  const [optionStats, setOptionStats] = useState<OptionStats | null>(null);
  const OPTION_STATS_MIN_ATTEMPTS = 3;
  React.useEffect(() => {
    const testId = latestAttempt?.testId;
    if (!testId || !currentUser) return;
    let alive = true;
    void (async () => {
      const res = await fetchOptionStats(testId, currentUser as unknown as Record<string, unknown>);
      if (alive && res.ok && res.data) {
        setOptionStats(res.data.attempts >= OPTION_STATS_MIN_ATTEMPTS ? res.data : null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [latestAttempt?.testId, currentUser]);

  if (!latestAttempt) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <h2 className="text-lg font-bold text-white">No Test Results Found</h2>
        <Button variant="ghost"
          onClick={() => setCurrentView(isParentViewer ? 'parent-mirror' : 'test-series')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
        >
          {isParentViewer ? 'Back to Dashboard' : 'Take a CBT Mock Test'}
        </Button>
      </div>
    );
  }

  // NM1: refresh / deep-link lands here with no currentAttempt. Showing
  // testAttempts[0] silently was wrong whenever [0] wasn't the attempt the
  // viewer meant (multi-child parent, or any user with 2+ papers) — so with
  // more than one candidate, ask instead of guessing.
  if (!currentAttempt && testAttempts.length > 1) {
    return (
      <div className="space-y-4 max-w-2xl mx-auto pb-10">
        <div className="p-5 rounded-xl bg-slate-900 border border-slate-800">
          <h2 className="text-base font-bold text-white">Which scorecard do you want to open?</h2>
          <p className="text-xs text-slate-400 mt-1">
            This page was opened directly, so pick the attempt to review.
          </p>
        </div>
        <div className="space-y-2.5">
          {testAttempts.map((att) => (
            <Button variant="ghost"
              key={att.id}
              onClick={() => viewAttemptResult(att)}
              className="w-full text-left p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-blue-500/60 transition flex items-center justify-between gap-3"
            >
              <span>
                <span className="block text-sm font-bold text-white">{att.testTitle}</span>
                <span className="block text-xs text-slate-400 font-mono mt-0.5">
                  {formatAppDate(att.completedAt)} · {att.correctAnswers}/{att.totalQuestions} correct
                </span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-lg font-black text-blue-400">
                  {att.score} <span className="text-xs font-normal text-slate-400">/ {att.maxScore}</span>
                </span>
                <span className="block text-xs font-bold text-emerald-400">{att.accuracy}%</span>
              </span>
            </Button>
          ))}
        </div>
      </div>
    );
  }

  // Never fall back to an unrelated paper: showing another test's questions
  // as "solutions" for this attempt is worse than showing none. The one
  // exception is the explicitly labelled walkthrough, whose paper is bundled
  // alongside it and is never inserted into the user's history.
  const testConfig =
    tests.find((t) => t.id === latestAttempt.testId) ||
    (latestAttempt.isSample && latestAttempt.testId === SAMPLE_SCORECARD_TEST.id ? SAMPLE_SCORECARD_TEST : undefined);
  // History must survive deleted/unloaded papers and ephemeral practice sets.
  const snapshots = Object.values(latestAttempt.questionResponses || {})
    .map((response) => response.questionSnapshot).filter((q): q is NonNullable<typeof q> => Boolean(q));
  const questions = snapshots.length ? snapshots : testConfig?.questions || [];
  const resultMarksPerQuestion =
    testConfig?.marksPerQuestion ??
    (latestAttempt.totalQuestions > 0 ? latestAttempt.maxScore / latestAttempt.totalQuestions : 4);
  const resultNegativeMarks =
    testConfig?.negativeMarks ??
    (latestAttempt.incorrectAnswers > 0
      ? Math.max(0, (latestAttempt.correctAnswers * resultMarksPerQuestion - latestAttempt.score) / latestAttempt.incorrectAnswers)
      : 0);
  const formatMark = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  const insights = deriveScorecardInsights(latestAttempt);
  const targetedPractice = testConfig
    ? buildTargetedPracticeTest(
        latestAttempt,
        testConfig,
        (Number.isFinite(Date.parse(latestAttempt.completedAt)) ? Date.parse(latestAttempt.completedAt) : Date.now()) + 1
      )
    : null;

  const launchTargetedPractice = () => {
    if (!targetedPractice) {
      setDoubtErr('No answer-key-backed questions are available for a targeted drill from this scorecard.');
      return;
    }
    startCBTTest(targetedPractice);
  };

  const toggleSolution = (qId: string) => {
    setExpandedSolutions((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const filteredQuestions = questions.filter((q) => {
    if (filterSubject !== 'All' && q.subject !== filterSubject) return false;
    const resp = latestAttempt.questionResponses?.[q.id];
    // Determine answered + correctness in a type-aware way: numerical uses
    // numericalAnswer + tolerance, single_correct a scalar selection and
    // multi_correct (WBJEE Category III) the ticked SET, with partial credit.
    const answered = responseIsAnswered(resp);
    // The recorded verdict wins: in Supabase mode the questions arrive with
    // the answer key stripped, so recomputing here would mark everything
    // wrong. Recompute only for legacy attempts that stored no verdict.
    const correct = typeof resp?.isCorrect === 'boolean'
      ? resp.isCorrect
      : evaluateObjectiveAnswer(q, resp, { full: 1, negative: 0 }).outcome === 'correct';
    if (filterStatus === 'Correct' && !correct) return false;
    if (filterStatus === 'Incorrect' && (correct || !answered)) return false;
    if (filterStatus === 'Unattempted' && answered) return false;
    return true;
  });

  const mobilePortal = useIsMobilePortal();
  // The phone scorecard rebuilds the hero + AI diagnostic; the per-question
  // review it shows is the DESKTOP review node, so solutions, option stats and
  // the teacher-doubt actions stay exactly one implementation.
  const mobileReview = (
    <div className="space-y-2">
      {!testConfig && questions.length === 0 && (
        <p className="smp-note text-smp-amber">
          The question paper for “{latestAttempt.testTitle}” is not available on this device, so per-question
          review is hidden. Your score summary is still correct.
        </p>
      )}
      {filteredQuestions.length === 0 ? (
        <p className="smp-card smp-card--pad text-xs text-smp-ink3">No question matches these filters.</p>
      ) : filteredQuestions.map((q, idx) => {
        const resp = latestAttempt.questionResponses?.[q.id];
        const answered = responseIsAnswered(resp);
        const correct = typeof resp?.isCorrect === 'boolean'
          ? resp.isCorrect
          : evaluateObjectiveAnswer(q, resp, { full: 1, negative: 0 }).outcome === 'correct';
        const markLine = !resp
          ? 'Not attempted'
          : correct
            ? `+${formatMark(resultMarksPerQuestion)} marks`
            : answered
              ? `−${formatMark(resultNegativeMarks)} marks`
              : 'Not attempted';
        return (
          <article key={q.id} className="smp-card smp-card--pad">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-smp-ink">Q{idx + 1} · {q.subject}</span>
              <span className={`smp-pill ${!answered ? 'smp-pill--muted' : correct ? 'smp-pill--emerald' : 'smp-pill--amber'}`}>
                {!answered ? 'Skipped' : correct ? 'Correct' : 'Wrong'}
              </span>
            </div>
            <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-smp-ink2">{q.questionText}</p>
            <p className="mt-0.5 text-xs text-smp-ink4">{q.chapter ? `${q.chapter} · ` : ''}{markLine}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Button
                type="button" variant="secondary" className="smp-btn smp-btn--sm"
                aria-expanded={Boolean(expandedSolutions[q.id])}
                onClick={() => toggleSolution(q.id)}
              >
                {expandedSolutions[q.id] ? 'Hide solution' : 'View solution'}
              </Button>
              <Button
                type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-brand"
                onClick={() => triggerAIQuickPrompt(`Explain the solution and intuition for this question: "${q.questionText}"`)}
              >
                <Sparkles size={11} aria-hidden="true" /> AI tutor
              </Button>
              {!isParentViewer && (
                <Button
                  type="button" variant="ghost" className="smp-btn smp-btn--sm"
                  onClick={async () => {
                    setDoubtErr('');
                    try {
                      const res = await openChatWithTeacher(
                        q.subject,
                        undefined,
                        `Sir/Ma'am, I have a doubt regarding this ${q.subject} test question from chapter ${q.chapter} (${q.topic}): "${q.questionText}"`,
                      );
                      if (!res.ok) setDoubtErr(res.message);
                    } catch (err) {
                      setDoubtErr(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                    }
                  }}
                >
                  Ask faculty
                </Button>
              )}
            </div>
            {expandedSolutions[q.id] && (
              <p className="mt-1.5 rounded-lg bg-smp-card2 p-2 text-xs leading-relaxed text-smp-ink2">
                {correct ? 'You marked the accepted answer for this question.' : 'Full solution walkthrough is in the desktop review; use the AI tutor for a step-by-step explanation here.'}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );

  if (mobilePortal) {
    return (
      <TestScorecardMobile
        summary={{
          title: latestAttempt.testTitle,
          exam: latestAttempt.targetExam,
          completedAt: latestAttempt.completedAt,
          score: latestAttempt.score,
          maxScore: latestAttempt.maxScore,
          percentile: latestAttempt.percentile ?? null,
          accuracy: latestAttempt.accuracy,
          attempted: latestAttempt.attemptedQuestions,
          totalQuestions: latestAttempt.totalQuestions,
          correct: latestAttempt.correctAnswers,
          incorrect: latestAttempt.incorrectAnswers,
          isSample: Boolean(latestAttempt.isSample),
        }}
        summaryText={insights.summary}
        strongest={insights.strongest}
        priority={insights.priority}
        pacing={insights.pacing}
        canRetake={Boolean(testConfig) && !isParentViewer}
        onRetake={() => { if (testConfig) startCBTTest(testConfig); }}
        onShare={() => shareToWhatsApp({
          type: 'test_result',
          studentName: latestAttempt.userName || currentUser?.name || 'Student',
          data: {
            subject: latestAttempt.targetExam,
            testTitle: latestAttempt.testTitle,
            score: latestAttempt.score,
            maxScore: latestAttempt.maxScore,
            accuracy: latestAttempt.accuracy,
            percentile: latestAttempt.percentile ?? 'N/A',
          },
        })}
        onPdf={() => exportTestResults(latestAttempt, latestAttempt.userName || currentUser?.name || 'Student')}
        onBack={() => setCurrentView(isParentViewer ? 'parent-mirror' : 'test-series')}
        onTargetedPractice={!isParentViewer && targetedPractice ? launchTargetedPractice : null}
        targetedCount={targetedPractice?.questions.length || 0}
        onDiagnostic={() => triggerAIQuickPrompt(
          `Post-test diagnostic for my "${latestAttempt.testTitle}" (${latestAttempt.targetExam}) attempt: ` +
          `I scored ${latestAttempt.score}/${latestAttempt.maxScore}, accuracy ${latestAttempt.accuracy}%, ` +
          `${latestAttempt.correctAnswers} correct and ${latestAttempt.incorrectAnswers} wrong. ` +
          `${insights.summary} ${insights.priority} Give me the exact chapters to revise this week and one drill for each.`,
        )}
        doubtErr={doubtErr}
        onDismissDoubt={() => setDoubtErr(null)}
        subjectOptions={['Physics', 'Chemistry', 'Mathematics', 'Biology'].filter((name) =>
          questions.some((q) => q.subject === name) || true,
        )}
        filterSubject={filterSubject}
        setFilterSubject={setFilterSubject}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        review={mobileReview}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {doubtErr && (
        <div className="mb-3 p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 text-xs flex items-start justify-between gap-3">
          <span>{doubtErr}</span>
          <Button variant="ghost" onClick={() => setDoubtErr(null)} className="text-rose-300 hover:text-white font-bold shrink-0">Dismiss</Button>
        </div>
      )}
      {latestAttempt.isSample && (
        <div role="status" className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/35 text-xs text-purple-100">
          <strong>Sample scorecard walkthrough — not your result.</strong>{' '}
          It is not included in your test history, percentile, streak or analytics. Use it to explore insights, solutions and targeted practice.
        </div>
      )}
      {/* Parent summary uses the same selected attempt and actions; the detailed review below remains shared. */}
      {isParentViewer ? <ParentScorecardDetail attempt={latestAttempt}
        onPdf={() => exportTestResults(latestAttempt, latestAttempt.userName || 'Student')}
        onShare={() => shareToWhatsApp({ type: 'test_result', studentName: latestAttempt.userName || 'Student', data: {
          subject: latestAttempt.targetExam, testTitle: latestAttempt.testTitle, score: latestAttempt.score,
          maxScore: latestAttempt.maxScore, accuracy: latestAttempt.accuracy, percentile: latestAttempt.percentile ?? 'N/A',
        } })}
        onDashboard={() => setCurrentView('parent-mirror')}/>
      : <div className="p-6 rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 border border-slate-700/80 shadow-xl text-white">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-700/60 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Scorecard Evaluated
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {formatAppDateTime(latestAttempt.completedAt)}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              {latestAttempt.testTitle}
            </h1>
            <p className="text-xs text-slate-300">
              Exam: {latestAttempt.targetExam} • Candidate: {latestAttempt.userName}
            </p>
          </div>

          <div className={`flex items-center gap-3 ${isParentViewer ? 'parent-result-actions' : ''}`}>
            {testConfig && !isParentViewer && (
              <Button variant="ghost"
                onClick={() => startCBTTest(testConfig)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retake Test</span>
              </Button>
            )}
            {/* Share result on WhatsApp */}
            <Button variant="ghost"
              onClick={() =>
                shareToWhatsApp({
                  type: 'test_result',
                  studentName: latestAttempt.userName || currentUser?.name || 'Student',
                  data: {
                    subject: latestAttempt.targetExam,
                    testTitle: latestAttempt.testTitle,
                    score: latestAttempt.score,
                    maxScore: latestAttempt.maxScore,
                    accuracy: latestAttempt.accuracy,
                    percentile: latestAttempt.percentile ?? 'N/A',
                  },
                })
              }
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share</span>
            </Button>
            {/* Download PDF scorecard */}
            <Button variant="ghost"
              onClick={() => exportTestResults(latestAttempt, latestAttempt.userName || currentUser?.name || 'Student')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>PDF</span>
            </Button>
            <Button variant="ghost"
              onClick={() => setCurrentView(isParentViewer ? 'parent-mirror' : 'test-series')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition"
            >
              <span>{isParentViewer ? 'Back to Dashboard' : 'Back to Tests'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* 5 Big Score Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-5">
          <div className="text-center sm:text-left">
            <span className="text-xs font-medium text-slate-400 uppercase">Total Marks</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-blue-400 mt-0.5">
              {latestAttempt.score} <span className="text-xs text-slate-400 font-normal">/ {latestAttempt.maxScore}</span>
            </div>
          </div>

          <div className="text-center sm:text-left">
            <span className="text-xs font-medium text-slate-400 uppercase">Percentile</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-purple-400 mt-0.5">
              {latestAttempt.percentile !== null && latestAttempt.percentile !== undefined ? (
                <>{latestAttempt.percentile} <span className="text-xs font-mono font-normal">%ile</span></>
              ) : (
                <span className="text-xs font-semibold text-slate-400">
                  Not enough attempts yet
                </span>
              )}
            </div>
          </div>

          <div className="text-center sm:text-left">
            <span className="text-xs font-medium text-slate-400 uppercase">Accuracy</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400 mt-0.5">
              {latestAttempt.accuracy}%
            </div>
          </div>

          <div className="text-center sm:text-left">
            <span className="text-xs font-medium text-slate-400 uppercase">Attempted / Total</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-300 mt-0.5">
              {latestAttempt.attemptedQuestions} <span className="text-xs text-slate-400 font-normal">/ {latestAttempt.totalQuestions}</span>
            </div>
          </div>

          <div className="text-center sm:text-left">
            <span className="text-xs font-medium text-slate-400 uppercase">Correct / Wrong</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-200 mt-0.5">
              <span className="text-emerald-400">{latestAttempt.correctAnswers}</span> / <span className="text-rose-400">{latestAttempt.incorrectAnswers}</span>
            </div>
          </div>
        </div>
      </div>}

      {/* Provider-independent completed-test analytics and next action. */}
      <section className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4" aria-labelledby="completed-test-analytics-title">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 id="completed-test-analytics-title" className="text-sm font-bold text-white uppercase tracking-wide">
              Completed-Test Analytics Summary
            </h2>
            <p className="mt-1 text-xs text-slate-300">{insights.summary}</p>
          </div>
          {!isParentViewer && targetedPractice && (
            <Button variant="ghost"
              type="button"
              onClick={launchTargetedPractice}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-md"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Targeted Practice ({targetedPractice.questions.length} Q{targetedPractice.questions.length === 1 ? '' : 's'})
            </Button>
          )}
        </div>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg bg-emerald-950/25 border border-emerald-500/25 p-3">
            <span className="block text-xs uppercase tracking-wider font-bold text-emerald-400">Strongest section</span>
            <p className="mt-1.5 text-slate-200 leading-relaxed">{insights.strongest}</p>
          </div>
          <div className="rounded-lg bg-rose-950/25 border border-rose-500/25 p-3">
            <span className="block text-xs uppercase tracking-wider font-bold text-rose-400">First review priority</span>
            <p className="mt-1.5 text-slate-200 leading-relaxed">{insights.priority}</p>
          </div>
          <div className="rounded-lg bg-blue-950/25 border border-blue-500/25 p-3">
            <span className="block text-xs uppercase tracking-wider font-bold text-blue-400">Pacing</span>
            <p className="mt-1.5 text-slate-200 leading-relaxed">{insights.pacing}</p>
          </div>
        </div>
        {!testConfig && questions.length === 0 && (
          <p className="text-xs text-amber-300">
            The original paper is not available on this device, so targeted question practice cannot be built from this attempt.
          </p>
        )}
      </section>

      {/* AI Pro-Active Weakness Diagnostic Banner */}
      {latestAttempt.aiAnalysisError && !latestAttempt.aiAnalysis && (
        <div
          role="status"
          className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs leading-relaxed text-amber-200"
        >
          <span className="font-bold">AI weakness analysis nahi ho payi</span> — {latestAttempt.aiAnalysisError}. Test
          result aur score par koi asar nahi pada; analysis baad me dobara try kiya ja sakta hai.
        </div>
      )}
      {latestAttempt.aiAnalysis && (
        <div className="p-5 rounded-xl bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 border border-blue-500/40 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-400" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                Connect AI Pro-Active Weakness Diagnostic
              </h2>
            </div>
            <span className="text-xs px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-medium font-mono">
              Auto-Generated
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-800/80 border border-slate-700/80 text-xs text-slate-200 leading-relaxed">
            <strong className="text-blue-300 block mb-1">AI Recommendation & Strategy:</strong>
            {latestAttempt.aiAnalysis.recommendation || 'Focus on reviewing missed concepts and practicing timed questions.'}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {/* Weak Topics */}
            <div className="p-3.5 rounded-lg bg-rose-950/30 border border-rose-500/30 space-y-1.5">
              <span className="font-bold text-rose-400 flex items-center gap-1">
                <AlertTriangle className="w-4 h-4" />
                Detected Weak Areas:
              </span>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {latestAttempt.aiAnalysis.weakTopics?.map((t, idx) => (
                  <li key={idx} className="font-medium text-rose-200">{t}</li>
                ))}
              </ul>
            </div>

            {/* Strengths */}
            <div className="p-3.5 rounded-lg bg-amber-950/30 border border-amber-500/30 space-y-1.5">
              <span className="font-bold text-amber-400 flex items-center gap-1">
                <HelpCircle className="w-4 h-4" />
                Speed & Pacing Insight:
              </span>
              <p className="text-slate-300 leading-relaxed">
                {latestAttempt.aiAnalysis.speedInsight || 'Good steady pace observed.'}
              </p>
            </div>

            {/* Spaced Repetition Advice */}
            <div className="p-3.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 space-y-1.5">
              <span className="font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                Suggested Revision Queue:
              </span>
              <ul className="list-disc list-inside text-slate-300 space-y-1">
                {latestAttempt.aiAnalysis.suggestedRevisionQueue?.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Quick AI Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {!isParentViewer && targetedPractice && (
              <Button variant="ghost"
                onClick={launchTargetedPractice}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Targeted Practice on Mistakes</span>
              </Button>
            )}
            {!isParentViewer && !latestAttempt.isSample && (
              <Button variant="ghost"
                type="button"
                onClick={() => {
                  requestRevisionOpen({ tab: 'weak', autoBuild: true });
                  setCurrentView('revise');
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-lg shadow-violet-600/20 transition"
                data-testid="scorecard-weak-pack"
                title="Weak-topic cards, mind map, revision notes, 7-day plan and a booster test for the chapters you lost marks in — saved in Revise"
              >
                <Sparkles className="w-4 h-4" />
                <span>Build Weak-Topic AI Pack</span>
              </Button>
            )}
            <Button variant="ghost"
              onClick={() => triggerAIQuickPrompt(`Give me a 1-page formula and trick revision sheet for ${latestAttempt.aiAnalysis?.weakTopics?.[0] || 'the topics I missed in this test'}`)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold transition"
            >
              Get Formula Sheet for Weak Topics
            </Button>
          </div>
        </div>
      )}

      {/* Subject-Wise Performance Table */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <h2 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
          Subject-Wise Performance Breakdown
        </h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 uppercase text-xs">
              <th className="py-2.5 px-3">Subject Section</th>
              <th className="py-2.5 px-3">Attempted</th>
              <th className="py-2.5 px-3">Correct</th>
              <th className="py-2.5 px-3">Accuracy</th>
              <th className="py-2.5 px-3">Marks Obtained</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {Object.entries(latestAttempt.subjectScores || {}).map(([sub, scoreObj]) => {
              const acc = scoreObj.attempted > 0 ? Math.round((scoreObj.correct / scoreObj.attempted) * 100) : 0;
              return (
                <tr key={sub} className="hover:bg-slate-800/40">
                  <td className="py-3 px-3 font-bold text-white">{sub}</td>
                  <td className="py-3 px-3 text-slate-300 font-mono">{scoreObj.attempted}</td>
                  <td className="py-3 px-3 text-emerald-400 font-bold font-mono">{scoreObj.correct}</td>
                  <td className="py-3 px-3 font-bold text-blue-400">{acc}%</td>
                  <td className="py-3 px-3 font-bold text-slate-100 font-mono">
                    {scoreObj.score} / {scoreObj.total}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Question-By-Question Detailed Solutions Review */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
          <h2 className="text-sm font-bold text-white uppercase tracking-wide">
            Question-by-Question Detailed Review & Solutions ({filteredQuestions.length})
          </h2>

          <div className="flex items-center gap-2 text-xs">
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none"
            >
              <option value="All">All Subjects</option>
              <option value="Physics">Physics</option>
              <option value="Chemistry">Chemistry</option>
              <option value="Mathematics">Mathematics</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e: any) => setFilterStatus(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Correct">Correct Only</option>
              <option value="Incorrect">Incorrect Only</option>
              <option value="Unattempted">Unattempted Only</option>
            </select>
          </div>
        </div>

        {/* Questions Render */}
        {!testConfig && questions.length === 0 && (
          <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>The question paper for “{latestAttempt.testTitle}” is not available on this device, so per-question review is hidden. Your score summary above is still correct.</span>
          </div>
        )}
        <div className="space-y-4">
          {filteredQuestions.map((q, idx) => {
            const resp = latestAttempt.questionResponses?.[q.id];
            const isNumerical = q.questionType === 'numerical';
            const options = Array.isArray(q.options) ? q.options : [];
            // Answer-key sources: the server's post-submit snapshot (Supabase
            // mode) wins; the local question copy is the fallback.
            const multi = isMultiCorrectQuestion(q);
            const correctIdx = resp?.correctOptionIndex ?? q.correctOptionIndex;
            const correctNum = resp?.correctNumericalAnswer ?? q.numericalAnswer;
            const explanation = resp?.explanation ?? q.explanation;
            // Multi key: the post-submit array wins, then the local copy's.
            const correctSet = resp?.bonus ? [] : normalizeIndices(resp?.correctOptionIndices).length
              ? normalizeIndices(resp?.correctOptionIndices)
              : normalizeIndices(q.correctOptionIndices).length
                ? normalizeIndices(q.correctOptionIndices)
                : normalizeIndices(correctIdx);
            const userChoice = isNumerical ? resp?.numericalAnswer : resp?.selectedOption;
            const userSet = multi ? resolveSelectedIndices(resp) : [];
            const hasAnswered = responseIsAnswered(resp);
            const isCorrect = typeof resp?.isCorrect === 'boolean'
              ? resp.isCorrect
              : evaluateObjectiveAnswer(q, resp, { full: 1, negative: 0 }).outcome === 'correct';
            // WBJEE Category III partial credit — recorded at submit time
            // (`awarded`), so the badge can name the marks it actually earned.
            const isPartial = resp?.partial === true;
            const isExp = expandedSolutions[q.id];
            // Stable numbering: the filtered list re-indexes, so look up the
            // question's position in the original paper.
            const qNum = questions.findIndex((x) => x.id === q.id) + 1 || idx + 1;

            return (
              <div
                key={q.id}
                className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-3"
              >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-blue-400 font-mono">Q{qNum}.</span>
                    <span className="text-slate-300 font-semibold">{q.chapter}</span>
                    <span className="text-slate-500 font-normal">({q.topic})</span>
                  </div>

                  <div>
                    {resp?.bonus ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">Official bonus (+{formatMark(resp.awarded ?? 0)})</span>
                    ) : hasAnswered ? (
                      isCorrect ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct (+{formatMark(resp?.awarded ?? resultMarksPerQuestion)})
                        </span>
                      ) : isPartial ? (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Partial (+{formatMark(resp?.awarded ?? 0)})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5" /> Incorrect {typeof resp?.awarded === 'number' ? `(${formatMark(resp.awarded)})` : resultNegativeMarks > 0 ? `(-${formatMark(resultNegativeMarks)})` : '(0)'}
                        </span>
                      )
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-semibold">
                        Unattempted (0)
                      </span>
                    )}
                  </div>
                </div>

                {/* Statement */}
                <div className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed select-text">
                  <RichText text={q.questionText} />
                </div>

                {/* Options */}
                {!isNumerical && options.length === 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    Options were not saved with this question, so only the solution is shown.
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {(!isNumerical ? options : []).map((opt, optIdx) => {
                    // NH5: highlight from the snapshot-first key (Supabase mode
                    // strips answer keys from the question bank, so the local
                    // key alone left the right option unmarked forever).
                    // Multi-correct compares against the whole key SET and the
                    // whole ticked set instead of a single index.
                    const isRight = correctSet.includes(optIdx);
                    const isChosen = multi ? userSet.includes(optIdx) : optIdx === userChoice;
                    const wrongTick = multi && isChosen && !isRight;

                    let badge = 'bg-slate-800/60 border-slate-700 text-slate-300';
                    // Category III partial credit: a correct tick that was NOT
                    // the full set stays amber ("you got this much right")
                    // instead of being painted as a wrong answer.
                    if (isRight && isChosen && isPartial) badge = 'bg-amber-950/60 border-amber-500 text-amber-100 font-bold';
                    else if (isRight) badge = 'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold';
                    else if (wrongTick) badge = 'bg-rose-950/60 border-rose-500 text-rose-200 font-bold';

                    return (
                      <div key={optIdx} className={`p-2.5 rounded-lg border flex items-start gap-2 ${badge}`}>
                        <span className="w-5 h-5 rounded-full border border-slate-600 flex items-center justify-center font-mono text-xs font-bold">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <div className="flex-1 min-w-0"><RichText text={opt} /></div>
                        {isRight && <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${isPartial && isChosen ? 'text-amber-400' : 'text-emerald-400'}`} />}
                        {isRight && !isChosen && multi && <span className="text-xs text-emerald-300 shrink-0">missed</span>}
                        {wrongTick && <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                      </div>
                    );
                  })}
                </div>

                {/* Peer stats: ExamGoal jaisa "kaunsa option kitne % logo ne chuna".
                    Distribution ek learning signal hai — popular trap options
                    dikhte hain. Chhote attempt counts pe hidden. */}
                {!isNumerical && optionStats && optionStats.distribution[q.id] && (
                  <div className="pt-2.5 mt-0.5 border-t border-slate-800/70 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      📊 {optionStats.attempts} attempts — kaunsa option kitne % logo ne chuna
                    </p>
                    {options.map((opt, i) => {
                      const counts: Record<string, number> = optionStats.distribution[q.id] || {};
                      const totalChoices = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
                      const c = counts[String(i)] || 0;
                      const pct = Math.round((c / totalChoices) * 100);
                      return (
                        <div key={i} className="flex items-center gap-2 text-xs">
                          <span className={`w-4 font-mono font-bold ${correctSet.includes(i) ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {String.fromCharCode(65 + i)}
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${correctSet.includes(i) ? 'bg-emerald-500/70' : 'bg-slate-600'}`}
                              style={{ width: `${Math.max(2, pct)}%` }}
                            />
                          </div>
                          <span className={`w-9 text-right font-mono ${i === userChoice ? 'text-indigo-300 font-bold' : 'text-slate-400'}`}>
                            {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Multi-correct: name both sets — "A, C" beats a row of ticks. */}
                {multi && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`px-2.5 py-1 rounded-lg border font-mono ${
                      !hasAnswered
                        ? 'bg-slate-800/60 border-slate-700 text-slate-400'
                        : isCorrect
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                          : isPartial
                            ? 'bg-amber-950/60 border-amber-500 text-amber-100'
                            : 'bg-rose-950/60 border-rose-500 text-rose-200'
                    }`}>
                      Your answer: {userSet.length ? optionLetters(userSet) : '—'}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg border font-mono bg-emerald-950/60 border-emerald-500 text-emerald-200">
                      Correct: {optionLetters(correctSet) || '—'}
                    </span>
                  </div>
                )}

                {/* Numerical: show your answer next to the correct value (was hidden). */}
                {isNumerical && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`px-2.5 py-1 rounded-lg border font-mono ${hasAnswered ? (isCorrect ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200' : 'bg-rose-950/60 border-rose-500 text-rose-200') : 'bg-slate-800/60 border-slate-700 text-slate-400'}`}>
                      Your answer: {hasAnswered ? String(userChoice) : '—'}
                    </span>
                    {correctNum !== undefined && (
                      <span className="px-2.5 py-1 rounded-lg border font-mono bg-emerald-950/60 border-emerald-500 text-emerald-200">
                        Correct: {String(correctNum)}
                      </span>
                    )}
                  </div>
                )}

                {/* Action footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                  <Button variant="ghost"
                    onClick={() => toggleSolution(q.id)}
                    className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{isExp ? 'Hide Step-by-Step Solution' : 'View Step-by-Step Solution'}</span>
                  </Button>

                  <div className="flex items-center gap-3">
                    {isParentViewer ? (
                      <Button variant="ghost"
                        onClick={async () => {
                          setDoubtErr(null);
                          const code = (latestAttempt.userSchoolConnectId || '').trim();
                          if (!code) {
                            setDoubtErr('This attempt has no student ID on it, so the chat cannot be opened.');
                            return;
                          }
                          let res: Awaited<ReturnType<typeof openDirectChat>>;
                          try {
                            res = await openDirectChat(
                            code,
                            latestAttempt.userName,
                            `Hi ${latestAttempt.userName || 'beta'}, I was looking at your “${latestAttempt.testTitle}” result — let's discuss the ${q.subject} questions.`
                          );
                          } catch (err) {
                            // A throw here left the button doing nothing at all.
                            setDoubtErr(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                            return;
                          }
                          if (!res.ok) setDoubtErr(res.message);
                        }}
                        className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Discuss with Child</span>
                      </Button>
                    ) : (
                      <Button variant="ghost"
                        onClick={async () => {
                          setDoubtErr('');
                          let res: Awaited<ReturnType<typeof openChatWithTeacher>>;
                          try {
                            res = await openChatWithTeacher(
                            q.subject,
                            undefined,
                            `Sir/Ma'am, I have a doubt regarding this ${q.subject} test question from chapter ${q.chapter} (${q.topic}): "${q.questionText}"`
                          );
                          } catch (err) {
                            // A throw here left the button doing nothing at all.
                            setDoubtErr(userFacingMessage(String((err as Error)?.message || err), 'Chat khul nahi paya — connection check karke dobara try karein.'));
                            return;
                          }
                          if (!res.ok) setDoubtErr(res.message);
                        }}
                        className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Ask Faculty Doubt</span>
                      </Button>
                    )}

                    <Button variant="ghost"
                      onClick={() => triggerAIQuickPrompt(`Explain the solution and intuition for this question: "${q.questionText}"`)}
                      className="text-purple-400 hover:text-purple-300 font-semibold flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Tutor</span>
                    </Button>
                  </div>
                </div>

                {/* Solution Body */}
                {isExp && (
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 space-y-2 mt-2">
                    <span className="font-bold text-white block">Step-by-step Solution:</span>
                    {/* BUG-FIX (2026-09-12 audit): this rendered the raw `q.explanation`
                        and ignored the computed `explanation` above — in Supabase mode
                        the local question bank carries no answer keys (safe view), so
                        the review screen showed an empty solution even though the
                        server's post-submit snapshot had one. */}
                    <SolutionPanel
                      subject={q.subject}
                      chapter={q.chapter}
                      topic={q.topic}
                      questionText={q.questionText}
                      explanation={explanation}
                      finalAnswer={
                        resp?.bonus ? 'Official bonus — marks to all' : isNumerical
                          ? correctNum !== undefined
                            ? String(correctNum)
                            : undefined
                          : correctIdx !== undefined && options[correctIdx] !== undefined
                            ? `Option ${String.fromCharCode(65 + correctIdx)} — ${options[correctIdx]}`
                            : undefined
                      }
                      tone="dark"
                    />
                    {q.formulaUsed && (
                      <span className="inline-block text-xs font-mono bg-slate-900 text-slate-300 px-2 py-0.5 rounded border border-slate-800 mt-1">
                        Formula: {q.formulaUsed}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
