import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, BookOpen, Brain, FileText, Network, Search, Sparkles, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge, type ChapterKnowledge } from '../../data/chapterKnowledge';
import { defaultKnowledgeClass, knowledgeClassOptions } from '../../lib/knowledgeScope';
import { seesPYQ } from '../../lib/trackRules';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import type { ExamChapterScope } from '../../lib/examChapterScope';
import { buildChapterDeck, libraryCardId } from '../../lib/revisionContent';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobilePillStrip, MobileSectionTitle, MOBILE_TONES, MobileSearch } from '../mobile/MobileLayout';
import { usePyqIndex } from './usePyqIndex';
import { requestPyqOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import type { SubjectName } from '../../types';
import { Button } from '../ui/Button';

interface FormulaBrowserProps {
  focusKnowledgeId?: string | null;
  initialSubject?: string;
  initialQuery?: string;
  /** Jump to the flashcard deck for this chapter (adds it first if needed). */
  onOpenDeck: (knowledgeId: string) => void;
  /** Jump to the short notes of this chapter. */
  onOpenNotes?: (knowledgeId: string) => void;
  /** Exam chapter scope from the Revision hub (`src/lib/examChapterScope.ts`). */
  examScope?: ExamChapterScope;
  /** True while the general (exam-agnostic) list is opted into in the hub. */
  showGeneral?: boolean;
}

const scopedInitialSubject = (subject?: string): SubjectName | 'All' => (['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'].includes(subject || '') ? subject as SubjectName : 'All');

const SUBJECT_TONE: Record<string, string> = {
  Physics: 'text-blue-300',
  Chemistry: 'text-emerald-300',
  Mathematics: 'text-purple-300',
  Biology: 'text-rose-300',
};

/** Formula sheet bookmarks are device-local and separate from question bookmarks. */
function readFormulaBookmarks(uid: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(`sc_formula_bookmarks_${uid}`) || '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch { return []; }
}

export const FormulaBrowser: React.FC<FormulaBrowserProps> = ({
  focusKnowledgeId,
  initialSubject,
  initialQuery,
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
  const [subjectFilter, setSubjectFilter] = useState<SubjectName | 'All'>(() => scopedInitialSubject(initialSubject));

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
  const [query, setQuery] = useState(initialQuery || '');
  const [flash, setFlash] = useState<string | null>(null);

  // A chapter handoff must not silently fall back to the default class.
  useEffect(() => {
    if (!focusKnowledgeId || !ready) return;
    const chapter = items.find(k => k.id === focusKnowledgeId && scopedSubjects.includes(k.subject) && chapterInExam(k));
    if (chapter) {
      setClassFilter(chapter.classLevel);
      setSubjectFilter('All');
      setSelectedId(chapter.id);
    }
  }, [focusKnowledgeId, ready, items, chapterInExam, scopedSubjects.join('|')]);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3600);
    return () => window.clearTimeout(t);
  }, [flash]);

  const selected = chapters.find((k) => k.id === selectedId) || null;

  const [bookmarks, setBookmarks] = useState<string[]>(() => readFormulaBookmarks(uid));
  const [savedOnly, setSavedOnly] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  useEffect(() => { setBookmarks(readFormulaBookmarks(uid)); setSavedOnly(false); }, [uid]);
  const toggleBookmark = (id: string) => {
    const next = bookmarks.includes(id) ? bookmarks.filter(item => item !== id) : [...bookmarks, id];
    try {
      localStorage.setItem(`sc_formula_bookmarks_${uid}`, JSON.stringify(next));
      setBookmarks(next);
    } catch {
      setFlash('Unable to save formula bookmarks on this device.');
    }
  };
  const visibleChapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chapters.filter(k => {
      if (savedOnly && !bookmarks.includes(k.id)) return false;
      return !q || `${k.chapter} ${k.subject} ${(k.aliases || []).join(' ')}`.toLowerCase().includes(q) ||
        k.formulas.some(f => `${f.name} ${f.expr} ${f.note || ''}`.toLowerCase().includes(q));
    });
  }, [chapters, query, savedOnly, bookmarks]);

  const { byKnowledge: pyqIndex } = usePyqIndex();

  const ownIds = useMemo(() => new Set(flashcards.map((c) => c.id)), [flashcards]);

  const addFormulaCards = (k: ChapterKnowledge) => {
    const deck = buildChapterDeck(k);
    const formulaCards = deck.cards.filter((c) => c.key.startsWith('f'));
    const r = importLibraryCards(formulaCards, deck.deck, deck.id);
    setFlash(r.added ? `${r.added} formula cards added to “${deck.deck}”.` : 'These formulas are already in your flashcards.');
  };

  if (!ready) {
    return <div className="p-6 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">Loading formula sheets…</div>;
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Formula Sheets</MobileSectionTitle>
        <MobileSearch aria-label="Search formulas" placeholder="Search formulas..." value={query} onChange={(e) => setQuery(e.target.value)} />
        <MobilePillStrip items={classOptions.map((cls) => ({ id: cls, label: cls, active: classFilter === cls }))} onSelect={(id) => setClassFilter(id)} />
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: subjectFilter === 'All' }, ...scopedSubjects.map((sub) => ({ id: sub, label: sub, active: subjectFilter === sub })), { id: 'saved', label: savedOnly ? 'Saved ✓' : 'Saved', active: savedOnly }]} onSelect={(id) => { if (id === 'saved') { setSavedOnly(!savedOnly); setSelectedId(null); } else setSubjectFilter(id as typeof subjectFilter); }} />
        {flash && <p className="sc-text-11 text-emerald-500 dark:text-emerald-300" role="status">{flash}</p>}
        {selected ? (
          <>
            <MobileButton tone="student" variant="ghost" onClick={() => setSelectedId(null)}><ArrowLeft size={14} /> All sheets</MobileButton>
            <MobileCard tone="student" className="space-y-2">
              <p className="sc-text-11 font-bold">{selected.subject} · {selected.classLevel}{selected.weightage ? ` · ${selected.weightage}` : ''}</p>
              <h3 className="text-sm font-bold">{selected.chapter} — formula sheet</h3>
              <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{selected.summary}</p>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="student" variant="solid" onClick={() => addFormulaCards(selected)}>Add as flashcards</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => onOpenDeck(selected.id)}>Chapter deck</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => toggleBookmark(selected.id)}>{bookmarks.includes(selected.id) ? 'Saved ✓' : 'Save'}</MobileButton>
              </div>
              <div className="space-y-1.5">
                {selected.formulas.map((f, i) => {
                  const inDeck = ownIds.has(libraryCardId(uid, `lib_${selected.id}`, `f${i}`));
                  return (
                    <div key={i} className="rounded-xl border border-slate-200 p-2 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="sc-text-11 font-semibold">{i + 1}. {f.name}</span>
                        {f.examTag && <MobileBadge tone="student">{f.examTag}</MobileBadge>}
                        {f.syllabusStatus === 'reduced' && <MobileBadge tone="student">Reduced</MobileBadge>}
                        {inDeck && <span className="sc-text-10 text-emerald-500">in your deck</span>}
                      </div>
                      <p className="mt-1 break-words font-mono text-xs">{f.expr}</p>
                      {f.note && <p className={`mt-1 sc-text-10 ${MOBILE_TONES.student.muted}`}>{f.note}</p>}
                    </div>
                  );
                })}
              </div>
              {selected.mistakes.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2">
                  <p className="sc-text-11 font-bold">Common mistakes</p>
                  <ul className="mt-1 space-y-1">
                    {selected.mistakes.slice(0, 4).map((m, i) => <li key={i} className="sc-text-10">{m}</li>)}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                <MobileButton tone="student" variant="ghost" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'guide' }); }}>Study guide</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => (onOpenNotes ? onOpenNotes(selected.id) : requestStudyOpen({ knowledgeId: selected.id, kind: 'notes' }))}>Short notes</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'map' }); }}>Mind map</MobileButton>
                {pyqAllowed && (pyqIndex.get(selected.id)?.count || 0) > 0 && (
                  <MobileButton tone="student" variant="ghost" onClick={() => { requestPyqOpen({ subject: selected.subject, chapter: selected.chapter }); }}>Solve {pyqIndex.get(selected.id)?.count} PYQs</MobileButton>
                )}
                <MobileButton tone="student" variant="ghost" onClick={() => triggerAIQuickPrompt(`Extend this ${currentExam} formula sheet for "${selected.chapter}"`)}>Ask AI to extend</MobileButton>
              </div>
            </MobileCard>
          </>
        ) : chapters.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}><strong>No {currentExam} formula sheet to open</strong></p></MobileCard>
        ) : visibleChapters.length === 0 ? (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>No formula sheets match your filters.</p></MobileCard>
        ) : visibleChapters.map((k) => {
          const q = query.trim().toLowerCase();
          const matching = q ? k.formulas.filter((f) => `${f.name} ${f.expr} ${f.note || ''}`.toLowerCase().includes(q)) : [];
          const preview = (matching.length ? matching : k.formulas).slice(0, 3);
          const saved = bookmarks.includes(k.id);
          return (
            <MobileRowCard key={k.id} tone="student" title={k.chapter} sub={`${k.subject} · ${k.classLevel}${preview.length ? ` · ${preview[0].expr}` : ''}`} right={<MobileBadge tone="student">{k.formulas.length} formulas</MobileBadge>}>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="student" variant="solid" onClick={() => setSelectedId(k.id)}>Open sheet</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => toggleBookmark(k.id)}>{saved ? 'Saved ✓' : 'Save'}</MobileButton>
              </div>
            </MobileRowCard>
          );
        })}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="formula-browser" data-testid="formula-browser">
      <div className="formula-toolbar">
        <div className="formula-search"><Search size={17}/><input aria-label="Search formulas" placeholder="Search formulas..." value={query} onChange={e => { setQuery(e.target.value); setSelectedId(null); }}/></div>
        <div className="formula-class-filter" aria-label="Filter by class">{classOptions.map(cls => <TemplateButton key={cls} type="button" aria-pressed={classFilter === cls} onClick={() => { setClassFilter(cls); setSelectedId(null); }}>{cls === 'All' ? 'All Classes' : cls}</TemplateButton>)}</div>
      </div>
      {!examScope.covered && showGeneral && <p className="formula-caption">General (JEE/NEET syllabus) sheets in your subjects — not {currentExam}-specific.</p>}
      <div className="formula-filters" aria-label="Filter by subject">
        {(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map(subject => <TemplateButton key={subject} type="button" aria-pressed={subjectFilter === subject} onClick={() => { setSubjectFilter(subject); setSelectedId(null); }}>{subject}</TemplateButton>)}
        <TemplateButton type="button" aria-pressed={savedOnly} onClick={() => { setSavedOnly(!savedOnly); setSelectedId(null); }}><Bookmark size={14}/> Saved on this device ({bookmarks.length})</TemplateButton>
      </div>
      {flash && <div className="formula-flash" role="status">{flash}</div>}
      {selected ? <>
        <TemplateButton type="button" className="formula-back" onClick={() => setSelectedId(null)}><ArrowLeft size={16}/> All formula sheets</TemplateButton>
            <section className="formula-detail p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4" data-testid="formula-sheet">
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
      </> : chapters.length === 0 ? (
        <div className="formula-empty" data-testid="formula-browser-empty"><strong>No {currentExam} formula sheet to open</strong><p>{!examScope.covered && !showGeneral ? `Formula sheets are bundled for JEE Main and NEET UG. Build a ${currentExam} sheet with AI from the notice above, or publish ${currentExam} chapters from the syllabus console.` : 'No chapter matches the current class / subject filters.'}</p></div>
      ) : visibleChapters.length === 0 ? (
        <div className="formula-empty"><strong>No formula sheets match your filters.</strong><p>Try another search, subject or class{savedOnly ? ', or show all sheets' : ''}.</p></div>
      ) : <div className="formula-grid">{visibleChapters.map(k => {
        const q = query.trim().toLowerCase();
        const matching = q ? k.formulas.filter(f => `${f.name} ${f.expr} ${f.note || ''}`.toLowerCase().includes(q)) : [];
        const preview = (matching.length ? matching : k.formulas).slice(0, 3);
        const saved = bookmarks.includes(k.id);
        return <article className="formula-card" key={k.id} data-testid="formula-card">
          <div className="formula-card-header"><h3>{k.chapter}</h3><span className="formula-card-meta"><span className={`revision-subject revision-subject-${k.subject.toLowerCase().replace(/[^a-z]/g, '')}`}>{k.subject}</span><span>· {k.formulas.length} formulas</span></span></div>
          <div className="formula-preview">{preview.length ? preview.map((f, i) => <div key={i} title={f.name}>{f.expr}</div>) : <span>No formulas available for this chapter yet.</span>}</div>
          <div className="formula-card-actions"><TemplateButton type="button" onClick={() => setSelectedId(k.id)}><FileText size={16}/> Open sheet</TemplateButton><TemplateButton type="button" onClick={() => onOpenNotes ? onOpenNotes(k.id) : (requestStudyOpen({knowledgeId:k.id,kind:'notes'}), setCurrentView('study'))}><BookOpen size={16}/> Open Notes</TemplateButton><TemplateButton type="button" aria-pressed={saved} aria-label={`${saved ? 'Remove bookmark for' : 'Bookmark'} ${k.chapter}`} onClick={() => toggleBookmark(k.id)}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'}/> {saved ? 'Bookmarked' : 'Bookmark'}</TemplateButton></div>
        </article>;
      })}</div>}
    </div>
    </DesktopShell>
  </>);
};

export default FormulaBrowser;
