import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { FormulaBrowser } from './FormulaBrowser';
import { RapidDrill } from './RapidDrill';
import { ShortNotesGrid } from './ShortNotesGrid';
import { MistakeNotebook } from './MistakeNotebook';
import { WeakTopicPack } from './WeakTopicPack';
import { useStudy } from '../../context/StudyContext';
import { usePreparation } from '../../context/PreparationContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import { ExamScopeNotice } from './ExamScopeNotice';
import { examTargetLabel } from '../../lib/examSchedule';
import { buildChapterDeck, latestWrongAnswers } from '../../lib/revisionContent';
import { consumeRevisionOpen, LAST_DECK_KEY, type RevisionTab } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import { RotateCcw, Zap, Bookmark, TriangleAlert as AlertTriangle, Sparkles, Flame, FileText, Target } from 'lucide-react';
import type { SubjectName } from '../../types';

// Per account AND per exam: switching JEE → NEET must seed the NEET decks too
// (card ids are deterministic, so already-present decks are not duplicated).
const SEEDED_FLAG = (uid: string, exam: string) => `sc_revision_seeded_${uid}_${String(exam || '').replace(/\W+/g, '_').toLowerCase()}`;

export const RevisionHub: React.FC = () => {
  const { currentExam, bookmarks, questions, currentUser, institution, triggerAIQuickPrompt, setCurrentView } = useApp();
  const { cardsHydrated, importLibraryCards } = useStudy();
  const { events } = usePreparation();
  const { items, ready } = useChapterKnowledge();

  const pending = useRef(consumeRevisionOpen());
  const [activeTab, setActiveTab] = useState<RevisionTab>(
    pending.current && pending.current.tab !== 'flashcards' ? pending.current.tab : 'formulas'
  );
  const [focusKnowledgeId, setFocusKnowledgeId] = useState<string | null>(
    pending.current && pending.current.tab !== 'flashcards' ? pending.current.knowledgeId || null : null
  );
  const [seedNote, setSeedNote] = useState<string | null>(null);

  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  // Which chapters belong to THIS exam — bundled tags first, then the exam's own
  // question bank / published syllabus (see src/lib/examChapterScope.ts). An
  // exam the bundle does not cover used to fall back to "match everything", so
  // switching to an admin-added exam (IIT JAM, SSC…) left the exact same decks
  // on screen. Now such an exam shows its own chapters, or says it has none.
  const examScope = useExamChapterScope(items);
  // Opt-in general material: OFF until the student asks for it, which is what
  // makes an exam switch visible.
  const [showGeneral, setShowGeneral] = useState(false);
  useEffect(() => {
    setShowGeneral(false);
  }, [currentExam]);
  const chapterInExam = useMemo(() => {
    if (examScope.covered) return examScope.matches;
    return showGeneral ? examScope.general : () => false;
  }, [examScope, showGeneral]);
  // Subject + exam scope (same rules as Short Notes / Formula Sheets): a JEE
  // student's decks must not keep NEET-only chapters after an exam switch.
  const scopedChapters = useMemo(
    () => items.filter((k) => scopedSubjects.includes(k.subject) && chapterInExam(k)),
    [items, scopedSubjects.join('|'), chapterInExam]
  );

  const wrongCount = useMemo(() => latestWrongAnswers(events, questions).length, [events, questions]);
  const formulaCount = scopedChapters.reduce((n, k) => n + k.formulas.length, 0);

  /**
   * First visit: fill the student's collection with every chapter deck in their
   * exam scope (formulas, recall notes, traps, strategy) so the screen is never
   * empty. Deterministic ids keep this idempotent; a flag per account keeps it
   * from re-adding decks the student later deleted on purpose.
   *
   * Only decks that belong to the exam are seeded — the general (JEE/NEET)
   * fallback a student opts into is not pushed into their flashcards as if it
   * were their exam's material.
   */
  useEffect(() => {
    if (!examScope.covered) return;
    if (!ready || !cardsHydrated || !currentUser.id || scopedChapters.length === 0) return;
    let flagged = false;
    try {
      flagged = localStorage.getItem(SEEDED_FLAG(currentUser.id, currentExam)) === '1';
      // Accounts seeded before the per-exam flag: their current exam counts as
      // done (they may have pruned decks on purpose); other exams still seed.
      if (!flagged && localStorage.getItem(`sc_revision_seeded_${currentUser.id}`) === '1') {
        localStorage.removeItem(`sc_revision_seeded_${currentUser.id}`);
        localStorage.setItem(SEEDED_FLAG(currentUser.id, currentExam), '1');
        flagged = true;
      }
    } catch {
      flagged = false;
    }
    if (flagged) return;
    let added = 0;
    scopedChapters.forEach((k) => {
      const deck = buildChapterDeck(k);
      added += importLibraryCards(deck.cards, deck.deck, deck.id).added;
    });
    try {
      localStorage.setItem(SEEDED_FLAG(currentUser.id, currentExam), '1');
    } catch {
      /* ignore */
    }
    if (added > 0) setSeedNote(`${added} ready-made cards from ${scopedChapters.length} chapter decks were added to your flashcards — formulas, key points, traps and exam strategy for every ${currentExam} chapter.`);
  }, [ready, cardsHydrated, currentUser.id, currentExam, scopedChapters.length]);

  // Flashcards moved to the "Mind Map & Flashcards" section — legacy handoffs
  // (chapter links, solution panels, AI decks) follow them there.
  useEffect(() => {
    const req = pending.current;
    if (!req || req.tab !== 'flashcards' || !ready || !cardsHydrated) return;
    pending.current = null;
    const k = req.knowledgeId ? items.find((x) => x.id === req.knowledgeId) : undefined;
    if (k) {
      const deck = buildChapterDeck(k);
      importLibraryCards(deck.cards, deck.deck, deck.id);
      try {
        sessionStorage.setItem(LAST_DECK_KEY, deck.deck);
      } catch {
        /* ignore */
      }
    } else if (req.deck) {
      try {
        sessionStorage.setItem(LAST_DECK_KEY, req.deck);
      } catch {
        /* ignore */
      }
    }
    setCurrentView('mind-maps');
  }, [ready, cardsHydrated]);

  useEffect(() => {
    if (!seedNote) return;
    const t = window.setTimeout(() => setSeedNote(null), 9000);
    return () => window.clearTimeout(t);
  }, [seedNote]);

  /** Open (adding it first if needed) the flashcard deck of a chapter — now lives in Mind Map & Flashcards. */
  const openDeck = (knowledgeId: string) => {
    openDeckRef.current(knowledgeId);
  };
  const openDeckRef = useRef<(knowledgeId: string) => void>(() => {});
  openDeckRef.current = (knowledgeId: string) => {
    const k = items.find((x) => x.id === knowledgeId);
    if (k) {
      const deck = buildChapterDeck(k);
      importLibraryCards(deck.cards, deck.deck, deck.id);
      try {
        sessionStorage.setItem(LAST_DECK_KEY, deck.deck);
      } catch {
        /* ignore */
      }
    }
    setFocusKnowledgeId(null);
    setCurrentView('mind-maps');
  };
  const openTab = (tab: RevisionTab, knowledgeId?: string) => {
    setFocusKnowledgeId(knowledgeId || null);
    setActiveTab(tab);
  };
  /** Open a flashcard deck by name in Mind Map & Flashcards (the weak-topic pack's AI decks have no chapter id). */
  const openDeckByName = (deck: string) => {
    try {
      sessionStorage.setItem(LAST_DECK_KEY, deck);
    } catch {
      /* ignore */
    }
    setFocusKnowledgeId(null);
    setCurrentView('mind-maps');
  };

  const TABS: Array<{ id: RevisionTab; label: string; icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }> }> = [
    { id: 'weak', label: 'Weak Topics · AI Pack', icon: Target },
    { id: 'formulas', label: `Formula Sheets (${formulaCount})`, icon: Zap },
    {
      id: 'mistakes',
      label: `Mistake Notebook${wrongCount > 0 ? ` (${wrongCount})` : ''}`,
      icon: AlertTriangle,
    },
    { id: 'quick-quiz', label: '5-Min Rapid Drill', icon: Flame },
    { id: 'shortnotes', label: `Short Notes (${scopedChapters.length})`, icon: FileText },
  ];

  return (
    <div className="max-w-7xl mx-auto w-full pb-16">
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            <RotateCcw className="ic" aria-hidden="true" /> Rapid revision engine ·{' '}
            {examTargetLabel(currentExam)} target
          </p>
          <h1 className="page-title">Student revision &amp; mastery hub</h1>
          <p className="lede text-xs sm:text-sm">
            {examScope.covered ? (
              <>
                {scopedChapters.length} chapter decks, {formulaCount} formulas, short notes for
                every chapter and a mistake notebook fed by your own PYQ attempts — all linked to
                the study guides, mind maps and the {currentExam} question bank.
              </>
            ) : showGeneral ? (
              <>
                {scopedChapters.length} chapter decks, {formulaCount} formulas — general (JEE Main
                / NEET UG syllabus) material, not {currentExam}-specific.
              </>
            ) : (
              <>
                Nothing bundled for {currentExam} yet — build your own revision sheet with AI, or
                open the general (JEE Main / NEET UG) material from the notice below.
              </>
            )}
          </p>
        </div>

        <div className="page-head-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              triggerAIQuickPrompt(
                `Generate a 10-point high-yield formula revision sheet with tricks for ${currentExam} ${scopedSubjects.join(', ')}.`,
              )
            }
          >
            <Sparkles className="ic" aria-hidden="true" /> AI formula sheet
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setCurrentView('bookmarks')}
          >
            <Bookmark className="ic" aria-hidden="true" /> Saved doubts ({bookmarks.length})
          </button>
        </div>
      </section>

      {seedNote && (
        <p className="form-success flex items-start gap-2" data-testid="revision-seed-note">
          <Sparkles className="ic shrink-0 mt-0.5" aria-hidden="true" />
          <span>{seedNote}</span>
        </p>
      )}

      {/* Which exam's chapters are on screen — and what to do when the exam has
          none of its own (see src/lib/examChapterScope.ts). */}
      <ExamScopeNotice
        scope={examScope}
        showGeneral={showGeneral}
        onToggleGeneral={setShowGeneral}
        onGenerate={() =>
          triggerAIQuickPrompt(
            `Build a 10-point high-yield revision sheet for ${currentExam} ${scopedSubjects.join(', ')}: ` +
              `the highest-weightage chapters, the formulas and traps in each, and a 7-day revision order. ` +
              `Use the ${currentExam} syllabus and question pattern — not another exam's chapter list.`,
          )
        }
      />

      <div className="seg seg-sm mb-4" aria-label="Revision modes" style={{ maxWidth: '100%', overflowX: 'auto' }}>
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className="seg-btn"
                aria-pressed={activeTab === t.id}
              onClick={() => openTab(t.id)}
              data-testid={t.id === 'weak' ? 'revision-tab-weak' : undefined}
            >
              <Icon className="ic" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. TAB CONTENT VIEWS */}
      {activeTab === 'weak' && (
        <WeakTopicPack
          autoBuild={Boolean(pending.current?.autoBuild)}
          onOpenDeck={openDeckByName}
          onOpenFormulas={(id) => openTab('formulas', id)}
          onOpenNotes={(id) => openTab('shortnotes', id)}
          onOpenDrill={(id) => openTab('quick-quiz', id)}
        />
      )}
      {activeTab === 'formulas' && (
        <FormulaBrowser
          focusKnowledgeId={focusKnowledgeId}
          onOpenDeck={openDeck}
          onOpenNotes={(id) => openTab('shortnotes', id)}
          examScope={examScope}
          showGeneral={showGeneral}
        />
      )}
      {activeTab === 'mistakes' && (
        <MistakeNotebook
          onOpenDeck={openDeck}
          onOpenFormulas={(id) => openTab('formulas', id)}
          onOpenDrill={(id) => openTab('quick-quiz', id)}
          examScope={examScope}
          showGeneral={showGeneral}
        />
      )}
      {activeTab === 'quick-quiz' && <RapidDrill onOpenDeck={openDeck} focusKnowledgeId={focusKnowledgeId} />}
      {activeTab === 'shortnotes' && (
        <ShortNotesGrid
          focusKnowledgeId={focusKnowledgeId}
          onOpenDeck={openDeck}
          onOpenFormulas={(id) => openTab('formulas', id)}
          onOpenDrill={(id) => openTab('quick-quiz', id)}
          examScope={examScope}
          showGeneral={showGeneral}
        />
      )}
    </div>
  );
};

export default RevisionHub;
