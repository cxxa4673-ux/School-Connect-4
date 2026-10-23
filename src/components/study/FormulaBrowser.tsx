import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Brain, ChevronRight, Network, Search, Sigma, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge, type ChapterKnowledge } from '../../data/chapterKnowledge';
import { defaultKnowledgeClass, knowledgeClassOptions } from '../../lib/knowledgeScope';
import { seesPYQ } from '../../lib/trackRules';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import type { ExamChapterScope } from '../../lib/examChapterScope';
import { buildChapterDeck, libraryCardId } from '../../lib/revisionContent';
import { usePyqIndex } from './usePyqIndex';
import { requestPyqOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import type { SubjectName } from '../../types';
import { Button } from '../ui/Button';

interface FormulaBrowserProps {
  focusKnowledgeId?: string | null;
  /** Jump to the flashcard deck for this chapter (adds it first if needed). */
  onOpenDeck: (knowledgeId: string) => void;
  /** Jump to the short notes of this chapter. */
  onOpenNotes?: (knowledgeId: string) => void;
  /** Exam chapter scope from the Revision hub (`src/lib/examChapterScope.ts`). */
  examScope?: ExamChapterScope;
  /** True while the general (exam-agnostic) list is opted into in the hub. */
  showGeneral?: boolean;
}

const SUBJECT_TONE: Record<string, string> = {
  Physics: 'text-blue-300',
  Chemistry: 'text-emerald-300',
  Mathematics: 'text-purple-300',
  Biology: 'text-rose-300',
};

export const FormulaBrowser: React.FC<FormulaBrowserProps> = ({
  focusKnowledgeId,
  onOpenDeck,
  onOpenNotes,
  examScope: examScopeProp,
  showGeneral = false,
}) => {
  const { currentUser, institution, currentExam, setCurrentView, triggerAIQuickPrompt } = useApp();
  // Prep-track only — see the note in ChapterLinks (the PYQ view is refused for
  // a school-only student, so this link must not be rendered for them).
  const pyqAllowed = seesPYQ(currentUser);
  const { flashcards, importLibraryCards } = useStudy();
  const { items, ready } = useChapterKnowledge();
  const uid = currentUser.id;

  // Student ki apni class par khulo (jab bundle me wo class ho), warna 'All'.
  // Pehle sirf 11/12 handle tha — Class 9/10 student ko chup-chaap 11–12 ka
  // content mil jaata tha.
  const defaultClass = useMemo(
    () => defaultKnowledgeClass(currentUser.standardClass, items),
    [currentUser.standardClass, items],
  );
  const classOptions = useMemo(() => knowledgeClassOptions(items), [items]);
  // The hub owns the exam scope + the "general material" opt-in; this is only
  // the standalone fallback (the component is not rendered anywhere else).
  const ownScope = useExamChapterScope(items);
  const examScope = examScopeProp || ownScope;
  const chapterInExam = useMemo(
    () => (examScope.covered ? examScope.matches : showGeneral ? examScope.general : () => false),
    [examScope, showGeneral],
  );

  const [classFilter, setClassFilter] = useState<string>(defaultClass);
  const [subjectFilter, setSubjectFilter] = useState<SubjectName | 'All'>('All');

  useEffect(() => {
    setClassFilter(defaultClass);
  }, [defaultClass]);

  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];

  const chapters = useMemo(
    () => items.filter((k) => {
      if (!scopedSubjects.includes(k.subject)) return false;
      if (!chapterInExam(k)) return false;
      if (subjectFilter !== 'All' && k.subject !== subjectFilter) return false;
      if (classFilter !== 'All' && k.classLevel !== classFilter) return false;
      return true;
    }),
    [items, scopedSubjects, subjectFilter, classFilter, chapterInExam]
  );

  const [selectedId, setSelectedId] = useState<string | null>(focusKnowledgeId || null);
  const [query, setQuery] = useState('');
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (focusKnowledgeId) setSelectedId(focusKnowledgeId);
  }, [focusKnowledgeId]);
  useEffect(() => {
    if (!selectedId && chapters.length) setSelectedId(chapters[0].id);
    else if (selectedId && !chapters.some((c) => c.id === selectedId) && chapters.length) {
      setSelectedId(chapters[0].id);
    }
  }, [chapters, selectedId]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3600);
    return () => window.clearTimeout(t);
  }, [flash]);

  const selected = chapters.find((k) => k.id === selectedId) || null;

  /** Global search across every formula (name / expression / note). */
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const out: { k: ChapterKnowledge; index: number }[] = [];
    chapters.forEach((k) =>
      k.formulas.forEach((f, index) => {
        if (`${f.name} ${f.expr} ${f.note}`.toLowerCase().includes(q)) out.push({ k, index });
      })
    );
    return out.slice(0, 40);
  }, [chapters, query]);

  const { byKnowledge: pyqIndex } = usePyqIndex();

  const ownIds = useMemo(() => new Set(flashcards.map((c) => c.id)), [flashcards]);

  const addFormulaCards = (k: ChapterKnowledge) => {
    const deck = buildChapterDeck(k);
    const formulaCards = deck.cards.filter((c) => c.key.startsWith('f'));
    const r = importLibraryCards(formulaCards, deck.deck, deck.id);
    setFlash(r.added ? `${r.added} formula cards added to “${deck.deck}”.` : 'These formulas are already in your flashcards.');
  };

  const grouped = useMemo(() => {
    const bySubject = new Map<SubjectName, ChapterKnowledge[]>();
    chapters.forEach((k) => bySubject.set(k.subject, [...(bySubject.get(k.subject) || []), k]));
    return Array.from(bySubject.entries());
  }, [chapters]);

  if (!ready) {
    return <div className="p-6 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">Loading formula sheets…</div>;
  }

  return (
    <div className="space-y-4" data-testid="formula-browser">
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sigma className="w-4 h-4 text-cyan-300" /> Formula sheets — {currentExam} {classFilter !== 'All' ? `(${classFilter})` : ''}
          </h3>
          {!examScope.covered && showGeneral && (
            <p className="text-xs text-amber-300/90 mt-0.5">General (JEE/NEET syllabus) sheets in your subjects — not {currentExam}-specific.</p>
          )}
          <p className="text-xs text-slate-400 mt-0.5">
            {chapters.length} chapters · {chapters.reduce((n, k) => n + k.formulas.length, 0)} relations with when-to-use notes. Filter by class or subject, search or open a chapter.
          </p>
        </div>

        {/* Class Filter Toggle */}
        <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
          {classOptions.map((cls) => (
            <Button
              variant="ghost"
              key={cls}
              type="button"
              onClick={() => setClassFilter(cls)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                classFilter === cls ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
              stateful
            >
              {cls === 'All' ? 'All Classes' : cls}
            </Button>
          ))}
        </div>

        {/* Subject Filter Toggle */}
        <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
          {(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map((s) => (
            <Button
              variant="ghost"
              key={s}
              type="button"
              onClick={() => setSubjectFilter(s)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                subjectFilter === s ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
              stateful
            >
              {s}
            </Button>
          ))}
        </div>

        <div className="relative min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            className="w-full bg-slate-950/60 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            placeholder="Search a formula, e.g. Nernst, torque, King's property…"
            aria-label="Search formulas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-xs">{flash}</div>}

      {hits.length > 0 && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-2">
          <div className="text-xs font-bold text-cyan-300 uppercase tracking-wide">{hits.length} matching formulas</div>
          <ul className="space-y-1.5">
            {hits.map(({ k, index }) => {
              const f = k.formulas[index];
              return (
                <li key={`${k.id}-${index}`} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-slate-200"><span className="font-semibold">{f.name}:</span> <span className="font-mono text-cyan-200">{f.expr}</span></div>
                    <div className="text-xs text-slate-400 mt-0.5">{f.note}</div>
                  </div>
                  <Button variant="ghost" type="button" onClick={() => { setSelectedId(k.id); setQuery(''); }} className={`text-xs font-semibold ${SUBJECT_TONE[k.subject]} hover:underline whitespace-nowrap`} stateful>
                    {k.chapter} <ChevronRight className="w-3 h-3 inline" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {chapters.length === 0 && (
        <div className="p-8 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800 space-y-1" data-testid="formula-browser-empty">
          <p className="text-sm font-bold text-white">No {currentExam} formula sheet to open</p>
          <p>
            {!examScope.covered && !showGeneral
              ? `Formula sheets are bundled for JEE Main and NEET UG. Build a ${currentExam} sheet with AI from the notice above, or publish ${currentExam} chapters from the syllabus console.`
              : 'No chapter matches the current class / subject filters.'}
          </p>
        </div>
      )}

      {chapters.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
          <aside className="p-3 rounded-2xl bg-slate-900 border border-slate-800 max-h-[70vh] overflow-y-auto custom-scrollbar space-y-3">
            {grouped.map(([subj, list]) => (
              <div key={subj}>
                <div className={`text-xs font-extrabold uppercase tracking-wider px-2 mb-1 ${SUBJECT_TONE[subj]}`}>{subj}</div>
                <ul className="space-y-0.5">
                  {list.map((k) => (
                    <li key={k.id}>
                      <Button variant="ghost"
                        type="button"
                        onClick={() => setSelectedId(k.id)}
                        className={`w-full text-left px-2 py-1.5 rounded-lg text-xs transition flex items-center justify-between gap-2 ${
                          selectedId === k.id ? 'bg-cyan-600/20 text-cyan-100 border border-cyan-500/40' : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                        }`} stateful>
                        <span className="truncate">{k.chapter}</span>
                        <span className="text-xs font-mono text-slate-500 shrink-0">{k.formulas.length}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </aside>

          {selected ? (
            <section className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4" data-testid="formula-sheet">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className={`text-xs font-bold ${SUBJECT_TONE[selected.subject]}`}>
                    {selected.subject} · {selected.classLevel}{selected.weightage ? ` · ${selected.weightage}` : ''}
                  </div>
                  <h3 className="text-base font-black text-white">{selected.chapter} — formula sheet</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{selected.summary}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="ghost"
                    type="button"
                    onClick={() => addFormulaCards(selected)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
                  >
                    <Brain className="w-3 h-3" /> Add as flashcards
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    onClick={() => onOpenDeck(selected.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold"
                  >
                    <Brain className="w-3 h-3 text-cyan-300" /> Chapter deck
                  </Button>
                </div>
              </div>

              <ol className="space-y-2">
                {selected.formulas.map((f, i) => {
                  const inDeck = ownIds.has(libraryCardId(uid, `lib_${selected.id}`, `f${i}`));
                  return (
                    <li key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="text-xs text-slate-200 font-semibold flex items-center gap-2 flex-wrap">
                          <span>{i + 1}. {f.name}</span>
                          {f.examTag && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-mono">
                              {f.examTag}
                            </span>
                          )}
                          {f.syllabusStatus === 'reduced' && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                              ⚠️ Reduced
                            </span>
                          )}
                        </div>
                        {inDeck && <span className="text-xs text-emerald-300">in your deck</span>}
                      </div>
                      <div className="mt-1 font-mono text-sm text-cyan-200 break-words">{f.expr}</div>
                      {f.note && <div className="mt-1 text-xs text-slate-400 leading-relaxed">{f.note}</div>}
                    </li>
                  );
                })}
              </ol>

              {selected.mistakes.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1 mb-1"><TriangleAlert className="w-3.5 h-3.5" /> Common traps</div>
                  <ul className="space-y-1 text-xs text-slate-300">
                    {selected.mistakes.slice(0, 4).map((m, i) => (
                      <li key={i} className="flex gap-1.5"><span className="text-amber-400">•</span><span>{m}</span></li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800 text-xs">
                <span className="text-slate-500">Go deeper:</span>
                <Button variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'guide' }); setCurrentView('study'); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-300" /> Study guide
                </Button>
                <Button variant="ghost" type="button" onClick={() => (onOpenNotes ? onOpenNotes(selected.id) : (requestStudyOpen({ knowledgeId: selected.id, kind: 'notes' }), setCurrentView('study')))} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Short notes
                </Button>
                <Button variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'map' }); setCurrentView('mind-maps'); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold">
                  <Network className="w-3.5 h-3.5 text-purple-300" /> Mind map
                </Button>
                {pyqAllowed && (pyqIndex.get(selected.id)?.count || 0) > 0 && (
                  <Button variant="ghost" type="button" onClick={() => { requestPyqOpen({ subject: selected.subject, chapter: pyqIndex.get(selected.id)?.bankChapters[0] }); setCurrentView('pyq'); }} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold">
                    <Target className="w-3.5 h-3.5 text-rose-300" /> Solve {pyqIndex.get(selected.id)?.count} PYQs
                  </Button>
                )}
                <Button variant="ghost"
                  type="button"
                  onClick={() => triggerAIQuickPrompt(`Extend this ${currentExam} formula sheet for "${selected.chapter}" (${selected.subject}). Base list: ${selected.formulas.map((f) => `${f.name}: ${f.expr}`).join('; ')}. Add the derived/special-case relations I am missing, one memory trick per formula, and the units/sign conventions students confuse.`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" /> Ask AI to extend
                </Button>
              </div>
            </section>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">Pick a chapter to open its formula sheet.</div>
          )}
        </div>
      )}
    </div>
  );
};

export default FormulaBrowser;
