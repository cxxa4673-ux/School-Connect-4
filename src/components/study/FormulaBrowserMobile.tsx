import { Button } from '../ui/Button';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Bookmark, BookOpen, Brain, FileText, Network, Search, Sparkles,
  Target, TriangleAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge, type ChapterKnowledge } from '../../data/chapterKnowledge';
import { defaultKnowledgeClass, knowledgeClassOptions } from '../../lib/knowledgeScope';
import { seesPYQ } from '../../lib/trackRules';
import type { ExamChapterScope } from '../../lib/examChapterScope';
import { buildChapterDeck, libraryCardId } from '../../lib/revisionContent';
import { usePyqIndex } from './usePyqIndex';
import { requestPyqOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import type { SubjectName } from '../../types';
import './FormulaBrowserMobile.css';

/**
 * Formula Sheets — the supplied phone design (student/mobile/FormulaSheets.tsx,
 * with the sheet detail from student/mobile/KirchhoffMeterBridge.tsx).
 *
 * Same data, same handlers as the desktop `FormulaBrowser` (which owns the
 * filtering state): the search box, the class + subject pill rows, the
 * "saved on this device" count and the sheet cards are this component's own
 * picks; everything below the card opens exactly what the desktop opens —
 * `setSelectedId` for the sheet, `onOpenNotes`, `onOpenDeck`,
 * `requestStudyOpen`, `requestPyqOpen`, `addFormulaCards` → `importLibraryCards`.
 */

interface FormulaBrowserMobileProps {
  focusKnowledgeId?: string | null;
  initialSubject?: string;
  initialQuery?: string;
  onOpenDeck: (knowledgeId: string) => void;
  onOpenNotes?: (knowledgeId: string) => void;
  examScope: ExamChapterScope;
  showGeneral?: boolean;
  ready: boolean;
  classOptions: string[];
  defaultClass: string;
  chapters: ChapterKnowledge[];
  selected: ChapterKnowledge | null;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  query: string;
  setQuery: (value: string) => void;
  subjectFilter: SubjectName | 'All';
  setSubjectFilter: (subject: SubjectName | 'All') => void;
  classFilter: string;
  setClassFilter: (value: string) => void;
  bookmarks: string[];
  toggleBookmark: (id: string) => void;
  addFormulaCards: (chapter: ChapterKnowledge) => void;
  scopedSubjects: SubjectName[];
  flash: string | null;
}

const SUBJECT_PILL: Record<string, string> = {
  Physics: 'smp-pill--brand',
  Chemistry: 'smp-pill--violet',
  Mathematics: 'smp-pill--amber',
  Biology: 'smp-pill--emerald',
};

export function FormulaBrowserMobile(props: FormulaBrowserMobileProps) {
  const {
    onOpenDeck, onOpenNotes, examScope, showGeneral, ready, classOptions, chapters,
    selected, setSelectedId, query, setQuery, subjectFilter, setSubjectFilter,
    classFilter, setClassFilter, bookmarks, toggleBookmark, addFormulaCards,
    scopedSubjects, flash,
  } = props;
  const { currentUser, currentExam, setCurrentView, triggerAIQuickPrompt } = useApp();
  const { flashcards } = useStudy();
  const { byKnowledge: pyqIndex } = usePyqIndex();
  const pyqAllowed = seesPYQ(currentUser);
  const uid = currentUser.id;
  const [savedOnly, setSavedOnly] = useState(false);

  const visibleChapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chapters.filter((chapter) => {
      if (savedOnly && !bookmarks.includes(chapter.id)) return false;
      return !q || `${chapter.chapter} ${chapter.subject} ${(chapter.aliases || []).join(' ')}`.toLowerCase().includes(q) ||
        chapter.formulas.some((formula) => `${formula.name} ${formula.expr} ${formula.note || ''}`.toLowerCase().includes(q));
    });
  }, [chapters, query, savedOnly, bookmarks]);

  const ownIds = useMemo(() => new Set(flashcards.map((card) => card.id)), [flashcards]);

  useEffect(() => {
    // Leaving the sheet clears its scroll position on the phone, where the card
    // list and the sheet share one column.
    if (!selected) return;
    document.querySelector('[data-smp-scroll]')?.scrollTo({ top: 0 });
  }, [selected]);

  if (!ready) {
    return (
      <div className="smp-stack flex flex-col" aria-busy="true">
        <span className="smp-skeleton block h-11" />
        <span className="smp-skeleton block h-24" />
        <span className="smp-skeleton block h-24" />
      </div>
    );
  }

  const subjectTabs: (SubjectName | 'All')[] = ['All', ...scopedSubjects];

  return (
    <div className="smp-stack flex flex-col" data-testid="formula-browser-mobile">
      {flash && <p role="status" className="smp-pill smp-pill--emerald self-start">{flash}</p>}

      {selected ? (
        /* ---------------- Sheet detail (Kirchhoff sheet design) ---------- */
        <div className="flex flex-col">
          <Button
            type="button"
            variant="ghost"
            className="smp-btn smp-btn--outline self-start"
            onClick={() => setSelectedId(null)}
          >
            <ArrowLeft size={15} aria-hidden="true" /> All formula sheets
          </Button>

          <div className="mt-2 min-w-0">
            <h1 className="text-lg font-extrabold leading-tight text-smp-ink">{selected.chapter}</h1>
            <p className="mt-0.5 text-xs text-smp-ink3">
              {selected.subject} · {selected.classLevel}
              {selected.weightage ? ` · weight: ${selected.weightage}` : ''}
            </p>
          </div>
          {selected.summary && <p className="mt-2 text-xs leading-relaxed text-smp-ink2">{selected.summary}</p>}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block" onClick={() => addFormulaCards(selected)}>
              <Sparkles size={15} aria-hidden="true" /> Add as flashcards
            </Button>
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={() => onOpenDeck(selected.id)}>
              <Brain size={15} aria-hidden="true" /> Chapter deck
            </Button>
          </div>

          <section className="smp-card smp-card--pad mt-3" aria-label="Formulas on this sheet" data-testid="formula-sheet">
            <ol>
              {selected.formulas.map((formula, index) => {
                const inDeck = ownIds.has(libraryCardId(uid, `lib_${selected.id}`, `f${index}`));
                return (
                  <li key={index} className="border-b border-smp-line2 py-2.5 first:pt-0 last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="smp-eyebrow text-smp-ink">{formula.name}</p>
                        {formula.note && <p className="mt-0.5 text-xs text-smp-ink3">{formula.note}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="text-xs font-bold text-smp-ink">{formula.expr}</span>
                        {formula.examTag && (
                          <span className="mt-1 block rounded bg-smp-violettint px-1.5 py-0.5 text-xs font-bold text-smp-violet">
                            {formula.examTag}
                          </span>
                        )}
                        {formula.syllabusStatus === 'reduced' && (
                          <span className="mt-1 block rounded bg-smp-ambertint px-1.5 py-0.5 text-xs font-bold text-smp-amber">
                            ⚠️ Reduced
                          </span>
                        )}
                        {inDeck && <span className="mt-1 block text-xs font-semibold text-smp-emerald">in your deck</span>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="mt-2 text-xs text-smp-ink4">{selected.formulas.length} formula{selected.formulas.length === 1 ? '' : 's'} on this sheet</p>
          </section>

          {selected.mistakes.length > 0 && (
            <div className="mt-3 rounded-2xl border border-smp-amberline bg-smp-ambertint p-3">
              <p className="smp-eyebrow flex items-center gap-1 text-smp-amber">
                <TriangleAlert size={13} aria-hidden="true" /> Common traps
              </p>
              <ul className="mt-1 space-y-1 text-xs text-smp-ink2">
                {selected.mistakes.slice(0, 4).map((trap, index) => (
                  <li key={index} className="flex gap-1.5"><span className="text-smp-amber">•</span><span>{trap}</span></li>
                ))}
              </ul>
            </div>
          )}

          <section className="smp-card smp-card--pad mt-3" aria-label="Go deeper">
            <p className="smp-eyebrow text-smp-ink3">Go deeper</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                className="smp-btn smp-btn--outline smp-btn--sm"
                onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'guide' }); setCurrentView('study'); }}
              >
                <BookOpen size={13} aria-hidden="true" /> Study guide
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="smp-btn smp-btn--outline smp-btn--sm"
                onClick={() => (onOpenNotes ? onOpenNotes(selected.id) : (requestStudyOpen({ knowledgeId: selected.id, kind: 'notes' }), setCurrentView('study')))}
              >
                <Sparkles size={13} aria-hidden="true" /> Short notes
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="smp-btn smp-btn--outline smp-btn--sm"
                onClick={() => { requestStudyOpen({ knowledgeId: selected.id, kind: 'map' }); setCurrentView('mind-maps'); }}
              >
                <Network size={13} aria-hidden="true" /> Mind map
              </Button>
              {pyqAllowed && (pyqIndex.get(selected.id)?.count || 0) > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  className="smp-btn smp-btn--outline smp-btn--sm"
                  onClick={() => { requestPyqOpen({ subject: selected.subject, chapter: pyqIndex.get(selected.id)?.bankChapters[0] }); setCurrentView('pyq'); }}
                >
                  <Target size={13} aria-hidden="true" /> {pyqIndex.get(selected.id)?.count} PYQs
                </Button>
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              className="smp-btn smp-btn--soft smp-btn--block mt-2"
              onClick={() => triggerAIQuickPrompt(`Extend this ${currentExam} formula sheet for "${selected.chapter}" (${selected.subject}). Base list: ${selected.formulas.map((formula) => `${formula.name}: ${formula.expr}`).join('; ')}. Add the derived/special-case relations I am missing, one memory trick per formula, and the units/sign conventions students confuse.`)}
            >
              <Sparkles size={14} aria-hidden="true" /> Ask AI to extend this sheet
            </Button>
            <p className="mt-2 flex items-start gap-1.5 text-xs font-bold text-smp-brand">
              <Sparkles size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              Every relation on this sheet is examinable — add it to your flashcards or open the chapter deck to revise in order.
            </p>
          </section>
        </div>
      ) : (
        /* -------------------------- Sheet list -------------------------- */
        <>
          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search formulas"
              placeholder="Search formulas, chapters, topics…"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setSelectedId(null); }}
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
            />
          </label>

          <div className="smp-tabs" aria-label="Filter by class">
            {classOptions.map((cls) => (
              <Button
                key={cls}
                type="button"
                variant="ghost"
                className="smp-tab"
                aria-pressed={classFilter === cls}
                onClick={() => { setClassFilter(cls); setSelectedId(null); }}
              >
                {cls === 'All' ? 'All Classes' : cls}
              </Button>
            ))}
          </div>

          <div className="smp-tabs" aria-label="Filter by subject">
            {subjectTabs.map((subject) => (
              <Button
                key={subject}
                type="button"
                variant="ghost"
                className="smp-tab"
                aria-pressed={subjectFilter === subject}
                onClick={() => { setSubjectFilter(subject); setSelectedId(null); }}
              >
                {subject === 'Mathematics' ? 'Maths' : subject}
              </Button>
            ))}
          </div>

          {!examScope.covered && showGeneral && (
            <p className="smp-note">General (JEE/NEET syllabus) sheets in your subjects — not {currentExam}-specific.</p>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="smp-eyebrow text-smp-ink3">Sheets for you</span>
            <Button
              type="button"
              variant="ghost"
              className="smp-pill smp-pill--brand"
              aria-pressed={savedOnly}
              onClick={() => setSavedOnly((value) => !value)}
            >
              <Bookmark size={12} className="fill-current" aria-hidden="true" />
              <span>Saved on this device ({bookmarks.length})</span>
            </Button>
          </div>

          {chapters.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty" data-testid="formula-browser-empty">
              <strong className="block text-sm font-bold text-smp-ink">No {currentExam} formula sheet to open</strong>
              <p className="mt-1">
                {!examScope.covered && !showGeneral
                  ? `Formula sheets are bundled for JEE Main and NEET UG. Build a ${currentExam} sheet with AI, or publish ${currentExam} chapters from the syllabus console.`
                  : 'No chapter matches the current class / subject filters.'}
              </p>
            </div>
          ) : visibleChapters.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">No formula sheets match your filters.</strong>
              <p className="mt-1">Try another search, subject or class{savedOnly ? ', or show all sheets' : ''}.</p>
            </div>
          ) : visibleChapters.map((chapter) => {
            const q = query.trim().toLowerCase();
            const matching = q ? chapter.formulas.filter((formula) => `${formula.name} ${formula.expr} ${formula.note || ''}`.toLowerCase().includes(q)) : [];
            const preview = (matching.length ? matching : chapter.formulas).slice(0, 3);
            const saved = bookmarks.includes(chapter.id);
            return (
              <article key={chapter.id} className="smp-card smp-card--pad" data-testid="formula-card">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 text-sm font-bold leading-snug text-smp-ink">{chapter.chapter}</h2>
                  <Button
                    type="button"
                    variant="ghost"
                    className={`shrink-0 ${saved ? 'text-smp-brand' : 'text-smp-ink3'}`}
                    aria-pressed={saved}
                    aria-label={`${saved ? 'Remove bookmark for' : 'Bookmark'} ${chapter.chapter}`}
                    onClick={() => toggleBookmark(chapter.id)}
                  >
                    <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                  </Button>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className={`smp-pill ${SUBJECT_PILL[chapter.subject] || 'smp-pill--muted'}`}>
                    {chapter.subject === 'Mathematics' ? 'Maths' : chapter.subject}
                  </span>
                  <span className="text-xs text-smp-ink3">
                    {chapter.formulas.length} formulas{chapter.weightage ? ` · ${chapter.weightage}` : ''}
                  </span>
                </div>
                {preview.length > 0 && (
                  <ul className="mt-2 space-y-1 border-t border-smp-line2 pt-2">
                    {preview.map((formula, index) => (
                      <li key={index} className="truncate font-mono text-xs text-smp-ink2" title={formula.name}>{formula.expr}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-smp-line2 pt-2">
                  <span className="inline-flex items-center gap-1 text-xs text-smp-ink3">
                    <FileText size={13} aria-hidden="true" /> Chapter sheet
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      className="smp-btn smp-btn--ghost smp-btn--sm"
                      onClick={() => (onOpenNotes ? onOpenNotes(chapter.id) : (requestStudyOpen({ knowledgeId: chapter.id, kind: 'notes' }), setCurrentView('study')))}
                    >
                      Notes
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="smp-btn smp-btn--soft smp-btn--sm"
                      onClick={() => setSelectedId(chapter.id)}
                    >
                      Open <span aria-hidden="true">&gt;</span>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </>
      )}
    </div>
  );
}

export default FormulaBrowserMobile;
