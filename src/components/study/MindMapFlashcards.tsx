import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Layers3, Menu, Network, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { itemsForClass, libraryClassesFor, visibleLibraryItems } from '../../lib/libraryScope';
import { CHAPTER_LINK_REL, CHAPTER_LINK_TARGET, CHAPTER_MINDMAP_GROUPS } from '../../lib/chapterMindMapCatalog';
import { dayKey, isDue } from '../../lib/studyKit';
import { MapsWithCards } from './MapsWithCards';
import { Pagination } from '../common/Pagination';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSectionTitle, MOBILE_TONES, MobileSearch } from '../mobile/MobileLayout';
import type { Flashcard } from '../../types';
import './MindMapFlashcards.css';
import { MobileTopbar } from '../mobile/MobileTopbar';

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
  const [chapterFrame, setChapterFrame] = useState<{ label: string; href: string } | null>(null);
  const openChapter = (event: React.MouseEvent, label: string, href: string) => { event.preventDefault(); setChapterFrame({ label, href }); };
  const isMobileViewport = useIsMobileViewport();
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
  const visibleChapterGroups = CHAPTER_MINDMAP_GROUPS.map(group => ({
    ...group,
    chapters: group.chapters.filter(chapter => (filter === 'All' || group.subject === filter) && match(chapter.label)),
  })).filter(group => group.chapters.length > 0);
  const safeMapPage = Math.min(mapPage, Math.max(1, Math.ceil(visibleMaps.length / 10)));
  const safeDeckPage = Math.min(deckPage, Math.max(1, Math.ceil(visibleDecks.length / 10)));
  useEffect(() => { setMapPage(p => Math.min(p, Math.max(1, Math.ceil(visibleMaps.length / 10)))); }, [visibleMaps.length]);
  useEffect(() => { setDeckPage(p => Math.min(p, Math.max(1, Math.ceil(visibleDecks.length / 10)))); }, [visibleDecks.length]);
  const resetPages = () => { setMapPage(1); setDeckPage(1); };
  const today = flashcards.filter(c => isDue(c));
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const dueTomorrow = flashcards.filter(c => !c.mastered && c.dueAt && !Number.isNaN(Date.parse(c.dueAt)) && dayKey(new Date(c.dueAt)) === dayKey(tomorrow));
  const reset = () => { setFilter('All'); setQuery(''); resetPages(); };

  return (<>
    {isMobileViewport && (chapterFrame ? (
      <MobileShell tone="student">
        <MobileTopbar title={chapterFrame.label} onBack={() => setChapterFrame(null)} />
        <iframe key={chapterFrame.href} src={chapterFrame.href} title={chapterFrame.label} className="mm-chapter-frame mm-chapter-frame-mobile" />
      </MobileShell>
    ) : workspace ? (
      <MobileShell tone="student">
        <MobileTopbar title="Mind Map &amp; Flashcards" onBack={() => setWorkspace(null)} />
        <MapsWithCards key={`${workspace.tab}:${workspace.mapId || workspace.deck || ''}`} initialTab={workspace.tab} initialMapId={workspace.mapId} initialDeck={workspace.deck} embedded />
      </MobileShell>
    ) : (
      <MobileShell tone="student">
        <MobileTopbar title="Mind Map &amp; Flashcards" backHome />
        <MobileSearch aria-label="Search mind maps and decks" placeholder="Search chapters, topics, mind maps..." value={query} onChange={(e) => { setQuery(e.target.value); resetPages(); }} />
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: filter === 'All' }, ...subjects.map((name) => ({ id: name, label: name, active: filter === name }))]} onSelect={(id) => { setFilter(id); resetPages(); }} />
        {visibleChapterGroups.length > 0 && <>
        <MobileSectionTitle tone="student">Chapter Mind Maps by Chapter</MobileSectionTitle>
        {visibleChapterGroups.map((group) => (
          <div key={`${group.classLevel}-${group.subject}`} className="space-y-2">
            <div className="sc-text-10 font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400">{group.classLevel} · {group.subject} ({group.chapters.length})</div>
            {group.chapters.map((chapter) => (
              <MobileCard key={chapter.href} tone="student" className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 truncate text-xs font-bold">{chapter.label}</h3>
                <a href={chapter.href} target={CHAPTER_LINK_TARGET} rel={CHAPTER_LINK_REL} aria-label={`Open chapter mind map ${chapter.label}`} onClick={(event) => openChapter(event, chapter.label, chapter.href)} className="flex shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white">Open <ArrowUpRight size={12} /></a>
              </MobileCard>
            ))}
          </div>
        ))}
        </>}
        <MobileSectionTitle tone="student">Mind Maps by Chapter &amp; Topic</MobileSectionTitle>
        {visibleMaps.length ? visibleMaps.slice((safeMapPage - 1) * 10, safeMapPage * 10).map((m) => (
          <MobileCard key={m.id} tone="student" className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="sc-text-10 font-bold text-sky-600 dark:text-sky-400">{[m.subject || 'General', m.chapter].filter(Boolean).join(' · ')}</div>
              <h3 className="mt-0.5 truncate text-xs font-bold">{m.title}</h3>
              <div className={`mt-0.5 truncate sc-text-11 ${MOBILE_TONES.student.muted}`}>{m.classLevel || 'Class not specified'}</div>
            </div>
            <MobileButton tone="student" variant="soft" className="shrink-0" ariaLabel={`Open map ${m.title}`} onClick={() => setWorkspace({ tab: 'map', mapId: m.id })}>Open Map</MobileButton>
          </MobileCard>
        )) : <MobileCard tone="student"><p className={`text-center sc-text-11 ${MOBILE_TONES.student.muted}`}>{maps.length ? 'No mind maps match your search.' : 'No mind maps have been published for your class yet.'}</p></MobileCard>}
        <Pagination label="Mind maps" page={safeMapPage} total={visibleMaps.length} pageSize={10} onPageChange={setMapPage} />
        <MobileSectionTitle tone="student">Flashcard Decks by Chapter</MobileSectionTitle>
        {visibleDecks.length ? visibleDecks.slice((safeDeckPage - 1) * 10, safeDeckPage * 10).map((d) => (
          <MobileCard key={d.name} tone="student" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><div className="truncate sc-text-10 font-bold text-purple-600 dark:text-purple-400">{d.subjects.join(', ')}</div><h3 className="truncate text-xs font-bold">{d.name}</h3></div>
              <span className="shrink-0 font-mono sc-text-11 text-amber-600 dark:text-amber-400">{d.due} due</span>
            </div>
            <div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-[#172135]" role="progressbar" aria-label={`${d.name} mastery`} aria-valuenow={d.mastery} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-emerald-400" style={{ width: `${d.mastery}%` }} /></div><span className="font-mono sc-text-10">{d.mastery}%</span></div>
            <MobileButton tone="student" variant="ghost" full className={MOBILE_TONES.student.accent} onClick={() => setWorkspace({ tab: 'cards', deck: d.name })}>Study Deck ({d.cards.length} card{d.cards.length === 1 ? '' : 's'})</MobileButton>
          </MobileCard>
        )) : <MobileCard tone="student"><p className={`text-center sc-text-11 ${MOBILE_TONES.student.muted}`}>{decks.length ? 'No flashcard decks match your search.' : 'No flashcards yet. Save cards from AI Tools or Revise.'}</p></MobileCard>}
        <Pagination label="Flashcard decks" page={safeDeckPage} total={visibleDecks.length} pageSize={10} onPageChange={setDeckPage} />
        <MobileCard tone="student" className="flex items-center justify-between gap-2">
          <div><div className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Spaced Repetition Today</div><div className="text-sm font-bold">{today.length} Card{today.length === 1 ? '' : 's'} Due</div><div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{dueTomorrow.length} due tomorrow</div></div>
          <MobileButton tone="student" className="shrink-0" onClick={() => setWorkspace({ tab: 'cards' })}>Review Now</MobileButton>
        </MobileCard>
      </MobileShell>
    ))}
    <DesktopShell className="h-full">
    <div className="mm-page"><main className="mm-workspace">
    {chapterFrame && !isMobileViewport ? <div className="mm-chapter-studio">
      <TemplateButton type="button" className="mm-back" onClick={() => setChapterFrame(null)}><ArrowLeft size={17}/> Chapter Mind Maps</TemplateButton>
      <div className="mm-chapter-frame-head"><h2>{chapterFrame.label}</h2><a href={chapterFrame.href} target={CHAPTER_LINK_TARGET} rel={CHAPTER_LINK_REL}>Open standalone <ArrowUpRight size={14}/></a></div>
      <iframe key={chapterFrame.href} src={chapterFrame.href} title={chapterFrame.label} className="mm-chapter-frame" />
    </div> : workspace ? <div className="mm-studio student-secondary student-secondary--mind-maps">
      <TemplateButton type="button" className="mm-menu" aria-label="Open navigation"><Menu size={24}/></TemplateButton>
      <TemplateButton type="button" className="mm-back" onClick={() => setWorkspace(null)}><ArrowLeft size={17}/> Mind Map &amp; Flashcards</TemplateButton>
      {!isMobileViewport && <MapsWithCards key={`${workspace.tab}:${workspace.mapId || workspace.deck || ''}`} initialTab={workspace.tab} initialMapId={workspace.mapId} initialDeck={workspace.deck} embedded />}
    </div> : <>
      <header className="mm-header"><div className="mm-title-group"><TemplateButton type="button" className="mm-menu" aria-label="Open navigation"><Menu size={24}/></TemplateButton><div className="mm-hero-icon"><BrainCircuit size={35}/></div><div><h1>Mind Map &amp; Flashcards</h1><p>Visual learning and spaced repetition</p></div></div>
        <div className="mm-header-actions"><div className="mm-top-actions"><label className="mm-search"><Search size={17}/><input ref={searchRef} value={query} onChange={e => {setQuery(e.target.value); resetPages();}} placeholder="Search mind maps, decks..." aria-label="Search mind maps and decks"/><kbd>⌘ K</kbd></label></div><TemplateButton type="button" className="mm-create" onClick={() => setWorkspace({tab:'map'})}><Network size={18}/> Browse Mind Maps</TemplateButton></div>
      </header>
      <div className="mm-filter-row">{['All', ...subjects].map(name => <TemplateButton type="button" key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => {setFilter(name); resetPages();}}>{name}</TemplateButton>)}</div>
      {visibleChapterGroups.length > 0 && <section><div className="mm-section-heading"><h2>Chapter Mind Maps</h2><a href="/mindmaps/index.html" target={CHAPTER_LINK_TARGET} rel={CHAPTER_LINK_REL} onClick={(event) => openChapter(event, 'All Chapters — Index', '/mindmaps/index.html')}>Full index <ArrowUpRight size={16}/></a></div>{visibleChapterGroups.map(group => <div className="mm-chapter-group" key={`${group.classLevel}-${group.subject}`}><h3>{group.classLevel} · {group.subject} ({group.chapters.length})</h3><div className="mm-chapter-grid">{group.chapters.map(chapter => <a key={chapter.href} className="mm-chapter-link" href={chapter.href} target={CHAPTER_LINK_TARGET} rel={CHAPTER_LINK_REL} aria-label={`Open chapter mind map ${chapter.label}`} onClick={(event) => openChapter(event, chapter.label, chapter.href)}><span>{chapter.label}</span><ArrowUpRight size={14}/></a>)}</div></div>)}</section>}
      <section><div className="mm-section-heading"><h2>Mind Maps</h2><TemplateButton type="button" onClick={reset}>View All <ArrowRight size={16}/></TemplateButton></div><div className="mm-card-grid">{visibleMaps.slice((safeMapPage-1)*10,safeMapPage*10).map(map => <article className="mm-map-card" key={map.id}><div className="mm-topic-icon"><Network size={30}/></div><h3>{map.title}</h3><span className="mm-nodes">{map.subject || 'General'}{map.chapter ? ` · ${map.chapter}` : ''}</span><p>{map.classLevel || 'Class not specified'}</p><TemplateButton type="button" className="mm-outline" onClick={() => setWorkspace({tab:'map',mapId:map.id})} aria-label={`Open map ${map.title}`}>Open Map <ArrowUpRight size={16}/></TemplateButton></article>)}</div><Pagination label="Mind maps" page={safeMapPage} total={visibleMaps.length} pageSize={10} onPageChange={setMapPage}/>{!visibleMaps.length && <p className="mm-empty">{maps.length ? 'No mind maps match your search.' : 'No mind maps are available for your class yet.'}</p>}</section>
      <section><div className="mm-section-heading"><h2>Flashcard Decks</h2><TemplateButton type="button" onClick={reset}>View All <ArrowRight size={16}/></TemplateButton></div><div className="mm-card-grid">{visibleDecks.slice((safeDeckPage-1)*10,safeDeckPage*10).map(deck => <article className="mm-deck-card" key={deck.name}><div className="mm-deck-identity"><div className="mm-topic-icon small"><Layers3 size={26}/></div><div><h3>{deck.name}</h3><span>{deck.cards.length} cards · {deck.subjects.join(', ')}</span></div></div><div className="mm-stats"><div><span>Due</span><strong>{deck.due}</strong></div><div><span>Mastery</span><strong>{deck.mastery}%</strong></div></div><div className="mm-progress" role="progressbar" aria-label={`${deck.name} mastery`} aria-valuenow={deck.mastery} aria-valuemin={0} aria-valuemax={100}><div style={{width:`${deck.mastery}%`}}/></div><TemplateButton type="button" className="mm-outline" onClick={() => setWorkspace({tab:'cards',deck:deck.name})} aria-label={`Study deck ${deck.name}`}>Study Deck <Layers3 size={16}/></TemplateButton></article>)}</div><Pagination label="Flashcard decks" page={safeDeckPage} total={visibleDecks.length} pageSize={10} onPageChange={setDeckPage}/>{!visibleDecks.length && <p className="mm-empty">{!cardsHydrated ? 'Loading your flashcards…' : decks.length ? 'No decks match your search.' : 'No flashcard decks yet. Open Cards to add or import a deck.'}</p>}<TemplateButton type="button" className="mm-outline mm-open-cards" onClick={() => setWorkspace({tab:'cards'})}><BookOpen size={16}/> Open Flashcards</TemplateButton></section>
      <section><div className="mm-section-heading"><h2>Spaced Repetition Schedule</h2></div><div className="mm-schedule-grid">{[{title:'Today’s Due Cards',cards:today},{title:'Tomorrow’s Schedule',cards:dueTomorrow}].map(({title,cards}) => <article className="mm-schedule-card" key={title}><h3><CalendarDays size={18}/> {title}</h3><div className="mm-schedule-content"><div className="mm-count"><strong>{cards.length}</strong><span>across {new Set(cards.map(c => c.deck)).size} decks</span></div><div className="mm-schedule-list"><p>{cards.length ? 'Open flashcards to review your schedule.' : 'No cards scheduled.'}</p><TemplateButton type="button" className="mm-outline mm-schedule-action" onClick={() => title.startsWith('Today') ? setWorkspace({tab:'cards'}) : setCurrentView('revise')}>{title.startsWith('Today') ? 'Review Now' : 'View Schedule'} <ArrowRight size={16}/></TemplateButton></div></div></article>)}</div></section>
    </>}
  </main></div>
    </DesktopShell>
  </>);
}
