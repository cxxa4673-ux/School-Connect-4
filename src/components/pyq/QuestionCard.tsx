import { logger } from '../../lib/logger';
import { checkAndConsumeAiQuota, aiQuotaPinFrom } from '../../services/monetizationService';
import { settleAiReplyKeySource } from '../../services/byokKeyService';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { questionHasKey } from '../../lib/preparation';
import { isOfficialBonus } from '../../lib/officialBonus';
import { requiresServerAnswerCheck } from '../../lib/requiresServerAnswerCheck';
import { isDisputedPyq } from '../../lib/disputedPyq';
import {
  evaluateObjectiveAnswer,
  isMultiCorrectQuestion,
  normalizeIndices,
  optionLetters,
  resolveCorrectIndices,
} from '../../lib/multiCorrect';
import { isDatedNeetPaperLabel } from '../../lib/neetPyqQuestionFormat';
import { field, button } from '../preparation/PrepUI';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Question } from '../../types';
import {
  explainQuestionAI,
  QuestionExplanationResponse,
} from '../../services/aiService';
import { authorizedFetch, explainAuthFailure } from '../../services/serverAuth';
import { serverDataPlaneAvailable } from '../../lib/config';
import { RichText } from '../../utils/mathRenderer';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import { PyqQuestionMobile } from './PyqQuestionMobile';
import { AiAnswerBody } from '../../utils/richBlocks';
import {
  CircleCheck as CheckCircle2,
  Circle as XCircle,
  Bookmark,
  Sparkles,
  BookOpen,
} from 'lucide-react';

/**
 * One practisable PYQ card — options / numerical check / verdict / solution /
 * AI breakdown / bookmark. Extracted from PYQExplorer so the ExamGoal-style
 * chapter tabs (All Questions, Mistakes, More…) reuse the exact same card.
 * All per-question interaction state lives here; the answer key check goes
 * through authorizedFetch('/api/pyq/check') + explainAuthFailure(res.status, data).
 */
