import { Button } from '../ui/Button';
import React from 'react';
import { ArrowLeft, Check, Clock, Flame, RotateCcw, X } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Rapid Drill — the supplied phone design (student/mobile/RapidDrill.tsx).
 *
 * Design: a back header with a countdown pill, a subject/chapter chip with the
 * streak flame, "Question 7 of 12 · Unsolved first", the stem, big option rows,
 * and a four-cell stat strip (correct / wrong / skipped / avg speed) above
 * "End drill & see scorecard".
 *
 * Everything is state the desktop `RapidDrill` already owns: the same drill
 * set, the same grading (`answer` / `checkMulti`), the same timer, and the same
 * recorded answers. This screen only draws it in the phone's hierarchy.
 */

export interface DrillMobileOption { index: number; label: string }

interface RapidDrillMobileProps {
  subjectLabel: string;
  chapterLabel: string;
  streak: number;
  index: number;
  total: number;
  questionText: string;
  options: DrillMobileOption[];
  isMulti: boolean;
  picked: number | null;
  pickedSet: number[];
  correctSet: number[];
  verdict: 'correct' | 'partial' | 'wrong' | null;
  remainingTime: string;
  onPick: (index: number) => void;
  onToggleOption: (index: number) => void;
  onCheckMulti: () => void;
  correct: number;
  wrong: number;
  skipped: number;
  averageSpeed: string;
  onSkip: () => void;
  onNext: () => void;
  onEnd: () => void;
  onBack: () => void;
  flash: string | null;
  subjects: (string | 'All')[];
  subject: string;
  onPickSubject: (subject: string | 'All') => void;
  emptyState: React.ReactNode;
  result: React.ReactNode;
  done: boolean;
}

export function RapidDrillMobile({
  subjectLabel, chapterLabel, streak, index, total, questionText, options, isMulti, picked,
  pickedSet, correctSet, verdict, remainingTime, onPick, onToggleOption, onCheckMulti, correct,
  wrong, skipped, averageSpeed, onSkip, onNext, onEnd, onBack, flash, subjects, subject,
  onPickSubject, emptyState, result, done,
}: RapidDrillMobileProps) {
  const last = index >= total - 1;

  return (
    <StudentNavigationPortal title="Rapid Drill" active="revise" hideNav>
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Back" onClick={onBack}>
                <ArrowLeft size={15} aria-hidden="true" />
              </Button>
              <h1 className="truncate text-sm font-bold text-smp-ink">Rapid drill</h1>
            </div>
            <span className="smp-pill smp-pill--amber shrink-0">
              <Clock size={11} aria-hidden="true" /> {done ? 'Ended' : remainingTime}
            </span>
          </div>

          {flash && <div role="status" className="smp-card smp-card--tight text-xs text-smp-ink2">{flash}</div>}

          {done ? result : emptyState ? emptyState : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="smp-pill smp-pill--brand truncate">{subjectLabel} · {chapterLabel}</span>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-smp-amber">
                  <Flame size={12} aria-hidden="true" /> {streak} in a row
                </span>
              </div>
              <p className="text-xs text-smp-ink3">Question {index + 1} of {total} · Unsolved first</p>

              <h2 className="text-sm font-bold leading-snug text-smp-ink">{questionText}</h2>

              <div className="space-y-2" role="group" aria-label="Answer options">
                {options.map((option) => {
                  const graded = picked !== null;
                  const isPicked = isMulti ? pickedSet.includes(option.index) : picked === option.index;
                  const isCorrect = graded && correctSet.includes(option.index);
                  const tone = graded
                    ? isCorrect && isPicked && verdict === 'partial' ? 'smp-option--partial'
                      : isCorrect ? 'smp-option--correct'
                        : isPicked ? 'smp-option--wrong' : ''
                    : isPicked ? 'smp-option--picked' : '';
                  return (
                    <Button
                      key={option.index}
                      type="button"
                      variant="ghost"
                      className={`smp-option ${tone}`}
                      aria-pressed={isPicked}
                      disabled={graded}
                      onClick={() => (isMulti ? onToggleOption(option.index) : onPick(option.index))}
                    >
                      <span className="smp-option__key">{String.fromCharCode(65 + option.index)}</span>
                      <span className="min-w-0 flex-1 text-left">{option.label}</span>
                      {graded && isCorrect && <Check size={14} className="shrink-0 text-smp-emerald" aria-hidden="true" />}
                      {graded && isPicked && !isCorrect && <X size={14} className="shrink-0 text-smp-red" aria-hidden="true" />}
                    </Button>
                  );
                })}
              </div>

              {isMulti && picked === null && (
                <Button
                  type="button"
                  variant="primary"
                  className="smp-btn smp-btn--primary smp-btn--block"
                  disabled={pickedSet.length === 0}
                  onClick={onCheckMulti}
                >
                  Check answer ({pickedSet.length} ticked)
                </Button>
              )}

              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="ghost" className="smp-btn smp-btn--ghost" disabled={picked !== null} onClick={onSkip}>
                  Skip
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  className="smp-btn smp-btn--primary flex-1"
                  disabled={picked === null}
                  onClick={onNext}
                >
                  {last ? 'See drill result' : 'Next question'}
                </Button>
              </div>
            </>
          )}

          {!done && (
            <div className="smp-card smp-card--tight grid grid-cols-4 gap-1 text-center" aria-label="Drill stats">
              <div>
                <p className="text-sm font-extrabold text-smp-emerald">{correct}</p>
                <p className="text-xs font-bold uppercase text-smp-ink3">Correct</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-smp-red">{wrong}</p>
                <p className="text-xs font-bold uppercase text-smp-ink3">Wrong</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-smp-ink3">{skipped}</p>
                <p className="text-xs font-bold uppercase text-smp-ink3">Skipped</p>
              </div>
              <div>
                <p className="text-sm font-extrabold text-smp-brand">{averageSpeed}</p>
                <p className="text-xs font-bold uppercase text-smp-ink3">Avg speed</p>
              </div>
            </div>
          )}

          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" aria-label="Drill subjects">
            {subjects.map((name) => (
              <Button
                key={name}
                type="button"
                variant="ghost"
                className={`smp-btn shrink-0 ${subject === name ? 'smp-btn--primary' : 'smp-btn--outline'}`}
                aria-pressed={subject === name}
                onClick={() => onPickSubject(name)}
              >
                {name === 'All' ? 'All subjects' : name}
              </Button>
            ))}
          </div>

          {emptyState && <div className="flex justify-end">
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={() => onPickSubject('All')}>
              <RotateCcw size={11} aria-hidden="true" /> Mixed drill
            </Button>
          </div>}

          {!done && (
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={onEnd}>
              End drill &amp; see scorecard
            </Button>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default RapidDrillMobile;
