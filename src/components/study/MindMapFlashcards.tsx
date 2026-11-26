import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Atom, Bell, BookOpen, Bookmark, BrainCircuit, CalendarDays, ChevronRight, ClipboardList, FileText, FlaskConical, GraduationCap, History, Home, Layers3, Leaf, Library, Menu, MessageCircle, Network, Pi, Plus, RotateCcw, School, Search, ShoppingBag, Sparkles, Waves, X, Zap } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { seesClassroomTests, seesPYQ } from '../../lib/trackRules';
import './MindMapFlashcards.css';

type Subject = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology';
type Topic = { subject: Subject; title: string; nodes: number; reviewed: string; cards: number; due: number; mastery: number; color: string; icon: typeof Atom; soon?: boolean };
const topics: Topic[] = [
  { subject: 'Physics', title: 'Current Electricity', nodes: 24, reviewed: '18 May 2024', cards: 256, due: 32, mastery: 64, color: '#9361ef', icon: Zap, soon: true },
  { subject: 'Physics', title: 'Waves', nodes: 18, reviewed: '16 May 2024', cards: 180, due: 12, mastery: 78, color: '#9361ef', icon: Waves },
  { subject: 'Chemistry', title: 'Chemical Bonding', nodes: 22, reviewed: '17 May 2024', cards: 220, due: 0, mastery: 85, color: '#42c46a', icon: FlaskConical },
  { subject: 'Mathematics', title: 'Integrals', nodes: 16, reviewed: '14 May 2024', cards: 150, due: 8, mastery: 72, color: '#f4ad32', icon: Pi },
  { subject: 'Biology', title: 'Cell Structure', nodes: 20, reviewed: '13 May 2024', cards: 200, due: 25, mastery: 60, color: '#00c9c1', icon: Leaf, soon: true },
];
const nav: { label: string; view: AppView; icon: typeof Home }[] = [
  { label: 'Dashboard', view: 'dashboard', icon: Home }, { label: 'Explore Institutes', view: 'institutes', icon: School },
  { label: 'Chat', view: 'doubt-chat', icon: MessageCircle }, { label: 'Syllabus Tracker', view: 'syllabus', icon: CalendarDays },
  { label: 'Mind Map & Flashcards', view: 'mind-map-flashcards', icon: Network }, { label: 'Revise', view: 'revise', icon: RotateCcw },
  { label: 'Study', view: 'study', icon: BookOpen }, { label: 'PYQs', view: 'pyq', icon: FileText },
  { label: 'Classroom Tests', view: 'test-series', icon: ClipboardList }, { label: 'Library', view: 'ncert', icon: Library },
  { label: 'Book Store', view: 'book-store', icon: ShoppingBag }, { label: 'My Tests History', view: 'history', icon: History },
  { label: 'Bookmark Questions', view: 'bookmarks', icon: Bookmark },
];
const filters: { name: 'All' | Subject; icon?: typeof Atom }[] = [
  { name: 'All' }, { name: 'Physics', icon: Atom }, { name: 'Chemistry', icon: FlaskConical }, { name: 'Mathematics', icon: Pi }, { name: 'Biology', icon: Leaf },
];

function TopicIcon({ topic, small = false }: { topic: Topic; small?: boolean }) {
  const Icon = topic.icon;
  return <div className={`mm-topic-icon ${small ? 'small' : ''}`} style={{ color: topic.color, backgroundColor: `${topic.color}20` }}><Icon size={small ? 26 : 30} strokeWidth={1.7} /></div>;
}
function DueBadge() { return <span className="mm-due-badge">Due soon</span>; }
function SectionHeading({ title, onClick }: { title: string; onClick?: () => void }) {
  return <div className="mm-section-heading"><h2>{title}</h2>{onClick && <button onClick={onClick}>View All <ChevronRight size={17} /></button>}</div>;
}
function Schedule({ tomorrow, open }: { tomorrow?: boolean; open: () => void }) {
  const rows = tomorrow ? [['Waves', '23', '#8657e4'], ['Chemical Bonding', '20', '#43a870']] : [['Current Electricity', '32', '#8657e4'], ['Cell Structure', '25', '#27b9c4'], ['Integrals', '20', '#eba62c']];
  return <article className="mm-schedule-card">
    <h3><CalendarDays size={18} /> {tomorrow ? 'Tomorrow’s Schedule' : 'Today’s Due Cards'}</h3>
    <div className="mm-schedule-content"><div className="mm-count"><strong className={tomorrow ? 'tomorrow' : ''}>{tomorrow ? '43' : '77'}</strong><span>across {tomorrow ? '2' : '3'} decks</span></div>
      <div className={`mm-donut ${tomorrow ? 'tomorrow' : ''}`} aria-hidden="true" />
      <div className="mm-schedule-list">{rows.map(([name, count, color]) => <div className="mm-schedule-row" key={name}><span><i style={{ background: color }} />{name}</span><span>{count}</span></div>)}<button className="mm-outline mm-schedule-action" onClick={open}>{tomorrow ? 'View Schedule' : 'Review Now'} <ArrowRight size={16} /></button></div>
    </div>
  </article>;
}

