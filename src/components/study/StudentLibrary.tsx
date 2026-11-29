import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, Bell, BookOpen, Bookmark, ChevronDown, Crown, Download, Menu, MessageCircle, Moon, Search, Sparkles, Sun, Target, Users } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { NCERT_BOOKS } from '../../data/ncertBooks';
import { ncertClassesFor, ncertSubjectsForClass } from '../../lib/ncertScope';
import { consumeNcertFocus } from '../../lib/ncertFocus';
import { hasPendingLibraryOpen } from '../../lib/libraryFocus';
import { isSchoolOnly } from '../../lib/trackRules';
import { avatarSrc } from '../../lib/avatar';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { PrepSyncNotice } from '../preparation/PrepUI';
import { NCERTHub } from './NCERTHub';
import { Library } from './Library';
import { NotificationSettings } from '../settings/NotificationSettings';
import { PlanEntitlementBanner } from '../dashboard/PlanEntitlementBanner';
import type { SubjectName } from '../../types';
import './StudentLibrary.css';
import './NcertReaderDialog.css';

type Reading = { book: string; chapter?: number };
type Mode = 'catalog' | 'school' | 'notifications' | 'plans';
const color: Record<string,string> = {Physics:'#2973c2',Chemistry:'#9561a5',Mathematics:'#c07d3d',Biology:'#469878',Science:'#3b9aab'};

