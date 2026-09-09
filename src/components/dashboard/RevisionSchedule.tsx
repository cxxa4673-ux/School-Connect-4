import React from 'react';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import { isDue } from '../../lib/studyKit';
import type { Flashcard } from '../../types';

export function revisionSchedule(cards: Flashcard[], now = new Date()) {
  return cards.filter((c) => c.dueAt && Number.isFinite(Date.parse(c.dueAt)))
    .sort((a, b) => Date.parse(a.dueAt!) - Date.parse(b.dueAt!))
    .slice(0, 3)
    .map((card) => ({ card, due: isDue(card, now) }));
}

/** Uses the same per-user scheduling state as the revision studio. */
export function RevisionSchedule() {
  const { flashcards } = useStudy();
  const { setCurrentView } = useApp();
  const scheduled = revisionSchedule(flashcards);
  const fresh = flashcards.filter((c) => !c.dueAt).length;
  return (
    <div className="space-y-3 text-xs">
      <p className="text-slate-400">Your flashcard review dates update after each review.</p>
      {scheduled.length ? scheduled.map(({ card, due }) => (
        <div key={card.id} className="p-2.5 rounded-lg bg-slate-800/70 border border-slate-700/80">
          <span className={`text-[11px] font-semibold block ${due ? 'text-amber-400' : 'text-slate-400'}`}>
            {due ? 'Due for review' : 'Next review'} · <time dateTime={card.dueAt!}>{new Date(card.dueAt!).toLocaleDateString()}</time>
          </span>
          <p className="text-slate-200 mt-1 break-words line-clamp-2">{card.front}</p>
        </div>
      )) : <p className="text-slate-300">No reviews scheduled yet. Review a flashcard to start your schedule.</p>}
      {fresh > 0 && <p className="text-slate-400">{fresh} new card{fresh === 1 ? '' : 's'} ready to study.</p>}
      <button onClick={() => setCurrentView('revise')} className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold">Open Revision Studio</button>
    </div>
  );
}
