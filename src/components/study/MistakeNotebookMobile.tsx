import { Button } from '../ui/Button';
import React, { useState } from 'react';
import { Check, ChevronDown, Flame, Play } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * Mistake Notebook — the supplied phone design (student/mobile/MistakeNotebook.tsx).
 *
 * Design: two stat tiles (TO REVIEW / CLEARED THIS MONTH), one full-width
 * "Retry N-question drill" action, then a divided list where each row is a
 * chapter with a red "Incorrect" or green "Reviewed" chip, closed by
 * "Mark all reviewed".
 *
 * The counts are NOT mockup numbers. "To review" is the number of unresolved
 * mistakes in the CURRENT filter, "cleared" is how many review marks this
 * student has stored on this device (the desktop writes the same keys), and the
 * retry button sends exactly the questions the desktop would send. Nothing is
 * marked reviewed here on its own.
 */

export interface MistakeMobileRow {
  id: string;
  chapter: string;
  subject: string;
  meta: string;
  reviewed: boolean;
  questionText: string;
  yourAnswer: string;
  correctAnswer: string;
  solutionOpen: boolean;
  canOpenFormula: boolean;
  canOpenDeck: boolean;
  canDrillChapter: boolean;
}

interface MistakeNotebookMobileProps {
  rows: MistakeMobileRow[];
  totalWrong: number;
  clearedCount: number;
  subjects: string[];
  subjectFilter: string;
  setSubjectFilter: (value: string) => void;
  chapters: [string, number][];
  chapterFilter: string;
  setChapterFilter: (value: string) => void;
  unresolvedOnly: boolean;
  setUnresolvedOnly: (value: boolean) => void;
  retryCount: number;
  retryExamLabel: string | null;
  onRetryAll: () => void;
  onRetryOne: (id: string) => void;
  onToggleReviewed: (id: string) => void;
  onMarkAllReviewed: () => void;
  onShowSolution: (id: string) => void;
  onOpenFormulas: (id: string) => void;
  onOpenDeck: (id: string) => void;
  onDrillChapter: (id: string) => void;
  onSaveFlashcard: (id: string) => void;
  onOpenPractice: () => void;
  flash: string | null;
  pyqAllowed: boolean;
  limitNote: string | null;
}

