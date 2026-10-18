import React, { useEffect, useMemo, useState } from 'react';
import { Brain, ChevronRight, Circle as XCircle, CircleCheck as CheckCircle2, Flame, RotateCcw, Sparkles, Target, Timer, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { seesPYQ } from '../../lib/trackRules';
import { usePreparation } from '../../context/PreparationContext';
import { useHydratedQuestions } from '../../lib/useHydratedQuestions';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { answerLabel, correctlyAnsweredIds, pickDrillQuestions } from '../../lib/revisionContent';
import {
  evaluateObjectiveAnswer,
  isMultiCorrectQuestion,
  normalizeIndices,
  optionLetters,
  resolveCorrectIndices,
} from '../../lib/multiCorrect';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import { RichText } from '../../utils/mathRenderer';
import { SolutionPanel } from './SolutionPanel';
import { usePyqIndex } from './usePyqIndex';
import type { Question, SubjectName } from '../../types';
import { displayError } from '../../lib/userFacingError';
import { examMatches } from '../../lib/pyqExamMatch';

/** Template button vocabulary for this screen (see ChapterPage's adapter). */
type StudioButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  stateful?: boolean;
  align?: 'left' | 'center';
  wrap?: boolean;
};

const Btn: React.FC<StudioButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  stateful: _stateful,
  align: _align,
  wrap: _wrap,
  className,
  children,
  ...rest
}) => (
  <button
    type="button"
    className={[
      'btn',
      variant === 'primary'
        ? 'btn-primary'
        : variant === 'ghost'
          ? 'btn-quiet'
          : variant === 'danger'
            ? 'btn-danger-text'
            : 'btn-outline',
      size === 'sm' ? 'btn-sm' : '',
      fullWidth ? 'w-full' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);

const DRILL_SIZE = 5;

interface RapidDrillProps {
  /** Open the flashcard deck for a chapter (knowledge id). */
  onOpenDeck: (knowledgeId: string) => void;
  /** Restrict the drill to one bundled chapter (knowledge id) — e.g. "Drill this chapter" from notes or the mistake notebook. */
  focusKnowledgeId?: string | null;
}

export const RapidDrill: React.FC<RapidDrillProps> = ({ onOpenDeck, focusKnowledgeId }) => {
  const { currentUser, institution, currentExam, questions, setCurrentView, triggerAIQuickPrompt, toggleBookmark, isBookmarked } = useApp();
  // PYQ Explorer is prep-track only (trackRules.seesPYQ): a school-only student
  // cannot open it, so both "more questions" links below were bouncing buttons.
  const pyqAllowed = seesPYQ(currentUser);
  const { events, recordAnswer, startPractice } = usePreparation();
  const { importQuestionAsCard } = useStudy();
  const { items } = useChapterKnowledge();
  const { byKnowledge: pyqIndex } = usePyqIndex();

  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];

  const [subject, setSubject] = useState<SubjectName | 'All'>('All');
  const [chapterId, setChapterId] = useState<string | null>(focusKnowledgeId || null);
  const [seed, setSeed] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  /** multi_correct (WBJEE Category III) drill answers: options ticked so far. */
  const [pickedSet, setPickedSet] = useState<number[]>([]);
  const [answers, setAnswers] = useState<{ q: Question; answer: number | number[]; correct: boolean }[]>([]);
  const [done, setDone] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);

  const solved = useMemo(() => correctlyAnsweredIds(events), [events]);
  // Chapter focus: the bank may spell a chapter differently from the study
  // guide, so drill on every bank chapter that maps to the chosen knowledge id.
  const focus = chapterId ? items.find((k) => k.id === chapterId) || null : null;
  const focusBankChapters = useMemo(() => (chapterId ? pyqIndex.get(chapterId)?.bankChapters || [] : []), [chapterId, pyqIndex]);
  const drillSource = useMemo(
    () => (focus ? questions.filter((q) => q.subject === focus.subject && (focusBankChapters.includes(q.chapter) || q.chapter === focus.chapter)) : questions),
    [questions, focus, focusBankChapters]
  );
  const drill = useMemo(
    () => pickDrillQuestions(drillSource, { exam: currentExam, subjects: scopedSubjects, subject: focus ? 'All' : subject, count: DRILL_SIZE, seed, answeredCorrectly: solved }),
    [drillSource, currentExam, scopedSubjects.join('|'), subject, seed, focus?.id]
  );
  const examPool = useMemo(
    () => questions.filter((q) => examMatches(q.examType, currentExam) && scopedSubjects.includes(q.subject)),
    [questions, currentExam, scopedSubjects.join('|')]
  );
  // Cloud mode: the bank in context is tags-only; fetch text for the drill set.
  useHydratedQuestions(drill);

  useEffect(() => {
    if (focusKnowledgeId === undefined) return;
    if ((focusKnowledgeId || null) === chapterId) return;
    restart(undefined, focusKnowledgeId || null);
  }, [focusKnowledgeId]);
  useEffect(() => {
    if (done) return;
    const t = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(t);
  }, [done, startedAt]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3000);
    return () => window.clearTimeout(t);
  }, [flash]);

  const restart = (nextSubject?: SubjectName | 'All', nextChapterId?: string | null) => {
    if (nextSubject !== undefined) setSubject(nextSubject);
    if (nextChapterId !== undefined) setChapterId(nextChapterId);
    setSeed(Date.now());
    setIndex(0);
    setPicked(null);
    setPickedSet([]);
    setAnswers([]);
    setDone(false);
    setStartedAt(Date.now());
    setElapsed(0);
  };

  const current = drill[index];
  const currentIsMulti = current ? isMultiCorrectQuestion(current) : false;
  // Single-correct: one click is the answer. Multi (Category III): clicks toggle
  // ticks and nothing is graded until "Check answer" submits the whole set.
  const answer = (optionIdx: number) => {
    if (picked !== null || !current) return;
    const correct = optionIdx === current.correctOptionIndex;
    setPicked(optionIdx);
    setAnswers((prev) => [...prev, { q: current, answer: optionIdx, correct }]);
    try {
      recordAnswer(current, optionIdx, correct);
    } catch {
      /* practice log is best-effort */
    }
  };
  const toggleOption = (optionIdx: number) => {
    if (picked !== null || !current) return;
    setPickedSet((prev) => (prev.includes(optionIdx)
      ? prev.filter((i) => i !== optionIdx)
      : normalizeIndices([...prev, optionIdx])));
  };
  const checkMulti = () => {
    if (picked !== null || !current || !pickedSet.length) return;
    const verdict = evaluateObjectiveAnswer(
      current,
      { selectedOptions: pickedSet },
      { full: 1, negative: 0 }
    );
    const correct = verdict.outcome === 'correct';
    setPicked(-1); // sentinel: the set is graded, the UI is read-only now
    setAnswers((prev) => [...prev, { q: current, answer: normalizeIndices(pickedSet), correct }]);
    try {
      recordAnswer(current, normalizeIndices(pickedSet), correct);
    } catch {
      /* practice log is best-effort */
    }
  };
  const next = () => {
    if (index < drill.length - 1) {
      setIndex((i) => i + 1);
      setPicked(null);
      setPickedSet([]);
    } else {
      setDone(true);
    }
  };

  // Category III grades a SET: the verdict is recomputed from what was ticked
  // so the result colours (green / amber partial / red) can also be asked for
  // in the header before the answers array is read.
  const multiVerdict = currentIsMulti && current && picked !== null
    ? evaluateObjectiveAnswer(current, { selectedOptions: pickedSet }, { full: 1, negative: 0 })
    : null;
  const score = answers.filter((a) => a.correct).length;
  const wrongChapters = Array.from(new Set(answers.filter((a) => !a.correct).map((a) => `${a.q.subject}|${a.q.chapter}`)));

  const practiceMore = () => {
    const chapters = new Set(drill.map((q) => q.chapter));
    const pool = examPool.filter((q) => chapters.has(q.chapter) && !drill.some((d) => d.id === q.id));
    const list = (pool.length >= 10 ? pool : examPool).slice(0, 15);
    if (!list.length) return;
    try {
      startPractice(list, `Rapid drill follow-up · ${Array.from(chapters).slice(0, 2).join(', ')}`, 20);
    } catch (e) {
      setFlash(displayError(e instanceof Error ? e.message : '', 'Could not start the practice set.'));
    }
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  if (examPool.length === 0) {
    return (
      <div className="p-8 text-center bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)] space-y-2">
        <p className="text-sm font-bold text-[var(--ink)]">No {currentExam} questions are installed yet</p>
        <p className="text-xs text-[var(--muted)]">Ask your teacher or institution to install the question bank — the drill picks 5 fresh questions from it every time.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="rapid-drill">
      <div className="card-desk p-4 rounded-2xl border flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2"><Flame className="w-4 h-4 text-[var(--danger-ink)]" /> 5-minute rapid drill</h3>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            {focus
              ? `${Math.min(DRILL_SIZE, drillSource.filter((q) => examMatches(q.examType, currentExam)).length)} real ${currentExam} questions from ${focus.chapter} — unsolved ones first. Every answer counts towards your chapter readiness.`
              : `${DRILL_SIZE} real ${currentExam} questions from ${examPool.length} in the bank — new set every time, unsolved ones first. Every answer counts towards your chapter readiness.`}
          </p>
          {focus && (
            <Btn variant="ghost" type="button" onClick={() => restart(undefined, null)} className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--brand-ink)] text-xs font-bold hover:bg-[var(--brand-soft)]" title="Back to a mixed drill">
              Chapter: {focus.chapter} <X className="w-3 h-3" />
            </Btn>
          )}
        </div>
        <div className="flex items-center gap-1 bg-[var(--surface-2)] border border-[var(--line)] rounded-lg p-1">
          {(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map((s) => (
            <Btn variant="ghost"
              key={s}
              type="button"
              onClick={() => restart(s, null)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${!focus && subject === s ? 'bg-[var(--brand-fill)] text-[var(--ink)]' : 'text-[var(--muted)] hover:text-[var(--ink-2)]'}`} stateful>
              {s}
            </Btn>
          ))}
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-mono text-[var(--ink-2)]"><Timer className="w-3.5 h-3.5 text-[var(--muted)]" /> {mm}:{ss}</span>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-[var(--warn-soft)] border border-[var(--warn-ink)] text-[var(--warn-ink)] text-xs">{flash}</div>}

      {!done && !current && focus && (
        <div className="p-8 text-center bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)] space-y-2">
          <p className="text-sm font-bold text-[var(--ink)]">No {currentExam} questions for {focus.chapter} in the bank yet</p>
          <p className="text-xs text-[var(--muted)]">Revise the chapter deck and formula sheet instead, or run a mixed drill.</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Btn variant="ghost" type="button" onClick={() => onOpenDeck(focus.id)} className="px-3 py-1.5 rounded-lg bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] text-xs font-bold">Chapter deck</Btn>
            <Btn variant="ghost" type="button" onClick={() => restart(undefined, null)} className="card-desk px-3 py-1.5 rounded-lg border text-[var(--ink-2)] text-xs font-bold">Mixed drill</Btn>
          </div>
        </div>
      )}

      {!done && current && (
        <div className="card-desk max-w-3xl mx-auto p-5 sm:p-6 rounded-2xl border space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--line-soft)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--line)]">Question {index + 1} of {drill.length}</span>
              <span className="text-xs text-[var(--muted)]">{current.subject} · {current.chapter}{current.topic && current.topic !== current.chapter ? ` · ${current.topic}` : ''}</span>
              <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink-2)] border border-[var(--line)]">{current.examType} {current.year}</span>
            </div>
            <span className="text-xs text-[var(--muted)] font-mono">Score {score}/{answers.length}</span>
          </div>

          <div className="text-sm sm:text-base font-semibold text-[var(--ink)] leading-relaxed">
            <RichText text={current.questionText} />
          </div>

          <div className="space-y-2">
            {current.options.map((opt, i) => {
              const showResult = picked !== null;
              const correctSet = currentIsMulti ? resolveCorrectIndices(current) : [];
              const isCorrect = currentIsMulti ? correctSet.includes(i) : i === current.correctOptionIndex;
              const isPicked = currentIsMulti ? pickedSet.includes(i) : picked === i;
              let cls = 'bg-[var(--surface-2)] hover:bg-[var(--surface-2)] border-[var(--line-soft)] text-[var(--ink-2)]';
              if (currentIsMulti && !showResult && isPicked) cls = 'bg-[var(--brand-soft)] border-[var(--brand-fill)] text-[var(--brand-ink)] font-semibold';
              else if (showResult && isCorrect && isPicked && multiVerdict?.outcome === 'partial') cls = 'bg-[var(--warn-soft)] border-[var(--warn-ink)] text-[var(--warn-ink)] font-semibold';
              else if (showResult && isCorrect) cls = 'bg-[var(--ok-soft)] border-[var(--brand)] text-[var(--brand-ink)] font-semibold';
              else if (showResult && isPicked) cls = 'bg-[var(--accent-soft)] border-[var(--danger)] text-[var(--danger-ink)] font-semibold';
              return (
                <Btn variant="ghost"
                  key={i}
                  type="button"
                  disabled={showResult}
                  onClick={() => (currentIsMulti ? toggleOption(i) : answer(i))}
                  className={`w-full p-3 rounded-xl border text-xs sm:text-sm text-left transition flex items-start justify-between gap-3 ${cls}`} stateful>
                  <div className="flex gap-2 min-w-0"><span className="font-mono text-[var(--muted)] shrink-0">({String.fromCharCode(97 + i)})</span><div className="min-w-0 flex-1"><RichText text={opt} /></div></div>
                  {currentIsMulti && !showResult && (isPicked
                    ? <CheckCircle2 className="w-4 h-4 text-[var(--brand-ink)] shrink-0 mt-0.5" />
                    : <span className="w-4 h-4 rounded border border-[var(--line-2)] shrink-0 mt-0.5" />)}
                  {showResult && isCorrect && <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${multiVerdict?.outcome === 'partial' && isPicked ? 'text-[var(--warn-ink)]' : 'text-[var(--brand-ink)]'}`} />}
                  {showResult && isPicked && !isCorrect && <XCircle className="w-4 h-4 text-[var(--danger-ink)] shrink-0 mt-0.5" />}
                </Btn>
              );
            })}
          </div>

          {currentIsMulti && picked === null && (
            <div className="flex flex-wrap items-center gap-2">
              <Btn
                variant="primary"
                type="button"
                onClick={checkMulti}
                disabled={!pickedSet.length}
              >
                Check answer
              </Btn>
              <span className="text-xs text-[var(--muted)]">
                Category III: ek ya zyada option tick karein — {pickedSet.length ? optionLetters(pickedSet) : 'kuch nahi chuna'}.
              </span>
            </div>
          )}

          {picked !== null && (
            <div className="card-desk p-4 rounded-xl border border-[var(--line)] space-y-3 animate-fadeIn">
              <SolutionPanel
                subject={current.subject}
                chapter={current.chapter}
                topic={current.topic}
                questionText={current.questionText}
                explanation={current.explanation}
                finalAnswer={answerLabel(current)}
              />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Btn variant="ghost"
                  type="button"
                  onClick={() => {
                    const k = findChapterKnowledge(items, current.subject, current.chapter);
                    const ok = importQuestionAsCard(current, k ? `PYQ · ${k.chapter}` : `PYQ · ${current.chapter}`);
                    setFlash(ok ? 'Saved as a flashcard.' : 'This question is already in your flashcards.');
                  }}
                  className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold text-[var(--ink-2)]"
                >
                  <Brain className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Add to flashcards
                </Btn>
                <Btn variant="ghost"
                  type="button"
                  onClick={() => toggleBookmark(current)}
                  className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold text-[var(--ink-2)]"
                >
                  {isBookmarked(current.id) ? 'Bookmarked ✓' : 'Bookmark'}
                </Btn>
                {pyqAllowed && (
                  <Btn variant="ghost"
                    type="button"
                    onClick={() => { requestPyqOpen({ subject: current.subject, chapter: current.chapter }); setCurrentView('pyq'); }}
                    className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold text-[var(--ink-2)]"
                  >
                    <Target className="w-3.5 h-3.5 text-[var(--danger-ink)]" /> More from this chapter
                  </Btn>
                )}
              </div>
            </div>
          )}

          {picked !== null && (
            <div className="flex justify-end">
              <Btn variant="ghost" type="button" onClick={next} className="px-4 py-2 rounded-xl bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-cyan-600/30">
                <span>{index < drill.length - 1 ? 'Next question' : 'See drill result'}</span>
                <ChevronRight className="w-4 h-4" />
              </Btn>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="card-desk max-w-3xl mx-auto p-6 rounded-2xl border space-y-5" data-testid="drill-result">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-full bg-[var(--brand-soft)] border-2 border-[var(--brand-fill)] flex items-center justify-center mx-auto text-[var(--brand-ink)]"><Flame className="w-8 h-8" /></div>
            <h3 className="text-lg font-black text-[var(--ink)]">Drill complete — {score}/{drill.length} in {mm}:{ss}</h3>
            <p className="text-xs text-[var(--muted)]">
              {score === drill.length ? 'Clean sweep. Try another set or a harder subject.' : `Revise the ${wrongChapters.length} chapter${wrongChapters.length === 1 ? '' : 's'} you slipped on, then retry.`}
            </p>
          </div>

          <ul className="space-y-2">
            {answers.map(({ q, correct }, i) => {
              const k = findChapterKnowledge(items, q.subject, q.chapter);
              return (
                <li key={q.id} className={`p-3 rounded-xl border text-xs ${correct ? 'bg-[var(--ok-soft)] border-[var(--brand)]' : 'bg-[var(--accent-soft)] border-[var(--danger)]'}`}>
                  <div className="flex items-start gap-2">
                    {correct ? <CheckCircle2 className="w-4 h-4 text-[var(--brand-ink)] shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-[var(--danger-ink)] shrink-0 mt-0.5" />}
                    <div className="min-w-0 flex-1">
                      <div className="text-[var(--ink-2)] line-clamp-2"><span className="font-mono text-[var(--muted)] mr-1">Q{i + 1}.</span><RichText text={q.questionText} /></div>
                      <div className="text-xs text-[var(--muted)] mt-1">Answer: <RichText text={answerLabel(q)} /> · {q.subject} · {q.chapter}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs">
                        {k && <Btn variant="ghost" type="button" onClick={() => onOpenDeck(k.id)} className="text-[var(--brand-ink)] hover:underline">Chapter flashcards</Btn>}
                        {pyqAllowed && (
                          <Btn variant="ghost" type="button" onClick={() => { requestPyqOpen({ subject: q.subject, chapter: q.chapter }); setCurrentView('pyq'); }} className="text-[var(--brand-ink)] hover:underline">More PYQs from {q.chapter}</Btn>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Btn variant="ghost" type="button" onClick={() => restart()} className="card-desk px-4 py-2 rounded-xl text-[var(--ink-2)] font-semibold text-xs transition inline-flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> New 5-question set
            </Btn>
            <Btn variant="ghost" type="button" onClick={practiceMore} className="px-4 py-2 rounded-xl bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] font-bold text-xs transition shadow-md shadow-cyan-600/30 inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" /> Timed 15-question practice
            </Btn>
            <Btn variant="ghost"
              type="button"
              onClick={() => triggerAIQuickPrompt(`I just did a ${currentExam} rapid drill and got ${score}/${drill.length}. I went wrong on: ${answers.filter((a) => !a.correct).map((a) => `${a.q.chapter} (${a.q.topic || a.q.subject})`).join(', ') || 'nothing'}. Give me a 10-minute revision plan for exactly these weak points with one worked example each.`)}
              className="card-desk px-4 py-2 rounded-xl text-[var(--ink-2)] font-semibold text-xs transition inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--warn-ink)]" /> AI revision plan
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
};

export default RapidDrill;