export function MindMapFlashcards() {
  const { setCurrentView, currentUser } = useApp();
  const [filter, setFilter] = useState<'All' | Subject>('All');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchRef.current?.focus(); } };
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler);
  }, []);
  const visible = topics.filter(topic => (filter === 'All' || topic.subject === filter) && `${topic.subject} ${topic.title}`.toLowerCase().includes(query.trim().toLowerCase()));
  const openWorkspace = () => setCurrentView('mind-maps');
  const reset = () => { setFilter('All'); setQuery(''); };
  return <div className="mm-page">
    {menuOpen && <button aria-label="Close navigation" className="mm-backdrop" onClick={() => setMenuOpen(false)} />}
    <aside className={`mm-sidebar ${menuOpen ? 'open' : ''}`}>
      <div className="mm-brand"><GraduationCap size={36} strokeWidth={1.7} /><span>School-Connect</span><button className="mm-close" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={20} /></button></div>
      <div className="mm-profile"><div className="mm-avatar">{(currentUser?.name || 'Student').slice(0, 1).toUpperCase()}</div><div><strong>{currentUser?.name || 'Student'}</strong><span>{currentUser?.standardClass || 'Student'}</span></div></div>
      <nav aria-label="Student navigation" className="mm-nav">{nav.filter(({ view }) => view === 'pyq' ? seesPYQ(currentUser) : view === 'test-series' ? seesClassroomTests(currentUser) : true).map(({ label, view, icon: Icon }) => <button key={view} className={view === 'mind-map-flashcards' ? 'active' : ''} aria-current={view === 'mind-map-flashcards' ? 'page' : undefined} onClick={() => { setMenuOpen(false); setCurrentView(view); }}><Icon size={21} strokeWidth={1.7} /><span>{label}</span></button>)}</nav>
      <div className="mm-upgrade"><div className="mm-upgrade-title">Upgrade to Pro <Sparkles size={17} /></div><p>Unlock unlimited tests, AI<br /> insights and more.</p><button disabled title="Upgrade is not available yet">Upgrade Now <ArrowRight size={16} /></button></div>
    </aside>
    <main className="mm-workspace">
      <div className="mm-header"><div className="mm-title-group"><button className="mm-menu" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={24} /></button><div className="mm-hero-icon"><BrainCircuit size={35} strokeWidth={1.6} /></div><div><h1>Mind Map &amp; Flashcards</h1><p>Visual learning and spaced repetition</p></div></div>
        <div className="mm-header-actions"><div className="mm-top-actions"><label className="mm-search"><Search size={17} /><input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search mind maps, decks..." aria-label="Search mind maps and decks" /><kbd>⌘ K</kbd></label><Bell className="mm-bell" size={24} aria-label="Notifications" /><div className="mm-avatar mm-header-avatar">{(currentUser?.name || 'Student').slice(0, 1).toUpperCase()}</div></div><button className="mm-create" onClick={openWorkspace}><Plus size={19} /> Create New Mind Map</button></div>
      </div>
      <div className="mm-filter-row">{filters.map(({ name, icon: Icon }) => <button key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => setFilter(name)}>{Icon && <Icon size={17} />}{name}</button>)}</div>
      <p className="mm-demo-note">Example overview · Open the workspace to see your own maps and flashcards.</p>
      <section><SectionHeading title="Mind Maps" onClick={reset} /><div className="mm-card-grid">{visible.map(topic => <article className="mm-map-card" key={topic.title}>{topic.soon && <DueBadge />}<TopicIcon topic={topic} /><h3>{topic.subject} —<br />{topic.title}</h3><span className="mm-nodes" style={{ color: topic.color }}><Network size={14} /> {topic.nodes} Nodes</span><p>Last reviewed: {topic.reviewed}</p><button className="mm-outline" onClick={openWorkspace} aria-label={`Open mind map workspace for ${topic.title}`}>Open Map <ArrowUpRight size={16} /></button></article>)}</div>{visible.length === 0 && <p className="mm-empty">No mind maps match your search. Try another subject or keyword.</p>}</section>
      <section><SectionHeading title="Flashcard Decks" onClick={reset} /><div className="mm-card-grid">{visible.map(topic => <article className="mm-deck-card" key={topic.title}>{topic.soon && <DueBadge />}<div className="mm-deck-identity"><TopicIcon topic={topic} small /><div><h3>{topic.title}</h3><span>{topic.cards} cards</span></div></div><div className="mm-stats"><div><span>Due</span><strong className={topic.due === 0 ? 'zero' : ''}>{topic.due}</strong></div><div><span>Mastery</span><strong style={{ color: topic.color }}>{topic.mastery}%</strong></div></div><div className="mm-progress" role="progressbar" aria-label={`${topic.title} mastery`} aria-valuenow={topic.mastery} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${topic.mastery}%`, background: topic.color }} /></div><button className="mm-outline" onClick={openWorkspace} aria-label={`Open flashcard workspace for ${topic.title}`}>Study Deck <Layers3 size={16} /></button></article>)}</div>{visible.length === 0 && <p className="mm-empty">No decks match your search.</p>}</section>
      <section><SectionHeading title="Spaced Repetition Schedule" /><div className="mm-schedule-grid"><Schedule open={openWorkspace} /><Schedule tomorrow open={openWorkspace} /></div></section>
    </main>
  </div>;
}
