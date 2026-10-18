// Shared button vocabulary: five colour variants, one geometry (issue 3).
import React, { useMemo, useState } from 'react';
import { Brain, ChevronDown, ChevronRight, Circle as XCircle, Sigma, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { useHydratedQuestions } from '../../lib/useHydratedQuestions';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { subjectScope } from '../../lib/subjectScope';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import type { ExamChapterScope } from '../../lib/examChapterScope';
import { examMatches } from '../../lib/pyqExamMatch';
import { answerLabel, latestWrongAnswers } from '../../lib/revisionContent';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { RichText } from '../../utils/mathRenderer';
import { SolutionPanel } from './SolutionPanel';
import { displayError } from '../../lib/userFacingError';
import { seesPYQ } from '../../lib/trackRules';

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

const Tag: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }
> = ({ selected, className, children, ...rest }) => (
  <button
    type="button"
    aria-pressed={selected}
    className={`seg-btn ${className ?? ''}`}
    {...rest}
  >
    {children}
  </button>
);

interface MistakeNotebookProps {
  onOpenDeck: (knowledgeId: string) => void;
  onOpenFormulas: (knowledgeId: string) => void;
  onOpenDrill?: (knowledgeId: string) => void;
  /** Exam chapter scope from the Revision hub (`src/lib/examChapterScope.ts`). */
  examScope?: ExamChapterScope;
  /** True while the general (exam-agnostic) list is opted into in the hub. */
  showGeneral?: boolean;
}

