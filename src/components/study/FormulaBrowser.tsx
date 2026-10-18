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
  Physics: 'text-[var(--brand-ink)]',
  Chemistry: 'text-[var(--brand-ink)]',
  Mathematics: 'text-[var(--brand-ink)]',
  Biology: 'text-[var(--danger-ink)]',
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
    return <div className="p-6 text-center text-xs text-[var(--muted)] bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)]">Loading formula sheets…</div>;
  }

  return (
    <div className="space-y-4" data-testid="formula-browser">
      <div className="card-desk p-4 rounded-2xl border flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2">
            <Sigma className="w-4 h-4 text-[var(--brand-ink)]" /> Formula sheets — {currentExam} {classFilter !== 'All' ? `(${classFilter})` : ''}
          </h3>
          {!examScope.covered && showGeneral && (
            <p className="text-xs text-[var(--warn-ink)] mt-0.5">General (JEE/NEET syllabus) sheets in your subjects — not {currentExam}-specific.</p>
          )}
          <p className="text-xs text-[var(--muted)] mt-0.5">
            {chapters.length} chapters · {chapters.reduce((n, k) => n + k.formulas.length, 0)} relations with when-to-use notes. Filter by class or subject, search or open a chapter.
          </p>
        </div>

        {/* Class Filter Toggle */}
        <div className="flex items-center gap-1 bg-[var(--surface-2)] border border-[var(--line)] rounded-lg p-1">
          {classOptions.map((cls) => (
            <Btn
              variant="ghost"
              key={cls}
              type="button"
              onClick={() => setClassFilter(cls)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                classFilter === cls ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--ink-2)]'
              }`}
              stateful
            >
              {cls === 'All' ? 'All Classes' : cls}
            </Btn>
          ))}
        </div>

        {/* Subject Filter Toggle */}
        <div className="flex items-center gap-1 bg-[var(--surface-2)] border border-[var(--line)] rounded-lg p-1">
          {(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map((s) => (
            <Btn
              variant="ghost"
              key={s}
              type="button"
              onClick={() => setSubjectFilter(s)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                subjectFilter === s ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] shadow-sm' : 'text-[var(--muted)] hover:text-[var(--ink-2)]'
              }`}
              stateful
            >
              {s}
            </Btn>
          ))}
        </div>

        <div className="relative min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            className="w-full bg-[var(--surface-2)] border border-[var(--line)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--ink-2)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
            placeholder="Search a formula, e.g. Nernst, torque, King's property…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-[var(--ok-soft)] border border-[var(--brand)] text-[var(--brand-ink)] text-xs">{flash}</div>}

      {hits.length > 0 && (
        <div className="card-desk p-4 rounded-2xl border border-[var(--line)] space-y-2">
          <div className="text-xs font-bold text-[var(--brand-ink)] uppercase tracking-wide">{hits.length} matching formulas</div>
          <ul className="space-y-1.5">
            {hits.map(({ k, index }) => {
              const f = k.formulas[index];
              return (
                <li key={`${k.id}-${index}`} className="inset-panel p-2.5 rounded-lg border text-xs flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[var(--ink-2)]"><span className="font-semibold">{f.name}:</span> <span className="font-mono text-[var(--brand-ink)]">{f.expr}</span></div>
                    <div className="text-xs text-[var(--muted)] mt-0.5">{f.note}</div>
                  </div>
                  <Btn variant="ghost" type="button" onClick={() => { setSelectedId(k.id); setQuery(''); }} className={`text-xs font-semibold ${SUBJECT_TONE[k.subject]} hover:underline whitespace-nowrap`} stateful>
                    {k.chapter} <ChevronRight className="w-3 h-3 inline" />
                  </Btn>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {chapters.length === 0 && (
        <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)] space-y-1" data-testid="formula-browser-empty">
          <p className="text-sm font-bold text-[var(--ink)]">No {currentExam} formula sheet to open</p>
          <p>
            {!examScope.covered && !showGeneral
              ? `Formula sheets are bundled for JEE Main and NEET UG. Build a ${currentExam} sheet with AI from the notice above, or publish ${currentExam} chapters from the syllabus console.`
              : 'No chapter matches the current class / subject filters.'}
          </p>
        </div>
      )}

      {chapters.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
          <aside className="p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--line-soft)] max-h-[70vh] overflow-y-auto custom-scrollbar space-y-3">
            {grouped.map(([subj, list]) => (
              <div key={subj}>
                <div className={`text-xs font-extrabold uppercase tracking-wider px-2 mb-1 ${SUBJECT_TONE[subj]}`}>{subj}</div>
                <ul className="space-y-0.5">
                  {list.map((k) => (
                    <li key={k.id}>
                      <Btn variant="ghost"
                        type="button"
                        onClick={() => setSelectedId(k.id)}
                        className={`w-full text-left px-2 py-1.5 rounded-lg text-xs transition flex items-center justify-between gap-2 ${
                          selectedId === k.id ? 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--line)]' : 'text-[var(--ink-2)] hover:bg-[var(--surface-2)] border border-transparent'
                        }`} stateful>
                        <span className="truncate">{k.chapter}</span>
                        <span className="text-xs font-mono text-[var(--muted)] shrink-0">{k.formulas.length}</span>
                      </Btn>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </aside>

          {selected ? (
            <section className="card-desk p-5 rounded-2xl border space-y-4" data-testid="formula-sheet">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className={`text-xs font-bold ${SUBJECT_TONE[selected.subject]}`}>
                    {selected.subject} · {selected.classLevel}{selected.weightage ? ` · ${selected.weightage}` : ''}
                  </div>
                  <h3 className="text-base font-black text-[var(--ink)]">{selected.chapter} — formula sheet</h3>
                  <p className="text-xs text-[var(--muted)] mt-1 leading-relaxed">{selected.summary}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Btn variant="ghost"
                    type="button"
                    onClick={() => addFormulaCards(selected)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] text-xs font-bold"
                  >
                    <Brain className="w-3 h-3" /> Add as flashcards
                  </Btn>
                  <Btn variant="ghost"
                    type="button"
                    onClick={() => onOpenDeck(selected.id)}
                    className="card-desk inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[var(--ink-2)] text-xs font-bold"
                  >
                    <Brain className="w-3 h-3 text-[var(--brand-ink)]" /> Chapter deck
                  </Btn>
                </div>
              </div>

              <ol className="space-y-2">
                {selected.formulas.map((f, i) => {
                  const inDeck = ownIds.has(libraryCardId(uid, `lib_${selected.id}`, `f${i}`));
                  return (
                    <li key={i} className="inset-panel p-3 rounded-xl border">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="text-xs text-[var(--ink-2)] font-semibold flex items-center gap-2 flex-wrap">
                          <span>{i + 1}. {f.name}</span>
                          {f.examTag && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-[var(--brand-soft)] text-[var(--brand-ink)] border border-[var(--line)] font-mono">
                              {f.examTag}
                            </span>
                          )}
                          {f.syllabusStatus === 'reduced' && (
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-ink)] border border-[var(--warn-ink)] font-mono">
                              ⚠️ Reduced
                            </span>
                          )}
                        </div>
                        {inDeck && <span className="text-xs text-[var(--brand-ink)]">in your deck</span>}
                      </div>
                      <div className="mt-1 font-mono text-sm text-[var(--brand-ink)] break-words">{f.expr}</div>
                      {f.note && <div className="mt-1 text-xs text-[var(--muted)] leading-relaxed">{f.note}</div>}
                    </li>
                  );
                })}
              </ol>

              {selected.mistakes.length > 0 && (
                <div className="p-3 rounded-xl bg-[var(--warn-soft)] border border-[var(--warn-ink)]">
                  <div className="text-xs font-bold text-[var(--warn-ink)] flex items-center gap-1 mb-1"><TriangleAlert className="w-3.5 h-3.5" /> Common traps</div>
                  <ul className="space-y-1 text-xs text-[var(--ink-2)]">
                    {selected.mistakes.slice(0, 4).map((m, i) => (
                      <li key={i} className="flex gap-1.5"><span className="text-[var(--warn-ink)]">•</span><span>{m}</span></li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--line-soft)] text-xs">
                <span className="text-[var(--muted)]">Go deeper:</span>
                <Btn variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'guide' }); setCurrentView('study'); }} className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[var(--ink-2)] font-semibold">
                  <BookOpen className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Study guide
                </Btn>
                <Btn variant="ghost" type="button" onClick={() => (onOpenNotes ? onOpenNotes(selected.id) : (requestStudyOpen({ knowledgeId: selected.id, kind: 'notes' }), setCurrentView('study')))} className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[var(--ink-2)] font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--warn-ink)]" /> Short notes
                </Btn>
                <Btn variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'map' }); setCurrentView('mind-maps'); }} className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[var(--ink-2)] font-semibold">
                  <Network className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Mind map
                </Btn>
                {pyqAllowed && (pyqIndex.get(selected.id)?.count || 0) > 0 && (
                  <Btn variant="ghost" type="button" onClick={() => { requestPyqOpen({ subject: selected.subject, chapter: pyqIndex.get(selected.id)?.bankChapters[0] }); setCurrentView('pyq'); }} className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[var(--ink-2)] font-semibold">
                    <Target className="w-3.5 h-3.5 text-[var(--danger-ink)]" /> Solve {pyqIndex.get(selected.id)?.count} PYQs
                  </Btn>
                )}
                <Btn variant="ghost"
                  type="button"
                  onClick={() => triggerAIQuickPrompt(`Extend this ${currentExam} formula sheet for "${selected.chapter}" (${selected.subject}). Base list: ${selected.formulas.map((f) => `${f.name}: ${f.expr}`).join('; ')}. Add the derived/special-case relations I am missing, one memory trick per formula, and the units/sign conventions students confuse.`)}
                  className="card-desk inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[var(--ink-2)] font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--brand-ink)]" /> Ask AI to extend
                </Btn>
              </div>
            </section>
          ) : (
            <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)]">Pick a chapter to open its formula sheet.</div>
          )}
        </div>
      )}
    </div>
  );
};

export default FormulaBrowser;
