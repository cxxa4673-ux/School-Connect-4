import { useEffect, useState } from 'react';
import type { ChapterKnowledge } from '../../data/chapterKnowledge';
import { useStudy } from '../../context/StudyContext';
import { buildChapterDeck } from '../../lib/revisionContent';

const seedFlag = (uid: string, exam: string) => `sc_revision_seeded_${uid}_${String(exam || '').replace(/\W+/g, '_').toLowerCase()}`;

/** Preserve the revision studio's per-account, per-exam first-visit import. */
export function useRevisionSeed({covered, ready, cardsHydrated, userId, exam, chapters, importLibraryCards}: {
  covered: boolean; ready: boolean; cardsHydrated: boolean; userId: string; exam: string;
  chapters: ChapterKnowledge[]; importLibraryCards: ReturnType<typeof useStudy>['importLibraryCards'];
}) {
  const [seedNote, setSeedNote] = useState<string | null>(null);
  useEffect(() => {
    if (!covered || !ready || !cardsHydrated || !userId || !chapters.length) return;
    let flagged = false;
    try {
      flagged = localStorage.getItem(seedFlag(userId, exam)) === '1';
      if (!flagged && localStorage.getItem(`sc_revision_seeded_${userId}`) === '1') {
        localStorage.removeItem(`sc_revision_seeded_${userId}`);
        localStorage.setItem(seedFlag(userId, exam), '1');
        flagged = true;
      }
    } catch { /* storage may be unavailable */ }
    if (flagged) return;
    let added = 0;
    chapters.forEach(k => { const deck = buildChapterDeck(k); added += importLibraryCards(deck.cards, deck.deck, deck.id).added; });
    try { localStorage.setItem(seedFlag(userId, exam), '1'); } catch { /* storage may be unavailable */ }
    if (added > 0) setSeedNote(`${added} ready-made cards from ${chapters.length} chapter decks were added to your flashcards — formulas, key points, traps and exam strategy for every ${exam} chapter.`);
  }, [covered, ready, cardsHydrated, userId, exam, chapters.length]);
  useEffect(() => { if (!seedNote) return; const t=window.setTimeout(() => setSeedNote(null), 9000); return () => window.clearTimeout(t); }, [seedNote]);
  return seedNote;
}