export const MistakeNotebook: React.FC<MistakeNotebookProps> = ({
  onOpenDeck,
  onOpenFormulas,
  onOpenDrill,
  examScope: examScopeProp,
  showGeneral = false,
}) => {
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
  useHydratedQuestions(shown.map((w) => w.question));

  /**
   * Every retry link below used to point at the PYQ Explorer. A school-only
   * student cannot open that view at all (`trackRules.seesPYQ` — the router
   * refuses it and the student lands back on their dashboard with a notice), so
   * their mistakes had a retry button that did nothing but bounce. Send them to
   * the same work on their own side instead: the chapter's rapid drill in place,
   * or their class papers.
   */
  const pyqAllowed = seesPYQ(currentUser);
  const openClassPractice = (subject?: string, chapter?: string) => {
    const target = chapter ? findChapterKnowledge(items, subject, chapter) : null;
    if (target && onOpenDrill) {
      onOpenDrill(target.id);
      return;
    }
    setCurrentView('test-series');
  };

  // Editorial "common traps" for every chapter in the student's stream — the
  // notebook is never blank on day one, and each trap links to the chapter's
  // deck / formula sheet / PYQs so the student can act on it immediately.
  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  // Trap list = bundled chapters of THIS exam only. It used to be subject-scoped
  // and nothing else, so JEE Main, NEET UG and an admin-added exam all showed the
  // same "common traps" — an exam switch that could not be seen.
  const ownExamScope = useExamChapterScope(items);
  const examScope = examScopeProp || ownExamScope;
  const chapterInExam = useMemo(
    () => (examScope.covered ? examScope.matches : showGeneral ? examScope.general : () => false),
    [examScope, showGeneral],
  );
  const trapChapters = useMemo(() => {
    const subjects = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
    return items.filter((k) => subjects.includes(k.subject) && k.mistakes.length > 0 && chapterInExam(k));
  }, [items, scope.subjects.join('|'), chapterInExam]);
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
    const list = shown
      .map((w) => w.question)
      .filter((q) => examMatches(q.examType, currentExam) || examMatches(q.examType, shown[0]?.question.examType))
      .slice(0, 30);
    if (!list.length) return;
    try {
      startPractice(list, `Mistake retry · ${chapterFilter === 'All' ? 'all chapters' : chapterFilter}`, Math.min(60, Math.max(5, list.length * 2)));
    } catch (e) {
      setFlash(displayError(e instanceof Error ? e.message : '', 'Could not start the retry set.'));
    }
  };

  return (
    <div className="space-y-4" data-testid="mistake-notebook">
      <div className="page-head">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[var(--warn-ink)] flex items-center gap-1.5"><TriangleAlert className="w-4 h-4" /> Mistake notebook</h3>
          <p className="text-xs text-[var(--muted)]">
            Every question you answered wrong in the PYQ bank, rapid drills and practice sets lands here with its full solution — until you get it right.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="primary" onClick={retryAll} disabled={shown.length === 0}>
            <Target className="w-3.5 h-3.5" /> Retry {Math.min(shown.length, 30) || ''} as a timed set
          </Btn>
          <Btn variant="secondary" onClick={() => setCurrentView('test-series')}>
            {pyqAllowed ? 'Take a mock test' : 'Practice papers'}
          </Btn>
        </div>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-[var(--warn-soft)] border border-[var(--warn-ink)] text-[var(--warn-ink)] text-xs">{flash}</div>}

      {wrong.length === 0 ? (
        <div className="p-8 text-center bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)] space-y-2">
          <p className="text-sm font-bold text-[var(--ink)]">No unresolved mistakes yet</p>
          <p className="text-xs text-[var(--muted)]">
            {pyqAllowed
              ? 'Solve questions in the PYQ bank or run a rapid drill — anything you get wrong is collected here with its solution and chapter links.'
              : 'Solve your class papers or run a rapid drill — anything you get wrong is collected here with its solution and chapter links.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {pyqAllowed ? (
              <Btn variant="primary" onClick={() => setCurrentView('pyq')}>Open PYQ bank</Btn>
            ) : (
              <Btn variant="primary" onClick={() => setCurrentView('test-series')}>Open practice papers</Btn>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
            <Tag selected={chapterFilter === 'All'} onClick={() => setChapterFilter('All')}>
              All ({wrong.length})
            </Tag>
            {chapters.map(([c, n]) => (
              <Tag selected={chapterFilter === c} key={c} onClick={() => setChapterFilter(c)}>
                {c} <span className="font-mono text-xs text-[var(--danger-ink)]">{n}</span>
              </Tag>
            ))}
          </div>

          <ul className="space-y-2">
            {shown.slice(0, 60).map(({ question: q, answer, at, attempts }) => {
              const open = openId === q.id;
              const k = findChapterKnowledge(items, q.subject, q.chapter);
              // `answer` is a single index, or a SET for multi_correct
              // (WBJEE Category III) — name every option the student ticked.
              const yourAnswer = q.questionType === 'numerical'
                ? String(answer)
                : Array.isArray(answer)
                  ? answer.map((i) => `(${String.fromCharCode(97 + i)}) ${q.options?.[i] ?? ''}`.trim()).join(' ')
                  : `(${String.fromCharCode(97 + answer)}) ${q.options?.[answer] ?? ''}`;
              return (
                <li key={q.id} className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line-soft)] hover:border-[var(--danger)] transition space-y-2">
                  <div className="flex items-start gap-2">
                    <XCircle className="w-4 h-4 text-[var(--danger-ink)] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">
                        <span className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">{q.subject}</span>
                        <span>{q.chapter}{q.topic && q.topic !== q.chapter ? ` · ${q.topic}` : ''}</span>
                        <span>· {q.examType} {q.year}</span>
                        <span>· wrong {new Date(at).toLocaleDateString()}{attempts > 1 ? ` · ${attempts} attempts` : ''}</span>
                      </div>
                      <div className={`text-xs sm:text-sm text-[var(--ink-2)] ${open ? '' : 'line-clamp-2'}`}><RichText text={q.questionText} /></div>
                      <div className="text-xs space-y-1">
                        <div className="text-[var(--danger-ink)]"><span className="font-semibold">Your answer:</span> <RichText text={yourAnswer} /></div>
                        <div className="text-[var(--brand-ink)]"><span className="font-semibold">Correct:</span> <RichText text={answerLabel(q)} /></div>
                      </div>
                    </div>
                    <Btn variant="ghost" onClick={() => setOpenId(open ? null : q.id)} aria-label={open ? 'Hide solution' : 'Show solution'}>
                      {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </Btn>
                  </div>
                  {open && (
                    <div className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)]">
                      <SolutionPanel subject={q.subject} chapter={q.chapter} topic={q.topic} questionText={q.questionText} explanation={q.explanation} finalAnswer={answerLabel(q)} />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs pl-6">
                    <Btn variant="ghost" onClick={() => setOpenId(open ? null : q.id)}>{open ? 'Hide solution' : 'Show solution'}</Btn>
                    {pyqAllowed ? (
                      <Btn variant="ghost" onClick={() => { requestPyqOpen({ subject: q.subject, chapter: q.chapter, search: q.questionText.replace(/\$[^$]*\$/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48) }); setCurrentView('pyq'); }}>Retry in PYQ bank</Btn>
                    ) : (
                      <Btn variant="ghost" onClick={() => openClassPractice(q.subject, q.chapter)}>Drill this chapter</Btn>
                    )}
                    {k && <Btn variant="ghost" onClick={() => onOpenDeck(k.id)}><Brain className="w-3 h-3" /> Chapter deck</Btn>}
                    {k && <Btn variant="ghost" onClick={() => onOpenFormulas(k.id)}><Sigma className="w-3 h-3" /> Formula sheet</Btn>}
                    <Btn variant="ghost" onClick={() => setFlash(importQuestionAsCard(q, `Mistakes · ${q.subject}`) ? 'Saved to your “Mistakes” deck.' : 'Already in your flashcards.')}>Save as flashcard</Btn>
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
              <h4 className="text-xs font-bold text-[var(--ink-2)] uppercase tracking-wide">Common traps — {trapCount} across {trapChapters.length} chapters</h4>
              <p className="text-xs text-[var(--muted)]">The mistakes examiners bank on, chapter by chapter, from the study guides. Read them before a test; drill the chapter when one feels familiar.</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-2)] border border-[var(--line-soft)]">
              {['All', ...trapSubjects].map((sub) => (
                <Tag selected={trapSubject === sub} key={sub} onClick={() => setTrapSubject(sub)}>
                  {sub}
                </Tag>
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {shownTraps.map((k) => {
              const open = trapOpen === k.id;
              const visible = open ? k.mistakes : k.mistakes.slice(0, 2);
              return (
                <li key={k.id} className="p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--line-soft)] hover:border-[var(--warn-ink)] transition space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs text-[var(--muted)]">{k.subject} · {/^class/i.test(k.classLevel) ? k.classLevel : `Class ${k.classLevel}`}</div>
                      <div className="text-sm font-bold text-[var(--ink)] truncate">{k.chapter}</div>
                    </div>
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-[var(--warn-soft)] border border-[var(--warn-ink)] text-[var(--warn-ink)] text-xs font-bold">{k.mistakes.length} traps</span>
                  </div>
                  <ul className="space-y-1">
                    {visible.map((m, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-[var(--ink-2)]"><TriangleAlert className="w-3 h-3 text-[var(--warn-ink)] shrink-0 mt-0.5" /><span>{m}</span></li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {k.mistakes.length > 2 && (
                      <Btn variant="ghost" onClick={() => setTrapOpen(open ? null : k.id)}>{open ? 'Show less' : `All ${k.mistakes.length} traps`}</Btn>
                    )}
                    {onOpenDrill && <Btn variant="ghost" onClick={() => onOpenDrill(k.id)}><Target className="w-3 h-3" /> Drill this chapter</Btn>}
                    <Btn variant="ghost" onClick={() => onOpenDeck(k.id)}><Brain className="w-3 h-3" /> Chapter deck</Btn>
                    <Btn variant="ghost" onClick={() => onOpenFormulas(k.id)}><Sigma className="w-3 h-3" /> Formula sheet</Btn>
                    {pyqAllowed ? (
                      <Btn variant="ghost" onClick={() => { requestPyqOpen({ subject: k.subject, chapter: k.chapter }); setCurrentView('pyq'); }}>PYQs</Btn>
                    ) : (
                      <Btn variant="ghost" onClick={() => openClassPractice(k.subject, k.chapter)}>Drill this chapter</Btn>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-xs font-bold text-[var(--ink-2)] uppercase tracking-wide">Mock test attempts ({myAttempts.length})</h4>
        {myAttempts.length === 0 ? (
          <div className="p-6 text-center bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)] text-[var(--muted)] text-xs">No mock test attempted yet. Your per-test mistakes and weak chapters appear here after the first submission.</div>
        ) : (
          myAttempts.slice(0, 12).map((attempt) => {
            const weakChapters = Array.from(new Set((attempt.incorrectDetails || []).map((d) => `${d.subject || ''}|${d.chapter || ''}`).filter((s) => s !== '|'))).slice(0, 8);
            return (
              <div key={attempt.id} className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--line-soft)] space-y-3 hover:border-[var(--line)] transition">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-[var(--ink)]">{attempt.testTitle || 'Mock test'}</h4>
                    <span className="text-xs text-[var(--muted)] font-mono">
                      {attempt.completedAt ? new Date(attempt.completedAt).toLocaleDateString() : '—'} · {Math.round((attempt.timeSpentSeconds || 0) / 60)} min · {attempt.targetExam}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[var(--brand-ink)]">{attempt.score} / {attempt.maxScore} marks</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-[var(--ok-soft)] border border-[var(--brand)]"><span className="text-xs text-[var(--brand-ink)] block font-semibold">Correct</span><span className="text-sm font-black text-[var(--brand-ink)]">{attempt.correctAnswers}</span></div>
                  <div className="p-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--danger)]"><span className="text-xs text-[var(--danger-ink)] block font-semibold">Incorrect</span><span className="text-sm font-black text-[var(--danger-ink)]">{attempt.incorrectAnswers}</span></div>
                  <div className="p-2 rounded-xl bg-[var(--surface-2)] border border-[var(--line)]"><span className="text-xs text-[var(--muted)] block font-semibold">Accuracy</span><span className="text-sm font-black text-[var(--ink-2)]">{Math.round(attempt.accuracy || 0)}%</span></div>
                </div>
                {weakChapters.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[var(--muted)]">Revise:</span>
                    {weakChapters.map((key) => {
                      const [subj, chap] = key.split('|');
                      const k = findChapterKnowledge(items, subj || undefined, chap || undefined);
                      return (
                        <Tag
                          key={key}
                          onClick={() =>
                            k
                              ? onOpenDeck(k.id)
                              : pyqAllowed
                                ? (requestPyqOpen({ subject: subj, chapter: chap }), setCurrentView('pyq'))
                                : setCurrentView('test-series')
                          }
                        >
                          {chap || subj}
                        </Tag>
                      );
                    })}
                  </div>
                )}
                <Btn variant="secondary" fullWidth onClick={() => triggerAIQuickPrompt(`Analyse my ${attempt.targetExam} mock "${attempt.testTitle}": ${attempt.score}/${attempt.maxScore} marks, ${attempt.correctAnswers} correct, ${attempt.incorrectAnswers} wrong, ${attempt.unattempted} unattempted, accuracy ${Math.round(attempt.accuracy || 0)}%. Weak chapters: ${weakChapters.map((w) => w.split('|')[1]).filter(Boolean).join(', ') || 'unknown'}. Give me a remedial plan for the next 7 days.`)}>
                  <Sparkles className="w-3.5 h-3.5 text-[var(--warn-ink)]" /> Explain my mistakes & remedial steps
                </Btn>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default MistakeNotebook;
