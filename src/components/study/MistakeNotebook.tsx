import React, { useMemo, useState } from 'react';
import { Brain, ChevronDown, ChevronRight, Circle as XCircle, Sigma, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { subjectScope } from '../../lib/subjectScope';
import { answerLabel, latestWrongAnswers } from '../../lib/revisionContent';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { RichText } from '../../utils/mathRenderer';
import { SolutionPanel } from './SolutionPanel';
import { displayError } from '../../lib/userFacingError';

interface MistakeNotebookProps {
  onOpenDeck: (knowledgeId: string) => void;
  onOpenFormulas: (knowledgeId: string) => void;
  onOpenDrill?: (knowledgeId: string) => void;
}

export const MistakeNotebook: React.FC<MistakeNotebookProps> = ({ onOpenDeck, onOpenFormulas, onOpenDrill }) => {
  const { currentExam, questions, testAttempts, currentUser, institution, setCurrentView, triggerAIQuickPrompt } = useApp();
  const { events, startPractice } = usePreparation();
  const { importQuestionAsCard } = useStudy();
  const { items } = useChapterKnowledge();
  const [openId, setOpenId] = useState<string | null>(null);
  const [chapterFilter, setChapterFilter] = useState<string>('All');
  const [flash, setFlash] = useState<string | null>(null);

  const wrong = useMemo(() => latestWrongAnswers(events, questions), [events, questions]);
  const chapters = useMemo(() => {
    const map = new Map<string, number>();
    wrong.forEach((w) => map.set(w.question.chapter, (map.get(w.question.chapter) || 0) + 1));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [wrong]);
  const shown = chapterFilter === 'All' ? wrong : wrong.filter((w) => w.question.chapter === chapterFilter);

  // Editorial "common traps" for every chapter in the student's stream — the
  // notebook is never blank on day one, and each trap links to the chapter's
  // deck / formula sheet / PYQs so the student can act on it immediately.
  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const trapChapters = useMemo(() => {
    const subjects = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
    return items.filter((k) => subjects.includes(k.subject) && k.mistakes.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, scope.subjects.join('|')]);
  const trapCount = useMemo(() => trapChapters.reduce((n, k) => n + k.mistakes.length, 0), [trapChapters]);
  const [trapSubject, setTrapSubject] = useState<string>('All');
  const [trapOpen, setTrapOpen] = useState<string | null>(null);
  const trapSubjects = useMemo(() => Array.from(new Set(trapChapters.map((k) => k.subject))), [trapChapters]);
  const shownTraps = trapSubject === 'All' ? trapChapters : trapChapters.filter((k) => k.subject === trapSubject);

  const myAttempts = useMemo(
    () => testAttempts.filter((a) => !a.userId || a.userId === currentUser.id).slice().sort((a, b) => (a.completedAt < b.completedAt ? 1 : -1)),
    [testAttempts, currentUser.id]
  );

  const retryAll = () => {
    const list = shown.map((w) => w.question).filter((q) => q.examType === (shown[0]?.question.examType || currentExam)).slice(0, 30);
    if (!list.length) return;
    try {
      startPractice(list, `Mistake retry · ${chapterFilter === 'All' ? 'all chapters' : chapterFilter}`, Math.min(60, Math.max(5, list.length * 2)));
    } catch (e) {
      setFlash(displayError(e instanceof Error ? e.message : '', 'Could not start the retry set.'));
    }
  };

  return (
    <div className="space-y-4" data-testid="mistake-notebook">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/30 text-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-1.5"><TriangleAlert className="w-4 h-4" /> Mistake notebook</h3>
          <p className="text-xs text-slate-400">
            Every question you answered wrong in the PYQ bank, rapid drills and practice sets lands here with its full solution — until you get it right.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={retryAll} disabled={shown.length === 0} className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs transition active:scale-95 inline-flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" /> Retry {Math.min(shown.length, 30) || ''} as a timed set
          </button>
          <button type="button" onClick={() => setCurrentView('test-series')} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition active:scale-95">
            Take a mock test
          </button>
        </div>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-200 text-xs">{flash}</div>}

      {wrong.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 rounded-2xl border border-slate-800 space-y-2">
          <p className="text-sm font-bold text-white">No unresolved mistakes yet</p>
          <p className="text-xs text-slate-400">Solve questions in the PYQ bank or run a rapid drill — anything you get wrong is collected here with its solution and chapter links.</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button type="button" onClick={() => setCurrentView('pyq')} className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">Open PYQ bank</button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
            <button type="button" onClick={() => setChapterFilter('All')} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${chapterFilter === 'All' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
              All ({wrong.length})
            </button>
            {chapters.map(([c, n]) => (
              <button key={c} type="button" onClick={() => setChapterFilter(c)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${chapterFilter === c ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
                {c} <span className="font-mono text-[9px] text-rose-300">{n}</span>
              </button>
            ))}
          </div>

          <ul className="space-y-2">
            {shown.slice(0, 60).map(({ question: q, answer, at, attempts }) => {
              const open = openId === q.id;
              const k = findChapterKnowledge(items, q.subject, q.chapter);
              const yourAnswer = q.questionType === 'numerical' ? String(answer) : `(${String.fromCharCode(97 + answer)}) ${q.options?.[answer] ?? ''}`;
              return (
                <li key={q.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-rose-500/40 transition space-y-2">
                  <div className="flex items-start gap-2">
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">{q.subject}</span>
                        <span>{q.chapter}{q.topic && q.topic !== q.chapter ? ` · ${q.topic}` : ''}</span>
                        <span>· {q.examType} {q.year}</span>
                        <span>· wrong {new Date(at).toLocaleDateString()}{attempts > 1 ? ` · ${attempts} attempts` : ''}</span>
                      </div>
                      <div className={`text-xs sm:text-sm text-slate-200 ${open ? '' : 'line-clamp-2'}`}><RichText text={q.questionText} /></div>
                      <div className="text-[11px]"><span className="text-rose-300">Your answer: {yourAnswer}</span> <span className="text-slate-500">·</span> <span className="text-emerald-300">Correct: {answerLabel(q)}</span></div>
                    </div>
                    <button type="button" onClick={() => setOpenId(open ? null : q.id)} className="text-slate-400 hover:text-white shrink-0" aria-label={open ? 'Hide solution' : 'Show solution'}>
                      {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  </div>
                  {open && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <SolutionPanel subject={q.subject} chapter={q.chapter} topic={q.topic} questionText={q.questionText} explanation={q.explanation} finalAnswer={answerLabel(q)} />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] pl-6">
                    <button type="button" onClick={() => setOpenId(open ? null : q.id)} className="text-cyan-300 hover:underline">{open ? 'Hide solution' : 'Show solution'}</button>
                    <button type="button" onClick={() => { requestPyqOpen({ subject: q.subject, chapter: q.chapter, search: q.questionText.replace(/\$[^$]*\$/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48) }); setCurrentView('pyq'); }} className="text-cyan-300 hover:underline">Retry in PYQ bank</button>
                    {k && <button type="button" onClick={() => onOpenDeck(k.id)} className="text-cyan-300 hover:underline inline-flex items-center gap-1"><Brain className="w-3 h-3" /> Chapter deck</button>}
                    {k && <button type="button" onClick={() => onOpenFormulas(k.id)} className="text-cyan-300 hover:underline inline-flex items-center gap-1"><Sigma className="w-3 h-3" /> Formula sheet</button>}
                    <button type="button" onClick={() => setFlash(importQuestionAsCard(q, `Mistakes · ${q.subject}`) ? 'Saved to your “Mistakes” deck.' : 'Already in your flashcards.')} className="text-cyan-300 hover:underline">Save as flashcard</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {trapChapters.length > 0 && (
        <div className="space-y-3" data-testid="common-traps">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">Common traps — {trapCount} across {trapChapters.length} chapters</h4>
              <p className="text-[11px] text-slate-500">The mistakes examiners bank on, chapter by chapter, from the study guides. Read them before a test; drill the chapter when one feels familiar.</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {['All', ...trapSubjects].map((sub) => (
                <button key={sub} type="button" onClick={() => setTrapSubject(sub)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${trapSubject === sub ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}>
                  {sub}
                </button>
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {shownTraps.map((k) => {
              const open = trapOpen === k.id;
              const visible = open ? k.mistakes : k.mistakes.slice(0, 2);
              return (
                <li key={k.id} className="p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-500/40 transition space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-500">{k.subject} · {/^class/i.test(k.classLevel) ? k.classLevel : `Class ${k.classLevel}`}</div>
                      <div className="text-sm font-bold text-white truncate">{k.chapter}</div>
                    </div>
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold">{k.mistakes.length} traps</span>
                  </div>
                  <ul className="space-y-1">
                    {visible.map((m, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-slate-300"><TriangleAlert className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" /><span>{m}</span></li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                    {k.mistakes.length > 2 && (
                      <button type="button" onClick={() => setTrapOpen(open ? null : k.id)} className="text-amber-300 hover:underline">{open ? 'Show less' : `All ${k.mistakes.length} traps`}</button>
                    )}
                    {onOpenDrill && <button type="button" onClick={() => onOpenDrill(k.id)} className="text-cyan-300 hover:underline inline-flex items-center gap-1"><Target className="w-3 h-3" /> Drill this chapter</button>}
                    <button type="button" onClick={() => onOpenDeck(k.id)} className="text-cyan-300 hover:underline inline-flex items-center gap-1"><Brain className="w-3 h-3" /> Chapter deck</button>
                    <button type="button" onClick={() => onOpenFormulas(k.id)} className="text-cyan-300 hover:underline inline-flex items-center gap-1"><Sigma className="w-3 h-3" /> Formula sheet</button>
                    <button type="button" onClick={() => { requestPyqOpen({ subject: k.subject, chapter: k.chapter }); setCurrentView('pyq'); }} className="text-cyan-300 hover:underline">PYQs</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">Mock test attempts ({myAttempts.length})</h4>
        {myAttempts.length === 0 ? (
          <div className="p-6 text-center bg-slate-900 rounded-2xl border border-slate-800 text-slate-400 text-xs">No mock test attempted yet. Your per-test mistakes and weak chapters appear here after the first submission.</div>
        ) : (
          myAttempts.slice(0, 12).map((attempt) => {
            const weakChapters = Array.from(new Set((attempt.incorrectDetails || []).map((d) => `${d.subject || ''}|${d.chapter || ''}`).filter((s) => s !== '|'))).slice(0, 8);
            return (
              <div key={attempt.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 hover:border-cyan-500/40 transition">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white">{attempt.testTitle || 'Mock test'}</h4>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {attempt.completedAt ? new Date(attempt.completedAt).toLocaleDateString() : '—'} · {Math.round((attempt.timeSpentSeconds || 0) / 60)} min · {attempt.targetExam}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-cyan-400">{attempt.score} / {attempt.maxScore} marks</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-800/50"><span className="text-[10px] text-emerald-400 block font-semibold">Correct</span><span className="text-sm font-black text-emerald-300">{attempt.correctAnswers}</span></div>
                  <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-800/50"><span className="text-[10px] text-rose-400 block font-semibold">Incorrect</span><span className="text-sm font-black text-rose-300">{attempt.incorrectAnswers}</span></div>
                  <div className="p-2 rounded-xl bg-slate-800 border border-slate-700"><span className="text-[10px] text-slate-400 block font-semibold">Accuracy</span><span className="text-sm font-black text-slate-200">{Math.round(attempt.accuracy || 0)}%</span></div>
                </div>
                {weakChapters.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500">Revise:</span>
                    {weakChapters.map((key) => {
                      const [subj, chap] = key.split('|');
                      const k = findChapterKnowledge(items, subj || undefined, chap || undefined);
                      return (
                        <button key={key} type="button" onClick={() => (k ? onOpenDeck(k.id) : (requestPyqOpen({ subject: subj, chapter: chap }), setCurrentView('pyq')))} className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200">
                          {chap || subj}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => triggerAIQuickPrompt(`Analyse my ${attempt.targetExam} mock "${attempt.testTitle}": ${attempt.score}/${attempt.maxScore} marks, ${attempt.correctAnswers} correct, ${attempt.incorrectAnswers} wrong, ${attempt.unattempted} unattempted, accuracy ${Math.round(attempt.accuracy || 0)}%. Weak chapters: ${weakChapters.map((w) => w.split('|')[1]).filter(Boolean).join(', ') || 'unknown'}. Give me a remedial plan for the next 7 days.`)}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-cyan-600 text-slate-200 hover:text-white font-bold text-xs transition flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Explain my mistakes & remedial steps
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default MistakeNotebook;
