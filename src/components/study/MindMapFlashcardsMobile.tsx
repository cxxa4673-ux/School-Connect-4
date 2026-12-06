import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Layers3,
  Network, Search,
} from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import type { Flashcard } from '../../types';

/**
 * Mind Maps & Cards — the supplied phone design
 * (student/mobile/MindMapsHub.tsx).
 *
 * The mockup's single card is "Spaced Repetition Due Today · 18 Cards Due →
 * Start 5-Min Daily Deck Review". That is exactly the desktop schedule
 * section and the cards workspace, so the phone layout is:
 *
 *   1. the due-today card (real `today` count, real deck count) whose button
 *      opens the same `workspace` the desktop's "Review Now" sets;
 *   2. the filter/search row and the mind-map + deck lists, one card per row,
 *      opening the same `MapsWithCards` workspace;
 *   3. tomorrow's schedule, pointing at the same Revise screen.
 */

interface DeckRow {
  name: string;
  cards: Flashcard[];
  subjects: string[];
  due: number;
  mastery: number;
}

interface MapRow {
  id: string;
  title: string;
  subject?: string;
  chapter?: string;
  classLevel?: string;
}

interface MindMapFlashcardsMobileProps {
  maps: MapRow[];
  visibleMaps: MapRow[];
  decks: DeckRow[];
  visibleDecks: DeckRow[];
  today: Flashcard[];
  dueTomorrow: Flashcard[];
  filter: string;
  setFilter: (value: string) => void;
  subjects: string[];
  query: string;
  setQuery: (value: string) => void;
  resetPages: () => void;
  cardsHydrated: boolean;
  openMap: (id: string) => void;
  openDeck: (name: string) => void;
  openCards: () => void;
  goRevise: () => void;
  onSearchFocus?: () => void;
}

