import { TemplateButton } from '../ui/TemplateButton';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, BarChart3, Bell, BookOpen, Bookmark, ChevronDown, CircleCheck as CheckCircle2, Crown, Download, FileText, Menu, MessageCircle, Moon, Search, Sparkles, Sun, Target, Upload, Users, X } from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { canUserAccessView } from '../../lib/viewRoute';
import { usePreparation } from '../../context/PreparationContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { NCERT_BOOKS } from '../../data/ncertBooks';
import { ncertClassesFor, ncertSubjectsForClass } from '../../lib/ncertScope';
import { consumeNcertFocus } from '../../lib/ncertFocus';
import { hasPendingLibraryOpen, consumeReferenceBooks } from '../../lib/libraryFocus';
import { contentUrlFor } from '../../services/storeService';
import { useOwnedReferenceBooks } from './useOwnedReferenceBooks';
import { userFacingMessage } from '../../lib/userFacingError';
import type { ResourceItem } from '../../types';
import { isSchoolOnly } from '../../lib/trackRules';
import { avatarSrc } from '../../lib/avatar';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { StudentHistorySidebar } from '../history/StudentTestHistory';
import { PrepSyncNotice } from '../preparation/PrepUI';
import { NCERTHub } from './NCERTHub';
import { Library } from './Library';
import { Library as LibraryDesk } from './LibraryDesk';
import { NotificationSettings } from '../settings/NotificationSettings';
import { PlanEntitlementBanner } from '../dashboard/PlanEntitlementBanner';
import type { SubjectName } from '../../types';
import { MOBILE_NAV_SELECT_EVENT } from '../layout/MobileBottomNavigation';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileInput, MobileRowCard, MOBILE_TONES, MobileIconButton, MobileSearch, MobileSelect } from '../mobile/MobileLayout';
import './StudentLibrary.css';
import './NcertReaderDialog.css';
import './SharedLibrary.css';
import { MobileTopbar } from '../mobile/MobileTopbar';
import { StorageAllowance, StorageAllowanceMeter } from './StorageAllowance';
import { visibleLibraryItems } from '../../lib/libraryScope';
import { LibraryManage } from './LibraryManage';

type Reading = { book: string; chapter?: number };
type Mode = 'catalog' | 'reference' | 'school' | 'uploads' | 'notifications' | 'plans';
const color: Record<string,string> = {Physics:'#2973c2',Chemistry:'#9561a5',Mathematics:'#c07d3d',Biology:'#469878',Science:'#3b9aab'};

const stickyHeaderCanvas: Record<ReturnType<typeof roleToMobileTone>, string> = {
  student: 'bg-white/95 dark:bg-[#020617]/95',
  teacher: 'bg-[#f3ede1]/95 dark:bg-[#111714]/95',
  parent: 'bg-[#faf6f0]/95 dark:bg-[#101921]/95',
  institution: 'bg-[#f2f5f6]/95 dark:bg-[#0c1316]/95',
  admin: 'bg-[#f8fafc]/95 dark:bg-[#020617]/95',
};

