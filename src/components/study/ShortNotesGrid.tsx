import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Brain, ChevronDown, ChevronRight, Flame, Network, Search, Sigma, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { seesPYQ } from '../../lib/trackRules';
import { useStudy } from '../../context/StudyContext';
import { usePreparation } from '../../context/PreparationContext';
import { readWeakPack } from '../../lib/weakTopics';
import { AiAnswerBody } from '../../utils/richBlocks';
import { useChapterKnowledge, type ChapterKnowledge } from '../../data/chapterKnowledge';
import { defaultKnowledgeClass, knowledgeClassOptions } from '../../lib/knowledgeScope';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import type { ExamChapterScope } from '../../lib/examChapterScope';
import { buildChapterDeck } from '../../lib/revisionContent';
import { usePyqIndex } from './usePyqIndex';
import { requestPyqOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import type { SubjectName } from '../../types';
import { Button } from '../ui/Button';

interface ShortNotesGridProps {
  focusKnowledgeId?: string | null;
  onOpenDeck: (knowledgeId: string) => void;
  onOpenFormulas: (knowledgeId: string) => void;
  onOpenDrill?: (knowledgeId: string) => void;
  /** Exam chapter scope from the Revision hub (`src/lib/examChapterScope.ts`). */
  examScope?: ExamChapterScope;
  /** True while the general (exam-agnostic) list is opted into in the hub. */
  showGeneral?: boolean;
}

const SUBJECT_TONE: Record<string, string> = {
  Physics: 'bg-cyan-950 text-cyan-300 border-cyan-800',
  Chemistry: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  Mathematics: 'bg-violet-950 text-violet-300 border-violet-800',
  Biology: 'bg-rose-950 text-rose-300 border-rose-800',
};

const readMinutes = (k: ChapterKnowledge) => Math.max(3, Math.round(k.notes.reduce((n, s) => n + s.points.length, 0) / 3));

export const ShortNotesGrid: React.FC<ShortNotesGridProps> = ({
  focusKnowledgeId,
  onOpenDeck,
  onOpenFormulas,
  onOpenDrill,
  examScope: examScopeProp,
  showGeneral = false,
}) => {
  const { currentUser, institution, currentExam, setCurrentView, triggerAIQuickPrompt } = useApp();
  // The PYQ count/link is prep-track only (trackRules.seesPYQ) — a school-only
  // student's drill button next to it is the school-side equivalent.
  const pyqAllowed = seesPYQ(currentUser);
  const { importLibraryCards } = useStudy();
  const { rows: prepRows } = usePreparation();
  const { items, ready } = useChapterKnowledge();
  // Notes the weak-topic pack wrote for this student (AI, or editorial when AI was off).
  const packNotes = useMemo(() => (readWeakPack(prepRows, currentExam)?.items || []).filter((it) => it.notes), [prepRows, currentExam]);
  const [openPackNote, setOpenPackNote] = useState<string | null>(null);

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
  const [subject, setSubject] = useState<SubjectName | 'All'>('All');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(focusKnowledgeId || null);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    setClassFilter(defaultClass);
  }, [defaultClass]);

  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];

  const chapters = useMemo(
    () => items.filter((k) => {
      if (!scopedSubjects.includes(k.subject)) return false;
      if (!chapterInExam(k)) return false;
      if (classFilter !== 'All' && k.classLevel !== classFilter) return false;
      return true;
    }),
    [items, scopedSubjects, classFilter, chapterInExam]
  );

  useEffect(() => {
    if (!focusKnowledgeId) return;
    setOpen(focusKnowledgeId);
    const k = items.find((x) => x.id === focusKnowledgeId);
    if (k && subject !== 'All' && k.subject !== subject) setSubject('All');
    window.setTimeout(() => document.getElementById(`notes-${focusKnowledgeId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }, [focusKnowledgeId, items]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3600);
    return () => window.clearTimeout(t);
  }, [flash]);

  const { byKnowledge: pyqIndex } = usePyqIndex();

  const visible = chapters.filter((k) => {
    if (subject !== 'All' && k.subject !== subject) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      k.chapter.toLowerCase().includes(q) ||
      k.notes.some((n) => n.heading.toLowerCase().includes(q) || n.points.some((p) => p.toLowerCase().includes(q)))
    );
  });

  const addNoteCards = (k: ChapterKnowledge) => {
    const deck = buildChapterDeck(k);
    const r = importLibraryCards(deck.cards.filter((c) => !c.key.startsWith('f')), deck.deck, deck.id);
    setFlash(r.added ? `${r.added} recall cards from “${k.chapter}” added to your flashcards.` : 'These notes are already in your flashcards.');
  };

  if (!ready) {
    return <div className="p-6 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">Loading short notes…</div>;
  }

  return (
    <div className="space-y-4" data-testid="short-notes">
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h3 className="text-sm font-bold text-white flex items-center gap-2"><Sparkles className="w-4 h-4 text-amber-300" /> High-yield short notes — {chapters.length} chapters</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {examScope.covered
              ? <>Condensed from the chapter guides: key points, traps and exam strategy for every {currentExam} chapter. Open one, or add it to your flashcards as recall cards.</>
              : showGeneral
                ? <>General (JEE/NEET syllabus) chapter notes in your subjects — not {currentExam}-specific.</>
                : <>Short notes are bundled for JEE Main and NEET UG. Build a {currentExam} set with AI from the notice above, or publish {currentExam} chapters from the syllabus console.</>}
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
            <Button variant="ghost" key={s} type="button" onClick={() => setSubject(s)} className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${subject === s ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} stateful>
              {s}
            </Button>
          ))}
        </div>
        <div className="relative min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            className="w-full bg-slate-950/60 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            placeholder="Search notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-xs">{flash}</div>}

      {packNotes.length > 0 && (subject === 'All' || packNotes.some((it) => it.subject === subject)) && (
        <div className="p-4 rounded-2xl bg-violet-950/30 border border-violet-800/60 space-y-2" data-testid="short-notes-weak-pack">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-violet-200 flex items-center gap-2">
            <Target className="w-4 h-4" /> Notes from your weak-topic pack
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {packNotes
              .filter((it) => subject === 'All' || it.subject === subject)
              .map((it) => {
                const expanded = openPackNote === it.key;
                return (
                  <div key={it.key} className={`rounded-xl bg-slate-900 border p-3 ${expanded ? 'border-violet-500/60 md:col-span-3' : 'border-slate-800'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{it.chapter}</div>
                        <div className="text-xs text-slate-400">
                          {it.subject} · {it.notes!.source === 'ai' ? 'AI-written for your weak sub-topics' : 'editorial notes, weak sub-topics first'}
                          {it.topics.length ? ` · ${it.topics.join(', ')}` : ''}
                        </div>
                      </div>
                      <Button variant="ghost" type="button" onClick={() => setOpenPackNote(expanded ? null : it.key)} className="text-xs font-bold text-cyan-300 hover:underline">
                        {expanded ? 'Hide' : 'Read'}
                      </Button>
                    </div>
                    {expanded && (
                      <div className="mt-3 pt-3 border-t border-slate-800 text-[13px] leading-relaxed">
                        <AiAnswerBody text={it.notes!.text} tone="dark" />
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {visible.map((k) => {
          const expanded = open === k.id;
          const pyqInfo = pyqIndex.get(k.id);
          const pyqs = pyqInfo?.count || 0;
          return (
            <div
              key={k.id}
              id={`notes-${k.id}`}
              className={`p-4 rounded-2xl bg-slate-900 border flex flex-col gap-3 transition ${expanded ? 'border-cyan-500/60 md:col-span-2 xl:col-span-3' : 'border-slate-800 hover:border-cyan-500/40'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${SUBJECT_TONE[k.subject] || 'bg-slate-800 text-slate-300 border-slate-700'}`}>{k.subject}</span>
                  {k.classLevel && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full border bg-slate-800 text-slate-300 border-slate-700 font-mono">
                      {k.classLevel}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">{readMinutes(k)} min read{k.weightage ? ` · ${k.weightage}` : ''}</span>
              </div>
              <Button variant="ghost" type="button" fullWidth wrap onClick={() => setOpen(expanded ? null : k.id)} className="flex-col items-stretch text-left">
                <h4 className="text-sm font-bold text-white leading-snug flex items-start justify-between gap-2">
                  <span>{k.chapter}</span>
                  {expanded ? <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />}
                </h4>
                {!expanded && <p className="text-xs text-slate-400 mt-1 leading-relaxed line-clamp-3">{k.summary}</p>}
              </Button>

              {!expanded && k.notes[0] && (
                <ul className="space-y-1 text-xs text-slate-300">
                  {k.notes[0].points.slice(0, 3).map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5"><span className="text-cyan-400 mt-0.5">•</span><span className="line-clamp-2">{p}</span></li>
                  ))}
                </ul>
              )}

              {expanded && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {k.notes.map((n, i) => (
                    <div key={i} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <div className="text-xs font-bold text-cyan-300 mb-1.5">{n.heading}</div>
                      <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                        {n.points.map((p, j) => (
                          <li key={j} className="flex items-start gap-1.5"><span className="text-cyan-400 mt-0.5">•</span><span>{p}</span></li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {k.mistakes.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30">
                      <div className="text-xs font-bold text-amber-300 mb-1.5 flex items-center gap-1"><TriangleAlert className="w-3.5 h-3.5" /> Common mistakes</div>
                      <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                        {k.mistakes.map((m, j) => (
                          <li key={j} className="flex items-start gap-1.5"><span className="text-amber-400 mt-0.5">•</span><span>{m}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {k.strategy.length > 0 && (
                    <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                      <div className="text-xs font-bold text-emerald-300 mb-1.5 flex items-center gap-1"><Target className="w-3.5 h-3.5" /> Exam strategy</div>
                      <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                        {k.strategy.map((m, j) => (
                          <li key={j} className="flex items-start gap-1.5"><span className="text-emerald-400 mt-0.5">•</span><span>{m}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-slate-800 text-xs mt-auto">
                <Button variant="ghost" type="button" onClick={() => setOpen(expanded ? null : k.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold">
                  {expanded ? 'Collapse' : 'Read notes'} <ChevronRight className="w-3 h-3" />
                </Button>
                <Button variant="ghost" type="button" onClick={() => addNoteCards(k)} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Brain className="w-3 h-3" /> Add to flashcards</Button>
                <Button variant="ghost" type="button" onClick={() => onOpenDeck(k.id)} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Brain className="w-3 h-3" /> Deck</Button>
                <Button variant="ghost" type="button" onClick={() => onOpenFormulas(k.id)} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Sigma className="w-3 h-3" /> Formulas</Button>
                <Button variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: k.id, kind: 'guide' }); setCurrentView('study'); }} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><BookOpen className="w-3 h-3" /> Full guide</Button>
                <Button variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: k.id, kind: 'map' }); setCurrentView('mind-maps'); }} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Network className="w-3 h-3" /> Mind map</Button>
                {pyqAllowed && pyqs > 0 && (
                  <Button variant="ghost" type="button" onClick={() => { requestPyqOpen({ subject: k.subject, chapter: pyqInfo?.bankChapters[0] }); setCurrentView('pyq'); }} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Target className="w-3 h-3" /> {pyqs} PYQs</Button>
                )}
                {pyqs > 0 && onOpenDrill && (
                  <Button variant="ghost" type="button" onClick={() => onOpenDrill(k.id)} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Flame className="w-3 h-3" /> Drill</Button>
                )}
                {expanded && (
                  <Button variant="ghost"
                    type="button"
                    onClick={() => triggerAIQuickPrompt(`Using these ${currentExam} short notes on "${k.chapter}" (${k.subject}) as the base — ${k.notes.map((n) => `${n.heading}: ${n.points.slice(0, 3).join('; ')}`).join(' | ').slice(0, 1500)} — write a deeper revision summary with 3 solved examples and the traps students fall into.`)}
                    className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Deeper with AI
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {visible.length === 0 && (
        <div className="p-8 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800 space-y-1" data-testid="short-notes-empty">
          <p className="text-sm font-bold text-white">
            {!examScope.covered && !showGeneral ? `No ${currentExam} short notes to open` : 'No chapter matches that search'}
          </p>
          {!examScope.covered && !showGeneral && (
            <p>Build a {currentExam} revision set with AI from the notice above, or open the general (JEE Main / NEET UG) material.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default ShortNotesGrid;
