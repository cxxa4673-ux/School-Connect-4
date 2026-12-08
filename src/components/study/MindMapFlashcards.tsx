import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Layers3, Menu, Network, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { itemsForClass, libraryClassesFor, visibleLibraryItems } from '../../lib/libraryScope';
import { dayKey, isDue } from '../../lib/studyKit';
import { MapsWithCards } from './MapsWithCards';
import { Pagination } from '../common/Pagination';
import type { Flashcard } from '../../types';
import { MindMapFlashcardsMobile } from './MindMapFlashcardsMobile';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import './MindMapFlashcards.css';

type Workspace = { tab: 'map' | 'cards'; mapId?: string; deck?: string };

/** The overview and its reader use the same scoped library and study records. */
export function MindMapFlashcards({ startInWorkspace = false }: { startInWorkspace?: boolean }) {
  const { currentUser, marketplaceItems, setCurrentView } = useApp();
  const { flashcards, cardsHydrated } = useStudy();
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [mapPage, setMapPage] = useState(1);
  const [deckPage, setDeckPage] = useState(1);
  const [workspace, setWorkspace] = useState<Workspace | null>(() => startInWorkspace ? {tab:'map'} : null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchRef.current?.focus(); } };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, []);
  const maps = useMemo(() => {
    const permitted = visibleLibraryItems((marketplaceItems || []).filter(item => !item.isBundled && item.contentType === 'Concept Map'), currentUser);
    return libraryClassesFor(currentUser).flatMap(({value}) => itemsForClass(permitted, value));
  }, [marketplaceItems, currentUser]);
  const decks = useMemo(() => {
    const groups = new Map<string, Flashcard[]>();
    for (const card of flashcards) {
      const group = groups.get(card.deck) || [];
      group.push(card);
      groups.set(card.deck, group);
    }
    return [...groups].map(([name, cards]) => ({ name, cards, subjects: [...new Set(cards.map(c => c.subject))], due: cards.filter(c => isDue(c)).length, mastery: Math.round(cards.filter(c => c.mastered).length / cards.length * 100) }));
  }, [flashcards]);
  const subjects = [...new Set([...maps.map(m => m.subject || 'General'), ...decks.flatMap(d => d.subjects)])].sort();
  const match = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const visibleMaps = maps.filter(m => (filter === 'All' || (m.subject || 'General') === filter) && match(`${m.title} ${m.chapter || ''} ${m.subject || ''}`));
  const visibleDecks = decks.filter(d => (filter === 'All' || d.subjects.includes(filter as Flashcard['subject'])) && match(`${d.name} ${d.subjects.join(' ')}`));
  const safeMapPage = Math.min(mapPage, Math.max(1, Math.ceil(visibleMaps.length / 10)));
  const safeDeckPage = Math.min(deckPage, Math.max(1, Math.ceil(visibleDecks.length / 10)));
  useEffect(() => { setMapPage(p => Math.min(p, Math.max(1, Math.ceil(visibleMaps.length / 10)))); }, [visibleMaps.length]);
  useEffect(() => { setDeckPage(p => Math.min(p, Math.max(1, Math.ceil(visibleDecks.length / 10)))); }, [visibleDecks.length]);
  const resetPages = () => { setMapPage(1); setDeckPage(1); };
  const today = flashcards.filter(c => isDue(c));
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const dueTomorrow = flashcards.filter(c => !c.mastered && c.dueAt && !Number.isNaN(Date.parse(c.dueAt)) && dayKey(new Date(c.dueAt)) === dayKey(tomorrow));
  const reset = () => { setFilter('All'); setQuery(''); resetPages(); };
  const mobilePortal = useIsMobilePortal();

  /**
   * `workspace` (the deck editor / deck library start tab) is a DESKTOP entry
   * point — the mind-maps route passes it. It must not veto the supplied phone
   * design, which is one screen with its own tabs; gating on `!workspace` is why
   * the Mind Map tab showed the desktop workspace on a phone.
   */
  if (mobilePortal) {
    return (
      <MindMapFlashcardsMobile
        maps={maps}
        visibleMaps={visibleMaps}
        decks={decks}
        visibleDecks={visibleDecks}
        today={today}
        dueTomorrow={dueTomorrow}
        filter={filter}
        setFilter={setFilter}
        subjects={subjects}
        query={query}
        setQuery={setQuery}
        resetPages={resetPages}
        cardsHydrated={cardsHydrated}
        openMap={(id) => setWorkspace({ tab: 'map', mapId: id })}
        openDeck={(name) => setWorkspace({ tab: 'cards', deck: name })}
        openCards={() => setWorkspace({ tab: 'cards' })}
        goRevise={() => setCurrentView('revise')}
      />
    );
  }
  return <div className="mm-page"><main className="mm-workspace">
    {workspace ? <div className="mm-studio student-secondary student-secondary--mind-maps">
      <TemplateButton type="button" className="mm-menu" aria-label="Open navigation"><Menu size={24}/></TemplateButton>
      <TemplateButton type="button" className="mm-back" onClick={() => setWorkspace(null)}><ArrowLeft size={17}/> Mind Map &amp; Flashcards</TemplateButton>
      <MapsWithCards key={`${workspace.tab}:${workspace.mapId || workspace.deck || ''}`} initialTab={workspace.tab} initialMapId={workspace.mapId} initialDeck={workspace.deck} embedded/>
    </div> : <>
      <header className="mm-header"><div className="mm-title-group"><TemplateButton type="button" className="mm-menu" aria-label="Open navigation"><Menu size={24}/></TemplateButton><div className="mm-hero-icon"><BrainCircuit size={35}/></div><div><h1>Mind Map &amp; Flashcards</h1><p>Visual learning and spaced repetition</p></div></div>
        <div className="mm-header-actions"><div className="mm-top-actions"><label className="mm-search"><Search size={17}/><input ref={searchRef} value={query} onChange={e => {setQuery(e.target.value); resetPages();}} placeholder="Search mind maps, decks..." aria-label="Search mind maps and decks"/><kbd>⌘ K</kbd></label></div><TemplateButton type="button" className="mm-create" onClick={() => setWorkspace({tab:'map'})}><Network size={18}/> Browse Mind Maps</TemplateButton></div>
      </header>
      <div className="mm-filter-row">{['All', ...subjects].map(name => <TemplateButton type="button" key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => {setFilter(name); resetPages();}}>{name}</TemplateButton>)}</div>
      <section><div className="mm-section-heading"><h2>Mind Maps</h2><TemplateButton type="button" onClick={reset}>View All <ArrowRight size={16}/></TemplateButton></div><div className="mm-card-grid">{visibleMaps.slice((safeMapPage-1)*10,safeMapPage*10).map(map => <article className="mm-map-card" key={map.id}><div className="mm-topic-icon"><Network size={30}/></div><h3>{map.title}</h3><span className="mm-nodes">{map.subject || 'General'}{map.chapter ? ` · ${map.chapter}` : ''}</span><p>{map.classLevel || 'Class not specified'}</p><TemplateButton type="button" className="mm-outline" onClick={() => setWorkspace({tab:'map',mapId:map.id})} aria-label={`Open map ${map.title}`}>Open Map <ArrowUpRight size={16}/></TemplateButton></article>)}</div><Pagination label="Mind maps" page={safeMapPage} total={visibleMaps.length} pageSize={10} onPageChange={setMapPage}/>{!visibleMaps.length && <p className="mm-empty">{maps.length ? 'No mind maps match your search.' : 'No mind maps are available for your class yet.'}</p>}</section>
      <section><div className="mm-section-heading"><h2>Flashcard Decks</h2><TemplateButton type="button" onClick={reset}>View All <ArrowRight size={16}/></TemplateButton></div><div className="mm-card-grid">{visibleDecks.slice((safeDeckPage-1)*10,safeDeckPage*10).map(deck => <article className="mm-deck-card" key={deck.name}><div className="mm-deck-identity"><div className="mm-topic-icon small"><Layers3 size={26}/></div><div><h3>{deck.name}</h3><span>{deck.cards.length} cards · {deck.subjects.join(', ')}</span></div></div><div className="mm-stats"><div><span>Due</span><strong>{deck.due}</strong></div><div><span>Mastery</span><strong>{deck.mastery}%</strong></div></div><div className="mm-progress" role="progressbar" aria-label={`${deck.name} mastery`} aria-valuenow={deck.mastery} aria-valuemin={0} aria-valuemax={100}><div style={{width:`${deck.mastery}%`}}/></div><TemplateButton type="button" className="mm-outline" onClick={() => setWorkspace({tab:'cards',deck:deck.name})} aria-label={`Study deck ${deck.name}`}>Study Deck <Layers3 size={16}/></TemplateButton></article>)}</div><Pagination label="Flashcard decks" page={safeDeckPage} total={visibleDecks.length} pageSize={10} onPageChange={setDeckPage}/>{!visibleDecks.length && <p className="mm-empty">{!cardsHydrated ? 'Loading your flashcards…' : decks.length ? 'No decks match your search.' : 'No flashcard decks yet. Open Cards to add or import a deck.'}</p>}<TemplateButton type="button" className="mm-outline mm-open-cards" onClick={() => setWorkspace({tab:'cards'})}><BookOpen size={16}/> Open Flashcards</TemplateButton></section>
      <section><div className="mm-section-heading"><h2>Spaced Repetition Schedule</h2></div><div className="mm-schedule-grid">{[{title:'Today’s Due Cards',cards:today},{title:'Tomorrow’s Schedule',cards:dueTomorrow}].map(({title,cards}) => <article className="mm-schedule-card" key={title}><h3><CalendarDays size={18}/> {title}</h3><div className="mm-schedule-content"><div className="mm-count"><strong>{cards.length}</strong><span>across {new Set(cards.map(c => c.deck)).size} decks</span></div><div className="mm-schedule-list"><p>{cards.length ? 'Open flashcards to review your schedule.' : 'No cards scheduled.'}</p><TemplateButton type="button" className="mm-outline mm-schedule-action" onClick={() => title.startsWith('Today') ? setWorkspace({tab:'cards'}) : setCurrentView('revise')}>{title.startsWith('Today') ? 'Review Now' : 'View Schedule'} <ArrowRight size={16}/></TemplateButton></div></div></article>)}</div></section>
    </>}
  </main></div>;
}
