import { TemplateButton } from '../ui/TemplateButton';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { formatAppDate } from '../../lib/appDate';
import { Chip } from '../ui/Chip';
import React, { useEffect, useMemo, useState } from 'react';
import { Brain, Check, Play, Sigma, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { usePreparation } from '../../context/PreparationContext';
import { useHydratedQuestions } from '../../lib/useHydratedQuestions';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { subjectScope } from '../../lib/subjectScope';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import type { ExamChapterScope } from '../../lib/examChapterScope';
import { answerLabel, latestWrongAnswers } from '../../lib/revisionContent';
import { requestPyqOpen } from '../../lib/studyHandoff';
import { RichText } from '../../utils/mathRenderer';
import { SolutionPanel } from './SolutionPanel';
import { displayError } from '../../lib/userFacingError';
import { seesPYQ } from '../../lib/trackRules';
import { MistakeReasonChart, MistakeReasonPicker, useMistakeReasons } from '../family/MistakeReasons';

interface MistakeNotebookProps {
  onOpenDeck: (knowledgeId: string) => void;
  onOpenFormulas: (knowledgeId: string) => void;
  onOpenDrill?: (knowledgeId: string) => void;
  /** Exam chapter scope from the Revision hub (`src/lib/examChapterScope.ts`). */
  examScope?: ExamChapterScope;
  /** True while the general (exam-agnostic) list is opted into in the hub. */
  showGeneral?: boolean;
}

/** Manual review markers are device-local; they do not change practice results. */
function readReviewed(userId: string): Record<string, string> {
  try {
    const data = JSON.parse(localStorage.getItem(`sc_mistake_reviewed_${userId}`) || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch { return {}; }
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

  const [subjectFilter, setSubjectFilter] = useState('All');
  const [unresolvedOnly, setUnresolvedOnly] = useState(false);
  const [reviewed, setReviewed] = useState<Record<string, string>>(() => readReviewed(currentUser.id));
  const isMobileViewport = useIsMobileViewport();
  useEffect(() => { setReviewed(readReviewed(currentUser.id)); }, [currentUser.id]);
  const wrong = useMemo(() => latestWrongAnswers(events, questions), [events, questions]);
  const mistakeReasons = useMistakeReasons(wrong.length > 0);
  const reasonChart = <MistakeReasonChart reasons={mistakeReasons.reasons} questionIds={wrong.map((w) => w.question.id)} error={mistakeReasons.error} />;
  const reasonPicker = (q: (typeof wrong)[number]['question']) => mistakeReasons.ready && (
    <MistakeReasonPicker questionId={q.id} about={`${q.subject}, ${q.chapter}`} value={mistakeReasons.reasons[q.id]} onChange={(id, reason) => void mistakeReasons.tag(id, reason)} />
  );
  const chapters = useMemo(() => {
    const map = new Map<string, number>();
    wrong.forEach(w => map.set(w.question.chapter, (map.get(w.question.chapter) || 0) + 1));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [wrong]);
  const subjects = useMemo(() => Array.from(new Set(wrong.map(w => w.question.subject))), [wrong]);
  const shown = wrong.filter(w => (subjectFilter === 'All' || w.question.subject === subjectFilter) &&
    (chapterFilter === 'All' || w.question.chapter === chapterFilter) &&
    (!unresolvedOnly || reviewed[w.question.id] !== w.at));
  useHydratedQuestions(shown.slice(0, 60).map(w => w.question));
  const toggleReviewed = (id: string, at: string) => {
    const next = { ...reviewed };
    if (next[id] === at) delete next[id]; else next[id] = at;
    try {
      localStorage.setItem(`sc_mistake_reviewed_${currentUser.id}`, JSON.stringify(next));
      setReviewed(next);
    } catch { setFlash('Unable to save review marks on this device.'); }
  };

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

  // A practice set may contain only one exam. Retry the first visible exam's
  // unresolved questions and make the count/exam explicit rather than silently
  // mixing banks or claiming to retry reviewed questions.
  const retryExam = shown.find(w => reviewed[w.question.id] !== w.at)?.question.examType;
  const retryQuestions = shown.filter(w => reviewed[w.question.id] !== w.at && w.question.examType === retryExam).map(w => w.question).slice(0, 30);
  const retry = (list: typeof retryQuestions, title: string) => {
    if (!list.length) return;
    try { startPractice(list, title, Math.min(60, Math.max(5, list.length * 2))); }
    catch (e) { setFlash(displayError(e instanceof Error ? e.message : '', 'Could not start the retry set.')); }
  };

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Mistake Notebook</MobileSectionTitle>
        {flash && <p className="sc-text-11 text-emerald-500 dark:text-emerald-300" role="status">{flash}</p>}
        {wrong.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}><strong>No unresolved practice mistakes yet</strong></p></MobileCard>
        ) : (
          <>
            {reasonChart}
            <MobilePillStrip items={[{ id: 'All', label: 'All', active: subjectFilter === 'All' }, ...subjects.map((sub) => ({ id: sub, label: sub, active: subjectFilter === sub }))]} onSelect={setSubjectFilter} />
            <MobileSelect aria-label="Chapter" value={chapterFilter} onChange={(e) => setChapterFilter(e.target.value)}>
              {['All', ...chapters.map(([name]) => name)].map((c) => <option key={c} value={c}>{c}</option>)}
            </MobileSelect>
            <MobileButton tone="student" variant={unresolvedOnly ? 'solid' : 'ghost'} onClick={() => setUnresolvedOnly(!unresolvedOnly)}>Unresolved only{unresolvedOnly ? ' ✓' : ''}</MobileButton>
            {shown.map((w) => {
              const q = w.question;
              const open = openId === q.id;
              const resolved = reviewed[q.id] === w.at;
              return (
                <MobileRowCard key={q.id} tone="student" title={`${q.subject} · ${q.chapter}`} sub={q.topic && q.topic !== q.chapter ? q.topic : undefined} right={<MobileBadge tone="student">{resolved ? 'Reviewed' : 'Open'}</MobileBadge>}>
                  <div className="flex flex-wrap gap-2">
                    <MobileButton tone="student" variant="solid" onClick={() => openClassPractice(q.subject, q.chapter)}>Practice chapter</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => toggleReviewed(q.id, w.at)}>{resolved ? 'Mark unresolved' : 'Mark reviewed'}</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => setOpenId(open ? null : q.id)}>{open ? 'Hide solution' : 'Solution'}</MobileButton>
                  </div>
                  <div className="mt-2">{reasonPicker(q)}</div>
                  {open && <div className="mt-2"><SolutionPanel subject={q.subject} chapter={q.chapter} topic={q.topic} questionText={q.questionText} explanation={q.explanation} /></div>}
                </MobileRowCard>
              );
            })}
          </>
        )}
        <MobileSectionTitle tone="student">Common traps — {trapCount} across {trapChapters.length} chapters</MobileSectionTitle>
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: trapSubject === 'All' }, ...trapSubjects.map((sub) => ({ id: sub, label: sub, active: trapSubject === sub }))]} onSelect={setTrapSubject} />
        {shownTraps.map((k) => {
          const open = trapOpen === k.id;
          const visible = open ? k.mistakes : k.mistakes.slice(0, 2);
          return (
            <MobileCard key={k.id} tone="student" className="space-y-1.5">
              <p className="sc-text-10">{k.subject} · {/^class/i.test(k.classLevel) ? k.classLevel : `Class ${k.classLevel}`}</p>
              <p className="text-sm font-bold">{k.chapter}</p>
              <ul className="space-y-1">
                {visible.map((m, i) => <li key={i} className="sc-text-10">{m}</li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="student" variant="ghost" onClick={() => setTrapOpen(open ? null : k.id)}>{open ? 'Show less' : `All ${k.mistakes.length}`}</MobileButton>
                {onOpenDrill && <MobileButton tone="student" variant="ghost" onClick={() => onOpenDrill(k.id)}>Drill</MobileButton>}
                <MobileButton tone="student" variant="ghost" onClick={() => onOpenDeck(k.id)}>Chapter deck</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => onOpenFormulas(k.id)}>Formula sheet</MobileButton>
                {pyqAllowed && <MobileButton tone="student" variant="ghost" onClick={() => { requestPyqOpen({ subject: k.subject, chapter: k.chapter }); setCurrentView('pyq'); }}>PYQs</MobileButton>}
                <MobileButton tone="student" variant="ghost" onClick={() => openClassPractice(k.subject, k.chapter)}>Drill this chapter</MobileButton>
              </div>
            </MobileCard>
          );
        })}
        <MobileSectionTitle tone="student">Mock test attempts ({myAttempts.length})</MobileSectionTitle>
        {myAttempts.slice(0, 12).map((attempt) => (
          <MobileRowCard key={attempt.id} tone="student" title={attempt.testTitle || 'Mock test'} sub={`${formatAppDate(attempt.completedAt)} · ${Math.round((attempt.timeSpentSeconds || 0) / 60)} min · ${attempt.targetExam || ''}`} right={<MobileBadge tone="student">{attempt.score} / {attempt.maxScore}</MobileBadge>}>
            <MobileButton tone="student" variant="ghost" onClick={() => triggerAIQuickPrompt(`Analyse my ${attempt.targetExam || 'mock'} attempt "${attempt.testTitle || 'Mock test'}"`)}>Analyse this attempt</MobileButton>
          </MobileRowCard>
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-4" data-testid="mistake-notebook">
      <div className="mistake-intro">
        <div><h2>Mistake Notebook</h2><p>Review your latest incorrect practice answers. A later recorded correct answer removes the question; manual review marks are saved on this device. Retry uses up to 30 visible, unreviewed questions from one exam.</p></div>
        <div className="mistake-intro-actions"><TemplateButton type="button" className="mistake-retry-all" onClick={() => retry(retryQuestions, `Mistake retry · ${retryExam}`)} disabled={!retryQuestions.length}><Play size={15}/> Retry {retryQuestions.length} mistakes{retryExam ? ` · ${retryExam}` : ''}</TemplateButton><TemplateButton type="button" onClick={() => setCurrentView('test-series')}>{pyqAllowed ? 'Take a mock test' : 'Practice papers'}</TemplateButton></div>
      </div>
      {flash && <div className="formula-flash" role="status">{flash}</div>}
      {wrong.length === 0 ? (
        <div className="mistake-empty"><strong>No unresolved practice mistakes yet</strong><p>{pyqAllowed ? 'Solve questions in the PYQ bank or run a rapid drill to collect mistakes here.' : 'Solve practice questions or run a rapid drill to collect mistakes here.'} Mock test summaries are shown below.</p><TemplateButton type="button" onClick={() => setCurrentView(pyqAllowed ? 'pyq' : 'test-series')}>{pyqAllowed ? 'Open PYQ bank' : 'Open practice papers'}</TemplateButton></div>
      ) : <>
        {!isMobileViewport && reasonChart}
        <div className="mistake-controls"><div className="mistake-subjects">
          {['All', ...subjects].map(sub => <TemplateButton key={sub} type="button" aria-pressed={subjectFilter === sub} onClick={() => setSubjectFilter(sub)}>{sub === 'All' ? 'All Subjects' : sub} ({sub === 'All' ? wrong.length : wrong.filter(w => w.question.subject === sub).length})</TemplateButton>)}
        </div><label className="mistake-unresolved"><input type="checkbox" checked={unresolvedOnly} onChange={e => setUnresolvedOnly(e.target.checked)}/> Unresolved Only</label></div>
        <div className="mistake-chapter-filter"><label htmlFor="mistake-chapter">Chapter</label><select id="mistake-chapter" value={chapterFilter} onChange={e => setChapterFilter(e.target.value)}><option value="All">All chapters</option>{chapters.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}</select></div>
        {shown.length === 0 ? <div className="mistake-empty"><strong>No mistakes found for this filter.</strong><p>Try another subject, chapter or review status.</p></div> : <>
        {shown.length > 60 && <p className="mistake-limit">Showing the latest 60 of {shown.length} matching mistakes.</p>}
        <div className="mistake-grid">{shown.slice(0, 60).map(({question:q, answer, at, attempts}) => {
          const open = openId === q.id;
          const k = findChapterKnowledge(items, q.subject, q.chapter);
          const resolved = reviewed[q.id] === at;
          const yourAnswer = q.questionType === 'numerical' ? String(answer) : Array.isArray(answer) ? answer.map(i => `(${String.fromCharCode(97+i)}) ${q.options?.[i] ?? ''}`.trim()).join(' ') : `(${String.fromCharCode(97+answer)}) ${q.options?.[answer] ?? ''}`;
          return <article key={q.id} className={`mistake-card${resolved ? ' is-reviewed' : ''}`} data-testid="mistake-card">
            <div className="mistake-card-head"><div><h3><span>{q.subject}</span> · {q.chapter}{q.topic && q.topic !== q.chapter ? ` · ${q.topic}` : ''}</h3><p>{[q.examType, q.shiftOrSet || q.year, `Wrong ${formatAppDate(at)}`, attempts > 1 ? `${attempts} attempts` : ''].filter(Boolean).join(' · ')}</p></div><span className="mistake-status">{resolved ? 'Reviewed' : 'Incorrect'}</span></div>
            <div className="mistake-question"><RichText text={q.questionText || 'Loading question…'}/></div>
            <div className="mistake-answers"><div><strong>Your answer:</strong> <RichText text={yourAnswer}/></div><span>vs</span><div><strong>Correct:</strong> <RichText text={answerLabel(q)}/></div></div>
            {!isMobileViewport && <div className="my-2">{reasonPicker(q)}</div>}
            <div className="mistake-card-actions"><TemplateButton type="button" disabled={!k} title={!k ? 'No matching chapter formula sheet' : undefined} onClick={() => k && onOpenFormulas(k.id)}>View Formulas</TemplateButton><TemplateButton type="button" onClick={() => retry([q], `Mistake retry · ${q.chapter}`)}>Re-practice</TemplateButton><TemplateButton type="button" aria-pressed={resolved} onClick={() => toggleReviewed(q.id,at)}>{resolved && <Check size={14}/>} {resolved ? 'Reviewed' : 'Mark Reviewed'}</TemplateButton></div>
            <div className="mistake-more-actions"><TemplateButton type="button" onClick={() => setOpenId(open ? null : q.id)}>{open ? 'Hide solution' : 'Show solution'}</TemplateButton>{pyqAllowed ? <TemplateButton type="button" onClick={() => { requestPyqOpen({subject:q.subject,chapter:q.chapter,search:(q.questionText || '').replace(/\$[^$]*\$/g,' ').replace(/\s+/g,' ').trim().slice(0,48)});setCurrentView('pyq'); }}>Retry in PYQ bank</TemplateButton> : <TemplateButton type="button" onClick={() => openClassPractice(q.subject,q.chapter)}>Drill this chapter</TemplateButton>}{k && <TemplateButton type="button" onClick={() => onOpenDeck(k.id)}>Chapter deck</TemplateButton>}<TemplateButton type="button" onClick={() => setFlash(importQuestionAsCard(q, `Mistakes · ${q.subject}`) ? 'Saved to your “Mistakes” deck.' : 'Already in your flashcards.')}>Save as flashcard</TemplateButton></div>
            {open && <div className="mistake-solution"><SolutionPanel subject={q.subject} chapter={q.chapter} topic={q.topic} questionText={q.questionText} explanation={q.explanation} finalAnswer={answerLabel(q)}/></div>}
          </article>;
        })}</div></>}
      </>}

      {trapChapters.length > 0 && (
        <div className="space-y-3" data-testid="common-traps">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">Common traps — {trapCount} across {trapChapters.length} chapters</h4>
              <p className="text-xs text-slate-500">The mistakes examiners bank on, chapter by chapter, from the study guides. Read them before a test; drill the chapter when one feels familiar.</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
              {['All', ...trapSubjects].map((sub) => (
                <Chip selected={trapSubject === sub} key={sub} onClick={() => setTrapSubject(sub)}>
                  {sub}
                </Chip>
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
                      <div className="text-xs text-slate-500">{k.subject} · {/^class/i.test(k.classLevel) ? k.classLevel : `Class ${k.classLevel}`}</div>
                      <div className="text-sm font-bold text-white truncate">{k.chapter}</div>
                    </div>
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">{k.mistakes.length} traps</span>
                  </div>
                  <ul className="space-y-1">
                    {visible.map((m, i) => (
                      <li key={i} className="flex items-start gap-1.5 text-xs text-slate-300"><TriangleAlert className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" /><span>{m}</span></li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {k.mistakes.length > 2 && (
                      <Button variant="ghost" onClick={() => setTrapOpen(open ? null : k.id)}>{open ? 'Show less' : `All ${k.mistakes.length} traps`}</Button>
                    )}
                    {onOpenDrill && <Button variant="ghost" onClick={() => onOpenDrill(k.id)}><Target className="w-3 h-3" /> Drill this chapter</Button>}
                    <Button variant="ghost" onClick={() => onOpenDeck(k.id)}><Brain className="w-3 h-3" /> Chapter deck</Button>
                    <Button variant="ghost" onClick={() => onOpenFormulas(k.id)}><Sigma className="w-3 h-3" /> Formula sheet</Button>
                    {pyqAllowed ? (
                      <Button variant="ghost" onClick={() => { requestPyqOpen({ subject: k.subject, chapter: k.chapter }); setCurrentView('pyq'); }}>PYQs</Button>
                    ) : (
                      <Button variant="ghost" onClick={() => openClassPractice(k.subject, k.chapter)}>Drill this chapter</Button>
                    )}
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
                    <span className="text-xs text-slate-400 font-mono">
                      {formatAppDate(attempt.completedAt)} · {Math.round((attempt.timeSpentSeconds || 0) / 60)} min · {attempt.targetExam}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-cyan-400">{attempt.score} / {attempt.maxScore} marks</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-800/50"><span className="text-xs text-emerald-400 block font-semibold">Correct</span><span className="text-sm font-black text-emerald-300">{attempt.correctAnswers}</span></div>
                  <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-800/50"><span className="text-xs text-rose-400 block font-semibold">Incorrect</span><span className="text-sm font-black text-rose-300">{attempt.incorrectAnswers}</span></div>
                  <div className="p-2 rounded-xl bg-slate-800 border border-slate-700"><span className="text-xs text-slate-400 block font-semibold">Accuracy</span><span className="text-sm font-black text-slate-200">{Math.round(attempt.accuracy || 0)}%</span></div>
                </div>
                {weakChapters.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-slate-500">Revise:</span>
                    {weakChapters.map((key) => {
                      const [subj, chap] = key.split('|');
                      const k = findChapterKnowledge(items, subj || undefined, chap || undefined);
                      return (
                        <Chip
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
                        </Chip>
                      );
                    })}
                  </div>
                )}
                <Button variant="secondary" fullWidth onClick={() => triggerAIQuickPrompt(`Analyse my ${attempt.targetExam} mock "${attempt.testTitle}": ${attempt.score}/${attempt.maxScore} marks, ${attempt.correctAnswers} correct, ${attempt.incorrectAnswers} wrong, ${attempt.unattempted} unattempted, accuracy ${Math.round(attempt.accuracy || 0)}%. Weak chapters: ${weakChapters.map((w) => w.split('|')[1]).filter(Boolean).join(', ') || 'unknown'}. Give me a remedial plan for the next 7 days.`)}>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Explain my mistakes & remedial steps
                </Button>
              </div>
            );
          })
        )}
      </div>
    </div>
    </DesktopShell>
  </>);
};

export default MistakeNotebook;
