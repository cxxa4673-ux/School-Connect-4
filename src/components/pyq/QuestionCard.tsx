import { logger } from '../../lib/logger';
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { questionHasKey } from '../../lib/preparation';
import {
  evaluateObjectiveAnswer,
  isMultiCorrectQuestion,
  normalizeIndices,
  optionLetters,
  resolveCorrectIndices,
} from '../../lib/multiCorrect';
import { isDatedNeetPaperLabel } from '../../lib/neetPyqQuestionFormat';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Question } from '../../types';
import {
  explainQuestionAI,
  QuestionExplanationResponse,
} from '../../services/aiService';
import { authorizedFetch, explainAuthFailure } from '../../services/serverAuth';
import { serverDataPlaneAvailable } from '../../lib/config';
import { RichText } from '../../utils/mathRenderer';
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
  const { toggleBookmark, isBookmarked, currentUser } = useApp();
  const { recordAnswer } = usePreparation();

  const [userChoice, setUserChoice] = useState<number | undefined>(undefined);
  /** multi_correct (WBJEE Category III): every option ticked so far. */
  const [userChoices, setUserChoices] = useState<number[]>([]);
  const [numericDraft, setNumericDraft] = useState('');
  const [check, setCheck] = useState<
    | {
        isCorrect: boolean;
        partial?: boolean;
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
  // Multi questions are answered by SET; single/numerical by one value.
  const hasAnswered = isMulti ? userChoices.length > 0 : userChoice !== undefined;
  const keyKnown = questionHasKey(q);
  // Official-paper explanations must come from the admin-verified upload,
  // never from a generated guess (especially when the safe list hides the key).
  const isDatedNeetPyq = isDatedNeetPaperLabel(q.examType, q.shiftOrSet);
  const effectiveCorrectIdx = keyKnown
    ? q.correctOptionIndex
    : check?.correctOptionIndex;
  // The full key for a Category III question: local array → local scalar →
  // the key the server returned with the verdict.
  const effectiveCorrectSet = isMulti
    ? (normalizeIndices(q.correctOptionIndices).length
        ? normalizeIndices(q.correctOptionIndices)
        : check?.correctOptionIndices?.length
          ? normalizeIndices(check.correctOptionIndices)
          : normalizeIndices(effectiveCorrectIdx))
    : [];
  const isPartial = check?.partial === true;
  // Options lock once the answer is graded — but a Category III answer is a SET,
  // so a multi question must stay tickable until "Check answer" is pressed
  // (locking on the first tick would make a second correct option untickable).
  const optionsLocked =
    checking || (hasAnswered && !check?.error && (!isMulti || check !== undefined));
  const isCorrect = check && !check.error ? check.isCorrect : null;
  const explanation = (!keyKnown ? check?.explanation : undefined) ?? q.explanation;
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
      // The question may already carry its key on-device (local/demo mode);
      // the server is only the source of truth when this client does not have
      // it. Prefer the local key — it can never 401. Without a selection this
      // is just a key reveal (no verdict yet), same as the server path.
      if (questionHasKey(question)) {
        const hasChoice = selectedSet.length > 0;
        const local = hasChoice
          ? evaluateObjectiveAnswer(question, multi
            ? { selectedOptions: selectedSet }
            : { numericalAnswer: selectedScalar, selectedOption: selectedScalar }, { full: 1, negative: 0 })
          : undefined;
        const correct = local?.outcome === 'correct';
        if (hasChoice) recordAnswer(question, multi ? selectedSet : selectedScalar!, correct);
        setCheck({
          isCorrect: correct,
          partial: local?.outcome === 'partial',
          correctOptionIndex: question.correctOptionIndex,
          correctOptionIndices: multi ? resolveCorrectIndices(question) : undefined,
          explanation: question.explanation,
        });
        setChecking(false);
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
      !keyKnown &&
      serverDataPlaneAvailable() &&
      !check &&
      !checking
    ) {
      // Key reveal only — no selection, so multi and single behave the same.
      void runServerCheck(q, isMulti ? [] : undefined);
    }
  };

  const handleFetchAIExplanation = async () => {
    if (aiExp) {
      handleToggleExplanation();
      return;
    }
    setLoadingAi(true);
    setAiError('');
    try {
      const res = await explainQuestionAI(
        q.questionText,
        options,
        // A Category III question must not be explained as if only one option
        // were correct — hand the whole key over.
        isMulti && effectiveCorrectSet.length ? effectiveCorrectSet : q.correctOptionIndex,
        q.subject,
        q.chapter,
      );
      setAiExp(res);
      setShowExp(true);
    } catch (e) {
      logger.error(e);
      setAiError(String((e as Error)?.message || e || 'unknown error'));
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="card-desk space-y-2.5 p-3 sm:p-4">
      {/* Question Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[var(--brand-ink)] font-mono">
            Q{index}.
          </span>
          <span className="chip chip-quiet">
            {q.examType} {q.year}
          </span>
          <span className="gb-note font-mono hidden sm:inline">
            {q.shiftOrSet || `${q.year} Main`}
          </span>
          <span className="text-xs text-[var(--muted)]" aria-hidden="true">•</span>
          <span className="text-xs text-[var(--ink)] font-medium">
            {q.chapter}
          </span>
          <span className="text-xs text-[var(--muted)] font-normal">
            ({q.topic})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`chip ${
              q.difficulty === 'Easy'
                ? 'chip-emerald'
                : q.difficulty === 'Medium'
                  ? 'chip-marking'
                  : 'chip-danger'
            }`}
          >
            {q.difficulty}
          </span>

          <button
            type="button"
            className="icon-btn"
            aria-pressed={bookmarked}
            aria-label={bookmarked ? 'Remove Bookmark' : 'Bookmark Question'}
            title={bookmarked ? 'Remove Bookmark' : 'Bookmark Question'}
            onClick={() => toggleBookmark(q)}
          >
            <Bookmark
              className={`ic ${bookmarked ? 'fill-[var(--warn-ink)] text-[var(--warn-ink)]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Question Statement */}
      <div className="text-xs sm:text-sm text-[var(--ink)] font-medium leading-relaxed select-text whitespace-pre-line">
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
          <label className="text-sm text-[var(--ink-2)]">
            Numerical answer
            <input
              className="form-control mt-1 w-32"
              type="number"
              step="any"
              required
              value={numericDraft}
              disabled={hasAnswered && !check?.error}
              onChange={(e) => setNumericDraft(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={checking || (hasAnswered && !check?.error)}
          >
            Check answer
          </button>
        </form>
      )}
      {/* Options Grid */}
      {!isNumerical && options.length === 0 && (
        <p className="form-warn">
          Options for this question are not available. Try another PYQ or ask your teacher to re-upload this row.
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        {(!isNumerical ? options : []).map(
          (opt, optIdx) => {
            let optStyle =
              'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface-2)] hover:border-[var(--line-2)]';

            if (hasAnswered) {
              const isKeyed = isMulti ? effectiveCorrectSet.includes(optIdx) : optIdx === effectiveCorrectIdx;
              const isTicked = isMulti ? userChoices.includes(optIdx) : optIdx === userChoice;
              if (isKeyed && isTicked && isPartial) {
                // Partially-correct Category III tick: it earned credit, so it
                // is amber, not green (full) and certainly not red (wrong).
                optStyle =
                  'bg-[var(--warn-soft)] border-[var(--accent)] text-[var(--ink)] font-bold';
              } else if (isKeyed) {
                optStyle =
                  'bg-[var(--ok-soft)] border-[var(--brand)] text-[var(--ink)] font-bold';
              } else if (isTicked) {
                optStyle =
                  'bg-[var(--accent-soft)] border-[var(--danger)] text-[var(--ink)] font-bold';
              } else {
                optStyle =
                  'bg-[var(--surface-2)] border-[var(--line-soft)] text-[var(--muted)] opacity-60';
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
                className={`flex items-start gap-2.5 rounded-[10px] border p-3 text-left text-xs transition ${optStyle}`}
              >
                <span className="w-5 h-5 rounded-full border border-[var(--line-2)] flex items-center justify-center text-xs font-mono shrink-0 font-bold">
                  {String.fromCharCode(65 + optIdx)}
                </span>
                <div className="flex-1 mt-0.5 leading-snug"><RichText text={opt} /></div>
                {hasAnswered &&
                  (isMulti ? effectiveCorrectSet.includes(optIdx) : effectiveCorrectIdx !== undefined && optIdx === effectiveCorrectIdx) && (
                    <CheckCircle2 className={`ic shrink-0 ${isPartial && (isMulti ? userChoices : [optIdx]).includes(optIdx) ? 'text-[var(--warn-ink)]' : 'text-[var(--brand-ink)]'}`} aria-hidden="true" />
                  )}
                {hasAnswered &&
                  (isMulti ? userChoices.includes(optIdx) && !effectiveCorrectSet.includes(optIdx) : optIdx === userChoice && optIdx !== effectiveCorrectIdx) && (
                    <XCircle className="ic shrink-0 text-[var(--danger-ink)]" aria-hidden="true" />
                  )}
              </Button>
            );
          },
        )}
      </div>

      {/* Category III: choose freely, then check the whole set. */}
      {isMulti && !isNumerical && options.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void runServerCheck(q, userChoices)}
            disabled={checking || !userChoices.length || (check !== undefined && !check.error)}
          >
            {checking && !check ? 'Checking…' : 'Check answer'}
          </button>
          <span className="gb-note">
            Ek ya zyada option tick karein — {userChoices.length ? `chune gaye: ${optionLetters(userChoices)}` : 'abhi kuch nahi chuna'}.
            WBJEE Category III: poore sahi set par full marks, adhoore par partial, galat option par 0 (negative nahi).
          </span>
        </div>
      )}

      {/* Answer Status & Explanation Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line-soft)] pt-2">
        <div className="flex items-center gap-2">
          {hasAnswered && (
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              {checking && !check ? (
                <span className="text-[var(--muted)] flex items-center gap-1">
                  Checking…
                </span>
              ) : check?.error ? (
                <span className="text-[var(--warn-ink)] flex items-center gap-1">
                  <XCircle className="ic" aria-hidden="true" /> {check.error}{' '}
                  <button
                    type="button"
                    className="btn btn-danger-text btn-sm"
                    onClick={() => void runServerCheck(q, isMulti ? userChoices : userChoice)}
                  >
                    Retry answer check
                  </button>
                </span>
              ) : isCorrect === null ? (
                <span className="text-[var(--muted)] flex items-center gap-1">
                  Checking…
                </span>
              ) : isCorrect ? (
                <span className="text-[var(--brand-ink)] flex items-center gap-1">
                  <CheckCircle2 className="ic" aria-hidden="true" /> Correct (+4 Marks)
                </span>
              ) : isPartial ? (
                <span className="text-[var(--warn-ink)] flex items-center gap-1">
                  <CheckCircle2 className="ic" aria-hidden="true" /> Partially correct (WBJEE Cat III — partial marks, no negative)
                </span>
              ) : (
                <span className="text-[var(--danger-ink)] flex items-center gap-1">
                  <XCircle className="ic" aria-hidden="true" /> Incorrect {isMulti ? '(0 marks — no negative in Category III)' : '(-1 Mark)'}
                </span>
              )}
            </div>
          )}
          {q.formulaUsed && (
            <span className="chip chip-quiet font-mono">
              Formula: {q.formulaUsed}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!isDatedNeetPyq && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => void handleFetchAIExplanation()}
              disabled={loadingAi}
            >
              <Sparkles className="ic text-[var(--brand-ink)]" aria-hidden="true" />
              <span>
                {loadingAi
                  ? 'Analyzing...'
                  : aiError
                    ? 'Retry AI Breakdown'
                    : 'AI Step-by-Step Breakdown'}
              </span>
            </button>
          )}

          <button type="button" className="btn btn-outline btn-sm" onClick={handleToggleExplanation}>
            {showExp ? 'Hide Solution' : 'View Solution'}
          </button>
        </div>

        {aiError && (
          <p
            role="alert"
            className="form-warn w-full"
          >
            AI explanation nahi mila — {aiError}
          </p>
        )}
      </div>

      {/* Solution & AI Explanation Box */}
      {showExp && (
        <div className="inset-panel space-y-2 p-3 text-xs text-[var(--ink-2)] animate-fadeIn">
          <div className="flex items-center justify-between border-b border-[var(--line-soft)] pb-2">
            <span className="card-eyebrow mb-0 flex items-center gap-1.5 text-[var(--ink)]">
              <BookOpen className="ic text-[var(--brand-ink)]" aria-hidden="true" />
              Detailed Answer & Solution:
            </span>
            {isMulti && effectiveCorrectSet.length ? (
              <div className="text-[var(--brand-ink)] font-bold font-mono">
                Correct: {optionLetters(effectiveCorrectSet)} (
                {effectiveCorrectSet.map((i, index) => (
                  <React.Fragment key={i}>
                    {index > 0 ? ' / ' : null}
                    <RichText text={String(options[i] ?? '')} />
                  </React.Fragment>
                ))})
              </div>
            ) : effectiveCorrectIdx !== undefined ? (
              <div className="text-[var(--brand-ink)] font-bold font-mono">
                Correct: Option {String.fromCharCode(65 + effectiveCorrectIdx)}{' '}
                (<RichText text={String(options[effectiveCorrectIdx] ?? '')} />)
              </div>
            ) : (
              <span className="text-[var(--warn-ink)] font-semibold">
                {checking
                  ? 'Fetching the answer key…'
                  : check?.error ||
                    'Answer key unavailable — answer the question above first.'}
              </span>
            )}
          </div>

          <div className="leading-relaxed font-sans text-[var(--ink-2)]">
            {explanation ? (
              // The shared AI-answer renderer, not a one-line <RichText>: a
              // written solution arrives with headings, steps and `$$` blocks,
              // and this panel was the surface still showing them raw.
              <AiAnswerBody text={explanation} tone="auto" />
            ) : (
              <span className="text-[var(--muted)]">
                No written solution is available for this question yet.
              </span>
            )}
          </div>

          {aiExp && (
            <div className="inset-panel mt-3 space-y-2 p-3 text-xs">
              <div className="font-bold text-[var(--brand-ink)] flex items-center gap-1.5">
                <Sparkles className="ic" aria-hidden="true" />
                <span>Connect AI Intuition & Shortcut Trick</span>
              </div>
              {aiExp.note && (
                <div className="rounded-[10px] bg-[var(--warn-soft)] p-2 text-xs text-[var(--warn-ink)]">
                  <RichText text={aiExp.note} />
                </div>
              )}
              <div className="text-[var(--ink)] font-medium">
                <RichText text={aiExp.intuition} />
              </div>
              <div className="rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface)] p-2 font-mono text-xs text-[var(--warn-ink)]">
                <strong>Shortcut Trick:</strong>{' '}
                <RichText text={aiExp.shortcutTrick} />
              </div>
              <div className="text-xs text-[var(--danger-ink)]">
                <strong>Common Pitfall:</strong>{' '}
                <RichText text={aiExp.commonPitfall} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