export function MistakeNotebookMobile({
  rows, totalWrong, clearedCount, subjects, subjectFilter, setSubjectFilter, chapters,
  chapterFilter, setChapterFilter, unresolvedOnly, setUnresolvedOnly, retryCount, retryExamLabel,
  onRetryAll, onRetryOne, onToggleReviewed, onMarkAllReviewed, onShowSolution, onOpenFormulas,
  onOpenDeck, onDrillChapter, onSaveFlashcard, onOpenPractice, flash, pyqAllowed, limitNote,
}: MistakeNotebookMobileProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const unresolvedCount = rows.filter((row) => !row.reviewed).length;

  return (
    <StudentNavigationPortal title="Mistake Notebook" active="revise">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <p className="smp-eyebrow text-smp-brand">Mistake notebook</p>
            <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">Your latest incorrect answers</h1>
            <p className="mt-0.5 text-xs text-smp-ink3">
              A later correct answer clears the question on its own; review marks are saved on this device.
            </p>
          </div>

          {flash && <div role="status" className="smp-card smp-card--tight text-xs text-smp-ink2">{flash}</div>}

          <div className="grid grid-cols-2 gap-2">
            <div className="smp-card smp-card--pad text-center">
              <p className="text-2xl font-extrabold text-smp-red">{unresolvedCount}</p>
              <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-smp-ink3">To review</p>
            </div>
            <div className="smp-card smp-card--pad text-center">
              <p className="text-2xl font-extrabold text-smp-emerald">{clearedCount}</p>
              <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-smp-ink3">Cleared on this device</p>
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            className="smp-btn smp-btn--primary smp-btn--block"
            disabled={retryCount === 0}
            onClick={onRetryAll}
          >
            <Flame size={14} aria-hidden="true" />
            Retry {retryCount}-question drill{retryExamLabel ? ` · ${retryExamLabel}` : ''}
          </Button>

          {totalWrong === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">No unresolved practice mistakes yet</strong>
              <p className="mt-1 text-xs text-smp-ink3">
                {pyqAllowed
                  ? 'Solve questions in the PYQ bank or run a rapid drill to collect mistakes here.'
                  : 'Solve practice questions or run a rapid drill to collect mistakes here.'}
              </p>
              <Button type="button" variant="secondary" className="smp-btn smp-btn--outline mt-2" onClick={onOpenPractice}>
                {pyqAllowed ? 'Open PYQ bank' : 'Open practice papers'}
              </Button>
            </div>
          ) : (
            <>
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" aria-label="Subject filter">
                {['All', ...subjects].map((name) => (
                  <Button
                    key={name}
                    type="button"
                    variant="ghost"
                    className={`smp-btn shrink-0 ${subjectFilter === name ? 'smp-btn--primary' : 'smp-btn--outline'}`}
                    aria-pressed={subjectFilter === name}
                    onClick={() => setSubjectFilter(name)}
                  >
                    {name === 'All' ? 'All subjects' : name}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Chapter filter"
                  className="smp-select min-w-0 flex-1"
                  value={chapterFilter}
                  onChange={(event) => setChapterFilter(event.target.value)}
                >
                  <option value="All">All chapters</option>
                  {chapters.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
                </select>
                <label className="flex shrink-0 items-center gap-1.5 text-xs text-smp-ink3">
                  <input
                    type="checkbox"
                    checked={unresolvedOnly}
                    onChange={(event) => setUnresolvedOnly(event.target.checked)}
                  />
                  Unresolved only
                </label>
              </div>

              {limitNote && <p className="smp-note">{limitNote}</p>}

              <section className="smp-card smp-card--pad" aria-label="Mistakes">
                {rows.length === 0 ? (
                  <p className="text-xs text-smp-ink3">No mistakes found for this filter.</p>
                ) : (
                  <div>
                    {rows.map((row) => {
                      const open = openId === row.id;
                      return (
                        <div key={row.id} className="border-b border-smp-line2 py-2.5 last:border-0">
                          <Button
                            type="button"
                            variant="ghost"
                            className="flex w-full items-start justify-between gap-2 text-left"
                            aria-expanded={open}
                            onClick={() => setOpenId(open ? null : row.id)}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-bold text-smp-ink">
                                {row.chapter}{row.subject ? ` · ${row.subject}` : ''}
                              </span>
                              <span className="block truncate text-xs text-smp-ink3">{row.meta}</span>
                            </span>
                            <span className={`smp-pill shrink-0 ${row.reviewed ? 'smp-pill--emerald' : 'smp-pill--muted text-smp-red'}`}>
                              {row.reviewed ? 'Reviewed' : 'Incorrect'}
                            </span>
                            <ChevronDown size={13} className={`shrink-0 text-smp-ink4 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                          </Button>

                          {open && (
                            <div className="mt-2 space-y-2">
                              <p className="text-xs leading-relaxed text-smp-ink2">{row.questionText}</p>
                              <div className="grid gap-1 text-xs">
                                <p className="rounded-lg bg-smp-card2 p-2"><span className="font-bold text-smp-red">Your answer:</span> {row.yourAnswer}</p>
                                <p className="rounded-lg bg-smp-card2 p-2"><span className="font-bold text-smp-emerald">Correct:</span> {row.correctAnswer}</p>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <Button type="button" variant="secondary" className="smp-btn smp-btn--sm" onClick={() => onRetryOne(row.id)}>
                                  <Play size={11} aria-hidden="true" /> Re-practice
                                </Button>
                                {row.canOpenFormula && (
                                  <Button type="button" variant="secondary" className="smp-btn smp-btn--sm" onClick={() => onOpenFormulas(row.id)}>
                                    Formulas
                                  </Button>
                                )}
                                {row.canOpenDeck && (
                                  <Button type="button" variant="secondary" className="smp-btn smp-btn--sm" onClick={() => onOpenDeck(row.id)}>
                                    Chapter deck
                                  </Button>
                                )}
                                {row.canDrillChapter && (
                                  <Button type="button" variant="secondary" className="smp-btn smp-btn--sm" onClick={() => onDrillChapter(row.id)}>
                                    Drill chapter
                                  </Button>
                                )}
                                <Button type="button" variant="secondary" className="smp-btn smp-btn--sm" onClick={() => onSaveFlashcard(row.id)}>
                                  Save as flashcard
                                </Button>
                                <Button
                                  type="button"
                                  variant={row.reviewed ? 'success' : 'secondary'}
                                  className={`smp-btn smp-btn--sm ${row.reviewed ? 'smp-btn--success' : ''}`}
                                  aria-pressed={row.reviewed}
                                  onClick={() => onToggleReviewed(row.id)}
                                >
                                  {row.reviewed && <Check size={11} aria-hidden="true" />}
                                  {row.reviewed ? 'Reviewed' : 'Mark reviewed'}
                                </Button>
                                <Button type="button" variant="ghost" className="smp-btn smp-btn--sm" onClick={() => onShowSolution(row.id)}>
                                  {row.solutionOpen ? 'Hide solution' : 'Show solution'}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="flex justify-end">
                <Button type="button" variant="ghost" className="smp-btn smp-btn--sm text-smp-brand" onClick={onMarkAllReviewed}>
                  Mark all reviewed ›
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default MistakeNotebookMobile;