export const QuestionCard: React.FC<{ q: Question; index: number }> = ({
  q,
  index,
}) => {
  const { toggleBookmark, isBookmarked, currentUser, institution } = useApp();
  const { recordAnswer } = usePreparation();

  const [userChoice, setUserChoice] = useState<number | undefined>(undefined);
  /** multi_correct (WBJEE Category III): every option ticked so far. */
  const [userChoices, setUserChoices] = useState<number[]>([]);
  const [numericDraft, setNumericDraft] = useState('');
  const [check, setCheck] = useState<
    | {
        isCorrect: boolean;
        partial?: boolean;
        bonus?: boolean;
        correctOptionIndex?: number;
        correctOptionIndices?: number[];
        explanation?: string;
        error?: string;
      }
    | undefined
  >(undefined);
  const [checking, setChecking] = useState(false);
  const [showExp, setShowExp] = useState(false);
  const [aiExp, setAiExp] = useState<QuestionExplanationResponse | undefined>(
    undefined,
  );
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState('');

  const options = Array.isArray(q.options) ? q.options : [];
  const isNumerical = q.questionType === 'numerical';
  const isMulti = isMultiCorrectQuestion(q);
  // This card checks answers for practice; it does not apply test-section
  // marks. In particular Advanced multi-select is not WBJEE Category III.
  const isAdvanced = q.examType === 'JEE Advanced';
  // Multi questions are answered by SET; single/numerical by one value.
  const hasAnswered = isMulti ? userChoices.length > 0 : userChoice !== undefined;
  const keyKnown = isNumerical
    ? questionHasKey(q)
    : resolveCorrectIndices(q).some((i) => i < options.length);
  const localKeyUsable = keyKnown && !requiresServerAnswerCheck(q.id) && !isDisputedPyq(q.id);
  // Official-paper explanations must come from the admin-verified upload,
  // never from a generated guess (especially when the safe list hides the key).
  const isDatedNeetPyq = isDatedNeetPaperLabel(q.examType, q.shiftOrSet);
  const candidateCorrectIdx = check?.bonus ? undefined : localKeyUsable
    ? q.correctOptionIndex
    : check?.correctOptionIndex;
  const effectiveCorrectIdx = Number.isInteger(candidateCorrectIdx) && candidateCorrectIdx! >= 0 && candidateCorrectIdx! < options.length
    ? candidateCorrectIdx : undefined;
  // The full key for a Category III question: local array → local scalar →
  // the key the server returned with the verdict.
  const effectiveCorrectSet = check?.bonus ? [] : isMulti
    ? (localKeyUsable && normalizeIndices(q.correctOptionIndices).length
        ? normalizeIndices(q.correctOptionIndices)
        : check?.correctOptionIndices?.length
          ? normalizeIndices(check.correctOptionIndices)
          : normalizeIndices(effectiveCorrectIdx))
    : check?.correctOptionIndices?.length
      ? normalizeIndices(check.correctOptionIndices)
      : normalizeIndices(effectiveCorrectIdx);
  const isPartial = check?.partial === true;
  // Options lock once the answer is graded — but a Category III answer is a SET,
  // so a multi question must stay tickable until "Check answer" is pressed
  // (locking on the first tick would make a second correct option untickable).
  const optionsLocked =
    checking || (hasAnswered && !check?.error && (!isMulti || check !== undefined));
  const isCorrect = check && !check.error ? check.isCorrect : null;
  const explanation = localKeyUsable ? q.explanation : check?.explanation;
  const bookmarked = isBookmarked(q.id);

  const runServerCheck = async (
    question: Question,
    selectedOption?: number | number[],
  ) => {
    setChecking(true);
    // A Category III answer arrives as a SET (from the toggles); single answers
    // as one number. Normalising once here keeps every branch below identical.
    const multi = isMultiCorrectQuestion(question);
    const selectedSet = multi
      ? normalizeIndices(selectedOption)
      : selectedOption === undefined
        ? []
        : normalizeIndices(selectedOption);
    const selectedScalar = multi ? undefined : selectedSet[0];
    try {
      if (isDisputedPyq(question.id)) {
        setCheck({ isCorrect: false, error: 'This question has disputed or damaged answer options. Answer checking is paused until it is reviewed.' });
        return;
      }
      // A local primary key is not enough when alternate answers are held
      // server-side. Do not incorrectly grade those questions offline.
      if (keyKnown && !requiresServerAnswerCheck(question.id)) {
        const hasChoice = selectedSet.length > 0;
        const local = hasChoice
          ? evaluateObjectiveAnswer(question, multi
            ? { selectedOptions: selectedSet }
            : { numericalAnswer: selectedScalar, selectedOption: selectedScalar }, { full: 1, negative: 0 })
          : undefined;
        const bonus = isOfficialBonus(question.id, question.questionType, question.correctOptionIndex);
        const correct = hasChoice && (bonus || local?.outcome === 'correct');
        if (hasChoice) recordAnswer(question, multi ? selectedSet : selectedScalar!, correct);
        setCheck({
          isCorrect: correct,
          bonus,
          partial: local?.outcome === 'partial',
          correctOptionIndex: question.correctOptionIndex,
          correctOptionIndices: multi ? resolveCorrectIndices(question) : undefined,
          explanation: question.explanation,
        });
        setChecking(false);
        return;
      }
      if (requiresServerAnswerCheck(question.id) && !serverDataPlaneAvailable()) {
        setCheck({ isCorrect: false, error: 'This question has alternate answers and requires an online server check.' });
        return;
      }
      // /api/pyq/check needs a signed-in session AND a backend that holds the
      // answer key. authorizedFetch() supplies whichever credential this login
      // produced (Supabase JWT or the server's own app session) and retries once
      // after a refresh — without it every check answered 401 and the student
      // just saw "Answer check failed". `profile` is what lets it re-mint an
      // app session when that is the credential in play.
      const res = await authorizedFetch(
        '/api/pyq/check',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: question.id,
            ...(question.questionType === 'numerical'
              ? { numericalAnswer: selectedScalar }
              : multi
                ? { selectedOptions: selectedSet }
                : { selectedOption: selectedScalar }),
          }),
        },
        { profile: currentUser as unknown as Record<string, unknown> },
      );
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        if (selectedSet.length)
          recordAnswer(question, multi ? selectedSet : selectedScalar!, data.isCorrect === true);
        setCheck({
          isCorrect: data.isCorrect === true,
          partial: data.partial === true,
          bonus: data.bonus === true,
          correctOptionIndex:
            typeof data.correctOptionIndex === 'number'
              ? data.correctOptionIndex
              : undefined,
          correctOptionIndices: Array.isArray(data.correctOptionIndices)
            ? normalizeIndices(data.correctOptionIndices)
            : undefined,
          explanation:
            typeof data.explanation === 'string' ? data.explanation : undefined,
        });
      } else {
        setCheck({
          isCorrect: false,
          // explainAuthFailure (not the status-only authFailureMessage) because
          // the parsed body is right here, and its `code` is what separates
          // "your session died" from "this server cannot verify logins" —
          // two different fixes for the student.
          error:
            res.status === 401 || res.status === 403
              ? explainAuthFailure(res.status, data)
              : data?.message || `Answer check failed (HTTP ${res.status}).`,
        });
      }
    } catch {
      setCheck({
        isCorrect: false,
        error: 'Could not reach the server. Check your connection and retry.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleSelectOption = (answer: number) => {
    if (!Number.isFinite(answer)) return;
    // Category III: a click TOGGLES a tick (no auto-check — the student has not
    // finished choosing). "Check answer" sends the whole set.
    if (isMulti) {
      if (check && !check.error) return; // verdict already shown for the set
      setUserChoices((prev) => prev.includes(answer)
        ? prev.filter((i) => i !== answer)
        : normalizeIndices([...prev, answer]));
      return;
    }
    setUserChoice(answer);
    void runServerCheck(q, answer);
  };

  const handleToggleExplanation = () => {
    const opening = !showExp;
    setShowExp(!showExp);
    // Opening the solution with no key yet (server mode, unanswered): fetch
    // the key without a verdict so the solution box is not empty.
    if (
      opening &&
      !localKeyUsable &&
      serverDataPlaneAvailable() &&
      !check &&
      !checking
    ) {
      // Key reveal only — no selection, so multi and single behave the same.
      void runServerCheck(q, isMulti ? [] : undefined);
    }
  };

  const handleFetchAIExplanation = async () => {
    if (aiExp && aiExp.source !== 'fallback') {
      setShowExp(true);
      return;
    }
    setLoadingAi(true);
    setAiError('');
    try {
      const quota = checkAndConsumeAiQuota(currentUser, 'aiTools', institution ?? null, false);
      if (!quota.allowed) throw new Error(quota.reason || 'Your AI allowance is used up. Try again after the daily reset.');
      const res = await explainQuestionAI(
        q.questionText,
        options,
        // A Category III question must not be explained as if only one option
        // were correct — hand the whole key over.
        (isMulti || effectiveCorrectSet.length > 1) && effectiveCorrectSet.length ? effectiveCorrectSet : effectiveCorrectIdx,
        q.subject,
        q.chapter,
        quota.byokKey,
      );
      if (res.source !== 'fallback') {
        const charged = checkAndConsumeAiQuota(currentUser, 'aiTools', institution ?? null, true, aiQuotaPinFrom(quota));
        settleAiReplyKeySource({ user: currentUser, kind: 'aiTools', peeked: charged, actual: res.keySource, keyError: res.keyError, institution: institution ?? null });
      }
      setAiExp(res);
      setShowExp(true);
    } catch (e) {
      logger.error(e);
      setAiError(String((e as Error)?.message || e || 'unknown error'));
    } finally {
      setLoadingAi(false);
    }
  };

  const mobilePortal = useIsMobilePortal();
  if (mobilePortal) {
    // The PYQ phone design (student/mobile/PyqSolver.tsx) is one question at a
    // time: chapter + paper line, the stem, option rows, verdict, solution.
    // Same handlers, same server answer-check, same key resolution as desktop.
    return (
      <PyqQuestionMobile
        index={index}
        subject={q.subject}
        chapter={q.chapter}
        examLine={`${q.examType} ${q.year}`}
        marksLine={`${q.questionType === 'multi_correct' || isAdvanced ? 'Category III' : 'Single correct'} · Practice check`}
        questionText={q.questionText}
        options={options.map((opt) => String(opt))}
        isNumerical={isNumerical}
        isMulti={isMulti}
        numericDraft={numericDraft}
        setNumericDraft={setNumericDraft}
        onNumericSubmit={() => { if (numericDraft.trim()) handleSelectOption(Number(numericDraft)); }}
        hasAnswered={hasAnswered}
        optionsLocked={optionsLocked}
        checking={checking}
        checkError={check?.error || null}
        chosen={isMulti ? userChoices : userChoice === undefined ? [] : [userChoice]}
        correctSet={effectiveCorrectSet}
        verdict={
          hasAnswered && check && !check.error
            ? check.bonus ? 'bonus' : check.isCorrect ? (isPartial ? 'partial' : 'correct') : 'wrong'
            : null
        }
        isAdvanced={isAdvanced}
        onPick={handleSelectOption}
        onCheckMulti={() => void runServerCheck(q, userChoices)}
        onRetryCheck={() => void runServerCheck(q, isMulti ? userChoices : userChoice)}
        bookmarked={bookmarked}
        onToggleBookmark={() => toggleBookmark(q)}
        showSolution={showExp}
        onToggleSolution={handleToggleExplanation}
        explanation={explanation || null}
        solutionNode={showExp ? (
          aiExp || aiError ? (
            <div className="space-y-2">
              {aiError && (
                <p role="alert" className="text-xs text-smp-red">AI explanation nahi mila — {aiError}</p>
              )}
              {aiExp && aiExp.source !== 'fallback' && (
                <div className="text-xs">
                  <p className="font-bold text-smp-violet">AI step-by-step</p>
                  {aiExp.intuition && <p className="mt-1 text-smp-ink2">{aiExp.intuition}</p>}
                  {aiExp.stepByStepSolution?.length ? (
                    <ol className="mt-1 list-decimal space-y-1 pl-4 text-smp-ink2">
                      {aiExp.stepByStepSolution.map((step, i) => <li key={i}>{step}</li>)}
                    </ol>
                  ) : null}
                  {aiExp.shortcutTrick && <p className="mt-1 text-smp-amber">Shortcut: {aiExp.shortcutTrick}</p>}
                  {aiExp.commonPitfall && <p className="mt-1 text-smp-red">Pitfall: {aiExp.commonPitfall}</p>}
                </div>
              )}
            </div>
          ) : null
        ) : null}
        onAskAi={isDatedNeetPyq ? null : () => void handleFetchAIExplanation()}
        askingAi={loadingAi}
        aiFailed={Boolean(aiError) || aiExp?.source === 'fallback'}
      />
    );
  }

  return (
    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-2.5 hover:border-slate-700 transition">
      {/* Question Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-blue-400 font-mono">
            Q{index}.
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            {q.examType} {q.year}
          </span>
          <span className="text-xs text-slate-400 font-mono hidden sm:inline">
            {q.shiftOrSet || `${q.year} Main`}
          </span>
          <span className="text-xs text-slate-400">•</span>
          <span className="text-xs text-slate-300 font-medium">
            {q.chapter}
          </span>
          <span className="text-xs text-slate-500 font-normal">
            ({q.topic})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded border ${
              q.difficulty === 'Easy'
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                : q.difficulty === 'Medium'
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                  : 'bg-rose-500/10 text-rose-300 border-rose-500/20'
            }`}
          >
            {q.difficulty}
          </span>

          <Chip selected={bookmarked} onClick={() => toggleBookmark(q)} title={bookmarked ? 'Remove Bookmark' : 'Bookmark Question'}>
            <Bookmark
              className={`w-3.5 h-3.5 ${bookmarked ? 'fill-amber-400' : ''}`}
            />
          </Chip>
        </div>
      </div>

      {/* Question Statement */}
      <div className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed select-text whitespace-pre-line">
        <RichText text={q.questionText} />
      </div>

      {isNumerical && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (numericDraft.trim()) handleSelectOption(Number(numericDraft));
          }}
        >
          <label className="text-sm text-slate-300">
            Numerical answer
            <input
              className={field}
              type="number"
              step="any"
              required
              value={numericDraft}
              disabled={hasAnswered && !check?.error}
              onChange={(e) => setNumericDraft(e.target.value)}
            />
          </label>
          <Button type="submit" variant="primary" disabled={checking || (hasAnswered && !check?.error)}>
            Check answer
          </Button>
        </form>
      )}
      {/* Options Grid */}
      {!isNumerical && options.length === 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          This question could not be loaded — usually a connection issue on our side. Try the Retry banner above or reload the page; it is not that the paper lost these questions.
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {(!isNumerical ? options : []).map(
          (opt, optIdx) => {
            let optStyle =
              'bg-slate-800/70 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-slate-600';

            if (hasAnswered) {
              const isKeyed = effectiveCorrectSet.includes(optIdx);
              const isTicked = isMulti ? userChoices.includes(optIdx) : optIdx === userChoice;
              if (isKeyed && isTicked && isPartial) {
                // Partially-correct Category III tick: it earned credit, so it
                // is amber, not green (full) and certainly not red (wrong).
                optStyle =
                  'bg-amber-950/60 border-amber-500 text-amber-100 font-bold';
              } else if (isKeyed) {
                optStyle =
                  'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold';
              } else if (isTicked && !check?.bonus) {
                optStyle =
                  'bg-rose-950/60 border-rose-500 text-rose-200 font-bold';
              } else {
                optStyle =
                  'bg-slate-900 border-slate-800 text-slate-500 opacity-60';
              }
            }

            return (
              // The option's fill is its answer state (idle / chosen / correct /
              // wrong) — a semantic state the five colour variants cannot
              // express, so it stays a marked stateful control.
              <Button variant="ghost"
                stateful
                key={optIdx}
                disabled={optionsLocked}
                onClick={() => handleSelectOption(optIdx)}
                className={`p-3 rounded-lg border text-left text-xs transition flex items-start gap-2.5 ${optStyle}`}
              >
                <span className="w-5 h-5 rounded-full border border-slate-600 flex items-center justify-center text-xs font-mono shrink-0 font-bold">
                  {String.fromCharCode(65 + optIdx)}
                </span>
                <div className="flex-1 mt-0.5 leading-snug"><RichText text={opt} /></div>
                {hasAnswered &&
                  effectiveCorrectSet.includes(optIdx) && (
                    <CheckCircle2 className={`w-4 h-4 shrink-0 ${isPartial && (isMulti ? userChoices : [optIdx]).includes(optIdx) ? 'text-amber-400' : 'text-emerald-400'}`} />
                  )}
                {hasAnswered && !check?.bonus &&
                  (isMulti ? userChoices.includes(optIdx) && !effectiveCorrectSet.includes(optIdx) : optIdx === userChoice && !effectiveCorrectSet.includes(optIdx)) && (
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
              </Button>
            );
          },
        )}
      </div>

      {/* Category III: choose freely, then check the whole set. */}
      {isMulti && !isNumerical && options.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => void runServerCheck(q, userChoices)}
            disabled={checking || !userChoices.length || (check !== undefined && !check.error)}
          >
            {checking && !check ? 'Checking…' : 'Check answer'}
          </Button>
          <span className="text-xs text-slate-400">
            Ek ya zyada option tick karein — {userChoices.length ? `chune gaye: ${optionLetters(userChoices)}` : 'abhi kuch nahi chuna'}.
            {isAdvanced
              ? ' Practice check sirf answer status dikhata hai; test ki marking paper ke rules par nirbhar hai.'
              : ' WBJEE Category III: poore sahi set par full marks, adhoore par partial, galat option par 0 (negative nahi).'}
          </span>
        </div>
      )}

      {/* Answer Status & Explanation Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
        <div className="flex items-center gap-2">
          {hasAnswered && (
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              {checking && !check ? (
                <span className="text-slate-400 flex items-center gap-1">
                  Checking…
                </span>
              ) : check?.error ? (
                <span className="text-amber-300 flex items-center gap-1">
                  <XCircle className="w-4 h-4" /> {check.error}{' '}
                  <Button variant="ghost" onClick={() => void runServerCheck(q, isMulti ? userChoices : userChoice)}>
                    Retry answer check
                  </Button>
                </span>
              ) : isCorrect === null ? (
                <span className="text-slate-400 flex items-center gap-1">
                  Checking…
                </span>
              ) : isCorrect ? (
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> {check?.bonus ? 'Official bonus: marks to all' : isAdvanced ? 'Correct' : 'Correct (+4 Marks)'}
                </span>
              ) : isPartial ? (
                <span className="text-amber-300 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> {isAdvanced ? 'Partially correct — some correct options are missing' : 'Partially correct (WBJEE Cat III — partial marks, no negative)'}
                </span>
              ) : (
                <span className="text-rose-400 flex items-center gap-1">
                  <XCircle className="w-4 h-4" /> Incorrect {isAdvanced ? '' : isMulti ? '(0 marks — no negative in Category III)' : '(-1 Mark)'}
                </span>
              )}
            </div>
          )}
          {q.formulaUsed && (
            <span className="text-xs font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
              Formula: {q.formulaUsed}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isDatedNeetPyq && (
            <Button variant="secondary" onClick={() => void handleFetchAIExplanation()} disabled={loadingAi}>
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>
                {loadingAi
                  ? 'Analyzing...'
                  : aiError || aiExp?.source === 'fallback'
                    ? 'Retry AI Breakdown'
                    : 'AI Step-by-Step Breakdown'}
              </span>
            </Button>
          )}

          <Button variant="secondary" onClick={handleToggleExplanation}>
            {showExp ? 'Hide Solution' : 'View Solution'}
          </Button>
        </div>

        {aiError && (
          <p
            role="alert"
            className="text-xs leading-relaxed text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2"
          >
            AI explanation nahi mila — {aiError}
          </p>
        )}
      </div>

      {/* Solution & AI Explanation Box */}
      {showExp && (
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs text-slate-300 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-white uppercase tracking-wide flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-blue-400" />
              Detailed Answer & Solution:
            </span>
            {!isNumerical && (isMulti || effectiveCorrectSet.length > 1) && effectiveCorrectSet.length ? (
              <div className="text-emerald-400 font-bold font-mono">
                Correct: {optionLetters(effectiveCorrectSet)} (
                {effectiveCorrectSet.map((i, index) => (
                  <React.Fragment key={i}>
                    {index > 0 ? ' / ' : null}
                    <RichText text={String(options[i] ?? '')} />
                  </React.Fragment>
                ))})
              </div>
            ) : effectiveCorrectIdx !== undefined ? (
              <div className="text-emerald-400 font-bold font-mono">
                Correct: Option {String.fromCharCode(65 + effectiveCorrectIdx)}{' '}
                (<RichText text={String(options[effectiveCorrectIdx] ?? '')} />)
              </div>
            ) : (
              <span className="text-amber-300 font-semibold">
                {checking
                  ? 'Fetching the answer key…'
                  : check?.error ||
                    'Answer key unavailable — answer the question above first.'}
              </span>
            )}
          </div>

          <div className="leading-relaxed font-sans text-slate-200">
            {explanation ? (
              // The shared AI-answer renderer, not a one-line <RichText>: a
              // written solution arrives with headings, steps and `$$` blocks,
              // and this panel was the surface still showing them raw.
              <AiAnswerBody text={explanation} tone="dark" />
            ) : (
              <span className="text-slate-400">
                No written solution is available for this question yet.
              </span>
            )}
          </div>

          {aiExp && (
            <div className="p-3 rounded-lg bg-blue-950/40 border border-blue-500/30 space-y-2 mt-3 text-xs">
              <div className="font-bold text-blue-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>{aiExp.source === 'fallback' ? 'AI explanation unavailable' : 'AI step-by-step explanation'}</span>
              </div>
              {aiExp.source !== 'fallback' && <p className="text-slate-400">AI-generated explanation — check the reasoning and answer against a trusted solution.</p>}
              {aiExp.note && (
                <div className="text-xs text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded p-2">
                  <RichText text={aiExp.note} />
                </div>
              )}
              {aiExp.intuition && <div className="text-slate-300 font-medium">
                <RichText text={aiExp.intuition} />
              </div>}
              {aiExp.stepByStepSolution?.length > 0 && <div><strong className="text-blue-200">Step-by-step solution</strong><ol className="mt-2 list-decimal space-y-2 pl-5">{aiExp.stepByStepSolution.map((step, i) => <li key={i} className="leading-relaxed text-slate-200"><RichText text={step} /></li>)}</ol></div>}
              {aiExp.shortcutTrick && <div className="text-amber-300 font-mono text-xs bg-slate-900 p-2 rounded border border-slate-800">
                <strong>Shortcut Trick:</strong>{' '}
                <RichText text={aiExp.shortcutTrick} />
              </div>}
              {aiExp.commonPitfall && <div className="text-rose-300 text-xs">
                <strong>Common Pitfall:</strong>{' '}
                <RichText text={aiExp.commonPitfall} />
              </div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
