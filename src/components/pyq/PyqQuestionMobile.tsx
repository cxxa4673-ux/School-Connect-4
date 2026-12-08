import { Button } from '../ui/Button';
import React from 'react';
import { Bookmark, Check, Sparkles, X } from 'lucide-react';

/**
 * One PYQ on a phone — the supplied design (student/mobile/PyqSolver.tsx).
 *
 * Design: "Rotational Motion · Q14 / 78" with the paper line under it, the stem,
 * four tall option rows (the keyed option green, the ticked one tinted), and a
 * solution block. It renders INSIDE `QuestionCard`, so the answer check, the key
 * resolution, the bookmark and the AI breakdown are the card's own — this file
 * only draws them.
 */

interface PyqQuestionMobileProps {
  index: number;
  subject: string;
  chapter: string;
  examLine: string;
  marksLine: string;
  questionText: string;
  options: string[];
  isNumerical: boolean;
  isMulti: boolean;
  numericDraft: string;
  setNumericDraft: (value: string) => void;
  onNumericSubmit: () => void;
  hasAnswered: boolean;
  optionsLocked: boolean;
  checking: boolean;
  checkError: string | null;
  chosen: number[];
  correctSet: number[];
  verdict: 'correct' | 'partial' | 'wrong' | 'bonus' | null;
  isAdvanced: boolean;
  onPick: (index: number) => void;
  onCheckMulti: () => void;
  onRetryCheck: () => void;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  showSolution: boolean;
  onToggleSolution: () => void;
  explanation: string | null;
  solutionNode: React.ReactNode;
  onAskAi: (() => void) | null;
  askingAi: boolean;
  aiFailed: boolean;
}

const verdictCopy = (
  verdict: PyqQuestionMobileProps['verdict'],
  isAdvanced: boolean,
  isMulti: boolean,
) => {
  if (verdict === 'bonus') return { text: 'Official bonus — marks to all', tone: 'text-smp-brand' };
  if (verdict === 'correct') return { text: isAdvanced ? 'Correct' : 'Correct (+4 marks)', tone: 'text-smp-emerald' };
  if (verdict === 'partial') {
    return { text: isAdvanced ? 'Partially correct — some correct options missing' : 'Partially correct (Category III, partial marks)', tone: 'text-smp-amber' };
  }
  if (verdict === 'wrong') {
    return { text: isAdvanced ? 'Incorrect' : isMulti ? 'Incorrect (0 marks — no negative in Category III)' : 'Incorrect (−1 mark)', tone: 'text-smp-red' };
  }
  return null;
};

export function PyqQuestionMobile({
  index, subject, chapter, examLine, marksLine, questionText, options, isNumerical, isMulti,
  numericDraft, setNumericDraft, onNumericSubmit, hasAnswered, optionsLocked, checking, checkError,
  chosen, correctSet, verdict, isAdvanced, onPick, onCheckMulti, onRetryCheck, bookmarked,
  onToggleBookmark, showSolution, onToggleSolution, explanation, solutionNode, onAskAi, askingAi, aiFailed,
}: PyqQuestionMobileProps) {
  const verdictRow = hasAnswered ? verdictCopy(verdict, isAdvanced, isMulti) : null;

  return (
    <div className="smp-card smp-card--pad space-y-2.5" data-testid="pyq-question-mobile">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold text-smp-ink">{chapter} · Q{index}</h2>
          <p className="text-xs text-smp-ink3">{examLine} · {marksLine}</p>
          <p className="text-xs text-smp-ink4">{subject}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          className={`smp-iconbtn shrink-0 ${bookmarked ? 'text-smp-amber' : ''}`}
          aria-pressed={bookmarked}
          aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark question'}
          onClick={onToggleBookmark}
        >
          <Bookmark size={15} className={bookmarked ? 'fill-current' : ''} aria-hidden="true" />
        </Button>
      </div>

      <p className="text-xs leading-relaxed text-smp-ink">{questionText}</p>

      {isNumerical ? (
        <div className="flex items-end gap-1.5">
          <label className="smp-field min-w-0 flex-1">
            <span className="smp-label">Numerical answer</span>
            <input
              type="number"
              step="any"
              inputMode="decimal"
              className="smp-input"
              value={numericDraft}
              disabled={hasAnswered && !checkError}
              onChange={(event) => setNumericDraft(event.target.value)}
            />
          </label>
          <Button
            type="button"
            variant="primary"
            className="smp-btn smp-btn--primary shrink-0"
            disabled={checking || (hasAnswered && !checkError)}
            onClick={onNumericSubmit}
          >
            Check
          </Button>
        </div>
      ) : (
        <div className="space-y-2" role="group" aria-label="Options">
          {options.map((option, optIdx) => {
            const graded = hasAnswered && !checkError;
            const isKeyed = graded && correctSet.includes(optIdx);
            const isTicked = chosen.includes(optIdx);
            const tone = graded
              ? isKeyed && isTicked && verdict === 'partial' ? 'smp-option--partial'
                : isKeyed ? 'smp-option--correct'
                  : isTicked && verdict !== 'bonus' ? 'smp-option--wrong' : ''
              : isTicked ? 'smp-option--picked' : '';
            return (
              <Button
                key={optIdx}
                type="button"
                variant="ghost"
                className={`smp-option ${tone}`}
                aria-pressed={isTicked}
                disabled={optionsLocked}
                onClick={() => onPick(optIdx)}
              >
                <span className="smp-option__key">{String.fromCharCode(65 + optIdx)}</span>
                <span className="min-w-0 flex-1 text-left">{option}</span>
                {isKeyed && <Check size={14} className="shrink-0 text-smp-emerald" aria-hidden="true" />}
                {graded && isTicked && !isKeyed && verdict !== 'bonus' && (
                  <X size={14} className="shrink-0 text-smp-red" aria-hidden="true" />
                )}
              </Button>
            );
          })}
        </div>
      )}

      {isMulti && !isNumerical && !hasAnswered && (
        <Button
          type="button"
          variant="primary"
          className="smp-btn smp-btn--primary smp-btn--block"
          disabled={checking || chosen.length === 0}
          onClick={onCheckMulti}
        >
          {checking ? 'Checking…' : `Check answer (${chosen.length} ticked)`}
        </Button>
      )}

      {verdictRow && (
        <p className={`text-xs font-bold ${verdictRow.tone}`}>{verdictRow.text}</p>
      )}
      {checking && !hasAnswered && <p className="text-xs text-smp-ink3">Checking…</p>}
      {checkError && (
        <div role="alert" className="flex items-start justify-between gap-2 text-xs text-smp-amber">
          <span>{checkError}</span>
          <Button type="button" variant="ghost" className="shrink-0" onClick={onRetryCheck}>Retry</Button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {onAskAi && (
          <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" disabled={askingAi} onClick={onAskAi}>
            <Sparkles size={11} aria-hidden="true" /> {askingAi ? 'Analysing…' : aiFailed ? 'Retry AI breakdown' : 'AI step-by-step'}
          </Button>
        )}
        <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onToggleSolution}>
          {showSolution ? 'Hide solution' : 'View solution'}
        </Button>
      </div>

      {showSolution && (
        <div className="rounded-xl bg-smp-card2 p-2.5 text-xs leading-relaxed text-smp-ink2">
          {explanation
            ? <p className="whitespace-pre-line">{explanation}</p>
            : <p className="text-smp-ink3">No written solution is available for this question yet.</p>}
          {solutionNode}
        </div>
      )}
    </div>
  );
}

export default PyqQuestionMobile;
