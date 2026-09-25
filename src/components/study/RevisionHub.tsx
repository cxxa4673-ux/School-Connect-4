import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { FlashcardStudio } from './FlashcardStudio';
import { FormulaBrowser } from './FormulaBrowser';
import { RapidDrill } from './RapidDrill';
import { ShortNotesGrid } from './ShortNotesGrid';
import { MistakeNotebook } from './MistakeNotebook';
import { WeakTopicPack } from './WeakTopicPack';
import { useStudy } from '../../context/StudyContext';
import { usePreparation } from '../../context/PreparationContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { examTargetLabel } from '../../lib/examSchedule';
import { buildChapterDeck, latestWrongAnswers } from '../../lib/revisionContent';
import { consumeRevisionOpen, LAST_DECK_KEY, type RevisionTab } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import { RotateCcw, Zap, Bookmark, TriangleAlert as AlertTriangle, Sparkles, Flame, Brain, FileText, Target } from 'lucide-react';
import type { SubjectName } from '../../types';

const SEEDED_FLAG = (uid: string) => `sc_revision_seeded_${uid}`;

export const RevisionHub: React.FC = () => {
  const { currentExam, bookmarks, questions, currentUser, institution, triggerAIQuickPrompt, setCurrentView } = useApp();
  const { flashcards: savedCards, dueCount, cardsHydrated, importLibraryCards } = useStudy();
  const { events } = usePreparation();
  const { items, ready } = useChapterKnowledge();

  const pending = useRef(consumeRevisionOpen());
  const [activeTab, setActiveTab] = useState<RevisionTab>(pending.current?.tab || 'flashcards');
  const [focusKnowledgeId, setFocusKnowledgeId] = useState<string | null>(
    pending.current && pending.current.tab !== 'flashcards' ? pending.current.knowledgeId || null : null
  );
  const [studioKey, setStudioKey] = useState(0);
  const [seedNote, setSeedNote] = useState<string | null>(null);

  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  const scopedChapters = useMemo(
    () => items.filter((k) => scopedSubjects.includes(k.subject)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, scopedSubjects.join('|')]
  );

  const wrongCount = useMemo(() => latestWrongAnswers(events, questions).length, [events, questions]);
  const formulaCount = scopedChapters.reduce((n, k) => n + k.formulas.length, 0);

  /**
   * First visit: fill the student's collection with every chapter deck in their
   * exam scope (formulas, recall notes, traps, strategy) so the screen is never
   * empty. Deterministic ids keep this idempotent; a flag per account keeps it
   * from re-adding decks the student later deleted on purpose.
   */
  useEffect(() => {
    if (!ready || !cardsHydrated || !currentUser.id || scopedChapters.length === 0) return;
    let flagged = false;
    try {
      flagged = localStorage.getItem(SEEDED_FLAG(currentUser.id)) === '1';
    } catch {
      flagged = false;
    }
    const hasLibraryCards = savedCards.some((c) => c.id.startsWith('fc_lib_'));
    if (flagged || hasLibraryCards) {
      if (!flagged) {
        try {
          localStorage.setItem(SEEDED_FLAG(currentUser.id), '1');
        } catch {
          /* ignore */
        }
      }
      return;
    }
    let added = 0;
    scopedChapters.forEach((k) => {
      const deck = buildChapterDeck(k);
      added += importLibraryCards(deck.cards, deck.deck, deck.id).added;
    });
    try {
      localStorage.setItem(SEEDED_FLAG(currentUser.id), '1');
    } catch {
      /* ignore */
    }
    if (added > 0) setSeedNote(`${added} ready-made cards from ${scopedChapters.length} chapter decks were added to your flashcards — formulas, key points, traps and exam strategy for every ${currentExam} chapter.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, cardsHydrated, currentUser.id, scopedChapters.length]);

  // A cross-link asked for a specific chapter deck: add it (idempotent) and open it.
  useEffect(() => {
    const req = pending.current;
    if (!req || req.tab !== 'flashcards' || !req.knowledgeId || !ready || !cardsHydrated) return;
    pending.current = null;
    openDeckRef.current(req.knowledgeId);
  }, [ready, cardsHydrated]);

  useEffect(() => {
    if (!seedNote) return;
    const t = window.setTimeout(() => setSeedNote(null), 9000);
    return () => window.clearTimeout(t);
  }, [seedNote]);

  /** Open (adding it first if needed) the flashcard deck of a chapter. */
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
    setActiveTab('flashcards');
    setStudioKey((n) => n + 1);
  };
  const openTab = (tab: RevisionTab, knowledgeId?: string) => {
    setFocusKnowledgeId(knowledgeId || null);
    setActiveTab(tab);
  };
  /** Open the flashcard studio on a deck by name (the weak-topic pack's AI decks have no chapter id). */
  const openDeckByName = (deck: string) => {
    try {
      sessionStorage.setItem(LAST_DECK_KEY, deck);
    } catch {
      /* ignore */
    }
    setFocusKnowledgeId(null);
    setActiveTab('flashcards');
    setStudioKey((n) => n + 1);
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
              {scopedChapters.length} chapter decks, {formulaCount} formulas, short notes for every chapter and a mistake notebook fed by your own PYQ attempts — all linked to the study guides, mind maps and the {currentExam} question bank.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => triggerAIQuickPrompt(`Generate a 10-point high-yield formula revision sheet with tricks for ${currentExam} ${scopedSubjects.join(', ')}.`)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-cyan-900 font-bold text-xs shadow-lg hover:bg-cyan-50 transition active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-cyan-600" />
              <span>AI Formula Sheet</span>
            </button>
            <button
              onClick={() => setCurrentView('bookmarks')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/30 backdrop-blur-md transition active:scale-95"
            >
              <Bookmark className="w-3.5 h-3.5 text-amber-300" />
              <span>Saved Doubts ({bookmarks.length})</span>
            </button>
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

      {/* 2. REVISION MODES TABS BAR */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none border-b border-slate-800">
        <button onClick={() => openTab('weak')} className={tabCls('weak')} data-testid="revision-tab-weak">
          <Target className="w-4 h-4" />
          Weak Topics · AI Pack
        </button>
        <button onClick={() => openTab('flashcards')} className={tabCls('flashcards')}>
          <Brain className="w-4 h-4" />
          <span>
            Interactive Flashcards ({savedCards.length})
            {dueCount > 0 && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200 border border-amber-500/30">{dueCount} due</span>}
          </span>
        </button>
        <button onClick={() => openTab('formulas')} className={tabCls('formulas')}>
          <Zap className="w-4 h-4" />
          <span>Formula Sheets ({formulaCount})</span>
        </button>
        <button onClick={() => openTab('mistakes')} className={tabCls('mistakes')}>
          <AlertTriangle className="w-4 h-4 text-amber-400" />
          <span>Mistake Notebook{wrongCount > 0 ? ` (${wrongCount})` : ''}</span>
        </button>
        <button onClick={() => openTab('quick-quiz')} className={tabCls('quick-quiz')}>
          <Flame className="w-4 h-4 text-rose-400" />
          <span>5-Min Rapid Drill</span>
        </button>
        <button onClick={() => openTab('shortnotes')} className={tabCls('shortnotes')}>
          <FileText className="w-4 h-4" />
          <span>Short Notes ({scopedChapters.length})</span>
        </button>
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
      {activeTab === 'flashcards' && (
        <FlashcardStudio
          key={studioKey}
          focusKnowledgeId={focusKnowledgeId}
          initialMode={focusKnowledgeId ? 'library' : undefined}
          onOpenTab={(tab, knowledgeId) => openTab(tab, knowledgeId)}
        />
      )}
      {activeTab === 'formulas' && (
        <FormulaBrowser focusKnowledgeId={focusKnowledgeId} onOpenDeck={openDeck} onOpenNotes={(id) => openTab('shortnotes', id)} />
      )}
      {activeTab === 'mistakes' && (
        <MistakeNotebook onOpenDeck={openDeck} onOpenFormulas={(id) => openTab('formulas', id)} onOpenDrill={(id) => openTab('quick-quiz', id)} />
      )}
      {activeTab === 'quick-quiz' && <RapidDrill onOpenDeck={openDeck} focusKnowledgeId={focusKnowledgeId} />}
      {activeTab === 'shortnotes' && (
        <ShortNotesGrid focusKnowledgeId={focusKnowledgeId} onOpenDeck={openDeck} onOpenFormulas={(id) => openTab('formulas', id)} onOpenDrill={(id) => openTab('quick-quiz', id)} />
      )}
    </div>
  );
};

export default RevisionHub;
