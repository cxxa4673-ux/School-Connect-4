import { AccessibleDialog } from '../ui/AccessibleDialog';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import React, { useState, useEffect, useRef } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileButton, MobileIconButton, MobilePillStrip, MobileTap } from '../mobile/MobileLayout';

/** Keeps the current number visible in the phone's question strip. */
const scrollQuestionIntoView = (node: HTMLButtonElement | null) => {
  node?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
};

import { MobileSheet } from '../mobile/MobileSheet';
import { useApp } from '../../context/AppContext';
import { Question, QuestionResponse, Test, TestAttempt, SubjectName } from '../../types';
import { authorizedFetch, explainAuthFailure } from '../../services/serverAuth';
import { serverDataPlaneAvailable } from '../../lib/config';
import confetti from 'canvas-confetti';
import { Clock, ChevronLeft, ChevronRight, FileText, Send, Layers } from 'lucide-react';
import { RichText } from '../../utils/mathRenderer';
import { embargoCountdown, embargoOpensAt, formatEmbargoTime, isTestEmbargoed } from '../../lib/testEmbargo';
import { isOfficialBonus } from '../../lib/officialBonus';
import { requiresServerAnswerCheck } from '../../lib/requiresServerAnswerCheck';
import { containsDisputedPyq } from '../../lib/disputedPyq';
import { canScoreLocally } from '../../lib/canScoreLocally';
import { advanced2025MultiMarks, advanced2025Schemes, isAdvanced2025Paper } from '../../lib/advanced2025Marking';
import {
  evaluateObjectiveAnswer,
  isMultiCorrectQuestion,
  normalizeIndices,
  responseIsAnswered,
  resolveSelectedIndices,
} from '../../lib/multiCorrect';

// Helper to read/write the in-progress test from localStorage (crash/refresh safe).
const persistKey = (testId: string) => `sc_active_test_${testId}`;
type SavedState = {
  currentIdx: number;
  secondsRemaining: number;
  responses: { [qId: string]: QuestionResponse };
  startTimestamp: number;
  /** Set when a practice paper was paused: the time away is not counted. */
  pausedAt?: number;
};

/**
 * Only a paper the student sits for themselves may stop its clock. Anything a
 * teacher or campus set (author, batch, window, attempt limit) keeps running.
 */
function canStopClock(test: Test, userId: string): boolean {
  return test.testType !== 'Institution Assessment' && !test.institutionId && !test.batchId && !test.batchIds?.length
    && !test.closesAt && !test.maxAttempts && (!test.authorId || test.authorId === userId);
}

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
/**
 * Paper length in minutes, always a usable number.
 *
 * `durationMinutes` is typed as required but arrives from a mapped DB row and
 * from question-bank bundles, so it can be absent, null or 0 on an older paper.
 * Every use below multiplies it into a deadline or an ISO date, and the failure
 * modes were both silent and severe:
 *   · the countdown's `endTimeRef` became NaN, so `secondsRemaining` was NaN and
 *     `secs <= 0` never fired — the paper never expired, the header read "NaN:NaN";
 *   · on submit, `new Date(NaN).toISOString()` THROWS RangeError, so the attempt
 *     was never recorded and the student lost their paper.
 * A missing duration therefore falls back to the standard 180-minute paper
 * rather than producing a NaN exam.
 */