export function StudentLibrary() {
  const { currentUser, currentExam, setCurrentView, setIsProfileModalOpen } = useApp();
  const { rows, put } = usePreparation();
  const theme = useOptionalTheme();
  const ncertUser = currentUser.role === 'student' && !isSchoolOnly(currentUser) && (currentUser.targetExam || currentUser.enrolledExams?.length) ? {...currentUser,targetExam:currentExam} : currentUser;
  const classes = ncertClassesFor(ncertUser);
  // Peek first: StrictMode can run an initializer twice. Consume only after mount.
  const [focus] = useState(() => consumeNcertFocus(false));
  useEffect(() => { if (focus) consumeNcertFocus(); }, [focus]);
  const [mode, setMode] = useState<Mode>(() => hasPendingLibraryOpen() ? 'school' : 'catalog');
  const ownClass = Number(String(currentUser.standardClass || '').match(/\d+/)?.[0]);
  const [classLevel, setClassLevel] = useState(() => focus?.classLevel && classes.includes(focus.classLevel) ? focus.classLevel : classes.includes(ownClass) ? ownClass : classes[0] || 12);
  const [subject, setSubject] = useState(() => focus?.subject || 'All');
  const [query, setQuery] = useState(() => focus?.query || '');
  const [sort, setSort] = useState('name');
  const [showAll, setShowAll] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const closeReaderRef = useRef<HTMLButtonElement>(null);
  useEscapeClose(Boolean(reading), () => setReading(null));
  useEffect(() => {
    if (!reading) return;
    const previous = document.activeElement as HTMLElement | null;
    closeReaderRef.current?.focus();
    return () => previous?.focus();
  }, [Boolean(reading)]);
  const classKey=classes.join('|');
  useEffect(() => { if (!classes.includes(classLevel)) { setClassLevel(classes[0] || 12); setSubject('All'); } }, [classKey]);
  const subjects = ncertSubjectsForClass(classLevel, ncertUser);
  const subjectsKey = subjects.join('|');
  useEffect(() => { if (subject !== 'All' && !subjects.includes(subject as SubjectName)) setSubject('All'); }, [classLevel, currentExam, currentUser.standardClass, subject]);
  const filtered = useMemo(() => {
    const q=query.trim().toLowerCase();
    return NCERT_BOOKS.filter(b => b.classLevel===classLevel && subjects.includes(b.subject as SubjectName) && (subject==='All'||b.subject===subject) && (!q||[b.name,b.subject,...b.chapterTitles].join(' ').toLowerCase().includes(q)) && (!onlyBookmarks||rows.some(r=>r.kind==='note' && r.data.scope==='ncert-bookmark' && r.data.book===b.id && r.data.bookmarked===true)))
      .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):b.name.localeCompare(a.name));
  }, [classLevel, subjectsKey, subject, query, sort, onlyBookmarks, rows]);
  const recent = useMemo(() => {
    const reads=rows.filter(r=>r.kind==='reading' && typeof r.data.book==='string' && Number.isInteger(Number(r.data.chapter))).sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt));
    const seen=new Set<string>();
    return reads.flatMap(r=>{const book=NCERT_BOOKS.find(b=>b.id===r.data.book);const chapter=Number(r.data.chapter);if(!book||seen.has(book.id)||chapter<1||chapter>book.chapters||!classes.includes(book.classLevel)||!ncertSubjectsForClass(book.classLevel,ncertUser).includes(book.subject as SubjectName))return [];seen.add(book.id);const completed=new Set(reads.filter(x=>x.data.book===book.id && x.data.completed===true && Number(x.data.chapter)>=1 && Number(x.data.chapter)<=book.chapters).map(x=>Number(x.data.chapter))).size;return [{book,chapter,completed}];});
  },[rows,classKey,ncertUser.targetExam,currentUser.standardClass]);
  const open = (entry: Reading) => setReading(entry);
  const photo=avatarSrc(currentUser.avatar);
  const extra: { label:string; view:AppView; icon:typeof Target }[] = [{label:'Daily Goals & Targets',view:'daily-goals',icon:Target},{label:'Analytics & Readiness',view:'analytics',icon:BarChart3},{label:'AI Tools',view:'ai-tools',icon:Sparkles},{label:'Friends',view:'friends',icon:Users},{label:'Study Groups',view:'study-groups',icon:Users},{label:'Discussion Forum',view:'forum',icon:MessageCircle}];
  return <div className={`th-page sl-page ${theme?.theme==='light'?'sl-light':''}`}>
    {menuOpen&&<button className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    <StudentHistorySidebar active="ncert" menuOpen={menuOpen} close={()=>setMenuOpen(false)} extraNavigation={<>{extra.map(({label,view,icon:Icon})=><button key={view} onClick={()=>{setMenuOpen(false);setCurrentView(view)}}><Icon size={18}/>{label}</button>)}</>} footer={<div className="sl-sidebar-footer"><div className="sl-premium"><h2><Crown size={16}/> Unlock Premium</h2><p>Access premium study materials and features.</p><button onClick={()=>{setMode('plans');setMenuOpen(false)}}>Go Premium <ChevronDown size={14}/></button></div><button className="sl-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><span>{photo?<img src={photo} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><small>{[currentUser.standardClass,currentUser.targetExam].filter(Boolean).join(' • ') || 'Student'}</small></span><ChevronDown size={15}/></button></div>}/>
    <main className="sl-workspace"><button className="sl-menu" aria-label="Open navigation" onClick={()=>setMenuOpen(true)}><Menu size={22}/></button><div className="sl-content">
    <header className="sl-top"><label><Search size={19}/><input aria-label="Search library" placeholder="Search books, subjects or chapters..." value={query} onChange={e=>{setQuery(e.target.value);setMode('catalog')}}/></label><button aria-label="View plans" title="View plans" onClick={()=>setMode('plans')}><Crown size={20}/></button><button aria-label="Notification settings" onClick={()=>setMode('notifications')}><Bell size={20}/></button>{theme&&<button aria-label={`Switch to ${theme.theme==='dark'?'light':'dark'} theme`} onClick={theme.toggleTheme}>{theme.theme==='dark'?<Sun size={20}/>:<Moon size={20}/>}</button>}</header>
    {mode!=='catalog' ? <div className="sl-detail student-nested"><button className="sl-back" onClick={()=>{setMode('catalog');setReading(null)}}><ArrowLeft size={16}/> Back to Library</button>{mode==='school'&&<Library initialSection="school" onShowNcert={()=>setMode('catalog')}/>}{mode==='notifications'&&<NotificationSettings/>}{mode==='plans'&&<PlanEntitlementBanner/>}</div> : <>
    <div className="sl-title"><div><h1>Library</h1><p>NCERT books and school study materials</p></div><button onClick={()=>setMode('school')}>School Library <ArrowRight size={15}/></button></div>
    <div className="sl-classes" aria-label="Class filter">{[6,7,8,9,10,11,12].map(n=><button key={n} className={classLevel===n?'active':''} aria-pressed={classLevel===n} disabled={!classes.includes(n)} title={!classes.includes(n)?'Outside your current class or exam scope':undefined} onClick={()=>{setClassLevel(n);setSubject('All');setShowAll(false)}}>Class {n}</button>)}</div>
    <div className="sl-subjects"><span>Subject</span><div>{['All',...subjects].map(s=><button key={s} className={subject===s?'active':''} aria-pressed={subject===s} onClick={()=>{setSubject(s);setShowAll(false)}}>{s}</button>)}</div><label>Sort <select aria-label="Sort books" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Name A–Z</option><option value="reverse">Name Z–A</option></select></label></div>
    <div className="sl-catalog-head"><p>{filtered.length} {filtered.length===1?'book':'books'} available</p><button aria-pressed={onlyBookmarks} onClick={()=>{setOnlyBookmarks(!onlyBookmarks);setShowAll(false)}}><Bookmark size={15}/> {onlyBookmarks?'Show all books':'My bookmarks'}</button></div>
    {filtered.length ? <><section className="sl-books" aria-label="NCERT books">{(showAll?filtered:filtered.slice(0,6)).map(b=>{const bookmarked=rows.some(r=>r.kind==='note'&&r.data.scope==='ncert-bookmark'&&r.data.book===b.id&&r.data.bookmarked===true);return <article className="sl-book" key={b.id}><button className="sl-bookmark" aria-label={`${bookmarked?'Remove bookmark':'Add to bookmarks'}: ${b.name}`} aria-pressed={bookmarked} onClick={()=>put('note',`ncert-bookmark:${b.id}`,{scope:'ncert-bookmark',book:b.id,bookmarked:!bookmarked})}>{bookmarked?'Bookmarked':'Add to Bookmarks'} <Bookmark size={15} fill={bookmarked?'currentColor':'none'}/></button><div className="sl-cover" style={{'--cover-color':color[b.subject]||'#3568a0'} as React.CSSProperties}><span>NCERT</span><BookOpen size={29}/><strong>{b.name}</strong><small>Class {b.classLevel}</small></div><h2>{b.name}</h2><div className="sl-book-meta"><span>{b.subject}</span><small>Class {b.classLevel}</small></div><p>{b.chapters} chapters · PDF</p><button className="sl-read" onClick={()=>open({book:b.id})}><BookOpen size={15}/> Read chapters</button></article>})}</section>{filtered.length>6&&<button className="sl-show" onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View all books'} <ArrowRight size={14}/></button>}</>:<div className="sl-empty">No books found for this selection. {classLevel<10&&<>Some classes are not yet available in the in-app NCERT catalog. <a href="https://ncert.nic.in/textbook.php" target="_blank" rel="noreferrer">Official NCERT catalog ↗</a></>} <button onClick={()=>setMode('school')}>Explore School Library</button></div>}
    <div className="sl-bottom"><section className="sl-section"><div className="sl-section-head"><h2><Download size={18}/> My Downloads</h2></div><div className="sl-empty-row">Downloads are not tracked here. Open a book to read its available chapters.</div></section><section className="sl-section"><div className="sl-section-head"><h2><BookOpen size={18}/> Recent Reads</h2>{recent.length>4&&<button onClick={()=>setShowRecent(!showRecent)}>{showRecent?'Show less':'View all'}</button>}</div>{recent.length?<div className="sl-recent">{(showRecent?recent:recent.slice(0,4)).map(({book,chapter,completed})=><button key={book.id} aria-label={`Resume ${book.name}, chapter ${chapter}, ${completed} of ${book.chapters} chapters completed`} onClick={()=>open({book:book.id,chapter})}><span className="sl-recent-icon" style={{background:color[book.subject]||'#3568a0'}}><BookOpen size={18}/></span><span><strong>{book.name}</strong><small>{completed}/{book.chapters} chapters completed</small></span><ArrowRight size={16}/></button>)}</div>:<div className="sl-empty-row">No recent reads yet. Open a chapter to start reading.</div>}</section></div>
    <div className="sl-sync"><PrepSyncNotice/></div>
    </>}
    </div></main>
    {reading && <div className="ncert-dialog-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setReading(null); }}><div className="ncert-dialog" role="dialog" aria-modal="true" aria-labelledby="ncert-dialog-title" onKeyDown={e => { if (e.key !== 'Tab') return; const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')); if (!nodes.length) return; const first = nodes[0], last = nodes[nodes.length-1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }}><header className="ncert-dialog-header"><div><span>NCERT LIBRARY</span><h2 id="ncert-dialog-title">{NCERT_BOOKS.find(b => b.id === reading.book)?.name || 'Read chapters'}</h2><p>Select a chapter and read without leaving the library.</p></div><button ref={closeReaderRef} type="button" aria-label="Close reader" onClick={() => setReading(null)}>×</button></header><NCERTHub key={`${reading.book}:${reading.chapter||0}`} initialReading={reading} compactReader/></div></div>}
    </div>;
}
