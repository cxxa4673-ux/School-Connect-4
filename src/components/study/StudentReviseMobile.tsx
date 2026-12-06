import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, BookOpen, CalendarDays, ChevronRight, Clock, Layers, Sparkles, Target,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { RevisionHub } from './RevisionHub';
import { isDue } from '../../lib/studyKit';
import { formatAppDate } from '../../lib/appDate';
import { requestDeckOpen, requestRevisionOpen, type RevisionTab } from '../../lib/studyHandoff';
import { useWeakTopicPack } from './useWeakTopicPack';
import type { Flashcard } from '../../types';

/**
 * Revise Hub — the supplied phone design (student/mobile/ReviseHub.tsx).
 *
 * The mockup is one card: an "AI Diagnostic Pack" with a 20-minute weak-topic
 * rescue drill. That is exactly the `RevisionHub` Weak Topics tab this page
 * already embeds, so the phone layout is:
 *
 *   - the design's rescue card, bound to the REAL weak-topic pack count and
 *     launching the same `RevisionHub` ('weak') the desktop opens;
 *   - the household revision overview (due / upcoming / mastered decks, the
 *     revision tools, the weak-topic list) re-laid out as tappable cards.
 *
 * Every handler is shared with the desktop screen: `openStudio` (the revision
 * deep-link handoff), `openDeck` (deck → Mind Maps), and `setCurrentView`.
 */

type StateTab = 'Due Today' | 'Upcoming' | 'Completed';

const DAY = 86400000;

function validDate(value: string | null | undefined) {
  const t = value ? Date.parse(value) : NaN;
  return Number.isFinite(t) ? new Date(t) : null;
}

