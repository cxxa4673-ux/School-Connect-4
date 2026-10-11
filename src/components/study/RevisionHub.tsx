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
import { Button } from '../ui/Button';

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const tabCls = (tab: RevisionTab) =>
    `flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
      activeTab === tab ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-850'
    }`;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans">
      {/* 1. HERO REVISION HEADER BANNER */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-[#0c4a6e] via-[#0369a1] to-[#0284c7] text-white shadow-xl relative overflow-hidden border border-cyan-400/30">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/20 text-white backdrop-blur-md border border-white/30">
                <RotateCcw className="w-3 h-3 text-cyan-200" />
                Rapid Revision Engine
              </span>
              <span className="text-xs text-cyan-100 font-mono">{examTargetLabel(currentExam)} Target</span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">Student Revision & Mastery Hub</h1>

            <p className="text-xs sm:text-sm text-cyan-100/90 max-w-2xl leading-relaxed">
              {examScope.covered
                ? <>{scopedChapters.length} chapter decks, {formulaCount} formulas, short notes for every chapter and a mistake notebook fed by your own PYQ attempts — all linked to the study guides, mind maps and the {currentExam} question bank.</>
                : showGeneral
                  ? <>{scopedChapters.length} chapter decks, {formulaCount} formulas — general (JEE Main / NEET UG syllabus) material, not {currentExam}-specific.</>
                  : <>Nothing bundled for {currentExam} yet — build your own revision sheet with AI, or open the general (JEE Main / NEET UG) material from the notice below.</>}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost"
              onClick={() => triggerAIQuickPrompt(`Generate a 10-point high-yield formula revision sheet with tricks for ${currentExam} ${scopedSubjects.join(', ')}.`)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-cyan-900 font-bold text-xs shadow-lg hover:bg-cyan-50 transition active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-cyan-600" />
              <span>AI Formula Sheet</span>
            </Button>
            <Button variant="ghost"
              onClick={() => setCurrentView('bookmarks')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/30 backdrop-blur-md transition active:scale-95"
            >
              <Bookmark className="w-3.5 h-3.5 text-amber-300" />
              <span>Saved Doubts ({bookmarks.length})</span>
            </Button>
          </div>
        </div>

        <div className="absolute -right-10 -bottom-10 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute left-1/2 -top-10 w-40 h-40 rounded-full bg-cyan-400/20 blur-xl pointer-events-none" />
      </div>

      {seedNote && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-100 text-xs flex items-start gap-2" data-testid="revision-seed-note">
          <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
          <span>{seedNote}</span>
        </div>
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
              `Use the ${currentExam} syllabus and question pattern — not another exam's chapter list.`
          )
        }
      />

      {/* 2. REVISION MODES TABS BAR */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none border-b border-slate-800">
        <Button variant="ghost" onClick={() => openTab('weak')} className={tabCls('weak')} data-testid="revision-tab-weak">
          <Target className="w-4 h-4" />
          Weak Topics · AI Pack
        </Button>
        <Button variant="ghost" onClick={() => openTab('formulas')} className={tabCls('formulas')}>
          <Zap className="w-4 h-4" />
          <span>Formula Sheets ({formulaCount})</span>
        </Button>
        <Button variant="ghost" onClick={() => openTab('mistakes')} className={tabCls('mistakes')}>
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span>Mistake Notebook{wrongCount > 0 ? ` (${wrongCount})` : ''}</span>
        </Button>
        <Button variant="ghost" onClick={() => openTab('quick-quiz')} className={tabCls('quick-quiz')}>
          <Flame className="w-4 h-4 text-rose-400" />
          <span>5-Min Rapid Drill</span>
        </Button>
        <Button variant="ghost" onClick={() => openTab('shortnotes')} className={tabCls('shortnotes')}>
          <FileText className="w-4 h-4" />
          <span>Short Notes ({scopedChapters.length})</span>
        </Button>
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
