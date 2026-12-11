import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Brain, Circle as XCircle, CircleCheck as CheckCircle2, Flame, RotateCcw, Sparkles, Target, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileBadge, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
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
import { Button } from '../ui/Button';
import { examMatches } from '../../lib/pyqExamMatch';

const DRILL_SIZE = 5;
const DRILL_SECONDS = 5 * 60;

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
  const [endReason, setEndReason] = useState<'complete' | 'ended' | 'timeout'>('complete');
  const [skipped, setSkipped] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();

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
    if (done || !drill.length) return;
    const t = window.setInterval(() => {
      const seconds = Math.min(DRILL_SECONDS, Math.floor((Date.now() - startedAt) / 1000));
      setElapsed(seconds);
      if (seconds >= DRILL_SECONDS) { setEndReason('timeout'); setDone(true); }
    }, 250);
    return () => window.clearInterval(t);
  }, [done, startedAt, drill.length]);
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
    setEndReason('complete');
    setSkipped(0);
    setStreak(0);
    setBestStreak(0);
    setStartedAt(Date.now());
    setElapsed(0);
  };

  const current = drill[index];
  const currentIsMulti = current ? isMultiCorrectQuestion(current) : false;
  const trackStreak = (correct: boolean) => {
    if (!correct) { setStreak(0); return; }
    const nextStreak = streak + 1;
    setStreak(nextStreak);
    setBestStreak(previous => Math.max(previous, nextStreak));
  };
  // Single-correct: one click is the answer. Multi (Category III): clicks toggle
  // ticks and nothing is graded until "Check answer" submits the whole set.
  const answer = (optionIdx: number) => {
    if (picked !== null || !current) return;
    const correct = optionIdx === current.correctOptionIndex;
    setPicked(optionIdx);
    trackStreak(correct);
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
    trackStreak(correct);
    setAnswers((prev) => [...prev, { q: current, answer: normalizeIndices(pickedSet), correct }]);
    try {
      recordAnswer(current, normalizeIndices(pickedSet), correct);
    } catch {
      /* practice log is best-effort */
    }
  };
  const endDrill = (reason: 'complete' | 'ended') => {
    setElapsed(Math.min(DRILL_SECONDS, Math.floor((Date.now() - startedAt) / 1000)));
    setEndReason(reason);
    setDone(true);
  };
  const next = (skip = false) => {
    if (skip) { setSkipped(n => n + 1); setStreak(0); }
    if (index < drill.length - 1) {
      setIndex(i => i + 1);
      setPicked(null);
      setPickedSet([]);
    } else endDrill('complete');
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

  const remaining = Math.max(0, DRILL_SECONDS - elapsed);
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  const remainingTime = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
  const averageSpeed = answers.length ? `${Math.round(elapsed / answers.length)}s / answered` : '—';

  if (examPool.length === 0) {
    return (
      <div className="p-8 text-center bg-slate-900 rounded-2xl border border-slate-800 space-y-2">
        <p className="text-sm font-bold text-white">No {currentExam} questions are installed yet</p>
        <p className="text-xs text-slate-400">Ask your teacher or institution to install the question bank — the drill picks 5 fresh questions from it every time.</p>
      </div>
    );
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">5-minute rapid drill</MobileSectionTitle>
        <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{focus ? `${drill.length} available questions for ${focus.chapter}` : `Mixed ${currentExam} drill · ${drill.length} questions`}</p>
        {flash && <p className="sc-text-11 text-amber-500 dark:text-amber-300">{flash}</p>}
        {!done && !current && focus && (
          <MobileCard tone="student">
            <p className="text-sm font-bold">No {currentExam} questions for {focus.chapter} in the bank yet</p>
            <p className={`mt-1 sc-text-11 ${MOBILE_TONES.student.muted}`}>Revise the chapter deck and formula sheet instead, or run a mixed drill.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <MobileButton tone="student" variant="solid" onClick={() => onOpenDeck(focus.id)}>Chapter deck</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => restart(undefined, null)}>Mixed drill</MobileButton>
            </div>
          </MobileCard>
        )}
        {!done && !current && !focus && <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}><strong>No eligible questions for this subject</strong></p></MobileCard>}
        {!done && current && (
          <MobileCard tone="student" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="sc-text-11 font-bold">Question {index + 1} of {drill.length} · {current.subject} · {current.chapter}</p>
              <MobileBadge tone="student">{elapsed}s</MobileBadge>
            </div>
            <p className="text-sm">{current.questionText}</p>
            <div className="space-y-1.5">
              {current.options.map((opt, i) => {
                const showResult = picked !== null;
                const correctSet = currentIsMulti ? resolveCorrectIndices(current) : [];
                const isCorrect = currentIsMulti ? correctSet.includes(i) : i === current.correctOptionIndex;
                const isPicked = currentIsMulti ? pickedSet.includes(i) : picked === i;
                return (
                  <MobileButton key={i} tone="student" variant={isPicked ? 'solid' : 'ghost'} disabled={showResult} onClick={() => (currentIsMulti ? toggleOption(i) : answer(i))}>
                    {String.fromCharCode(65 + i)}. {opt}
                  </MobileButton>
                );
              })}
            </div>
            {currentIsMulti && picked === null && (
              <MobileButton tone="student" variant="solid" onClick={checkMulti} disabled={!pickedSet.length}>Check answer</MobileButton>
            )}
            {picked !== null && (
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="student" variant="ghost" onClick={() => { const k = findChapterKnowledge(items, current.subject, current.chapter); importQuestionAsCard(current, k ? `PYQ · ${k.chapter}` : `PYQ · ${current.chapter}`); }}>Save as flashcard</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => toggleBookmark(current)}>Bookmark</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => { requestPyqOpen({ subject: current.subject, chapter: current.chapter }); setCurrentView('pyq'); }}>PYQs</MobileButton>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-slate-800">
              <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>Streak {streak} · Best {bestStreak}</p>
              <MobileButton tone="student" variant="solid" onClick={() => next(true)} disabled={picked !== null && pickedSet.length > 0 && currentIsMulti && multiVerdict === null}>Next</MobileButton>
            </div>
          </MobileCard>
        )}
        {done && (
          <>
            <MobileCard tone="student" className="space-y-2">
              <h3 className="text-sm font-bold">{endReason === 'timeout' ? 'Time’s up' : endReason === 'ended' ? 'Drill ended' : 'Drill complete'}</h3>
              <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>You scored {score} / {drill.length} · {skipped} skipped · best streak {bestStreak}</p>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="student" variant="solid" onClick={() => restart()}>Restart drill</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={practiceMore}>Practice more</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => triggerAIQuickPrompt(`I just did a ${currentExam} rapid drill and got ${score}/${answers.length}`)}>Ask AI</MobileButton>
              </div>
            </MobileCard>
            {answers.map(({ q, correct }, i) => (
              <MobileCard key={i} tone="student">
                <div className="flex items-start justify-between gap-2">
                  <p className="sc-text-11">{i + 1}. {q.questionText || q.chapter}</p>
                  <MobileBadge tone="student">{correct ? 'Correct' : 'Missed'}</MobileBadge>
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  <MobileButton tone="student" variant="ghost" onClick={() => { const k = findChapterKnowledge(items, q.subject, q.chapter); if (k) onOpenDeck(k.id); }}>Chapter deck</MobileButton>
                  <MobileButton tone="student" variant="ghost" onClick={() => { requestPyqOpen({ subject: q.subject, chapter: q.chapter }); setCurrentView('pyq'); }}>PYQs</MobileButton>
                </div>
              </MobileCard>
            ))}
          </>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-4" data-testid="rapid-drill">
      <div className="drill-toolbar"><div><h2><Flame size={17}/> 5-minute rapid drill</h2><p>{focus ? `${drill.length} available ${currentExam} questions from ${focus.chapter}` : `${drill.length} available ${currentExam} questions from ${examPool.length} in the bank`} · Unsolved questions first. The drill ends after five minutes; answers are recorded for readiness.</p>{focus && <TemplateButton type="button" className="drill-clear-focus" onClick={() => restart(undefined, null)}>Chapter: {focus.chapter} <X size={14}/></TemplateButton>}</div><div className="drill-subjects" aria-label="Drill subjects">{(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map(s => <TemplateButton type="button" key={s} aria-pressed={!focus && subject === s} onClick={() => restart(s, null)}>{s}</TemplateButton>)}</div></div>

      {flash && <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs">{flash}</div>}

      {!done && !current && focus && (
        <div className="p-8 text-center bg-slate-900 rounded-2xl border border-slate-800 space-y-2">
          <p className="text-sm font-bold text-white">No {currentExam} questions for {focus.chapter} in the bank yet</p>
          <p className="text-xs text-slate-400">Revise the chapter deck and formula sheet instead, or run a mixed drill.</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button variant="ghost" type="button" onClick={() => onOpenDeck(focus.id)} className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">Chapter deck</Button>
            <Button variant="ghost" type="button" onClick={() => restart(undefined, null)} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">Mixed drill</Button>
          </div>
        </div>
      )}

      {!done && !current && !focus && <div className="mistake-empty"><strong>No eligible questions for this subject</strong><p>Choose another subject or add questions with answer keys to the bank.</p><TemplateButton type="button" onClick={() => restart('All', null)}>All subjects</TemplateButton></div>}

      {!done && current && (
        <div className="drill-layout"><section className="drill-question-card" data-testid="drill-question">
          <div className="drill-meta"><span>Question {index + 1} of {drill.length} · {current.subject} · {current.chapter}{current.topic && current.topic !== current.chapter ? ` · ${current.topic}` : ''}</span><span className="drill-timer" aria-label={`Time remaining ${remainingTime}`}>{remainingTime}</span></div>
          <div className="drill-progress" role="progressbar" aria-label="Drill question progress" aria-valuemin={0} aria-valuemax={drill.length} aria-valuenow={index + 1}><span style={{width:`${(index + 1) / drill.length * 100}%`}}/></div>
          <div className="drill-question-text"><RichText text={current.questionText || 'Loading question…'}/></div>
          <div className="drill-options">{current.options.map((opt, i) => {
            const showResult = picked !== null;
            const correctSet = currentIsMulti ? resolveCorrectIndices(current) : [];
            const isCorrect = currentIsMulti ? correctSet.includes(i) : i === current.correctOptionIndex;
            const isPicked = currentIsMulti ? pickedSet.includes(i) : picked === i;
            const cls = showResult && isCorrect && isPicked && multiVerdict?.outcome === 'partial' ? 'partial' : showResult && isCorrect ? 'correct' : showResult && isPicked ? 'wrong' : !showResult && isPicked ? 'selected' : '';
            return <TemplateButton key={i} type="button" className={`drill-option ${cls}`} disabled={showResult} aria-pressed={isPicked} onClick={() => currentIsMulti ? toggleOption(i) : answer(i)}><span>{String.fromCharCode(65+i)})</span>{' '}<span><RichText text={opt}/></span>{showResult && isCorrect && <CheckCircle2 size={16}/>} {showResult && isPicked && !isCorrect && <XCircle size={16}/>}</TemplateButton>;
          })}</div>
          {currentIsMulti && picked === null && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                type="button"
                onClick={checkMulti}
                disabled={!pickedSet.length}
              >
                Check answer
              </Button>
              <span className="text-xs text-slate-400">
                Category III: ek ya zyada option tick karein — {pickedSet.length ? optionLetters(pickedSet) : 'kuch nahi chuna'}.
              </span>
            </div>
          )}

          {picked !== null && (
            <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-3 animate-fadeIn">
              <SolutionPanel
                subject={current.subject}
                chapter={current.chapter}
                topic={current.topic}
                questionText={current.questionText}
                explanation={current.explanation}
                finalAnswer={answerLabel(current)}
              />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="ghost"
                  type="button"
                  onClick={() => {
                    const k = findChapterKnowledge(items, current.subject, current.chapter);
                    const ok = importQuestionAsCard(current, k ? `PYQ · ${k.chapter}` : `PYQ · ${current.chapter}`);
                    setFlash(ok ? 'Saved as a flashcard.' : 'This question is already in your flashcards.');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                >
                  <Brain className="w-3.5 h-3.5 text-cyan-300" /> Add to flashcards
                </Button>
                <Button variant="ghost"
                  type="button"
                  onClick={() => toggleBookmark(current)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                >
                  {isBookmarked(current.id) ? 'Bookmarked ✓' : 'Bookmark'}
                </Button>
                {pyqAllowed && (
                  <Button variant="ghost"
                    type="button"
                    onClick={() => { requestPyqOpen({ subject: current.subject, chapter: current.chapter }); setCurrentView('pyq'); }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
                  >
                    <Target className="w-3.5 h-3.5 text-rose-300" /> More from this chapter
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="drill-actions"><TemplateButton type="button" onClick={() => next(true)} disabled={picked !== null}>Skip</TemplateButton><TemplateButton type="button" className="drill-primary" onClick={() => next()} disabled={picked === null}>{index < drill.length - 1 ? 'Next question' : 'See drill result'} <ArrowRight size={16}/></TemplateButton></div>
        </section><aside className="drill-stats"><h2>Drill Stats</h2><dl><div><dt>Streak</dt><dd>{streak} in a row</dd></div><div><dt>Correct · Wrong</dt><dd>{score} · {answers.length - score}</dd></div><div><dt>Skipped</dt><dd>{skipped}</dd></div><div><dt>Avg speed</dt><dd>{averageSpeed}</dd></div></dl><TemplateButton type="button" onClick={() => endDrill('ended')}>End Drill</TemplateButton></aside></div>
      )}

      {done && (
        <div className="drill-result p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-5" data-testid="drill-result">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-full bg-cyan-950 border-2 border-cyan-500 flex items-center justify-center mx-auto text-cyan-400"><Flame className="w-8 h-8" /></div>
            <h3 className="text-lg font-black text-white">{endReason === 'timeout' ? 'Time’s up' : endReason === 'ended' ? 'Drill ended' : 'Drill complete'} — {score}/{answers.length} answered correctly in {mm}:{ss}</h3>
            <p className="text-xs text-slate-400">
              {score === drill.length && answers.length === drill.length ? 'Clean sweep. Try another set or a harder subject.' : wrongChapters.length ? `Revise the ${wrongChapters.length} chapter${wrongChapters.length === 1 ? '' : 's'} you slipped on, then retry.` : 'Try another set when you are ready.'} Skipped: {skipped} · Best streak: {bestStreak} · Not reached: {Math.max(0, drill.length - answers.length - skipped)}.
            </p>
          </div>

          <ul className="space-y-2">
            {answers.map(({ q, correct }, i) => {
              const k = findChapterKnowledge(items, q.subject, q.chapter);
              return (
                <li key={q.id} className={`p-3 rounded-xl border text-xs ${correct ? 'bg-emerald-950/30 border-emerald-800/50' : 'bg-rose-950/30 border-rose-800/50'}`}>
                  <div className="flex items-start gap-2">
                    {correct ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />}
                    <div className="min-w-0 flex-1">
                      <div className="text-slate-200 line-clamp-2"><span className="font-mono text-slate-500 mr-1">Q{i + 1}.</span><RichText text={q.questionText} /></div>
                      <div className="text-xs text-slate-400 mt-1">Answer: <RichText text={answerLabel(q)} /> · {q.subject} · {q.chapter}</div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs">
                        {k && <Button variant="ghost" type="button" onClick={() => onOpenDeck(k.id)} className="text-cyan-300 hover:underline">Chapter flashcards</Button>}
                        {pyqAllowed && (
                          <Button variant="ghost" type="button" onClick={() => { requestPyqOpen({ subject: q.subject, chapter: q.chapter }); setCurrentView('pyq'); }} className="text-cyan-300 hover:underline">More PYQs from {q.chapter}</Button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={() => restart()} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition inline-flex items-center gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> New 5-question set
            </Button>
            <Button variant="ghost" type="button" onClick={practiceMore} className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition shadow-md shadow-cyan-600/30 inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" /> Timed 15-question practice
            </Button>
            <Button variant="ghost"
              type="button"
              onClick={() => triggerAIQuickPrompt(`I just did a ${currentExam} rapid drill and got ${score}/${answers.length} answered correctly (${skipped} skipped). I went wrong on: ${answers.filter((a) => !a.correct).map((a) => `${a.q.chapter} (${a.q.topic || a.q.subject})`).join(', ') || 'nothing'}. Give me a 10-minute revision plan for exactly these weak points with one worked example each.`)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" /> AI revision plan
            </Button>
          </div>
        </div>
      )}
    </div>
    </DesktopShell>
  </>);
};
