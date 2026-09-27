import { AccessibleDialog } from '../ui/AccessibleDialog';
import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Question, QuestionResponse, TestAttempt, SubjectName } from '../../types';
import { authorizedFetch, explainAuthFailure } from '../../services/serverAuth';
import { serverDataPlaneAvailable } from '../../lib/config';
import confetti from 'canvas-confetti';
import { Clock, ChevronLeft, ChevronRight, FileText, Send, Layers } from 'lucide-react';
import { RichText } from '../../utils/mathRenderer';
import { embargoCountdown, embargoOpensAt, formatEmbargoTime, isTestEmbargoed } from '../../lib/testEmbargo';

// Helper to read/write the in-progress test from localStorage (crash/refresh safe).
const persistKey = (testId: string) => `sc_active_test_${testId}`;
type SavedState = {
  currentIdx: number;
  secondsRemaining: number;
  responses: { [qId: string]: QuestionResponse };
  startTimestamp: number;
};

function loadSaved(testId: string): SavedState | null {
  try {
    const raw = localStorage.getItem(persistKey(testId));
    return raw ? (JSON.parse(raw) as SavedState) : null;
  } catch {
    return null;
  }
}
function saveState(testId: string, s: SavedState) {
  try {
    localStorage.setItem(persistKey(testId), JSON.stringify(s));
  } catch {
    // ignore quota/parse errors
  }
}
function clearSaved(testId: string) {
  try {
    localStorage.removeItem(persistKey(testId));
  } catch {
    // ignore
  }
}

/**
 * Defensive accessor for the question array (A4).
 *
 * Rows loaded from Supabase predate migration 013 and therefore have no
 * `questions` payload; treating that as an empty array keeps the engine alive
 * instead of throwing `undefined.forEach`.
 */
function safeQuestions(test: { questions?: Question[] | null } | null | undefined): Question[] {
  return Array.isArray(test?.questions) ? (test!.questions as Question[]) : [];
}

/**
 * True only when THIS client actually holds the answer key, i.e. local/demo mode.
 *
 * In Supabase mode questions arrive via `fetchQuestionsSafe()`, which deliberately
 * omits `correctOptionIndex` / `numericalAnswer`. Scoring against those undefined
 * values marks every MCQ wrong (−1 each) and shows a confidently incorrect score,
 * so the caller must show an explicit error state instead (A5.3).
 */
function canScoreLocally(questions: Question[]): boolean {
  if (questions.length === 0) return false;
  return questions.every((q) =>
    q.questionType === 'numerical'
      ? typeof q.numericalAnswer === 'number'
      : typeof q.correctOptionIndex === 'number'
  );
}