export function StudentReviseMobile() {
  const { currentUser, setCurrentView, setIsProfileModalOpen } = useApp();
  const { flashcards, cardsHydrated } = useStudy();
  const { weak } = useWeakTopicPack();
  const [studio, setStudio] = useState(() => false);
  const [tab, setTab] = useState<StateTab>('Due Today');
  const [weakAll, setWeakAll] = useState(false);

  const now = new Date();
  const groups = useMemo(() => {
    // StudyContext already holds only this learner's cards; the desktop screen
    // groups the same list, so the counts here always match its tabs.
    const cards = flashcards;
    const due = cards.filter((card) => isDue(card));
    const upcoming = cards.filter((card) => !card.mastered && Boolean(validDate(card.dueAt)) && !isDue(card));
    const done = cards.filter((card) => card.mastered);
    const byDeck = (list: Flashcard[]) => {
      const map = new Map<string, { name: string; subject: string; cards: Flashcard[] }>();
      for (const card of list) {
        const key = `${card.subject}|${card.deck || 'Untitled deck'}`;
        const row = map.get(key);
        if (row) row.cards.push(card);
        else map.set(key, { name: card.deck || 'Untitled deck', subject: card.subject || 'General', cards: [card] });
      }
      return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
    };
    return {
      'Due Today': byDeck(due),
      Upcoming: byDeck(upcoming),
      Completed: byDeck(done),
      total: cards.length,
    };
  }, [flashcards]);

  const openStudio = (target?: RevisionTab, knowledgeId?: string) => {
    if (target) requestRevisionOpen({ tab: target, knowledgeId });
    setStudio(true);
  };
  const openDeck = (name: string) => {
    requestDeckOpen(name);
    setCurrentView('mind-maps');
  };

  const weakShown = weakAll ? weak : weak.slice(0, 3);
  const dueCount = groups['Due Today'].length;
  const rescueMinutes = dueCount ? Math.max(10, Math.min(30, dueCount * 3)) : 20;

  if (studio) {
    return (
      <StudentNavigationPortal title="Revision Tools" active="revise">
        <div className="smp-page">
          <Button
            type="button"
            variant="ghost"
            className="smp-btn smp-btn--outline mb-3"
            onClick={() => setStudio(false)}
          >
            <ArrowLeft size={15} aria-hidden="true" /> Revision overview
          </Button>
          <RevisionHub />
        </div>
      </StudentNavigationPortal>
    );
  }

  return (
    <StudentNavigationPortal title="Revise Hub" active="revise">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {/* The mockup's one card: the AI diagnostic rescue drill. */}
          <section className="smp-card smp-card--pad" aria-label="Weak topic rescue">
            <span className="smp-pill smp-pill--violet self-start">AI diagnostic pack</span>
            <h2 className="mt-2 text-sm font-bold text-smp-ink">
              Weak Topics Rescue Session ({rescueMinutes} mins)
            </h2>
            <p className="mt-1 text-xs text-smp-ink3">
              {weak.length
                ? `${weak.length} topic${weak.length === 1 ? '' : 's'} from your own wrong answers · ${dueCount} deck${dueCount === 1 ? '' : 's'} due today.`
                : 'No weak topics recorded yet — complete a test or practice and the pack builds itself.'}
            </p>
            <Button
              type="button"
              variant="primary"
              className="smp-btn smp-btn--primary smp-btn--block mt-3"
              onClick={() => openStudio('weak')}
            >
              <Target size={15} aria-hidden="true" />
              {weak.length ? 'Launch Rescue Drill' : 'Open Weak Topics'}
            </Button>
          </section>

          {/* Revision tools — the desktop toolbar, as thumb-sized cards. */}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="ghost" data-glyph-cell="" className="smp-card smp-card--tight smp-card--tap" onClick={() => openStudio('formulas')}>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                <Sparkles size={15} className="text-smp-brand" aria-hidden="true" /> Formula Sheets
              </span>
              <span className="mt-0.5 block text-xs text-smp-ink3">High-yield, per chapter</span>
            </Button>
            <Button type="button" variant="ghost" data-glyph-cell="" className="smp-card smp-card--tight smp-card--tap" onClick={() => setCurrentView('mind-maps')}>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                <Layers size={15} className="text-smp-brand" aria-hidden="true" /> Flashcards
              </span>
              <span className="mt-0.5 block text-xs text-smp-ink3">Spaced repetition</span>
            </Button>
            <Button type="button" variant="ghost" data-glyph-cell="" className="smp-card smp-card--tight smp-card--tap" onClick={() => openStudio('shortnotes')}>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                <BookOpen size={15} className="text-smp-brand" aria-hidden="true" /> Short Notes
              </span>
              <span className="mt-0.5 block text-xs text-smp-ink3">One-page chapter recap</span>
            </Button>
            <Button type="button" variant="ghost" data-glyph-cell="" className="smp-card smp-card--tight smp-card--tap" onClick={() => openStudio('mistakes')}>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-smp-ink">
                <Clock size={15} className="text-smp-brand" aria-hidden="true" /> Mistakes
              </span>
              <span className="mt-0.5 block text-xs text-smp-ink3">5-min rapid drill</span>
            </Button>
          </div>

          {/* Decks by state. Counts are decks, exactly like the desktop tabs. */}
          <div className="smp-tabs" role="tablist" aria-label="Revision deck states">
            {(['Due Today', 'Upcoming', 'Completed'] as StateTab[]).map((key) => (
              <Button
                key={key}
                type="button"
                role="tab"
                variant="ghost"
                className="smp-tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
              >
                {key === 'Due Today' ? 'Due' : key} ({groups[key].length})
              </Button>
            ))}
          </div>

          <section className="smp-card smp-card--pad" aria-label="Revision decks">
            {!cardsHydrated ? (
              <div className="space-y-2" aria-label="Loading your flashcards">
                <span className="smp-skeleton block h-12" />
                <span className="smp-skeleton block h-12" />
              </div>
            ) : groups[tab].length ? (
              <div>
                {groups[tab].map((deck) => {
                  const mastery = deck.cards.length
                    ? Math.round((deck.cards.filter((card) => card.mastered).length / deck.cards.length) * 100)
                    : 0;
                  const next = deck.cards
                    .map((card) => validDate(card.dueAt))
                    .filter((date): date is Date => Boolean(date))
                    .sort((a, b) => a.getTime() - b.getTime())[0];
                  return (
                    <div key={`${deck.subject}|${deck.name}`} className="smp-row">
                      <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-smp-brand-tint text-sm font-bold text-smp-brand" aria-hidden="true">
                        {deck.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="smp-row__main">
                        <strong>{deck.name}</strong>
                        <small>
                          {deck.subject} · {deck.cards.length} card{deck.cards.length === 1 ? '' : 's'} ·{' '}
                          {tab === 'Completed' ? 'Mastered' : next ? `${next <= now ? 'Due · ' : ''}${formatAppDate(next)}` : 'Unscheduled'}
                        </small>
                      </div>
                      <div className="shrink-0 text-right">
                        <strong className="block text-xs font-bold text-smp-ink">{mastery}%</strong>
                        <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={() => openDeck(deck.name)}>
                          Revise <ChevronRight size={11} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="smp-empty">
                {tab === 'Due Today'
                  ? 'No cards due right now. Open a chapter deck to study.'
                  : tab === 'Upcoming'
                    ? 'No upcoming reviews scheduled yet.'
                    : 'No mastered cards yet.'}
              </p>
            )}
            {tab === 'Due Today' && groups['Due Today'].length > 0 && (
              <Button
                type="button"
                variant="primary"
                className="smp-btn smp-btn--primary smp-btn--block mt-2"
                onClick={() => openStudio('flashcards')}
              >
                Start Revision
              </Button>
            )}
          </section>

          {/* Weak topics — real evidence from the learner's own answers. */}
          <section className="smp-card smp-card--pad" aria-label="Weak topics">
            <div className="smp-card-head">
              <h2>Weak Topics ({weak.length})</h2>
              <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={() => openStudio('weak')}>
                Review
              </Button>
            </div>
            <p className="mt-0.5 text-xs text-smp-ink3">Ranked by wrong answers in your tests and practice.</p>
            <div className="mt-1">
              {weakShown.length ? weakShown.map((topic) => (
                <div key={topic.key} className="smp-row">
                  <div className="smp-row__main">
                    <strong>{topic.chapter}</strong>
                    <small>{topic.subject || 'General'} · {topic.wrongCount} incorrect answer{topic.wrongCount === 1 ? '' : 's'}</small>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="smp-btn smp-btn--soft smp-btn--sm"
                    onClick={() => openStudio(topic.knowledgeId ? 'shortnotes' : 'weak', topic.knowledgeId)}
                  >
                    Start
                  </Button>
                </div>
              )) : (
                <p className="smp-empty">No weak topics recorded yet. Complete a test or practice to see suggestions.</p>
              )}
            </div>
            {weak.length > 3 && (
              <Button
                type="button"
                variant="ghost"
                className="smp-btn smp-btn--ghost smp-btn--block mt-1"
                onClick={() => setWeakAll((value) => !value)}
              >
                {weakAll ? 'Show fewer' : `Show all ${weak.length}`}
              </Button>
            )}
          </section>

          <p className="smp-note flex items-start gap-1.5">
            <CalendarDays size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            Reviewing a card reschedules it with spaced repetition; due dates update after every review.
          </p>
          <Button
            type="button"
            variant="ghost"
            className="smp-btn smp-btn--outline smp-btn--block"
            onClick={() => setIsProfileModalOpen(true)}
          >
            Open profile &amp; preferences
          </Button>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudentReviseMobile;
