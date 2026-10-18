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
  Physics: 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--line)]',
  Chemistry: 'bg-[var(--ok-soft)] text-[var(--brand-ink)] border-[var(--brand)]',
  Mathematics: 'bg-[var(--brand-soft)] text-[var(--brand-ink)] border-[var(--line)]',
  Biology: 'bg-[var(--accent-soft)] text-[var(--danger-ink)] border-[var(--danger)]',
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
    return <div className="p-6 text-center text-xs text-[var(--muted)] bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)]">Loading short notes…</div>;
  }

  return (
    <div className="space-y-4" data-testid="short-notes">
      <div className="card-desk p-4 rounded-2xl border flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <h3 className="text-sm font-bold text-[var(--ink)] flex items-center gap-2"><Sparkles className="w-4 h-4 text-[var(--warn-ink)]" /> High-yield short notes — {chapters.length} chapters</h3>
          <p className="text-xs text-[var(--muted)] mt-0.5">
            {examScope.covered
              ? <>Condensed from the chapter guides: key points, traps and exam strategy for every {currentExam} chapter. Open one, or add it to your flashcards as recall cards.</>
              : showGeneral
                ? <>General (JEE/NEET syllabus) chapter notes in your subjects — not {currentExam}-specific.</>
                : <>Short notes are bundled for JEE Main and NEET UG. Build a {currentExam} set with AI from the notice above, or publish {currentExam} chapters from the syllabus console.</>}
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
            <Btn variant="ghost" key={s} type="button" onClick={() => setSubject(s)} className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${subject === s ? 'bg-[var(--brand-fill)] text-[var(--on-brand)]' : 'text-[var(--muted)] hover:text-[var(--ink-2)]'}`} stateful>
              {s}
            </Btn>
          ))}
        </div>
        <div className="relative min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            className="w-full bg-[var(--surface-2)] border border-[var(--line)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--ink-2)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
            placeholder="Search notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {flash && <div className="px-3 py-2 rounded-lg bg-[var(--ok-soft)] border border-[var(--brand)] text-[var(--brand-ink)] text-xs">{flash}</div>}

      {packNotes.length > 0 && (subject === 'All' || packNotes.some((it) => it.subject === subject)) && (
        <div className="p-4 rounded-2xl bg-[var(--brand-soft)] border border-[var(--line)] space-y-2" data-testid="short-notes-weak-pack">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-ink)] flex items-center gap-2">
            <Target className="w-4 h-4" /> Notes from your weak-topic pack
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {packNotes
              .filter((it) => subject === 'All' || it.subject === subject)
              .map((it) => {
                const expanded = openPackNote === it.key;
                return (
                  <div key={it.key} className={`rounded-xl bg-[var(--surface-2)] border p-3 ${expanded ? 'border-[var(--line)] md:col-span-3' : 'border-[var(--line-soft)]'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[var(--ink)]">{it.chapter}</div>
                        <div className="text-xs text-[var(--muted)]">
                          {it.subject} · {it.notes!.source === 'ai' ? 'AI-written for your weak sub-topics' : 'editorial notes, weak sub-topics first'}
                          {it.topics.length ? ` · ${it.topics.join(', ')}` : ''}
                        </div>
                      </div>
                      <Btn variant="ghost" type="button" onClick={() => setOpenPackNote(expanded ? null : it.key)} className="text-xs font-bold text-[var(--brand-ink)] hover:underline">
                        {expanded ? 'Hide' : 'Read'}
                      </Btn>
                    </div>
                    {expanded && (
                      <div className="mt-3 pt-3 border-t border-[var(--line-soft)] text-[13px] leading-relaxed">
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
              className={`p-4 rounded-2xl bg-[var(--surface-2)] border flex flex-col gap-3 transition ${expanded ? 'border-[var(--line)] md:col-span-2 xl:col-span-3' : 'border-[var(--line-soft)] hover:border-[var(--line)]'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${SUBJECT_TONE[k.subject] || 'bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]'}`}>{k.subject}</span>
                  {k.classLevel && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full border bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)] font-mono">
                      {k.classLevel}
                    </span>
                  )}
                </div>
                <span className="text-xs text-[var(--muted)]">{readMinutes(k)} min read{k.weightage ? ` · ${k.weightage}` : ''}</span>
              </div>
              <Btn variant="ghost" type="button" fullWidth wrap onClick={() => setOpen(expanded ? null : k.id)} className="flex-col items-stretch text-left">
                <h4 className="text-sm font-bold text-[var(--ink)] leading-snug flex items-start justify-between gap-2">
                  <span>{k.chapter}</span>
                  {expanded ? <ChevronDown className="w-4 h-4 text-[var(--muted)] shrink-0" /> : <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" />}
                </h4>
                {!expanded && <p className="text-xs text-[var(--muted)] mt-1 leading-relaxed line-clamp-3">{k.summary}</p>}
              </Btn>

              {!expanded && k.notes[0] && (
                <ul className="space-y-1 text-xs text-[var(--ink-2)]">
                  {k.notes[0].points.slice(0, 3).map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5"><span className="text-[var(--brand-ink)] mt-0.5">•</span><span className="line-clamp-2">{p}</span></li>
                  ))}
                </ul>
              )}

              {expanded && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {k.notes.map((n, i) => (
                    <div key={i} className="inset-panel p-3 rounded-xl border">
                      <div className="text-xs font-bold text-[var(--brand-ink)] mb-1.5">{n.heading}</div>
                      <ul className="space-y-1 text-xs text-[var(--ink-2)] leading-relaxed">
                        {n.points.map((p, j) => (
                          <li key={j} className="flex items-start gap-1.5"><span className="text-[var(--brand-ink)] mt-0.5">•</span><span>{p}</span></li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  {k.mistakes.length > 0 && (
                    <div className="p-3 rounded-xl bg-[var(--warn-soft)] border border-[var(--warn-ink)]">
                      <div className="text-xs font-bold text-[var(--warn-ink)] mb-1.5 flex items-center gap-1"><TriangleAlert className="w-3.5 h-3.5" /> Common mistakes</div>
                      <ul className="space-y-1 text-xs text-[var(--ink-2)] leading-relaxed">
                        {k.mistakes.map((m, j) => (
                          <li key={j} className="flex items-start gap-1.5"><span className="text-[var(--warn-ink)] mt-0.5">•</span><span>{m}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {k.strategy.length > 0 && (
                    <div className="p-3 rounded-xl bg-[var(--ok-soft)] border border-[var(--brand)]">
                      <div className="text-xs font-bold text-[var(--brand-ink)] mb-1.5 flex items-center gap-1"><Target className="w-3.5 h-3.5" /> Exam strategy</div>
                      <ul className="space-y-1 text-xs text-[var(--ink-2)] leading-relaxed">
                        {k.strategy.map((m, j) => (
                          <li key={j} className="flex items-start gap-1.5"><span className="text-[var(--brand-ink)] mt-0.5">•</span><span>{m}</span></li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-[var(--line-soft)] text-xs mt-auto">
                <Btn variant="ghost" type="button" onClick={() => setOpen(expanded ? null : k.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--brand-fill)] hover:bg-[var(--brand-fill)] text-[var(--on-brand)] font-bold">
                  {expanded ? 'Collapse' : 'Read notes'} <ChevronRight className="w-3 h-3" />
                </Btn>
                <Btn variant="ghost" type="button" onClick={() => addNoteCards(k)} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><Brain className="w-3 h-3" /> Add to flashcards</Btn>
                <Btn variant="ghost" type="button" onClick={() => onOpenDeck(k.id)} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><Brain className="w-3 h-3" /> Deck</Btn>
                <Btn variant="ghost" type="button" onClick={() => onOpenFormulas(k.id)} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><Sigma className="w-3 h-3" /> Formulas</Btn>
                <Btn variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: k.id, kind: 'guide' }); setCurrentView('study'); }} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><BookOpen className="w-3 h-3" /> Full guide</Btn>
                <Btn variant="ghost" type="button" onClick={() => { requestStudyOpen({ knowledgeId: k.id, kind: 'map' }); setCurrentView('mind-maps'); }} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><Network className="w-3 h-3" /> Mind map</Btn>
                {pyqAllowed && pyqs > 0 && (
                  <Btn variant="ghost" type="button" onClick={() => { requestPyqOpen({ subject: k.subject, chapter: pyqInfo?.bankChapters[0] }); setCurrentView('pyq'); }} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><Target className="w-3 h-3" /> {pyqs} PYQs</Btn>
                )}
                {pyqs > 0 && onOpenDrill && (
                  <Btn variant="ghost" type="button" onClick={() => onOpenDrill(k.id)} className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"><Flame className="w-3 h-3" /> Drill</Btn>
                )}
                {expanded && (
                  <Btn variant="ghost"
                    type="button"
                    onClick={() => triggerAIQuickPrompt(`Using these ${currentExam} short notes on "${k.chapter}" (${k.subject}) as the base — ${k.notes.map((n) => `${n.heading}: ${n.points.slice(0, 3).join('; ')}`).join(' | ').slice(0, 1500)} — write a deeper revision summary with 3 solved examples and the traps students fall into.`)}
                    className="text-[var(--muted)] hover:text-[var(--brand-ink)] inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" /> Deeper with AI
                  </Btn>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {visible.length === 0 && (
        <div className="p-8 text-center text-xs text-[var(--muted)] bg-[var(--surface-2)] rounded-2xl border border-[var(--line-soft)] space-y-1" data-testid="short-notes-empty">
          <p className="text-sm font-bold text-[var(--ink)]">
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
