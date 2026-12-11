import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileBadge, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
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
import { RotateCcw, Bookmark, Sparkles } from 'lucide-react';
import type { SubjectName } from '../../types';
import { useRevisionSeed } from './useRevisionSeed';
import './RevisionHub.css';

export const RevisionHub: React.FC = () => {
  const { currentExam, bookmarks, questions, currentUser, institution, triggerAIQuickPrompt, setCurrentView } = useApp();
  const { cardsHydrated, importLibraryCards } = useStudy();
  const { events } = usePreparation();
  const { items, ready } = useChapterKnowledge();

  const [initialRequest] = useState(() => consumeRevisionOpen(false));
  const pending = useRef(initialRequest);
  useEffect(() => { if (initialRequest) consumeRevisionOpen(); }, [initialRequest]);
  const [activeTab, setActiveTab] = useState<RevisionTab>(
    pending.current && pending.current.tab !== 'flashcards' ? pending.current.tab : 'weak'
  );
  const [focusKnowledgeId, setFocusKnowledgeId] = useState<string | null>(
    pending.current && pending.current.tab !== 'flashcards' ? pending.current.knowledgeId || null : null
  );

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
  const [showGeneral, setShowGeneral] = useState(Boolean(pending.current?.showGeneral));
  const isMobileViewport = useIsMobileViewport();
  const previousExam = useRef(currentExam);
  useEffect(() => {
    if (previousExam.current !== currentExam) { setShowGeneral(false); previousExam.current = currentExam; }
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

  const seedNote = useRevisionSeed({ covered: examScope.covered, ready, cardsHydrated, userId: currentUser.id, exam: currentExam, chapters: scopedChapters, importLibraryCards });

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

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Revision Hub</MobileSectionTitle>
        <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Targeted revision powered by your test &amp; practice mistakes · {examTargetLabel(currentExam)}</p>
        <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{examScope.covered ? `${scopedChapters.length} chapter decks and ${formulaCount} formula sheets` : `General material shown · ${scopedChapters.length} chapters`}</p>
        {seedNote && <MobileCard tone="student"><p className="sc-text-11">{seedNote}</p></MobileCard>}
        <MobilePillStrip items={[
          { id: 'weak', label: 'Weak Topics', active: activeTab === 'weak' },
          { id: 'formulas', label: `Formulas (${formulaCount})`, active: activeTab === 'formulas' },
          { id: 'mistakes', label: `Mistakes${wrongCount > 0 ? ` (${wrongCount})` : ''}`, active: activeTab === 'mistakes' },
          { id: 'quick-quiz', label: '5-Min Drill', active: activeTab === 'quick-quiz' },
          { id: 'shortnotes', label: `Notes (${scopedChapters.length})`, active: activeTab === 'shortnotes' },
        ]} onSelect={(id) => setActiveTab(id as RevisionTab)} />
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
            initialSubject={pending.current?.tab === 'formulas' ? pending.current.subject : undefined}
            initialQuery={pending.current?.tab === 'formulas' ? pending.current.query : undefined}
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
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="revision-hub" data-testid="revision-hub">
      <header className="revision-hub-header">
        <div><h1>Revision Hub</h1><p>Targeted revision powered by your test &amp; practice mistakes</p></div>
        <div className="revision-hub-actions"><span className="revision-target"><RotateCcw size={16}/>{examTargetLabel(currentExam)} Target</span><TemplateButton type="button" onClick={() => setCurrentView('bookmarks')}><Bookmark size={16}/> Bookmarks ({bookmarks.length})</TemplateButton><TemplateButton type="button" onClick={() => triggerAIQuickPrompt(`Generate a 10-point high-yield formula revision sheet with tricks for ${currentExam} ${scopedSubjects.join(', ')}.`)}><Sparkles size={16}/> AI Formula Sheet</TemplateButton></div>
      </header>
      <p className="revision-hub-context text-xs sm:text-sm">{examScope.covered ? <>{scopedChapters.length} chapter decks and {formulaCount} formulas available for {currentExam}.</> : showGeneral ? <>{scopedChapters.length} chapter decks and {formulaCount} formulas — general (JEE Main / NEET UG syllabus) material, not {currentExam}-specific.</> : <>Nothing bundled for {currentExam} yet — build your own revision sheet with AI, or open the general (JEE Main / NEET UG) material from the notice below.</>}</p>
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

      <nav className="revision-hub-tabs" aria-label="Revision tools">
        {([
          ['weak', 'Weak Topics'],
          ['formulas', `Formula Sheets (${formulaCount})`],
          ['mistakes', `Mistake Notebook${wrongCount > 0 ? ` (${wrongCount})` : ''}`],
          ['quick-quiz', '5-Min Rapid Drill'],
          ['shortnotes', `Short Notes (${scopedChapters.length})`],
        ] as [RevisionTab, string][]).map(([key, label]) => <TemplateButton key={key} type="button" aria-pressed={activeTab === key} data-testid={key === 'weak' ? 'revision-tab-weak' : undefined} onClick={() => openTab(key)}>{label}</TemplateButton>)}
      </nav>

      {/* 3. TAB CONTENT VIEWS */}
      {activeTab === 'weak' && !isMobileViewport && (
        <WeakTopicPack
          autoBuild={Boolean(pending.current?.autoBuild)}
          onOpenDeck={openDeckByName}
          onOpenFormulas={(id) => openTab('formulas', id)}
          onOpenNotes={(id) => openTab('shortnotes', id)}
          onOpenDrill={(id) => openTab('quick-quiz', id)}
        />
      )}
      {activeTab === 'formulas' && !isMobileViewport && (
        <FormulaBrowser
          focusKnowledgeId={focusKnowledgeId}
          initialSubject={pending.current?.tab === 'formulas' ? pending.current.subject : undefined}
          initialQuery={pending.current?.tab === 'formulas' ? pending.current.query : undefined}
          onOpenDeck={openDeck}
          onOpenNotes={(id) => openTab('shortnotes', id)}
          examScope={examScope}
          showGeneral={showGeneral}
        />
      )}
      {activeTab === 'mistakes' && !isMobileViewport && (
        <MistakeNotebook
          onOpenDeck={openDeck}
          onOpenFormulas={(id) => openTab('formulas', id)}
          onOpenDrill={(id) => openTab('quick-quiz', id)}
          examScope={examScope}
          showGeneral={showGeneral}
        />
      )}
      {activeTab === 'quick-quiz' && !isMobileViewport && <RapidDrill onOpenDeck={openDeck} focusKnowledgeId={focusKnowledgeId} />}
      {activeTab === 'shortnotes' && !isMobileViewport && (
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
    </DesktopShell>
  </>);
};

export default RevisionHub;