export function MindMapFlashcardsMobile({
  maps, visibleMaps, decks, visibleDecks, today, dueTomorrow, filter, setFilter,
  subjects, query, setQuery, resetPages, cardsHydrated, openMap, openDeck,
  openCards, goRevise,
}: MindMapFlashcardsMobileProps) {
  const [showAllMaps, setShowAllMaps] = useState(false);
  const [showAllDecks, setShowAllDecks] = useState(false);

  const todayDecks = useMemo(() => new Set(today.map((card) => card.deck)).size, [today]);
  const tomorrowDecks = useMemo(() => new Set(dueTomorrow.map((card) => card.deck)).size, [dueTomorrow]);
  const mapsShown = showAllMaps ? visibleMaps : visibleMaps.slice(0, 4);
  const decksShown = showAllDecks ? visibleDecks : visibleDecks.slice(0, 4);

  return (
    <StudentNavigationPortal title="Mind Maps & Cards" active="mind-maps">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {/* The mockup's card: spaced repetition due today. */}
          <section className="smp-card smp-card--pad" aria-label="Spaced repetition due today">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-sm font-bold text-smp-ink">Spaced Repetition Due Today</h2>
              <span className="smp-pill smp-pill--violet shrink-0">{today.length} Cards Due</span>
            </div>
            <p className="mt-1 text-xs text-smp-ink3">
              {today.length
                ? `${today.length} card${today.length === 1 ? '' : 's'} across ${todayDecks} deck${todayDecks === 1 ? '' : 's'} are ready for review.`
                : !cardsHydrated
                  ? 'Loading your flashcards…'
                  : 'Nothing is due right now — the schedule refills as you review.'}
            </p>
            <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-2" onClick={openCards}>
              <ArrowRight size={15} aria-hidden="true" /> Start 5-Min Daily Deck Review
            </Button>
          </section>

          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search mind maps and decks"
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
              placeholder="Search mind maps, decks…"
              value={query}
              onChange={(event) => { setQuery(event.target.value); resetPages(); }}
            />
          </label>

          <div className="smp-tabs" aria-label="Filter by subject">
            {['All', ...subjects].map((name) => (
              <Button
                key={name}
                type="button"
                variant="ghost"
                className="smp-tab"
                aria-pressed={filter === name}
                onClick={() => { setFilter(name); resetPages(); }}
              >
                {name === 'Mathematics' ? 'Maths' : name}
              </Button>
            ))}
          </div>

          {/* Mind maps — one card per row; "Open Map" is the desktop action. */}
          <section aria-label="Mind maps">
            <div className="smp-card-head">
              <h2>Mind Maps ({visibleMaps.length})</h2>
              {visibleMaps.length > 4 && (
                <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={() => setShowAllMaps((open) => !open)}>
                  {showAllMaps ? 'Show less' : `View all ${visibleMaps.length}`} <ArrowRight size={12} aria-hidden="true" />
                </Button>
              )}
            </div>
            {mapsShown.length ? mapsShown.map((map) => (
              <Button
                key={map.id}
                type="button"
                variant="ghost"
                data-glyph-cell=""
                className="smp-card smp-card--tight smp-card--tap mt-2 w-full text-left"
                aria-label={`Open map ${map.title}`}
                onClick={() => openMap(map.id)}
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-smp-brand-tint text-smp-brand" aria-hidden="true">
                    <Network size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-smp-ink">{map.title}</p>
                    <p className="mt-0.5 truncate text-xs text-smp-ink3">
                      {map.subject || 'General'}{map.chapter ? ` · ${map.chapter}` : ''}{map.classLevel ? ` · ${map.classLevel}` : ''}
                    </p>
                  </div>
                  <ArrowUpRight size={15} className="shrink-0 text-smp-ink4" aria-hidden="true" />
                </div>
              </Button>
            )) : (
              <p className="smp-card smp-card--pad smp-empty mt-2">
                {maps.length ? 'No mind maps match your search.' : 'No mind maps are available for your class yet.'}
              </p>
            )}
          </section>

          {/* Decks — due + mastery, same numbers the desktop grid prints. */}
          <section aria-label="Flashcard decks">
            <div className="smp-card-head">
              <h2>Flashcard Decks ({visibleDecks.length})</h2>
              {visibleDecks.length > 4 && (
                <Button type="button" variant="ghost" className="text-xs font-bold text-smp-brand" onClick={() => setShowAllDecks((open) => !open)}>
                  {showAllDecks ? 'Show less' : `View all ${visibleDecks.length}`} <ArrowRight size={12} aria-hidden="true" />
                </Button>
              )}
            </div>
            {decksShown.length ? decksShown.map((deck) => (
              <div key={deck.name} className="smp-card smp-card--tight mt-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-smp-violettint text-smp-violet" aria-hidden="true">
                    <Layers3 size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-smp-ink">{deck.name}</p>
                    <p className="mt-0.5 truncate text-xs text-smp-ink3">{deck.cards.length} cards · {deck.subjects.join(', ')}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block text-xs font-bold text-smp-ink">{deck.due} due</span>
                    <span className="block text-xs text-smp-ink3">{deck.mastery}% mastery</span>
                  </div>
                </div>
                <span
                  className="smp-track smp-track--lg mt-2 block"
                  role="progressbar"
                  aria-label={`${deck.name} mastery`}
                  aria-valuenow={deck.mastery}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: `${deck.mastery}%`, background: 'var(--smp-violet)' }} />
                </span>
                <Button type="button" variant="secondary" className="smp-btn smp-btn--soft smp-btn--block smp-btn--sm mt-2" onClick={() => openDeck(deck.name)} aria-label={`Study deck ${deck.name}`}>
                  <Layers3 size={13} aria-hidden="true" /> Study Deck
                </Button>
              </div>
            )) : (
              <p className="smp-card smp-card--pad smp-empty mt-2">
                {!cardsHydrated ? 'Loading your flashcards…' : decks.length ? 'No decks match your search.' : 'No flashcard decks yet. Open Flashcards to add or import a deck.'}
              </p>
            )}
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block mt-2" onClick={openCards}>
              <BookOpen size={14} aria-hidden="true" /> Open Flashcards
            </Button>
          </section>

          {/* Tomorrow — the desktop's schedule card, pointing at Revise. */}
          <section className="smp-card smp-card--pad" aria-label="Tomorrow’s schedule">
            <h2 className="smp-card-head"><span className="inline-flex items-center gap-1.5"><CalendarDays size={14} aria-hidden="true" /> Tomorrow&apos;s Schedule</span></h2>
            <div className="mt-1.5 flex items-center gap-2">
              <strong className="text-2xl font-extrabold leading-none text-smp-ink">{dueTomorrow.length}</strong>
              <span className="text-xs text-smp-ink3">cards across {tomorrowDecks} deck{tomorrowDecks === 1 ? '' : 's'}</span>
            </div>
            <p className="mt-1 text-xs text-smp-ink3">
              {dueTomorrow.length ? 'Open flashcards to review your schedule.' : 'No cards scheduled for tomorrow.'}
            </p>
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block mt-2" onClick={goRevise}>
              <BrainCircuit size={14} aria-hidden="true" /> View Revise schedule <ArrowRight size={13} aria-hidden="true" />
            </Button>
          </section>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default MindMapFlashcardsMobile;