export const CBTTestEngine: React.FC = () => {
  const { activeTest, submitTestAttempt, currentUser, setCurrentView, childDisplayName, testPaperLoading } = useApp();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isPaperModalOpen, setIsPaperModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Set when the attempt could NOT be scored — rendered as an explicit error state. */
  const [scoringError, setScoringError] = useState<string | null>(null);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);
  const [responses, setResponses] = useState<{ [qId: string]: QuestionResponse }>({});
  const [initialized, setInitialized] = useState(false);

  // Timestamp-based timer: store the absolute end time; the interval computes
  // remaining from Date.now() so it never drifts, even in a throttled tab.
  const endTimeRef = useRef<number>(0);
  const startTsRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const submittedRef = useRef(false);
  // Always points at the latest handleSubmitTest so the timer's stale closure
  // never submits an outdated snapshot of `responses`.
  const submitLatestRef = useRef<() => void>(() => {});

  // Initialize: restore an in-progress attempt if one exists, else start fresh.
  useEffect(() => {
    // Wait for the paper. Since migration 043 the questions arrive a moment
    // after the test row (`test_paper()` RPC), and initialising against an
    // empty array clamped a resumed attempt back to question 1 and started the
    // timer while the student was still looking at a spinner.
    if (activeTest && !initialized && safeQuestions(activeTest).length > 0) {
      const testId = activeTest.id;
      const saved = loadSaved(testId);
      if (saved && saved.responses && Object.keys(saved.responses).length > 0) {
        // Clamp the resumed index so a stale saved.currentIdx (question count
        // changed between sessions) can never point past the end of the array.
        const clampedIdx = Math.max(0, Math.min(saved.currentIdx || 0, safeQuestions(activeTest).length - 1));
        setCurrentIdx(clampedIdx);
        setSecondsRemaining(saved.secondsRemaining ?? activeTest.durationMinutes * 60);
        setResponses(saved.responses);
        startTsRef.current = saved.startTimestamp || Date.now();
        endTimeRef.current = startTsRef.current + activeTest.durationMinutes * 60 * 1000;
      } else {
        const initial: { [qId: string]: QuestionResponse } = {};
        safeQuestions(activeTest).forEach((q, idx) => {
          initial[q.id] = {
            selectedOption: undefined,
            numericalAnswer: undefined,
            isMarkedForReview: false,
            status: idx === 0 ? 'not_answered' : 'not_visited',
            timeSpentSeconds: 0,
          };
        });
        setResponses(initial);
        startTsRef.current = Date.now();
        endTimeRef.current = startTsRef.current + activeTest.durationMinutes * 60 * 1000;
        setSecondsRemaining(activeTest.durationMinutes * 60);
      }
      setInitialized(true);
    }
    if (!activeTest) {
      setInitialized(false);
      submittedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTest, initialized]);

  // Single mount-time interval that derives remaining time from Date.now().
  useEffect(() => {
    if (!activeTest || !initialized) return;
    const compute = () => {
      const remainMs = endTimeRef.current - Date.now();
      const secs = Math.max(0, Math.floor(remainMs / 1000));
      setSecondsRemaining(secs);
      if (secs <= 0 && !submittedRef.current) {
        // Do NOT set submittedRef here — handleSubmitTest sets it and has its own
        // double-fire guard. Pre-setting it would make handleSubmitTest bail out
        // immediately (no submit on time expiry).
        clearInterval(timerRef.current!);
        submitLatestRef.current();
      }
    };
    compute();
    timerRef.current = setInterval(compute, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTest, initialized]);

  // Persist progress whenever the user actually does something — moves to
  // another question or records an answer.
  //
  // `secondsRemaining` is deliberately NOT a dependency. It ticks every second,
  // so including it re-ran this effect 60 times a minute and JSON.stringify'd
  // the entire `responses` object to localStorage each time. It is also
  // redundant: on resume the timer is rebuilt from `startTimestamp`
  // (endTimeRef = startTimestamp + duration), which is what actually drives the
  // countdown, so the stored seconds are only a first-paint hint.
  useEffect(() => {
    if (!activeTest || !initialized) return;
    saveState(activeTest.id, {
      currentIdx,
      secondsRemaining,
      responses,
      startTimestamp: startTsRef.current,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTest, initialized, currentIdx, responses]);

  // Warn before leaving while a test is in progress.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!activeTest || submittedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [activeTest]);

  // Keep the timer's ref pointed at the latest submit handler. handleSubmitTest
  // is a hoisted function declaration (defined below), so referencing it here is
  // safe. This hook MUST sit above the early returns so the hook count never
  // changes between renders (fixes minified React error #310).
  useEffect(() => {
    submitLatestRef.current = handleSubmitTest;
  });

  // H9: a parent must never sit an attempt — submitting here would record the
  // PARENT's userId as the test-taker and pollute their (and the mirror's)
  // history. Block before init restores/saves anything.
  if (currentUser.role === 'parent') {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <h2 className="text-lg font-bold text-white">Tests are taken from your child’s login</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          {childDisplayName}’s mock tests can only be attempted from their own account — attempts made here
          would be recorded against you, not them.
        </p>
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setCurrentView('parent-mirror')}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold"
          >
            Back to Parent Mirror
          </button>
          <button
            onClick={() => setCurrentView('parent-reports')}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold"
          >
            See past results
          </button>
        </div>
      </div>
    );
  }

  if (!activeTest || !initialized) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <h2 className="text-lg font-bold text-white">No Active Test Selected</h2>
        <button
          onClick={() => setCurrentView('test-series')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
        >
          Browse Test Series
        </button>
      </div>
    );
  }

  // A scheduled paper cannot be opened by a deep link either. The database
  // refuses the paper anyway (migration 043 / `test_paper()`), so without this
  // the student would land on an empty engine instead of a clear sentence.
  if (isTestEmbargoed(activeTest, currentUser)) {
    const opensAt = embargoOpensAt(activeTest);
    return (
      <div className="p-8 text-center space-y-4 max-w-lg mx-auto">
        <h2 className="text-lg font-bold text-amber-300">This paper has not opened yet</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          “{activeTest.title}” opens {opensAt !== null ? formatEmbargoTime(opensAt) : 'later'}
          {opensAt !== null ? ` (${embargoCountdown(opensAt)})` : ''}. Your teacher set that time —
          the questions are not on this device until then.
        </p>
        <button
          onClick={() => setCurrentView('test-series')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
        >
          Back to Test Series
        </button>
      </div>
    );
  }

  const questions = safeQuestions(activeTest);

  // The paper arrives from `test_paper()` a moment after the engine mounts
  // (migration 043 — it is not part of the test row any more). Say "loading"
  // for that moment instead of the hard "no questions" error below.
  if (questions.length === 0 && testPaperLoading) {
    return (
      <div className="p-8 text-center space-y-3 max-w-lg mx-auto">
        <h2 className="text-lg font-bold text-white">Loading the paper…</h2>
        <p className="text-xs text-slate-400">Fetching “{activeTest.title}” from your institution.</p>
      </div>
    );
  }

  // A4: a test whose questions never reached this client cannot be attempted.
  // Show why instead of dereferencing `undefined` below.
  if (questions.length === 0) {
    return (
      <div className="p-8 text-center space-y-4 max-w-lg mx-auto">
        <h2 className="text-lg font-bold text-white">This test has no questions</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          "{activeTest.title}" was loaded without its question paper, so it cannot be started.
          Run migration <span className="font-mono text-cyan-300">013_tests_missing_columns.sql</span> and
          re-save the test, or open a different test.
        </p>
        <button
          onClick={() => setCurrentView('test-series')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
        >
          Back to Test Series
        </button>
      </div>
    );
  }

  // A5.3: an unscoreable attempt gets an honest error state + retry, never a
  // fabricated score.
  if (scoringError) {
    return (
      <div className="p-8 text-center space-y-4 max-w-lg mx-auto">
        <h2 className="text-lg font-bold text-rose-300">We could not score this attempt</h2>
        <p className="text-xs text-slate-400 leading-relaxed">{scoringError}</p>
        <p className="text-[11px] text-slate-500">
          No marks were recorded for this attempt — your answers are still saved locally.
        </p>
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => {
              setScoringError(null);
              void handleSubmitTest();
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
          >
            Retry submission
          </button>
          <button
            onClick={() => setCurrentView('test-series')}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold"
          >
            Back to Test Series
          </button>
        </div>
      </div>
    );
  }

  // Defensive: if the paper ever shrinks under an in-progress attempt,
  // fall back to the last question instead of crashing on `undefined.id`.
  const currentQ = questions[currentIdx] ?? questions[questions.length - 1];
  const currentResp = currentQ ? responses[currentQ.id] : undefined;

  // Subject sections
  const subjectList: SubjectName[] = Array.from(new Set(questions.map((q) => q.subject)));
  const currentSubject = currentQ.subject;

  const formatTimer = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${hrs > 0 ? `${hrs}:` : ''}${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Option selection (MCQ / single_correct / assertion_reason)
  const handleSelectOption = (optIdx: number) => {
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...prev[currentQ.id],
        selectedOption: optIdx,
        numericalAnswer: undefined,
      },
    }));
  };

  // Numeric input for 'numerical' type questions (JEE Advanced / NEET numerical).
  const handleNumericalInput = (value: string) => {
    const parsed = value.trim() === '' ? undefined : Number(value);
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...prev[currentQ.id],
        numericalAnswer: parsed,
      },
    }));
  };

  const handleClearResponse = () => {
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...prev[currentQ.id],
        selectedOption: undefined,
        status: 'not_answered',
      },
    }));
  };

  const handleSaveAndNext = () => {
    setResponses((prev) => {
      const hasAnswer =
        prev[currentQ.id]?.selectedOption !== undefined ||
        prev[currentQ.id]?.numericalAnswer !== undefined;
      return {
        ...prev,
        [currentQ.id]: {
          ...prev[currentQ.id],
          isMarkedForReview: false,
          status: hasAnswer ? 'answered' : 'not_answered',
        },
      };
    });

    if (currentIdx < questions.length - 1) {
      const nextIdx = currentIdx + 1;
      setCurrentIdx(nextIdx);
      // Update next question to not_answered if it was not_visited
      const nextQ = questions[nextIdx];
      if (responses[nextQ.id]?.status === 'not_visited') {
        setResponses((prev) => ({
          ...prev,
          [nextQ.id]: { ...prev[nextQ.id], status: 'not_answered' },
        }));
      }
    }
  };

  const handleMarkForReviewAndNext = () => {
    setResponses((prev) => {
      const hasAnswer =
        prev[currentQ.id]?.selectedOption !== undefined ||
        prev[currentQ.id]?.numericalAnswer !== undefined;
      return {
        ...prev,
        [currentQ.id]: {
          ...prev[currentQ.id],
          isMarkedForReview: true,
          status: hasAnswer ? 'answered_and_marked' : 'marked_for_review',
        },
      };
    });

    if (currentIdx < questions.length - 1) {
      const nextIdx = currentIdx + 1;
      setCurrentIdx(nextIdx);
      const nextQ = questions[nextIdx];
      if (responses[nextQ.id]?.status === 'not_visited') {
        setResponses((prev) => ({
          ...prev,
          [nextQ.id]: { ...prev[nextQ.id], status: 'not_answered' },
        }));
      }
    }
  };

  const handleJumpToQuestion = (idx: number) => {
    if (!Number.isInteger(idx) || idx < 0 || idx >= questions.length) return;
    const targetQ = questions[idx];
    if (responses[targetQ.id]?.status === 'not_visited') {
      setResponses((prev) => ({
        ...prev,
        [targetQ.id]: { ...prev[targetQ.id], status: 'not_answered' },
      }));
    }
    setCurrentIdx(idx);
  };

  // Calculate summary counts
  const respList = Object.values(responses) as QuestionResponse[];
  const answeredCount = respList.filter((r) => r.selectedOption !== undefined || r.numericalAnswer !== undefined).length;
  const markedForReviewCount = respList.filter((r) => r.isMarkedForReview).length;
  const notAnsweredCount = respList.filter((r) => r.status === 'not_answered').length;
  const notVisitedCount = respList.filter((r) => r.status === 'not_visited').length;

  // Submit test and evaluate
  async function handleSubmitTest() {
    if (!activeTest) return;
    if (submittedRef.current) return; // guard against double-fire from timer+click
    submittedRef.current = true;
    setIsSubmitting(true);
    setScoringError(null);

    // Try SERVER-SIDE evaluation first (answers never leave the server).
    let scoringFailure = 'The scoring service did not return a result.';
    // A backend-less deployment has no answer key to score against, so asking it
    // could only produce an error the student cannot act on (it used to answer
    // 401 "Invalid or expired session token." on every Submit). Skip straight to
    // the honest local scoring below, which this client CAN do because the
    // seeded questions carry their key.
    // Scorecard/bookmark drills are deliberately ephemeral and carry answer
    // keys that were revealed only after the original submission. They do not
    // exist in the server's tests table, so sending their ids to /submit can
    // only return "paper not found"; score them through the honest local path.
    const serverScoring = serverDataPlaneAvailable() && !activeTest.localOnly;
    try {
      // A backend-less deployment has no answer key and no scoring service, so
      // asking it could only produce an error — bail out to the local scoring
      // path below instead of costing the student their attempt.
      if (!serverScoring) throw new Error('__local_scoring__');
      // The submit endpoint requires a signed-in session. authorizedFetch()
      // carries whichever credential exists (Supabase JWT or the server's own
      // app session) and retries once after a refresh, so a token that expired
      // while the tab slept no longer costs the student their attempt.
      // `startedAt` is what lets the server compute the real duration, and
      // `profile` is what lets it re-mint an app session when needed.
      const res = await authorizedFetch(
        `/api/tests/${activeTest.id}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            responses,
            questionIds: activeTest.practiceQuestionIds,
            practiceTitle: activeTest.practiceQuestionIds ? activeTest.title : undefined,
            startedAt: new Date(startTsRef.current).toISOString(),
            marksPerQuestion: activeTest.marksPerQuestion ?? 4,
            negativeMarks: activeTest.negativeMarks ?? 1,
          }),
        },
        { profile: currentUser as unknown as Record<string, unknown> }
      );
      const data = await res.json().catch(() => null);
      // A5.2: the endpoint now answers `{ evaluated: false, code, message }` on
      // every failure path, so we can tell the user exactly what went wrong.
      if (!res.ok || !data?.evaluated) {
        scoringFailure =
          // Body-aware on purpose: the parsed `code` is what separates "your
          // session died" from "this server cannot verify logins" — two
          // different fixes, and one of them is not the student's to make.
          res.status === 401 || res.status === 403
            ? explainAuthFailure(res.status, data)
            : data?.message || `The scoring service responded with HTTP ${res.status}.`;
      } else {
        const r = data.result;
        // Merge the server's verdict into each response: per-question
        // correctness + the solution snapshot for the review screen. Without
        // this the review recomputes from stripped questions and shows
        // everything red in Supabase mode.
        const perQ: Record<string, boolean | { isCorrect: boolean }> = r.perQuestionCorrectness || {};
        const solutions: Record<string, { correctOptionIndex?: number | null; numericalAnswer?: number | null; explanation?: string | null }> = r.solutions || {};
        const mergedResponses: typeof responses = {};
        for (const [qid, resp] of Object.entries(responses)) {
          const sol = solutions[qid];
          mergedResponses[qid] = {
            ...resp,
            isCorrect: typeof perQ[qid] === 'boolean' ? perQ[qid] as boolean : (perQ[qid] as { isCorrect: boolean } | undefined)?.isCorrect,
            questionSnapshot: activeTest.questions.find((q) => q.id === qid),
            correctOptionIndex: sol?.correctOptionIndex ?? undefined,
            correctNumericalAnswer: sol?.numericalAnswer ?? undefined,
            explanation: sol?.explanation ?? undefined,
          };
        }
        const fullAttempt: TestAttempt = {
          id: r.attemptId || `attempt_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          testId: activeTest.id,
          testTitle: activeTest.title,
          userId: currentUser.id,
          userSchoolConnectId: currentUser.schoolConnectId,
          // Migration 021: the author's school, so a staff member's client-side
          // filter can scope this attempt to their own institution. The DB
          // trigger re-stamps it from profiles, so this is belt-and-braces.
          institutionId: currentUser.institutionId,
          userName: currentUser.name,
          targetExam: activeTest.targetExam,
          startedAt: new Date(startTsRef.current).toISOString(),
          completedAt: new Date().toISOString(),
          totalQuestions: r.totalQuestions,
          attemptedQuestions: r.attemptedQuestions,
          correctAnswers: r.correctAnswers,
          incorrectAnswers: r.incorrectAnswers,
          unattempted: r.unattempted,
          score: r.score,
          maxScore: r.maxScore,
          accuracy: r.accuracy,
          percentile: r.percentile,
          timeSpentSeconds: Math.max(0, activeTest.durationMinutes * 60 - secondsRemaining),
          subjectScores: r.subjectScores,
          questionResponses: r.questionResponses || mergedResponses,
        } as TestAttempt;
        if (r.accuracy >= 70) { try { confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {} }
        submitTestAttempt(fullAttempt);
        submittedRef.current = true;
        clearSaved(activeTest.id);
        return;
      }
    } catch (err) {
      // The deliberate local-mode skip is not a failure — say nothing scary.
      if ((err as Error)?.message !== '__local_scoring__') {
        scoringFailure = 'Could not reach the scoring service. Check your connection and retry.';
      }
    }

    // A5.3: local scoring is only honest when THIS client holds the answer key
    // (demo/local mode). In Supabase mode the questions arrive without answers, so
    // scoring here would mark every MCQ wrong and show a confidently incorrect
    // score — show an explicit error state instead.
    if (!canScoreLocally(questions)) {
      submittedRef.current = false;
      setIsSubmitting(false);
      setScoringError(scoringFailure);
      return;
    }

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let score = 0;

    const subjectScores: TestAttempt['subjectScores'] = {};
    const incorrectDetails: any[] = [];

    // Marking scheme comes from the test (JEE +4/-1 default); teacher-
    // composed papers carry negativeMarks: 0, matching their instructions.
    const plus = activeTest.marksPerQuestion ?? 4;
    const minus = activeTest.negativeMarks ?? 1;
    questions.forEach((q) => {
      const resp = responses[q.id];
      if (!subjectScores[q.subject]) {
        subjectScores[q.subject] = { attempted: 0, correct: 0, score: 0, total: 0 };
      }
      subjectScores[q.subject]!.total += plus;

      if (resp && (resp.selectedOption !== undefined || resp.numericalAnswer !== undefined)) {
        subjectScores[q.subject]!.attempted += 1;
        // Determine correctness: MCQ uses correctOptionIndex; numerical uses the
        // numeric answer within tolerance.
        let isCorrect = false;
        if (q.questionType === 'numerical') {
          const tolerance = q.numericalTolerance || 0;
          isCorrect =
            resp.numericalAnswer !== undefined &&
            Math.abs(resp.numericalAnswer - (q.numericalAnswer || 0)) <= tolerance;
        } else if (resp.selectedOption !== undefined) {
          isCorrect = resp.selectedOption === q.correctOptionIndex;
        }
        if (isCorrect) {
          correct += 1;
          score += plus;
          subjectScores[q.subject]!.correct += 1;
          subjectScores[q.subject]!.score += plus;
          resp.isCorrect = true;
        } else {
          incorrect += 1;
          score -= minus;
          subjectScores[q.subject]!.score -= minus;
          resp.isCorrect = false;
          incorrectDetails.push({
            subject: q.subject,
            chapter: q.chapter,
            topic: q.topic,
            timeSpent: resp.timeSpentSeconds,
            // The question itself, short. Without this the weakness data could say
            // "Rotational Motion (3 wrong)" and nothing more — no way to point at WHICH
            // one, and no way for the chat to tell "this question" from "that one".
            snippet: String(q.questionText || '').replace(/\s+/g, ' ').slice(0, 160),
            difficulty: q.difficulty,
          });
          // Ride along on the response row too: `question_responses` is jsonb, so the
          // topic survives a reload even though `incorrectDetails` itself is not a column.
          resp.chapter = q.chapter;
          resp.topic = q.topic;
          resp.snippet = String(q.questionText || '').replace(/\s+/g, ' ').slice(0, 160);
        }
      } else {
        unattempted += 1;
      }
    });

    const totalQuestions = questions.length;
    const attemptedCount = correct + incorrect;
    const accuracy = attemptedCount > 0 ? Math.round((correct / attemptedCount) * 100) : 0;
    const maxScore = totalQuestions * plus;
    // Real percentile comes from the server endpoint (ranking vs peers). If the
    // server evaluated client-side (no backend) we leave it null rather than
    // fabricating a misleading number.
    const percentile: number | null = null;

    // Trigger celebratory confetti if score is solid
    if (accuracy >= 70) {
      try {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      } catch {
        // ignore
      }
    }

    const partialAttempt: Partial<TestAttempt> = {
      testId: activeTest.id,
      testTitle: activeTest.title,
      userId: currentUser.id,
      userSchoolConnectId: currentUser.schoolConnectId,
      institutionId: currentUser.institutionId,
      userName: currentUser.name,
      targetExam: activeTest.targetExam,
      startedAt: new Date(Date.now() - (activeTest.durationMinutes * 60 - secondsRemaining) * 1000).toISOString(),
      completedAt: new Date().toISOString(),
      totalQuestions,
      attemptedQuestions: attemptedCount,
      correctAnswers: correct,
      incorrectAnswers: incorrect,
      unattempted,
      score,
      maxScore,
      accuracy,
      percentile,
      // Clamped like the server path: an expired timer must not record a
      // negative duration on the attempt.
      timeSpentSeconds: Math.max(0, activeTest.durationMinutes * 60 - secondsRemaining),
      subjectScores,
      questionResponses: responses,
      // Persisted alongside the attempt: this is the list the AI chat reads to say
      // "you got this one wrong, here is how to fix it". See `src/lib/answerTail.ts`.
      incorrectDetails,
    };

    // A scorecard is durable before any optional AI work. A slow/unavailable
    // provider must never prevent finishing a test or creating its history row.
    const fullAttempt: TestAttempt = {
      ...(partialAttempt as TestAttempt),
      id: `attempt_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      questionResponses: Object.fromEntries(activeTest.questions.map((question) => [question.id, {
        ...responses[question.id], questionSnapshot: question,
      }])),
    };
    submitTestAttempt(fullAttempt);

    // Test complete — clear the in-progress localStorage key.
    submittedRef.current = true;
    clearSaved(activeTest.id);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none">
      {/* Top Exam Header Bar */}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold text-xs uppercase tracking-wide">
            CBT Exam Engine
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-md">
              {activeTest.title}
            </h1>
            <span className="text-[10px] text-slate-400 font-mono">
              Exam: {activeTest.targetExam} • Total Marks: {activeTest.totalMarks}
            </span>
          </div>
        </div>

        {/* Center Countdown Timer */}
        <div className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg border font-mono font-bold text-sm ${
          secondsRemaining < 300
            ? 'bg-rose-500/20 border-rose-500 text-rose-400 animate-pulse'
            : 'bg-slate-800 border-slate-700 text-emerald-400'
        }`}>
          <Clock className="w-4 h-4" />
          <span>{formatTimer(secondsRemaining)}</span>
          <span className="text-[10px] text-slate-400 font-sans hidden sm:inline">Remaining</span>
        </div>

        {/* Right Tools & Submit Action */}
        <div className="flex items-center gap-2">
          {/* Mobile Palette Toggle Button */}
          <button
            onClick={() => setIsMobilePaletteOpen(!isMobilePaletteOpen)}
            className="lg:hidden flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/40 text-xs font-semibold"
            title="Toggle Question Palette"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Q-Grid</span>
          </button>

          <button
            onClick={() => setIsPaperModalOpen(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Question Paper</span>
          </button>

          <button
            onClick={() => setIsSubmitModalOpen(true)}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Submit Test</span>
            <span className="sm:hidden">Submit</span>
          </button>
        </div>
      </header>

      {/* Subject Section Bar */}
      <div className="h-10 bg-slate-900/90 border-b border-slate-800 px-4 flex items-center gap-2 shrink-0">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-2">
          Sections:
        </span>
        {subjectList.map((sub) => {
          const isCurrentSection = currentSubject === sub;
          return (
            <button
              key={sub}
              onClick={() => {
                const firstIdxOfSubject = questions.findIndex((q) => q.subject === sub);
                if (firstIdxOfSubject !== -1) handleJumpToQuestion(firstIdxOfSubject);
              }}
              className={`px-3 py-1 rounded text-xs font-semibold transition ${
                isCurrentSection
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Section {sub}
            </button>
          );
        })}
      </div>

      {/* Main Exam Workspace: Question Area (Left) & Palette (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: Active Question Viewer */}
        <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 overflow-y-auto custom-scrollbar">
          <div className="space-y-4 max-w-4xl">
            {/* Question Info Bar */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-blue-400 font-mono text-sm">
                  Question No. {currentIdx + 1}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-slate-300 font-semibold">{currentQ.chapter}</span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                {/* Badges follow the test's own marking scheme (teacher papers
                    carry negativeMarks: 0) — the old hardcoded +4.0/-1.0 lied
                    on every non-default paper. */}
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono font-bold">
                  +{(activeTest.marksPerQuestion ?? 4).toFixed(1)}
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 font-mono font-bold">
                  -{(activeTest.negativeMarks ?? 1).toFixed(1)}
                </span>
              </div>
            </div>

            {/* Question Text */}
            <div className="text-sm sm:text-base text-slate-100 font-medium leading-relaxed select-text whitespace-pre-line">
              <RichText text={currentQ.questionText} />
            </div>

            {/* Answer Area: numerical input vs MCQ options */}
            {currentQ.questionType === 'numerical' ? (
              <div className="space-y-2.5 pt-2">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Enter your numerical value
                </p>
                <input
                  id="numerical-answer-input"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={currentResp?.numericalAnswer ?? ''}
                  onChange={(e) => handleNumericalInput(e.target.value)}
                  aria-label="Numerical answer" placeholder="e.g. 12.5"
                  className="w-full max-w-xs p-4 rounded-xl border bg-slate-900/90 border-slate-800 text-white text-sm sm:text-base font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 placeholder-slate-600"
                />
              </div>
            ) : (
              <div className="space-y-2.5 pt-2">
                {currentQ.options.map((opt, optIdx) => {
                  const isSelected = currentResp?.selectedOption === optIdx;
                  return (
                    <button
                      key={optIdx}
                      onClick={() => handleSelectOption(optIdx)}
                      className={`w-full p-4 rounded-xl border text-left text-xs sm:text-sm transition flex items-start gap-3.5 min-h-[48px] active:scale-[0.99] cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600/25 border-blue-500 text-white font-semibold shadow-inner ring-1 ring-blue-500/50'
                          : 'bg-slate-900/90 border-slate-800 text-slate-200 hover:bg-slate-850 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs font-mono font-bold shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-blue-600 border-blue-400 text-white shadow-sm shadow-blue-500/50'
                            : 'border-slate-600 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="flex-1 leading-relaxed"><RichText text={opt} /></span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Action Footer - Fixed/Sticky Thumb Zone on Mobile */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 mt-6 border-t border-slate-800/90 bg-slate-950/90 backdrop-blur-md sticky bottom-0 z-20 -mx-4 -mb-4 p-4 sm:static sm:m-0 sm:p-0 sm:border-t safe-area-pb">
            <div className="flex items-center gap-2 flex-1 sm:flex-initial">
              <button
                onClick={handleMarkForReviewAndNext}
                className="flex-1 sm:flex-initial px-3 py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 text-xs font-bold transition active:scale-95 min-h-[42px]"
              >
                <span className="hidden sm:inline">Mark for Review & Next</span>
                <span className="sm:hidden">Mark & Next</span>
              </button>

              <button
                onClick={handleClearResponse}
                className="px-3 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-750 text-slate-300 text-xs font-medium transition active:scale-95 min-h-[42px]"
              >
                Clear
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium disabled:opacity-30 transition active:scale-95 min-h-[42px] min-w-[42px] flex items-center justify-center"
                title="Previous Question"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                onClick={handleSaveAndNext}
                className="flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-lg shadow-blue-600/30 transition active:scale-95 min-h-[42px]"
              >
                <span>Save & Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Authentic Question Palette Sidebar (Responsive Drawer on Mobile, Persistent on Desktop) */}
        <div
          className={`w-full lg:w-72 bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-800 p-4 flex flex-col justify-between shrink-0 overflow-y-auto custom-scrollbar transition-all duration-300 ${
            isMobilePaletteOpen ? 'block' : 'hidden lg:flex'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider">
                Question Palette
              </h2>
              <div className="flex items-center gap-2">
                <span className="font-mono text-blue-400 text-xs">{questions.length} Total</span>
                <button
                  onClick={() => setIsMobilePaletteOpen(false)}
                  className="lg:hidden text-xs text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Status Legend */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-emerald-600 text-white flex items-center justify-center font-mono text-[9px] font-bold">
                  {answeredCount}
                </span>
                <span className="text-slate-300">Answered</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-rose-600 text-white flex items-center justify-center font-mono text-[9px] font-bold">
                  {notAnsweredCount}
                </span>
                <span className="text-slate-300">Not Answered</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-purple-600 text-white flex items-center justify-center font-mono text-[9px] font-bold">
                  {markedForReviewCount}
                </span>
                <span className="text-slate-300">Marked for Review</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-slate-700 text-slate-300 flex items-center justify-center font-mono text-[9px] font-bold">
                  {notVisitedCount}
                </span>
                <span className="text-slate-300">Not Visited</span>
              </div>
            </div>

            {/* Palette Number Grid (1..N) */}
            <div className="pt-2 border-t border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                Choose a Question:
              </span>
              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const resp = responses[q.id];
                  const isCurrent = idx === currentIdx;
                  let colorClass = 'bg-slate-800 text-slate-300 hover:bg-slate-700';

                  if (resp) {
                    if (resp.status === 'answered') colorClass = 'bg-emerald-600 text-white font-bold';
                    else if (resp.status === 'not_answered') colorClass = 'bg-rose-600 text-white font-bold';
                    else if (resp.status === 'marked_for_review') colorClass = 'bg-purple-600 text-white font-bold';
                    else if (resp.status === 'answered_and_marked') colorClass = 'bg-purple-600 text-white font-bold ring-2 ring-emerald-400';
                  }

                  return (
                    <button
                      key={q.id}
                      onClick={() => handleJumpToQuestion(idx)}
                      className={`h-8 rounded text-xs font-mono font-bold transition flex items-center justify-center ${colorClass} ${
                        isCurrent ? 'ring-2 ring-white scale-105' : ''
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800">
            <button
              onClick={() => setIsSubmitModalOpen(true)}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition"
            >
              Submit CBT Test
            </button>
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <AccessibleDialog aria-label="Confirm Test Submission" onClose={() => setIsSubmitModalOpen(false)} dismissible={!isSubmitting} className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-4 shadow-2xl animate-scaleUp">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-emerald-400" />
              <span>Confirm Test Submission</span>
            </h2>

            <div className="space-y-2 text-xs bg-slate-950 p-3.5 rounded-lg border border-slate-800 font-mono">
              <div className="flex justify-between text-slate-300">
                <span>Total Questions:</span>
                <span className="font-bold text-white">{questions.length}</span>
              </div>
              <div className="flex justify-between text-emerald-400 font-bold">
                <span>Answered:</span>
                <span>{answeredCount}</span>
              </div>
              <div className="flex justify-between text-purple-400">
                <span>Marked for Review:</span>
                <span>{markedForReviewCount}</span>
              </div>
              <div className="flex justify-between text-rose-400">
                <span>Unattempted / Not Answered:</span>
                <span>{questions.length - answeredCount}</span>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              Once submitted, Connect AI will instantly evaluate your accuracy, percentile, and generate a customized Weakness Report.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                disabled={isSubmitting}
                onClick={() => setIsSubmitModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Back to Test
              </button>
              <button
                disabled={isSubmitting}
                onClick={handleSubmitTest}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition disabled:opacity-50"
              >
                {isSubmitting ? 'Saving results...' : 'Yes, Submit Test Now'}
              </button>
            </div>
          </AccessibleDialog>
        </div>
      )}

      {/* Question Paper Modal */}
      {isPaperModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <AccessibleDialog aria-label="Full Question Paper Preview" onClose={() => setIsPaperModalOpen(false)} dismissible={true} className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                Full Question Paper Preview
              </h2>
              <button
                onClick={() => setIsPaperModalOpen(false)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1 bg-slate-800 rounded"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 text-xs text-slate-300 pr-2">
              {questions.map((q, idx) => (
                <div key={q.id} className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
                  <div className="flex justify-between font-bold text-blue-400">
                    <span>Q{idx + 1}. {q.subject} - {q.chapter}</span>
                    <span>{q.difficulty}</span>
                  </div>
                  <p className="text-slate-100"><RichText text={q.questionText} /></p>
                </div>
              ))}
            </div>
          </AccessibleDialog>
        </div>
      )}
    </div>
  );
};
