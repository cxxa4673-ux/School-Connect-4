import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobilePillStrip, MobileSectionTitle, MOBILE_TONES, MobileSearch } from '../mobile/MobileLayout';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Brain, Flame, Network, Search, Sigma, Sparkles, Target, TriangleAlert, X } from 'lucide-react';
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
import { useEscapeClose } from '../../lib/useEscapeClose';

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
  const isMobileViewport = useIsMobileViewport();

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

  // A deep link opens the requested chapter, including one in another class,
  // but never bypasses the student's subject or exam scope.
  useEffect(() => {
    if (!focusKnowledgeId || !ready) return;
    const k = items.find(x => x.id === focusKnowledgeId && scopedSubjects.includes(x.subject) && chapterInExam(x));
    if (!k) return;
    setClassFilter(k.classLevel);
    setSubject('All');
    setQuery('');
    setOpen(k.id);
  }, [focusKnowledgeId, ready, items, chapterInExam, scopedSubjects.join('|')]);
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
      `${k.chapter} ${k.subject} ${k.summary} ${(k.aliases || []).join(' ')}`.toLowerCase().includes(q) ||
      k.notes.some((n) => n.heading.toLowerCase().includes(q) || n.points.some((p) => p.toLowerCase().includes(q)))
    );
  });

  const selected = chapters.find(k => k.id === open) || null;
  const closeRef = useRef<HTMLButtonElement>(null);
  useEscapeClose(Boolean(selected), () => setOpen(null));
  useEffect(() => {
    if (!selected) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [Boolean(selected)]);

  const addNoteCards = (k: ChapterKnowledge) => {
    const deck = buildChapterDeck(k);
    const r = importLibraryCards(deck.cards.filter((c) => !c.key.startsWith('f')), deck.deck, deck.id);
    setFlash(r.added ? `${r.added} recall cards from “${k.chapter}” added to your flashcards.` : 'These notes are already in your flashcards.');
  };

  if (!ready) {
    return <div className="p-6 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">Loading short notes…</div>;
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Short Notes</MobileSectionTitle>
        <MobileSearch aria-label="Search short notes" placeholder="Search short notes..." value={query} onChange={(e) => setQuery(e.target.value)} />
        <MobilePillStrip items={classOptions.map((cls) => ({ id: cls, label: cls, active: classFilter === cls }))} onSelect={(id) => setClassFilter(id)} />
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: subject === 'All' }, ...scopedSubjects.map((sub) => ({ id: sub, label: sub, active: subject === sub }))]} onSelect={(id) => setSubject(id as typeof subject)} />
        {flash && <p className="sc-text-11 text-emerald-500 dark:text-emerald-300" role="status">{flash}</p>}
        {packNotes.length > 0 && (subject === 'All' || packNotes.some((it) => it.subject === subject)) && (
          <MobileCard tone="student" className="space-y-2">
            <p className="sc-text-11 font-bold">Notes from your weak-topic pack</p>
            {packNotes.filter((it) => subject === 'All' || it.subject === subject).map((it) => {
              const expanded = openPackNote === it.key;
              return (
                <div key={it.key} className="rounded-xl border border-violet-500/40 p-2">
                  <p className="sc-text-11 font-semibold">{it.chapter}</p>
                  <MobileButton tone="student" variant="ghost" onClick={() => setOpenPackNote(expanded ? null : it.key)}>{expanded ? 'Show less' : 'Read note'}</MobileButton>
                  {expanded && <p className={`mt-1 sc-text-10 ${MOBILE_TONES.student.muted}`}>{it.topics.join(', ')} · {it.wrongCount} wrong answers</p>}
                </div>
              );
            })}
          </MobileCard>
        )}
        {selected ? (
          <MobileCard tone="student" className="space-y-2">
            <h2 className="text-sm font-bold">{selected.chapter}</h2>
            <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{selected.subject} · {selected.classLevel}</p>
            <p className="sc-text-11">{selected.summary}</p>
            {selected.notes.map((section, si) => (
              <div key={si}>
                <p className="sc-text-11 font-bold">{section.heading}</p>
                <ul className="mt-1 space-y-1">
                  {(section.points || []).map((pt, pi) => <li key={pi} className="sc-text-10">{pt}</li>)}
                </ul>
              </div>
            ))}
            {selected.mistakes.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2">
                <p className="sc-text-11 font-bold">Common mistakes</p>
                <ul className="mt-1 space-y-1">{selected.mistakes.map((m, i) => <li key={i} className="sc-text-10">{m}</li>)}</ul>
              </div>
            )}
            {selected.strategy.length > 0 && (
              <div>
                <p className="sc-text-11 font-bold">Exam strategy</p>
                <ul className="mt-1 space-y-1">{selected.strategy.map((st, i) => <li key={i} className="sc-text-10">{st}</li>)}</ul>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <MobileButton tone="student" variant="solid" onClick={() => addNoteCards(selected)}>Add to flashcards</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => onOpenDeck(selected.id)}>Deck</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => onOpenFormulas(selected.id)}>Formulas</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'guide' }); setCurrentView('study'); }}>Full guide</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'map' }); setCurrentView('mind-maps'); }}>Mind map</MobileButton>
              {pyqAllowed && (pyqIndex.get(selected.id)?.count || 0) > 0 && (
                <MobileButton tone="student" variant="ghost" onClick={() => { requestPyqOpen({ subject: selected.subject, chapter: pyqIndex.get(selected.id)?.bankChapters[0] }); setCurrentView('pyq'); }}>{pyqIndex.get(selected.id)?.count} PYQs</MobileButton>
              )}
            </div>
            <MobileButton tone="student" variant="ghost" onClick={() => setOpen(null)}>Done Reading</MobileButton>
          </MobileCard>
        ) : visible.map((k) => {
          const points = k.notes.reduce((n, section) => n + section.points.length, 0);
          return (
            <MobileRowCard key={k.id} tone="student" title={k.chapter} sub={`${k.subject} · ${k.classLevel}`} right={<MobileBadge tone="student">{points} points</MobileBadge>} onClick={() => setOpen(k.id)}>
              <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{k.summary}</p>
            </MobileRowCard>
          );
        })}
        {!selected && visible.length === 0 && (
          <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{!examScope.covered && !showGeneral ? `No ${currentExam} short notes to open` : 'No chapter matches that search'}</p></MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-4" data-testid="short-notes">
      <div className="formula-toolbar"><div className="formula-search"><Search size={17}/><input aria-label="Search short notes" placeholder="Search short notes..." value={query} onChange={e => setQuery(e.target.value)}/></div><div className="formula-class-filter" aria-label="Filter notes by class">{classOptions.map(cls => <TemplateButton key={cls} type="button" aria-pressed={classFilter === cls} onClick={() => setClassFilter(cls)}>{cls === 'All' ? 'All Classes' : cls}</TemplateButton>)}</div></div>
      <p className="notes-caption">{examScope.covered ? `${chapters.length} chapter notes for ${currentExam}.` : showGeneral ? `General (JEE/NEET syllabus) chapter notes in your subjects — not ${currentExam}-specific.` : `Short notes are bundled for JEE Main and NEET UG. Build a ${currentExam} set with AI from the notice above, or publish ${currentExam} chapters from the syllabus console.`}</p>
      <div className="formula-filters" aria-label="Filter notes by subject">{(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map(s => <TemplateButton key={s} type="button" aria-pressed={subject === s} onClick={() => setSubject(s)}>{s}</TemplateButton>)}</div>

      {flash && <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-xs">{flash}</div>}

      {packNotes.length > 0 && (subject === 'All' || packNotes.some((it) => it.subject === subject)) && (
        <div className="notes-pack p-4 rounded-2xl bg-violet-950/30 border border-violet-800/60 space-y-2" data-testid="short-notes-weak-pack">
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
                        <AiAnswerBody text={it.notes!.text} tone="auto" />
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <div className="notes-grid">{visible.map(k => {
        const points = k.notes.reduce((n, section) => n + section.points.length, 0);
        return <article key={k.id} className="notes-card" data-testid="short-note-card"><div className="notes-card-head"><h3>{k.chapter}</h3><span className={`revision-subject revision-subject-${k.subject.toLowerCase().replace(/[^a-z]/g, '')}`}>{k.subject}</span></div><p className="notes-meta">{points} key points · ≈ {readMinutes(k)} min read · {k.classLevel}</p><p className="notes-summary">{k.summary}</p><TemplateButton type="button" className="notes-read" onClick={() => setOpen(k.id)}>Read Note <ArrowRight size={16}/></TemplateButton></article>;
      })}</div>
      {selected && <div className="notes-dialog-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setOpen(null); }}><section className="notes-dialog" role="dialog" aria-modal="true" aria-labelledby="notes-dialog-title" onKeyDown={e => { if (e.key !== 'Tab') return; const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')); if (!nodes.length) return; const first = nodes[0], last = nodes[nodes.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }}>
        <header className="notes-dialog-header"><div><h2 id="notes-dialog-title">{selected.chapter}</h2><p>{selected.subject} · {selected.classLevel} · {selected.notes.reduce((n, section) => n + section.points.length, 0)} key points · ≈ {readMinutes(selected)} min read</p></div><TemplateButton type="button" ref={closeRef} aria-label="Close note" onClick={() => setOpen(null)}><X size={20}/></TemplateButton></header>
        <div className="notes-dialog-body" tabIndex={0} aria-label="Note content"><p className="notes-dialog-summary">{selected.summary}</p>{selected.notes.map((section,i) => <section key={i} className="notes-section"><h3>{section.heading}</h3><ul>{section.points.map((point,j) => <li key={j}>{point}</li>)}</ul></section>)}
          {selected.mistakes.length > 0 && <section className="notes-section notes-warning"><h3><TriangleAlert size={15}/> Common mistakes</h3><ul>{selected.mistakes.map((m,i)=><li key={i}>{m}</li>)}</ul></section>}
          {selected.strategy.length > 0 && <section className="notes-section"><h3><Target size={15}/> Exam strategy</h3><ul>{selected.strategy.map((m,i)=><li key={i}>{m}</li>)}</ul></section>}
          {flash && <p className="notes-dialog-feedback" role="status">{flash}</p>}
          <div className="notes-dialog-actions"><TemplateButton type="button" onClick={() => addNoteCards(selected)}><Brain size={15}/> Add to flashcards</TemplateButton><TemplateButton type="button" onClick={() => onOpenDeck(selected.id)}><Brain size={15}/> Deck</TemplateButton><TemplateButton type="button" onClick={() => onOpenFormulas(selected.id)}><Sigma size={15}/> Formulas</TemplateButton><TemplateButton type="button" onClick={() => { requestStudyOpen({knowledgeId:selected.id,kind:'guide'}); setCurrentView('study'); }}><BookOpen size={15}/> Full guide</TemplateButton><TemplateButton type="button" onClick={() => { requestStudyOpen({knowledgeId:selected.id,kind:'map'}); setCurrentView('mind-maps'); }}><Network size={15}/> Mind map</TemplateButton>{pyqAllowed && (pyqIndex.get(selected.id)?.count || 0) > 0 && <TemplateButton type="button" onClick={() => {requestPyqOpen({subject:selected.subject,chapter:pyqIndex.get(selected.id)?.bankChapters[0]});setCurrentView('pyq');}}><Target size={15}/> {pyqIndex.get(selected.id)?.count} PYQs</TemplateButton>}{(pyqIndex.get(selected.id)?.count || 0) > 0 && onOpenDrill && <TemplateButton type="button" onClick={() => onOpenDrill(selected.id)}><Flame size={15}/> Drill</TemplateButton>}<TemplateButton type="button" onClick={() => { setOpen(null); triggerAIQuickPrompt(`Using these ${currentExam} short notes on "${selected.chapter}" (${selected.subject}) as the base — ${selected.notes.map(n => `${n.heading}: ${n.points.slice(0, 3).join('; ')}`).join(' | ').slice(0, 1500)} — write a deeper revision summary with 3 solved examples and the traps students fall into.`); }}><Sparkles size={15}/> Deeper with AI</TemplateButton></div>
        </div><footer className="notes-dialog-footer"><TemplateButton type="button" onClick={() => setOpen(null)}>Done Reading</TemplateButton></footer>
      </section></div>}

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
    </DesktopShell>
  </>);
};

export default ShortNotesGrid;