const DEFAULT_PAPER_MINUTES = 180;
function paperMinutes(test: { durationMinutes?: number | null } | null | undefined): number {
  const minutes = Number(test?.durationMinutes);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : DEFAULT_PAPER_MINUTES;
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

export const CBTTestEngine: React.FC = () => {
  const { activeTest, submitTestAttempt, pausePaper, currentUser, setCurrentView, childDisplayName, testPaperLoading } = useApp();

  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isPauseOpen, setIsPauseOpen] = useState(false);
  const [isPaperModalOpen, setIsPaperModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Set when the attempt could NOT be scored — rendered as an explicit error state. */
  const [scoringError, setScoringError] = useState<string | null>(null);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);
  const isMobileViewport = useIsMobileViewport();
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
    if (activeTest && !initialized && safeQuestions(activeTest).length > 0 && !containsDisputedPyq(safeQuestions(activeTest))) {
      const testId = activeTest.id;
      const saved = loadSaved(testId);
      if (saved && saved.responses && Object.keys(saved.responses).length > 0) {
        // Clamp the resumed index so a stale saved.currentIdx (question count
        // changed between sessions) can never point past the end of the array.
        const clampedIdx = Math.max(0, Math.min(saved.currentIdx || 0, safeQuestions(activeTest).length - 1));
        setCurrentIdx(clampedIdx);
        const minutes = paperMinutes(activeTest);
        // The stored seconds are only a first-paint hint; the deadline is rebuilt
        // from the real start stamp, and a hint longer than the paper itself is
        // clamped so a corrupt value cannot outlive the exam.
        const storedSeconds = Number(saved.secondsRemaining);
        setSecondsRemaining(
          Number.isFinite(storedSeconds) && storedSeconds > 0
            ? Math.min(storedSeconds, minutes * 60)
            : minutes * 60,
        );
        setResponses(saved.responses);
        startTsRef.current = (saved.startTimestamp || Date.now()) + (saved.pausedAt ? Math.max(0, Date.now() - saved.pausedAt) : 0);
        endTimeRef.current = startTsRef.current + minutes * 60 * 1000;
      } else {
        const initial: { [qId: string]: QuestionResponse } = {};
        safeQuestions(activeTest).forEach((q, idx) => {
          initial[q.id] = {
            selectedOption: undefined,
            selectedOptions: undefined,
            numericalAnswer: undefined,
            isMarkedForReview: false,
            status: idx === 0 ? 'not_answered' : 'not_visited',
            timeSpentSeconds: 0,
          };
        });
        setResponses(initial);
        startTsRef.current = Date.now();
        endTimeRef.current = startTsRef.current + paperMinutes(activeTest) * 60 * 1000;
        setSecondsRemaining(paperMinutes(activeTest) * 60);
      }
      setInitialized(true);
    }
    if (!activeTest) {
      setInitialized(false);
      submittedRef.current = false;
    }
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
  }, [activeTest, initialized, currentIdx, responses]);

  // Warn before leaving while a test is in progress.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!activeTest || !initialized || submittedRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [activeTest, initialized]);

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
          <Button variant="success" onClick={() => setCurrentView('parent-mirror')}>
            Back to Parent Mirror
          </Button>
          <Button variant="secondary" onClick={() => setCurrentView('parent-reports')}>
            See past results
          </Button>
        </div>
      </div>
    );
  }

  // Block before the timer starts, rather than letting a student complete a
  // paper that cannot be scored fairly. Saved earlier attempts are untouched.
  if (activeTest && containsDisputedPyq(safeQuestions(activeTest))) {
    return (
      <div className="p-8 text-center space-y-4 max-w-lg mx-auto">
        <h2 className="text-lg font-bold text-amber-300">This paper needs review</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          This paper contains a question with disputed or damaged answer options. It cannot be scored reliably,
          so the test is paused until the question is reviewed. No new attempt was started.
        </p>
        <Button variant="primary" onClick={() => setCurrentView('test-series')}>Back to Test Series</Button>
      </div>
    );
  }

  if (!activeTest || !initialized) {
    return (
      <div className="p-8 text-center space-y-4 max-w-md mx-auto">
        <h2 className="text-lg font-bold text-white">No Active Test Selected</h2>
        <Button variant="primary" onClick={() => setCurrentView('test-series')}>
          Browse Test Series
        </Button>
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
        <Button variant="primary" onClick={() => setCurrentView('test-series')}>
          Back to Test Series
        </Button>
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
        <Button variant="primary" onClick={() => setCurrentView('test-series')}>
          Back to Test Series
        </Button>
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
        <p className="text-xs text-slate-500">
          No marks were recorded for this attempt — your answers are still saved locally.
        </p>
        <div className="flex items-center justify-center gap-2">
          <Button variant="primary" onClick={() => {
              setScoringError(null);
              void handleSubmitTest();
            }}>
            Retry submission
          </Button>
          <Button variant="secondary" onClick={() => setCurrentView('test-series')}>
            Back to Test Series
          </Button>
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
  // Marking scheme for this paper. Prefer the explicit per-question value,
  // otherwise derive it from totalMarks so teacher-authored 2/5-mark papers do
  // not silently fall back to JEE's +4 pattern. Negative marking defaults to
  // -1 only when the paper did not specify it; `0` remains a real no-negative
  // scheme.
  const marksPerQuestion =
    activeTest.marksPerQuestion ??
    (activeTest.totalMarks > 0 && questions.length > 0 ? activeTest.totalMarks / questions.length : 4);
  const negativeMarks = activeTest.negativeMarks ?? 1;
  const official2025 = isAdvanced2025Paper(activeTest.id);
  const advancedSchemes = official2025 ? advanced2025Schemes(activeTest.id, questions) : null;

  const formatTimer = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${hrs > 0 ? `${hrs}:` : ''}${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Option selection — single answer (MCQ / assertion_reason) OR a toggled set
  // (multi_correct / WBJEE Category III). Same handler so the palette, the
  // answered count and Save & Next cannot disagree about what "answered" means.
  const handleSelectOption = (optIdx: number) => {
    setResponses((prev) => {
      const current = prev[currentQ.id];
      if (isMultiCorrectQuestion(currentQ)) {
        const selected = normalizeIndices(current?.selectedOptions);
        const next = selected.includes(optIdx)
          ? selected.filter((i) => i !== optIdx)
          : normalizeIndices([...selected, optIdx]);
        return {
          ...prev,
          [currentQ.id]: {
            ...current,
            selectedOption: undefined,
            selectedOptions: next.length ? next : undefined,
            numericalAnswer: undefined,
          },
        };
      }
      return {
        ...prev,
        [currentQ.id]: {
          ...current,
          selectedOption: optIdx,
          selectedOptions: undefined,
          numericalAnswer: undefined,
          textAnswer: undefined,
        },
      };
    });
  };

  // Numeric input for 'numerical' type questions (JEE Advanced / NEET numerical).
  const handleNumericalInput = (value: string) => {
    const raw = value.trim();
    const parsed = raw === '' ? undefined : Number(raw);
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...prev[currentQ.id],
        numericalAnswer: parsed === undefined || Number.isFinite(parsed) ? parsed : undefined,
      },
    }));
  };

  /**
   * Written answer. Kept in the same `responses` map as every other answer, so
   * autosave / resume / submit need no special case; only scoring differs.
   */
  const handleSubjectiveInput = (value: string) => {
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...prev[currentQ.id],
        textAnswer: value,
        selectedOption: undefined,
        selectedOptions: undefined,
        numericalAnswer: undefined,
      },
    }));
  };

  const handleClearResponse = () => {
    setResponses((prev) => ({
      ...prev,
      [currentQ.id]: {
        ...prev[currentQ.id],
        selectedOption: undefined,
        selectedOptions: undefined,
        numericalAnswer: undefined,
        textAnswer: undefined,
        status: 'not_answered',
      },
    }));
  };

  const handleSaveAndNext = () => {
    const nextIdx = currentIdx < questions.length - 1 ? currentIdx + 1 : null;
    setResponses((prev) => {
      const hasAnswer = responseIsAnswered(prev[currentQ.id]);
      const next: { [qId: string]: QuestionResponse } = {
        ...prev,
        [currentQ.id]: {
          ...prev[currentQ.id],
          isMarkedForReview: false,
          status: hasAnswer ? 'answered' : 'not_answered',
        },
      };
      // `setResponses` is async; read the target status from this same
      // functional snapshot, not the render's stale `responses` closure.
      if (nextIdx !== null) {
        const nextQ = questions[nextIdx];
        if (nextQ && next[nextQ.id]?.status === 'not_visited') {
          next[nextQ.id] = { ...next[nextQ.id], status: 'not_answered' };
        }
      }
      return next;
    });

    if (nextIdx !== null) setCurrentIdx(nextIdx);
  };

  const handleMarkForReviewAndNext = () => {
    const nextIdx = currentIdx < questions.length - 1 ? currentIdx + 1 : null;
    setResponses((prev) => {
      const hasAnswer = responseIsAnswered(prev[currentQ.id]);
      const next: { [qId: string]: QuestionResponse } = {
        ...prev,
        [currentQ.id]: {
          ...prev[currentQ.id],
          isMarkedForReview: true,
          status: hasAnswer ? 'answered_and_marked' : 'marked_for_review',
        },
      };
      if (nextIdx !== null) {
        const nextQ = questions[nextIdx];
        if (nextQ && next[nextQ.id]?.status === 'not_visited') {
          next[nextQ.id] = { ...next[nextQ.id], status: 'not_answered' };
        }
      }
      return next;
    });

    if (nextIdx !== null) setCurrentIdx(nextIdx);
  };

  const handleJumpToQuestion = (idx: number) => {
    if (!Number.isInteger(idx) || idx < 0 || idx >= questions.length) return;
    const targetQ = questions[idx];
    setResponses((prev) => {
      if (prev[targetQ.id]?.status !== 'not_visited') return prev;
      return {
        ...prev,
        [targetQ.id]: { ...prev[targetQ.id], status: 'not_answered' },
      };
    });
    setCurrentIdx(idx);
  };

  // Calculate summary counts
  const respList = Object.values(responses) as QuestionResponse[];
  const answeredCount = respList.filter((r) => responseIsAnswered(r)).length;
  const markedForReviewCount = respList.filter((r) => r.isMarkedForReview).length;
  const notAnsweredCount = respList.filter((r) => r.status === 'not_answered').length;
  const notVisitedCount = respList.filter((r) => r.status === 'not_visited').length;

  // Submit test and evaluate
  const stopsClock = canStopClock(activeTest, currentUser.id);
  const handlePause = () => {
    saveState(activeTest.id, {
      currentIdx, secondsRemaining, responses, startTimestamp: startTsRef.current,
      ...(stopsClock ? { pausedAt: Date.now() } : {}),
    });
    setIsPauseOpen(false);
    pausePaper(secondsRemaining);
  };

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
            marksPerQuestion,
            negativeMarks,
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
        const perQ: Record<string, boolean | { isCorrect: boolean; partial?: boolean; awarded?: number }> = r.perQuestionCorrectness || {};
        const solutions: Record<string, { correctOptionIndex?: number | null; correctOptionIndices?: number[] | null; numericalAnswer?: number | null; explanation?: string | null }> = r.solutions || {};
        const mergedResponses: typeof responses = {};
        for (const [qid, resp] of Object.entries(responses)) {
          const sol = solutions[qid];
          const verdict = typeof perQ[qid] === 'boolean' ? { isCorrect: perQ[qid] as boolean } : (perQ[qid] as { isCorrect: boolean; partial?: boolean; awarded?: number } | undefined);
          mergedResponses[qid] = {
            ...resp,
            isCorrect: verdict?.isCorrect,
            ...(verdict?.partial ? { partial: true } : {}),
            ...(typeof verdict?.awarded === 'number' ? { awarded: verdict.awarded } : {}),
            questionSnapshot: activeTest.questions.find((q) => q.id === qid),
            correctOptionIndex: sol?.correctOptionIndex ?? undefined,
            correctOptionIndices: sol?.correctOptionIndices ?? undefined,
            correctNumericalAnswer: sol?.numericalAnswer ?? undefined,
            explanation: sol?.explanation ?? undefined,
          };
        }
        const fullAttempt: TestAttempt = {
          id: r.attemptId || `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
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
          timeSpentSeconds: Math.max(0, paperMinutes(activeTest) * 60 - (Number(secondsRemaining) || 0)),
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
    if (!canScoreLocally(questions) || (official2025 && (!advancedSchemes || questions.some(q => q.questionType === 'multi_correct' && !normalizeIndices(q.correctOptionIndices).length)))) {
      submittedRef.current = false;
      setIsSubmitting(false);
      setScoringError(questions.some(q => requiresServerAnswerCheck(q.id))
        ? `${scoringFailure} This paper contains questions whose alternate answers require server scoring; it cannot be scored locally.`
        : official2025 && !advancedSchemes
          ? `${scoringFailure} The official paper is incomplete or has incorrect question types.`
          : scoringFailure);
      return;
    }

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let score = 0;
    // Set when a written answer is waiting for a teacher; carried onto the
    // attempt so the result screen can say "checking" instead of "wrong".
    let hasPendingGrading = false;

    const subjectScores: TestAttempt['subjectScores'] = {};
    const incorrectDetails: any[] = [];

    // Marking scheme comes from the test (JEE +4/-1 default); teacher-
    // composed papers carry negativeMarks: 0, matching their instructions.
    const plus = marksPerQuestion;
    const minus = negativeMarks;
    questions.forEach((q) => {
      const questionScheme = advancedSchemes?.get(q.id);
      const full = questionScheme?.full ?? plus;
      const negative = questionScheme?.negative ?? minus;
      const resp = responses[q.id];
      if (!subjectScores[q.subject]) {
        subjectScores[q.subject] = { attempted: 0, correct: 0, score: 0, total: 0 };
      }
      subjectScores[q.subject]!.total += full;

      if (isOfficialBonus(q.id, q.questionType, q.correctOptionIndex)) {
        const answered = responseIsAnswered(resp);
        score += full;
        subjectScores[q.subject]!.score += full;
        if (resp) {
          resp.bonus = true;
          resp.awarded = full;
          resp.isCorrect = answered;
        }
        if (answered) {
          subjectScores[q.subject]!.attempted += 1;
          subjectScores[q.subject]!.correct += 1;
          correct += 1;
        } else {
          unattempted += 1;
        }
        return;
      }

      if (responseIsAnswered(resp)) {
        subjectScores[q.subject]!.attempted += 1;
        // ONE evaluator with the server (src/lib/multiCorrect.ts): numerical via
        // tolerance, single_correct via exact match, multi_correct via the WBJEE
        // Category III rule (full set → full marks, a subset → partial, any
        // wrong option → 0, no negative marking).
        const evaluation = questionScheme?.multi
          ? advanced2025MultiMarks(resolveSelectedIndices(resp), q.correctOptionIndices ?? q.correctOptionIndex)
          : evaluateObjectiveAnswer(q, resp, { full, negative });
        if (evaluation.outcome === 'pending') {
          // Written answer: no mark yet, and NOT counted as wrong. The attempt
          // goes to the teacher's grading queue (src/lib/grading.ts).
          resp.gradingStatus = 'pending';
          resp.awarded = 0;
          delete resp.isCorrect;
          resp.chapter = q.chapter;
          resp.topic = q.topic;
          hasPendingGrading = true;
          return; // forEach — this question is scored later, by a human
        }
        const isCorrect = evaluation.outcome === 'correct';
        score += evaluation.awarded;
        subjectScores[q.subject]!.score += evaluation.awarded;
        resp.awarded = evaluation.awarded;
        if (evaluation.outcome === 'partial') resp.partial = true; else delete resp.partial;
        if (isCorrect) {
          correct += 1;
          subjectScores[q.subject]!.correct += 1;
          resp.isCorrect = true;
        } else {
          incorrect += 1;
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
    const maxScore = questions.reduce((sum, q) => sum + (advancedSchemes?.get(q.id)?.full ?? plus), 0);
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
      startedAt: new Date(
        Date.now() - Math.max(0, paperMinutes(activeTest) * 60 - (Number(secondsRemaining) || 0)) * 1000,
      ).toISOString(),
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
      timeSpentSeconds: Math.max(0, paperMinutes(activeTest) * 60 - (Number(secondsRemaining) || 0)),
      subjectScores,
      questionResponses: responses,
      // Persisted alongside the attempt: this is the list the AI chat reads to say
      // "you got this one wrong, here is how to fix it". See `src/lib/answerTail.ts`.
      incorrectDetails,
      ...(hasPendingGrading ? { gradingStatus: 'pending' as const } : {}),
    };

    // A scorecard is durable before any optional AI work. A slow/unavailable
    // provider must never prevent finishing a test or creating its history row.
    const fullAttempt: TestAttempt = {
      ...(partialAttempt as TestAttempt),
      id: `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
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
    <div className="fixed inset-0 z-50 bg-slate-950 text-slate-100 flex flex-col select-none max-md:pt-12">
      {/* Top Exam Header Bar */}
      {isMobileViewport && (
        <header className="md:hidden fixed inset-x-0 top-0 z-40 flex h-12 items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3">
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-xs font-bold text-white">{activeTest.title}</h1>
              <span className="sc-text-10 text-slate-400">Q {currentIdx + 1}/{questions.length} · {activeTest.targetExam}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-mono sc-text-11 font-bold ${secondsRemaining < 300 ? 'border-rose-500 bg-rose-500/20 text-rose-400' : 'border-slate-700 bg-slate-800 text-emerald-400'}`}>
              <Clock className="h-3.5 w-3.5" />{formatTimer(secondsRemaining)}
            </span>
            <MobileIconButton aria-label="Question palette" className="!h-8 !min-h-0 !w-8 !rounded-lg !border-slate-700 !bg-slate-800" onClick={() => setIsMobilePaletteOpen(!isMobilePaletteOpen)}>
              <Layers className="h-4 w-4 text-slate-200" />
            </MobileIconButton>
            {currentUser.role === 'student' && <MobileButton tone="student" variant="ghost" onClick={() => setIsPauseOpen(true)} className="!rounded-lg !border-amber-500/40 !bg-amber-500/15 !h-8 !min-h-0 !px-2 !py-0 sc-text-11 !text-amber-700 dark:!text-amber-400">Pause</MobileButton>}
            <MobileButton tone="student" variant="solid" onClick={() => setIsSubmitModalOpen(true)} className="!rounded-lg !border-transparent !bg-emerald-600 !h-8 !min-h-0 !px-2.5 !py-0 sc-text-11 !text-white">Submit</MobileButton>
          </div>
        </header>
      )}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between shrink-0 max-md:hidden">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold text-xs uppercase tracking-wide">
            CBT Exam Engine
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-md">
              {activeTest.title}
            </h1>
            <span className="text-xs text-slate-400 font-mono">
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
          <span className="text-xs text-slate-400 font-sans hidden sm:inline">Remaining</span>
        </div>

        {/* Right Tools & Submit Action */}
        <div className="flex items-center gap-2">
          {/* Mobile Palette Toggle Button */}
          <Button variant="secondary" onClick={() => setIsMobilePaletteOpen(!isMobilePaletteOpen)} title="Toggle Question Palette">
            <Layers className="w-3.5 h-3.5" />
            <span>Q-Grid</span>
          </Button>

          <Button variant="secondary" onClick={() => setIsPaperModalOpen(true)}>
            <FileText className="w-3.5 h-3.5" />
            <span>Question Paper</span>
          </Button>

          <Button variant="success" onClick={() => setIsSubmitModalOpen(true)}>
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Submit Test</span>
            <span className="sm:hidden">Submit</span>
          </Button>
        </div>
      </header>

      {/* Phone: every question one tap away, coloured by its answer state */}
      {isMobileViewport && (
        <div data-mobile-chrome="" className="shrink-0 space-y-2 border-b border-slate-800 bg-slate-950 px-3.5 py-2.5">
          {subjectList.length > 1 && (
            <MobilePillStrip tone="student" items={subjectList.map((sub) => ({ id: sub, label: sub, active: sub === currentSubject }))} onSelect={(sub) => { const first = questions.findIndex((q) => q.subject === sub); if (first !== -1) handleJumpToQuestion(first); }} />
          )}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto p-0.5">
            {questions.map((q, idx) => {
              const status = responses[q.id]?.status;
              const fill = status === 'answered' ? 'bg-emerald-600 text-[#ffffff]' : status === 'marked_for_review' || status === 'answered_and_marked' ? 'bg-purple-600 text-[#ffffff]' : status === 'not_answered' ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300' : 'bg-slate-200 text-slate-600 dark:bg-[#172135] dark:text-slate-400';
              return <MobileTap key={q.id} ref={idx === currentIdx ? scrollQuestionIntoView : undefined} aria-label={`Go to question ${idx + 1}`} aria-current={idx === currentIdx ? 'step' : undefined} onClick={() => handleJumpToQuestion(idx)} className={`h-8 w-8 shrink-0 rounded-lg text-xs font-bold ${fill} ${idx === currentIdx ? 'ring-2 ring-sky-400' : ''}`}>{idx + 1}</MobileTap>;
            })}
          </div>
        </div>
      )}

      {/* Subject Section Bar */}
      <div className="max-md:hidden h-10 bg-slate-900/90 border-b border-slate-800 px-4 flex items-center gap-2 shrink-0">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-2">
          Sections:
        </span>
        {subjectList.map((sub) => {
          const isCurrentSection = currentSubject === sub;
          return (
            <Chip selected={isCurrentSection} key={sub} onClick={() => {
                const firstIdxOfSubject = questions.findIndex((q) => q.subject === sub);
                if (firstIdxOfSubject !== -1) handleJumpToQuestion(firstIdxOfSubject);
              }}>
              Section {sub}
            </Chip>
          );
        })}
      </div>

      {/* Main Exam Workspace: Question Area (Left) & Palette (Right) */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: Active Question Viewer */}
        <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 overflow-y-auto custom-scrollbar">
          <div className={`space-y-4 max-w-4xl ${isMobileViewport ? 'rounded-[1.05rem] border border-slate-800 bg-slate-900 p-4' : ''}`}>
            {/* Question Info Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-bold text-blue-400 font-mono text-sm">
                  {isMobileViewport ? `Q${currentIdx + 1}` : `Question No. ${currentIdx + 1}`}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-slate-300 font-semibold">{currentQ.chapter}</span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                {/* Badges follow the test's own marking scheme (teacher papers
                    carry negativeMarks: 0) — the old hardcoded +4.0/-1.0 lied
                    on every non-default paper. */}
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-mono font-bold">
                  +{(advancedSchemes?.get(currentQ.id)?.full ?? marksPerQuestion).toFixed(1)}
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 font-mono font-bold">
                  -{(advancedSchemes?.get(currentQ.id)?.negative ?? negativeMarks).toFixed(1)}
                </span>
              </div>
            </div>

            {/* Question Text */}
            <div className="text-sm sm:text-base text-slate-100 font-medium leading-relaxed select-text whitespace-pre-line break-words">
              <RichText text={currentQ.questionText} />
            </div>

            {/* Answer Area: numerical input vs MCQ options */}
            {isMultiCorrectQuestion(currentQ) && (
              <p className="text-xs font-bold text-purple-300 uppercase tracking-wider pt-1">
                {advancedSchemes?.get(currentQ.id)?.multi
                  ? 'One or more options are correct — partial marks for correct subsets; wrong selections carry −2.'
                  : 'One or more options are correct — tick every correct option (partial marks, no negative marking)'}
              </p>
            )}
            {currentQ.questionType === 'subjective' ? (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Write your answer
                </p>
                <textarea
                  id="subjective-answer-input"
                  rows={7}
                  value={currentResp?.textAnswer ?? ''}
                  onChange={(e) => handleSubjectiveInput(e.target.value)}
                  aria-label="Written answer"
                  placeholder="Answer in your own words. This will be checked by your teacher."
                  className="w-full p-4 rounded-xl border bg-slate-900/90 border-slate-800 text-white text-sm leading-relaxed focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 placeholder-slate-600"
                />
                <p className="text-xs text-slate-500">
                  Written answers are not scored automatically — your teacher reads and marks them.
                </p>
              </div>
            ) : currentQ.questionType === 'numerical' ? (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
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
                  const multi = isMultiCorrectQuestion(currentQ);
                  const isSelected = multi
                    ? Array.isArray(currentResp?.selectedOptions) && currentResp!.selectedOptions!.includes(optIdx)
                    : currentResp?.selectedOption === optIdx;
                  return (
                    // The fill IS the state (idle / chosen / correct / wrong):
                    // a state the five colour variants cannot express, marked.
                    <Button variant="ghost"
                      stateful
                      key={optIdx}
                      onClick={() => handleSelectOption(optIdx)}
                      className={`w-full max-md:p-3 p-4 rounded-xl border text-left text-xs sm:text-sm transition flex items-start max-md:items-center max-md:gap-2 gap-3.5 min-h-[48px] active:scale-[0.99] cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600/25 border-blue-500 text-white font-semibold shadow-inner ring-1 ring-blue-500/50'
                          : 'bg-slate-900/90 border-slate-800 text-slate-200 hover:bg-slate-850 hover:border-slate-700'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-7 h-7 ${multi ? 'rounded-md' : 'rounded-full'} border flex items-center justify-center text-xs font-mono font-bold shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-blue-600 border-blue-400 text-white shadow-sm shadow-blue-500/50'
                            : 'border-slate-600 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {/* Multi-select marks the control as a checkbox so a
                            ticked option is unmistakable next to the single-
                            answer circles used everywhere else. */}
                        {multi ? (isSelected ? '✓' : '') : String.fromCharCode(65 + optIdx)}
                      </span>
                      <div className={`flex-1 leading-relaxed ${isSelected ? 'text-[#172554] dark:text-[#eff6ff]' : ''}`}><RichText text={opt} /></div>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Action Footer - Fixed/Sticky Thumb Zone on Mobile */}
          {isMobileViewport ? (
            <div data-mobile-chrome="" className="sticky bottom-0 z-20 -mx-4 -mb-4 mt-6 grid grid-cols-[2.75rem_1fr_1fr_1.5fr] gap-2 border-t border-slate-800 bg-slate-950 px-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
              <MobileButton tone="student" variant="ghost" aria-label="Previous Question" disabled={currentIdx === 0} onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))} className="!px-0 !py-2.5"><ChevronLeft className="h-4 w-4" /></MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={handleClearResponse} className="!px-1 !py-2.5 !text-xs">Clear</MobileButton>
              <MobileButton tone="student" variant="ghost" ariaLabel="Mark & Next" onClick={handleMarkForReviewAndNext} className="!border-purple-500/40 !bg-purple-500/15 !px-1 !py-2.5 !text-xs !text-purple-700 dark:!text-purple-300">Mark</MobileButton>
              <MobileButton tone="student" onClick={handleSaveAndNext} className="!bg-blue-600 !px-1 !py-2.5 !text-xs">Save &amp; Next</MobileButton>
            </div>
          ) : (
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3.5 mt-6 border-t border-slate-800/90 bg-slate-950/90 backdrop-blur-md sticky bottom-0 z-20 -mx-4 -mb-4 p-4 sm:static sm:m-0 sm:p-0 sm:border-t safe-area-pb">
            <div className="flex items-center gap-2 flex-1 sm:flex-initial">
              <Button variant="secondary" onClick={handleMarkForReviewAndNext}>
                <span className="hidden sm:inline">Mark for Review & Next</span>
                <span className="sm:hidden">Mark & Next</span>
              </Button>

              <Button variant="secondary" onClick={handleClearResponse}>
                Clear
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="secondary" aria-label="Previous Question" disabled={currentIdx === 0} onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))} title="Previous Question">
                <ChevronLeft className="w-5 h-5" />
              </Button>

              <Button variant="primary" onClick={handleSaveAndNext}>
                <span>Save & Next</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
          )}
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
                <Button variant="ghost" onClick={() => setIsMobilePaletteOpen(false)}>
                  Close
                </Button>
              </div>
            </div>

            {/* Status Legend */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-emerald-600 text-white flex items-center justify-center font-mono text-xs font-bold">
                  {answeredCount}
                </span>
                <span className="text-slate-300">Answered</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-rose-600 text-white flex items-center justify-center font-mono text-xs font-bold">
                  {notAnsweredCount}
                </span>
                <span className="text-slate-300">Not Answered</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-purple-600 text-white flex items-center justify-center font-mono text-xs font-bold">
                  {markedForReviewCount}
                </span>
                <span className="text-slate-300">Marked for Review</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-slate-700 text-slate-300 flex items-center justify-center font-mono text-xs font-bold">
                  {notVisitedCount}
                </span>
                <span className="text-slate-300">Not Visited</span>
              </div>
            </div>

            {/* Palette Number Grid (1..N) */}
            <div className="pt-2 border-t border-slate-800">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">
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
                    // The palette's colour IS the response status (answered,
                    // marked, not answered, not visited) — marked, like the
                    // option rows.
                    <Button variant="ghost"
                      stateful
                      key={q.id}
                      onClick={() => handleJumpToQuestion(idx)}
                      className={`min-h-11 min-w-11 md:min-h-8 md:min-w-0 md:h-8 rounded text-xs font-mono font-bold transition flex items-center justify-center ${colorClass} ${
                        isCurrent ? 'ring-2 ring-white scale-105' : ''
                      }`}
                    >
                      {idx + 1}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800">
            <Button variant="success" fullWidth onClick={() => setIsSubmitModalOpen(true)}>
              Submit CBT Test
            </Button>
          </div>
        </div>
      </div>

      {isMobileViewport && isPauseOpen && (
        <MobileSheet tone="student" title={stopsClock ? 'Pause this test?' : 'Leave this test?'} onClose={() => setIsPauseOpen(false)}>
          <p className="text-xs leading-relaxed">
            {stopsClock
              ? 'Your answers are saved and the clock stops. Resume from the banner on this device.'
              : 'Your answers are saved, but this paper was set by your teacher or institute, so the clock keeps running while you are away.'}
          </p>
          <p className="mt-2 font-mono sc-text-11">{answeredCount}/{questions.length} answered · {formatTimer(secondsRemaining)} left</p>
          <div className="mt-3 flex gap-2">
            <MobileButton variant="ghost" className="flex-1" onClick={() => setIsPauseOpen(false)}>Back to test</MobileButton>
            <MobileButton className="flex-1" onClick={handlePause}>{stopsClock ? 'Pause & exit' : 'Save & exit'}</MobileButton>
          </div>
        </MobileSheet>
      )}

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
              <Button variant="secondary" disabled={isSubmitting} onClick={() => setIsSubmitModalOpen(false)}>
                Back to Test
              </Button>
              <Button variant="success" disabled={isSubmitting} onClick={handleSubmitTest}>
                {isSubmitting ? 'Saving results...' : 'Yes, Submit Test Now'}
              </Button>
            </div>
          </AccessibleDialog>
        </div>
      )}

      {isMobileViewport && isMobilePaletteOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-sm">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <h2 className="text-sm font-bold text-white">Question Palette</h2>
            <MobileIconButton aria-label="Close question palette" className="!border-slate-700 !bg-slate-800" onClick={() => setIsMobilePaletteOpen(false)}>
              <span className="text-slate-200">✕</span>
            </MobileIconButton>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="grid grid-cols-5 gap-2.5">
              {questions.map((q, idx) => {
                const resp = responses[q.id];
                const isCurrent = idx === currentIdx;
                let colorClass = 'bg-slate-800 text-slate-300';
                if (resp && typeof resp === 'object' && 'status' in resp) {
                  if (resp.status === 'answered') colorClass = 'bg-emerald-600 text-white font-bold';
                  else if (resp.status === 'not_answered') colorClass = 'bg-rose-600 text-white font-bold';
                  else if (resp.status === 'marked_for_review') colorClass = 'bg-purple-600 text-white font-bold';
                  else if (resp.status === 'answered_and_marked') colorClass = 'bg-purple-600 text-white font-bold ring-2 ring-emerald-400';
                }
                return (
                  <MobileButton
                    key={q.id}
                    variant="ghost"
                    aria-label={`Question ${idx + 1}`}
                    onClick={() => { handleJumpToQuestion(idx); setIsMobilePaletteOpen(false); }}
                    className={`!min-h-11 !rounded-xl font-mono !text-xs font-bold transition-all ${colorClass} ${isCurrent ? 'ring-2 ring-blue-400' : ''}`}
                  >
                    {idx + 1}
                  </MobileButton>
                );
              })}
            </div>
            <MobileButton tone="student" variant="solid" full onClick={() => { setIsMobilePaletteOpen(false); setIsSubmitModalOpen(true); }} className="!mt-5 !rounded-xl !border-transparent !bg-emerald-600 !py-3 !text-sm !text-white">
              Submit Test
            </MobileButton>
          </div>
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
              <Button variant="ghost" onClick={() => setIsPaperModalOpen(false)}>
                Close
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 text-xs text-slate-300 pr-2">
              {questions.map((q, idx) => (
                <div key={q.id} className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-2">
                  <div className="flex justify-between font-bold text-blue-400">
                    <span>Q{idx + 1}. {q.subject} - {q.chapter}</span>
                    <span>{q.difficulty}</span>
                  </div>
                  <div className="text-slate-100"><RichText text={q.questionText} /></div>
                </div>
              ))}
            </div>
          </AccessibleDialog>
        </div>
      )}
    </div>
  );
};