const COVERS: Record<string,string> = {Physics:'from-sky-600 to-indigo-800',Chemistry:'from-violet-600 to-fuchsia-800',Mathematics:'from-emerald-600 to-teal-800',Biology:'from-amber-600 to-orange-800'};
const STORE_GRADS = ['from-sky-600 to-indigo-800','from-violet-600 to-fuchsia-800','from-emerald-600 to-teal-800','from-amber-600 to-orange-800','from-rose-600 to-red-800','from-cyan-600 to-blue-800'];
export function StudentLibrary({ embedded = false }: { embedded?: boolean }) {
  const { currentUser, currentExam, marketplaceItems, setCurrentView, setIsProfileModalOpen, removeMarketplaceItem } = useApp();
  const { rows, put } = usePreparation();
  const theme = useOptionalTheme();
  const ncertUser = currentUser.role === 'student' && !isSchoolOnly(currentUser) && (currentUser.targetExam || currentUser.enrolledExams?.length) ? {...currentUser,targetExam:currentExam} : currentUser;
  const classes = ncertClassesFor(ncertUser);
  // Peek first: StrictMode can run an initializer twice. Consume only after mount.
  const [focus] = useState(() => consumeNcertFocus(false));
  useEffect(() => { if (focus) consumeNcertFocus(); }, [focus]);
  const [referenceFocus] = useState(() => consumeReferenceBooks(false));
  useEffect(() => { if (referenceFocus) consumeReferenceBooks(); }, [referenceFocus]);
  const [mode, setMode] = useState<Mode>(() => referenceFocus ? 'reference' : hasPendingLibraryOpen() ? 'school' : 'catalog');
  const [referenceSubject, setReferenceSubject] = useState(referenceFocus?.subject || 'All');
  const [referenceClass, setReferenceClass] = useState('All');
  const [referenceChapter, setReferenceChapter] = useState(referenceFocus?.chapter || '');
  const [fileNotice, setFileNotice] = useState('');
  const ownClass = Number(String(currentUser.standardClass || '').match(/\d+/)?.[0]);
  const [classLevel, setClassLevel] = useState(() => focus?.classLevel && classes.includes(focus.classLevel) ? focus.classLevel : classes.includes(ownClass) ? ownClass : classes[0] || 12);
  const [subject, setSubject] = useState(() => focus?.subject || 'All');
  const [query, setQuery] = useState(() => referenceFocus?.query || focus?.query || '');
  const [sort, setSort] = useState('name');
  const [showAll, setShowAll] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [onlyBookmarks, setOnlyBookmarks] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showManageForm, setShowManageForm] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  const isInstitution = currentUser?.role === 'institution_admin';
  const [reading, setReading] = useState<Reading | null>(null);
  const closeReaderRef = useRef<HTMLButtonElement>(null);
  useEscapeClose(Boolean(reading), () => setReading(null));
  useEffect(() => {
    const onMobileNav = (event: Event) => {
      const d = (event as CustomEvent<{ view?: string | null; kind?: string }>).detail;
      setMenuOpen(false);
      setReading(null);
      if (d?.kind === 'tab' && d.view === 'ncert') {
        setMode('catalog');
      }
    };
    window.addEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
    return () => window.removeEventListener(MOBILE_NAV_SELECT_EVENT, onMobileNav);
  }, []);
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
    return reads.flatMap(r=>{const book=NCERT_BOOKS.find(b=>b.id===r.data.book);const chapter=Number(r.data.chapter);if(!book||seen.has(book.id)||chapter<1||chapter>book.chapters||!classes.includes(book.classLevel)||!ncertSubjectsForClass(book.classLevel,ncertUser).includes(book.subject as SubjectName))return [];seen.add(book.id);const completed=new Set(reads.filter(x=>x.data.book===book.id && x.data.completed===true && Number(x.data.chapter)>=1 && Number(x.data.chapter)<=book.chapters).map(x=>Number(x.data.chapter))).size;const page=Number.isInteger(Number(r.data.page))&&Number(r.data.page)>=1?Number(r.data.page):undefined;const totalPages=Number.isInteger(Number(r.data.totalPages))&&Number(r.data.totalPages)>=1?Number(r.data.totalPages):undefined;return [{book,chapter,completed,page,totalPages}];});
  },[rows,classKey,ncertUser.targetExam,currentUser.standardClass]);
  const {books: referenceBooks, loading: booksLoading} = useOwnedReferenceBooks(currentUser, marketplaceItems);
  /**
   * "My Uploads" = the resource rows this account authored (`authorId` is the
   * owner field the store already uses for ownership checks). Nothing is
   * invented: a learner who never uploaded anything sees the empty state, and
   * the storage line underneath is the server's real allowance.
   */
  const myUploads = useMemo(
    () => marketplaceItems.filter((item) => item.authorId === currentUser.id),
    [marketplaceItems, currentUser.id],
  );
  // School Library grid (mobile design): the same library-scoped set the desk
  // school section shows, filtered by the shared library search.
  const schoolFiltered = useMemo(() => {
    const visible = visibleLibraryItems(marketplaceItems, currentUser);
    const q = query.trim().toLowerCase();
    return q ? visible.filter((item) => [item.title, item.subject, item.authorName, item.contentType].filter(Boolean).join(' ').toLowerCase().includes(q)) : visible;
  }, [marketplaceItems, currentUser, query]);
  const ownedIds = useMemo(() => new Set(referenceBooks.map((b) => b.id)), [referenceBooks]);
  const referenceSubjects = Array.from(new Set(referenceBooks.map(item => item.subject).filter((x): x is SubjectName => Boolean(x)))).sort();
  const referenceClasses = Array.from(new Set(referenceBooks.map(item => item.classLevel).filter((x): x is string => Boolean(x)))).sort();
  const referenceFiltered = referenceBooks.filter(item => {
    const q = query.trim().toLowerCase();
    return (referenceSubject === 'All' || item.subject === referenceSubject) && (referenceClass === 'All' || item.classLevel === referenceClass) &&
      (!referenceChapter || !item.chapter || item.chapter.trim().toLowerCase() === referenceChapter.trim().toLowerCase()) &&
      (!q || [item.title,item.authorName,item.description,item.subject,item.chapter,...(item.topics || [])].filter(Boolean).join(' ').toLowerCase().includes(q));
  }).sort((a,b) => sort === 'name' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title));
  const openReference = async (item: ResourceItem) => {
    setFileNotice('');
    try {
      const url = await contentUrlFor(item);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else setFileNotice(`No file is available for ${item.title} yet.`);
    } catch (err) { setFileNotice(userFacingMessage(String((err as Error)?.message || err), 'Could not open this file. Please try again.')); }
  };
  const open = (entry: Reading) => setReading(entry);
  const photo=avatarSrc(currentUser.avatar);
  const extra: { label:string; view:AppView; icon:typeof Target }[] = [{label:'Daily Goals & Targets',view:'daily-goals',icon:Target},{label:'Analytics & Readiness',view:'analytics',icon:BarChart3},{label:'AI Tools',view:'ai-tools',icon:Sparkles},{label:'Friends',view:'friends',icon:Users},{label:'Study Groups',view:'study-groups',icon:Users},{label:'Discussion Forum',view:'forum',icon:MessageCircle}];
  return <>{isMobileViewport && <MobileShell tone={tone}>
      <MobileTopbar title={mode==='reference'?'Reference Books':'Library'} tone={tone} backHome embedded={embedded} />
      <MobilePillStrip variant={isInstitution ? 'chip' : undefined} items={isInstitution ? [{id:'catalog',label:'NCERT Hub',active:mode==='catalog'},{id:'school',label:'School Library',active:mode==='school'},{id:'uploads',label:'Upload / Manage',active:mode==='uploads'}] : [{id:'catalog',label:'NCERT Hub',active:mode==='catalog'},{id:'reference',label:'Reference Books',active:mode==='reference'},{id:'school',label:'School Library',active:mode==='school'},{id:'uploads',label:'My Uploads',active:mode==='uploads'},{id:'notifications',label:'Notifications',active:mode==='notifications'},{id:'plans',label:'Plans',active:mode==='plans'}]} onSelect={id=>{if(id==='reference'){setMode('reference');setReferenceSubject('All');setReferenceChapter('');setQuery('');}else{setMode(id as Mode);if(id==='catalog')setReading(null);if(id==='uploads')setShowManageForm(false);}}} />
      {mode==='catalog' && <>
        {recent.length > 0 && (
          <section aria-label="Continue reading" className="no-scrollbar -mx-1 flex snap-x gap-2 overflow-x-auto px-1">
            {recent.map(({ book, chapter, completed, page, totalPages }) => (
              <div key={book.id} className={`flex shrink-0 snap-start items-center justify-between gap-3 rounded-2xl border ${isInstitution ? 'border-[#0e5e61]/30 dark:border-[#5cc2ba]/30' : 'border-sky-500/30'} bg-gradient-to-r from-sky-500/10 via-indigo-500/10 to-transparent p-3.5 ${recent.length > 1 ? 'w-[88%]' : 'w-full'}`}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`flex h-11 w-9 shrink-0 flex-col items-center justify-center rounded-lg ${MOBILE_TONES[tone].accentSolid}`} aria-hidden="true"><BookOpen size={16} /><span className="sc-text-10 font-bold leading-none">{page ? `P.${page}` : `Ch ${chapter}`}</span></span>
                  <div className="min-w-0">
                    <h2 className={`sc-text-10 font-bold uppercase tracking-wider ${MOBILE_TONES[tone].accent}`}>Continue Reading</h2>
                    <h3 className="mt-0.5 truncate text-xs font-bold">{book.name}</h3>
                    <p className={`truncate sc-text-10 ${MOBILE_TONES[tone].muted}`}>{page && totalPages ? `Ch ${chapter} · Page ${page}/${totalPages}` : `Chapter ${chapter} · ${completed}/${book.chapters} read`}</p>
                  </div>
                </div>
                <MobileButton className={isInstitution ? 'shrink-0 !px-3 !py-2 !text-[11px]' : 'shrink-0'} ariaLabel={`Resume ${book.name}, chapter ${chapter}`} onClick={() => open({ book: book.id, chapter })}>Resume →</MobileButton>
              </div>
            ))}
          </section>
        )}
      <MobileSearch aria-label="Search library" placeholder="Search NCERT, school notes, PDFs..." value={query} onChange={e=>setQuery(e.target.value)} />
        {isInstitution ? <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5 shrink-0" role="group" aria-label="Class">
            {[...classes].sort((a,b)=>b-a).map(n=>(
              <MobileButton key={n} variant={classLevel===n ? 'soft' : 'ghost'} aria-pressed={classLevel===n} onClick={()=>{setClassLevel(n);setSubject('All');setShowAll(false);}} className={`!rounded-lg !px-2.5 !py-1 !text-xs ${classLevel===n ? '' : '!text-[#5c6a75] dark:!text-[#93a2ab]'}`}>Class {n}</MobileButton>
            ))}
          </div>
          <MobilePillStrip variant="pill" className="min-w-0 flex-1" items={['All',...subjects].map(o=>({id:o,label:o,active:subject===o}))} onSelect={id=>{setSubject(id);setShowAll(false)}} />
        </div> : <div className="flex items-center gap-2">
          <MobileSelect aria-label="Class" value={String(classLevel)} onChange={e=>{setClassLevel(Number(e.target.value));setSubject('All');setShowAll(false);}} className="w-auto shrink-0">{classes.map(n=><option key={n} value={n}>Class {n}</option>)}</MobileSelect>
          <MobilePillStrip className="min-w-0 flex-1" items={['All',...subjects].map(o=>({id:o,label:o,active:subject===o}))} onSelect={id=>{setSubject(id);setShowAll(false)}} />
        </div>}
        {!isInstitution && <div className="flex items-center justify-between gap-2">
          <span className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{filtered.length} {filtered.length===1?'book':'books'} available</span>
          <MobileButton variant="ghost" aria-label={onlyBookmarks?'Show all books':'My bookmarks'} onClick={()=>{setOnlyBookmarks(!onlyBookmarks);setShowAll(false)}}><Bookmark size={14}/> {onlyBookmarks?'Show all books':'My bookmarks'}</MobileButton>
        </div>}
        {(isInstitution || showAll?filtered:filtered.slice(0,6)).map(b=>{const bookmarked=rows.some(r=>r.kind==='note'&&r.data.scope==='ncert-bookmark'&&r.data.book===b.id&&r.data.bookmarked===true);return (
          <MobileCard key={b.id} tone={tone} className="flex items-center gap-3">
            <span aria-hidden="true" className={`relative flex h-14 w-11 shrink-0 flex-col justify-between overflow-hidden rounded-lg bg-gradient-to-br p-1.5 pl-2 text-white shadow-sm ${COVERS[b.subject]||'from-sky-600 to-indigo-800'}`}><span className="absolute inset-y-0 left-0 w-1 bg-black/25"/><span className="text-[0.5rem] font-bold leading-none tracking-tight">NCERT</span><span className="sc-text-10 font-extrabold leading-none">Cl {classLevel}</span></span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-bold">{b.name}</h2>
              <div className={`mt-0.5 sc-text-11 ${MOBILE_TONES[tone].muted}`}>{b.subject}{b.chapters?` · ${b.chapters} Chapters`:''}</div>
              {isInstitution && <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-500"><CheckCircle2 size={11} aria-hidden="true"/> Full-Page PDF Ready</div>}
            </div>
            <MobileButton variant="ghost" type="button" aria-label={`${bookmarked?'Remove bookmark':'Add to bookmarks'}: ${b.name}`} onClick={()=>put('note',`ncert-bookmark:${b.id}`,{scope:'ncert-bookmark',book:b.id,bookmarked:!bookmarked})} className={`shrink-0 p-1 ${bookmarked?'text-amber-500':MOBILE_TONES[tone].faint}`}><Bookmark size={17} fill={bookmarked?'currentColor':'none'}/></MobileButton>
            <MobileButton className={isInstitution ? '!px-3.5 !py-2 !text-xs' : undefined} onClick={()=>open({ kind:'ncert', book:b.id } as never)}>Read</MobileButton>
          </MobileCard>
        );})}
        {!filtered.length && <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>No books match these filters yet.</p></MobileCard>}
        {!isInstitution && filtered.length>6 && <MobileButton variant="ghost" full onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View all books'}</MobileButton>}
      </>}
      {mode==='reference' && <><MobileSearch aria-label="Search library" placeholder="Search NCERT, school notes, PDFs..." value={query} onChange={e=>setQuery(e.target.value)} />{booksLoading && !referenceFiltered.length ? <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`} role="status">Loading your reference books…</p></MobileCard> : referenceFiltered.length ? referenceFiltered.map(b=>(
        <MobileRowCard key={b.id} tone={tone} title={b.title || 'Reference book'} sub={[b.subject,b.authorName].filter(Boolean).join(' · ')} right={<MobileButton variant="soft" onClick={()=>open({ kind:'reference', book:b.id } as never)}>Read</MobileButton>} />
      )) : <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>No reference books here yet.</p></MobileCard>}</>}
      {mode==='school' && (isInstitution ? <>
        <MobileSearch aria-label="Search library" placeholder="Search NCERT, school notes, PDFs..." value={query} onChange={e=>setQuery(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          {schoolFiltered.map((item, idx) => { const owned = ownedIds.has(item.id) || item.authorId === currentUser.id; return (
            <MobileCard key={item.id} tone={tone} className="!p-0 overflow-hidden flex flex-col">
              <div className={`relative flex h-32 flex-col justify-between overflow-hidden bg-gradient-to-br p-3 text-white ${COVERS[item.subject || ''] || STORE_GRADS[idx % STORE_GRADS.length]}`}>
                <span className="absolute inset-y-0 left-0 w-1.5 bg-black/30" aria-hidden="true"/>
                <div className="flex items-start justify-between gap-2 pl-1">
                  <span className="rounded-md bg-black/35 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white/90">{item.contentType === 'Book' ? 'PDF' : item.contentType}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${owned ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 text-slate-950'}`}>{owned ? (item.authorId === currentUser.id ? 'Yours' : 'Owned') : item.price}</span>
                </div>
                <div className="pl-1">
                  <h3 className="text-xs font-extrabold leading-snug line-clamp-2">{item.title}</h3>
                  <p className="truncate text-[10px] text-white/75">{[item.authorName, item.subject].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                <div className={`flex items-center justify-between text-[10px] ${MOBILE_TONES[tone].muted}`}>
                  <span>{item.rating ? `${Number(item.rating).toFixed(1)} ★` : '★'}</span>
                  <span>Full-Page</span>
                </div>
                {owned ? (
                  <MobileButton tone={tone} full className="!py-2 !text-[11px]" ariaLabel={`Read ${item.title}`} onClick={()=>void openReference(item)}>Read Full Page</MobileButton>
                ) : (
                  <MobileButton tone={tone} full className="!border-transparent !bg-blue-600 !text-white hover:!bg-blue-500 !py-2 !text-[11px]" ariaLabel={`Buy ${item.title}`} onClick={()=>setCurrentView('book-store')}>{item.price === 'Free' ? 'Get Free' : `Buy ${item.price}`}</MobileButton>
                )}
              </div>
            </MobileCard>
          ); })}
        </div>
        {!schoolFiltered.length && <MobileCard tone={tone}><p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>No books match these filters yet.</p></MobileCard>}
        {canUserAccessView(currentUser, 'seller-panel') && <MobileButton tone={tone} full className="!py-2.5 !text-xs" ariaLabel="Seller Panel" onClick={()=>setCurrentView('seller-panel')}>Seller Panel →</MobileButton>}
      </> : (embedded ? <LibraryDesk initialSection="school" onShowNcert={()=>setMode('catalog')}/> : <Library initialSection="school" onShowNcert={()=>setMode('catalog')}/>))}
      {mode==='uploads' && (isInstitution ? <>
        <MobileCard tone={tone} className="space-y-2.5">
          <StorageAllowanceMeter tone={tone} />
          <MobileButton tone={tone} full className="!py-2.5 !text-xs" aria-expanded={showManageForm} onClick={()=>setShowManageForm(!showManageForm)}><Upload size={14} aria-hidden="true"/> Upload PDF / Study Notes</MobileButton>
        </MobileCard>
        {showManageForm && <LibraryManage/>}
        {fileNotice && <MobileCard tone={tone}><p className="text-center text-xs" role="status">{fileNotice}</p></MobileCard>}
        {myUploads.map((item) => (
          <MobileCard key={item.id} tone={tone} className="flex items-center gap-3">
            <span className="flex h-11 w-9 shrink-0 flex-col items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-500 dark:text-rose-400" aria-hidden="true"><FileText size={15}/><span className="text-[8px] font-bold leading-none">PDF</span></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold">{item.title || 'Untitled'}</span>
              <span className={`block truncate text-[10px] ${MOBILE_TONES[tone].muted}`}>{[item.subject, item.contentType, item.createdAt ? new Date(item.createdAt).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : ''].filter(Boolean).join(' · ')}</span>
            </span>
            <MobileButton tone={tone} className="shrink-0 !px-2.5 !py-1.5 !text-[11px]" ariaLabel={`Read ${item.title || 'file'}`} onClick={()=>void openReference(item)}>Read</MobileButton>
            <MobileButton tone={tone} variant="ghost" className="shrink-0 !border-rose-500/30 !px-2 !py-1.5 !text-rose-500 dark:!text-rose-400" ariaLabel={`Remove ${item.title || 'file'}`} onClick={()=>removeMarketplaceItem(item.id)}><X size={14} aria-hidden="true"/></MobileButton>
          </MobileCard>
        ))}
        {!myUploads.length && (
          <MobileCard tone={tone}>
            <p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>
              Files you upload from the library panel appear here.
            </p>
          </MobileCard>
        )}
      </> : <>
        <MobileCard tone={tone}>
          <h2 className="text-sm font-bold">My Uploads</h2>
          <p className={`mt-1 sc-text-11 ${MOBILE_TONES[tone].muted}`}>
            {myUploads.length ? `${myUploads.length} ${myUploads.length === 1 ? 'item' : 'items'} you published` : 'Nothing published from this account yet.'}
          </p>
          <p className={`mt-1 sc-text-11 ${MOBILE_TONES[tone].muted}`}>
            Storage: <StorageAllowance className="font-semibold" />
          </p>
        </MobileCard>
        {fileNotice && <MobileCard tone={tone}><p className="text-center text-xs" role="status">{fileNotice}</p></MobileCard>}
        {myUploads.map((item) => (
          <MobileRowCard
            key={item.id}
            tone={tone}
            title={item.title || 'Untitled'}
            sub={[item.contentType, item.tag].filter(Boolean).join(' · ')}
            right={<MobileButton variant="soft" onClick={() => void openReference(item)}>Open</MobileButton>}
          />
        ))}
        {!myUploads.length && (
          <MobileCard tone={tone}>
            <p className={`text-center text-xs ${MOBILE_TONES[tone].muted}`}>
              Files you upload from the library panel appear here.
            </p>
          </MobileCard>
        )}
      </>)}
      {mode==='notifications' && <NotificationSettings/>}
      {mode==='plans' && <PlanEntitlementBanner/>}
    </MobileShell>}<DesktopShell className="h-full"><div className={`th-page sl-page ${theme?.theme==='light'?'sl-light':''} ${embedded ? `sl-shared sl-role-${currentUser.role}` : ''}`}>
    {!embedded && menuOpen&&<TemplateButton className="th-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
    {!embedded && <StudentHistorySidebar active="ncert" menuOpen={menuOpen} close={()=>setMenuOpen(false)} extraNavigation={<>{extra.map(({label,view,icon:Icon})=><TemplateButton key={view} onClick={()=>{setMenuOpen(false);setCurrentView(view)}}><Icon size={18}/>{label}</TemplateButton>)}</>} footer={<div className="sl-sidebar-footer"><div className="sl-premium"><h2><Crown size={16}/> Unlock Premium</h2><p>Access premium study materials and features.</p><TemplateButton onClick={()=>{setMode('plans');setMenuOpen(false)}}>Go Premium <ChevronDown size={14}/></TemplateButton></div><TemplateButton className="sl-profile" aria-label="Open profile" onClick={()=>setIsProfileModalOpen(true)}><span>{photo?<img src={photo} alt=""/>:(currentUser.name||'S').slice(0,1).toUpperCase()}</span><span><strong>{currentUser.name||'Student'}</strong><small>{[currentUser.standardClass,currentUser.targetExam].filter(Boolean).join(' • ') || 'Student'}</small></span><ChevronDown size={15}/></TemplateButton></div>}/>}
    <main className="sl-workspace">{!embedded && <TemplateButton className="sl-menu" aria-label="Open navigation" onClick={()=>setMenuOpen(true)}><Menu size={22}/></TemplateButton>}<div className="sl-content">
    <header className="sl-top"><label><Search size={19}/><input aria-label="Search library" placeholder="Search books, subjects or chapters..." value={query} onChange={e=>{setQuery(e.target.value);if(mode!=='reference')setMode('catalog')}}/></label><TemplateButton aria-label="View plans" title="View plans" onClick={()=>setMode('plans')}><Crown size={20}/></TemplateButton><TemplateButton aria-label="Notification settings" onClick={()=>setMode('notifications')}><Bell size={20}/></TemplateButton>{theme&&<TemplateButton aria-label={`Switch to ${theme.theme==='dark'?'light':'dark'} theme`} onClick={theme.toggleTheme}>{theme.theme==='dark'?<Sun size={20}/>:<Moon size={20}/>}</TemplateButton>}</header>
    {mode === 'reference' ? <>
      <div className="sl-title"><div><h1>Reference Books</h1><p>Books you have added or purchased, in your Library</p></div><TemplateButton onClick={()=>{setMode('catalog');setQuery('')}}>Back to Library <ArrowRight size={15}/></TemplateButton></div>
      <div className="sl-classes" aria-label="Reference book class filter">{['All',...referenceClasses].map(cls=><TemplateButton key={cls} className={referenceClass===cls?'active':''} aria-pressed={referenceClass===cls} onClick={()=>{setReferenceClass(cls);setShowAll(false)}}>{cls==='All'?'All classes':cls}</TemplateButton>)}</div>
      <div className="sl-subjects"><span>Subject</span><div>{Array.from(new Set(['All', ...(referenceSubject !== 'All' ? [referenceSubject] : []), ...referenceSubjects])).map(s=><TemplateButton key={s} className={referenceSubject===s?'active':''} aria-pressed={referenceSubject===s} onClick={()=>{setReferenceSubject(s);setReferenceChapter('');setShowAll(false)}}>{s}</TemplateButton>)}</div><label>Sort <select aria-label="Sort reference books" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Name A–Z</option><option value="reverse">Name Z–A</option></select></label></div>
      {referenceChapter && <p className="sl-reference-focus">Chapter: {referenceChapter} <TemplateButton onClick={()=>setReferenceChapter('')}>Show all chapters</TemplateButton></p>}
      <div className="sl-catalog-head"><p>{referenceFiltered.length} {referenceFiltered.length===1?'book':'books'} available</p></div>
      {fileNotice && <div className="sl-empty" role="status">{fileNotice}</div>}
      {booksLoading && !referenceFiltered.length ? <div className="sl-empty" role="status">Loading your reference books…</div> : referenceFiltered.length ? <><section className="sl-books" aria-label="Reference books">{(showAll?referenceFiltered:referenceFiltered.slice(0,6)).map(b=><article className="sl-book" key={b.id}><div className="sl-reference-owned">In your library</div><div className="sl-cover" style={{'--cover-color':color[b.subject || '']||'#3568a0'} as React.CSSProperties}><span>REFERENCE BOOK</span><BookOpen size={29}/><strong>{b.title}</strong><small>{b.classLevel || b.subject || 'Book'}</small></div><h2>{b.title}</h2><div className="sl-book-meta"><span>{b.subject || 'General'}</span><small>{b.classLevel || ''}</small></div><p>{b.authorName || 'School Connect'}{b.chapter ? ` · ${b.chapter}` : ''}</p><TemplateButton className="sl-read" onClick={()=>void openReference(b)}><BookOpen size={15}/> Open book</TemplateButton></article>)}</section>{referenceFiltered.length>6&&<TemplateButton className="sl-show" onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View all books'} <ArrowRight size={14}/></TemplateButton>}</>:<div className="sl-empty">No reference books found for this selection. Books you add or purchase will appear here. <TemplateButton onClick={()=>setCurrentView('book-store')}>Explore Book Store</TemplateButton></div>}
    </> : mode!=='catalog' ? <div className="sl-detail student-nested"><TemplateButton className="sl-back" onClick={()=>{setMode('catalog');setReading(null)}}><ArrowLeft size={16}/> Back to Library</TemplateButton>{mode==='school' && (embedded ? <LibraryDesk initialSection="school" onShowNcert={()=>setMode('catalog')}/> : <Library initialSection="school" onShowNcert={()=>setMode('catalog')}/>)}{mode==='notifications'&&<NotificationSettings/>}{mode==='plans'&&<PlanEntitlementBanner/>}</div> : <>
    <div className="sl-title"><div><h1>Library</h1><p>NCERT books and school study materials</p></div><div className="sl-title-actions"><TemplateButton onClick={()=>{setMode('reference');setReferenceSubject('All');setReferenceChapter('');setQuery('')}}>Reference Books <ArrowRight size={15}/></TemplateButton><TemplateButton onClick={()=>setMode('school')}>School Library <ArrowRight size={15}/></TemplateButton></div></div>
    <div className="sl-classes" aria-label="Class filter">{[6,7,8,9,10,11,12].map(n=><TemplateButton key={n} className={classLevel===n?'active':''} aria-pressed={classLevel===n} disabled={!classes.includes(n)} title={!classes.includes(n)?'Outside your current class or exam scope':undefined} onClick={()=>{setClassLevel(n);setSubject('All');setShowAll(false)}}>Class {n}</TemplateButton>)}</div>
    <div className="sl-subjects"><span>Subject</span><div>{['All',...subjects].map(s=><TemplateButton key={s} className={subject===s?'active':''} aria-pressed={subject===s} onClick={()=>{setSubject(s);setShowAll(false)}}>{s}</TemplateButton>)}</div><label>Sort <select aria-label="Sort books" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Name A–Z</option><option value="reverse">Name Z–A</option></select></label></div>
    <div className="sl-catalog-head"><p>{filtered.length} {filtered.length===1?'book':'books'} available</p><TemplateButton aria-pressed={onlyBookmarks} onClick={()=>{setOnlyBookmarks(!onlyBookmarks);setShowAll(false)}}><Bookmark size={15}/> {onlyBookmarks?'Show all books':'My bookmarks'}</TemplateButton></div>
    {filtered.length ? <><section className="sl-books" aria-label="NCERT books">{(showAll?filtered:filtered.slice(0,6)).map(b=>{const bookmarked=rows.some(r=>r.kind==='note'&&r.data.scope==='ncert-bookmark'&&r.data.book===b.id&&r.data.bookmarked===true);return <article className="sl-book" key={b.id}><TemplateButton className="sl-bookmark" aria-label={`${bookmarked?'Remove bookmark':'Add to bookmarks'}: ${b.name}`} aria-pressed={bookmarked} onClick={()=>put('note',`ncert-bookmark:${b.id}`,{scope:'ncert-bookmark',book:b.id,bookmarked:!bookmarked})}>{bookmarked?'Bookmarked':'Add to Bookmarks'} <Bookmark size={15} fill={bookmarked?'currentColor':'none'}/></TemplateButton><div className="sl-cover" style={{'--cover-color':color[b.subject]||'#3568a0'} as React.CSSProperties}><span>NCERT</span><BookOpen size={29}/><strong>{b.name}</strong><small>Class {b.classLevel}</small></div><h2>{b.name}</h2><div className="sl-book-meta"><span>{b.subject}</span><small>Class {b.classLevel}</small></div><p>{b.chapters} chapters · PDF</p><TemplateButton className="sl-read" onClick={()=>open({book:b.id})}><BookOpen size={15}/> Read chapters</TemplateButton></article>})}</section>{filtered.length>6&&<TemplateButton className="sl-show" onClick={()=>setShowAll(!showAll)}>{showAll?'Show less':'View all books'} <ArrowRight size={14}/></TemplateButton>}</>:<div className="sl-empty">No books found for this selection. {classLevel<10&&<>Some classes are not yet available in the in-app NCERT catalog. <a href="https://ncert.nic.in/textbook.php" target="_blank" rel="noreferrer">Official NCERT catalog ↗</a></>} <TemplateButton onClick={()=>setMode('school')}>Explore School Library</TemplateButton></div>}
    <div className="sl-bottom"><section className="sl-section"><div className="sl-section-head"><h2><Download size={18}/> My Downloads</h2></div><div className="sl-empty-row">Downloads are not tracked here. Open a book to read its available chapters.</div></section><section className="sl-section"><div className="sl-section-head"><h2><BookOpen size={18}/> Recent Reads</h2>{recent.length>4&&<TemplateButton onClick={()=>setShowRecent(!showRecent)}>{showRecent?'Show less':'View all'}</TemplateButton>}</div>{recent.length?<div className="sl-recent">{(showRecent?recent:recent.slice(0,4)).map(({book,chapter,completed})=><TemplateButton key={book.id} aria-label={`Resume ${book.name}, chapter ${chapter}, ${completed} of ${book.chapters} chapters completed`} onClick={()=>open({book:book.id,chapter})}><span className="sl-recent-icon" style={{background:color[book.subject]||'#3568a0'}}><BookOpen size={18}/></span><span><strong>{book.name}</strong><small>{completed}/{book.chapters} chapters completed</small></span><ArrowRight size={16}/></TemplateButton>)}</div>:<div className="sl-empty-row">No recent reads yet. Open a chapter to start reading.</div>}</section></div>
    <div className="sl-sync"><PrepSyncNotice/></div>
    </>}
    </div></main>
    {reading && createPortal(<div data-reader-role={currentUser.role} className="ncert-dialog-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setReading(null); }}><div className="ncert-dialog" role="dialog" aria-modal="true" aria-labelledby="ncert-dialog-title" onKeyDown={e => { if (e.key !== 'Tab') return; const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')); if (!nodes.length) return; const first = nodes[0], last = nodes[nodes.length-1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }}><header className="ncert-dialog-header"><div><span>NCERT LIBRARY</span><h2 id="ncert-dialog-title">{NCERT_BOOKS.find(b => b.id === reading.book)?.name || 'Read chapters'}</h2><p>Select a chapter and read without leaving the library.</p></div><TemplateButton ref={closeReaderRef} type="button" aria-label="Close reader" onClick={() => setReading(null)}>×</TemplateButton></header><NCERTHub key={`${reading.book}:${reading.chapter||0}`} initialReading={reading} compactReader/></div></div>, document.body)}
    </div></DesktopShell></>;
}
