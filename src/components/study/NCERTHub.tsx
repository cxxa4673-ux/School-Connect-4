import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobilePillStrip, MobileSectionTitle, MOBILE_TONES, MobileSearch } from '../mobile/MobileLayout';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import {
  NCERT_BOOKS,
  ncertPdf,
  ncertChaptersFor,
} from '../../data/ncertBooks';
import {
  ncertClassesFor,
  ncertSubjectsForClass,
  ncertProxySrc,
  ncertArchiveSrc,
} from '../../lib/ncertScope';
import { BookOpen, Search, CircleCheck as CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { SinglePagePdfReader } from './SinglePagePdfReader';
import { consumeNcertFocus } from '../../lib/ncertFocus';
import { isSchoolOnly } from '../../lib/trackRules';

/** Kya ye source sach me PDF de raha hai? Timeout ke saath, taaki koi bhi
 *  latka hua source reader ko hang na kar de (Cloudflare 502 timeout page
 *  isi wajah se aata tha).
 *  'unknown' = CORS/network ne probe rok diya — iska matlab ye nahi ki source
 *  kharaab hai, kyunki iframe me CORS lagu nahi hota. */
const probePdf = async (src: string): Promise<'pdf' | 'no' | 'unknown'> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(src, { signal: ctrl.signal });
    const ct = res.headers.get('content-type') || '';
    return res.ok && ct.includes('pdf') ? 'pdf' : 'no';
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Kaam karne wala source yaad rakho (per book+chapter).
 *
 * Har chapter kholne par teen source probe karna slow hai, aur NCERT ki site
 * aksar down rehti hai — jo source pichhli baar chala tha, wahi pehle dikhao.
 * Cache purana ho jaye ya iframe error de to chain dobara chalti hai, isliye
 * kabhi dead source par atka nahi rehta.
 */
const SOURCE_CACHE_KEY = 'sc_ncert_source_v1';
const SOURCE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

type SourceCache = Record<string, { src: string; at: number }>;

const readSourceCache = (): SourceCache => {
  try {
    const raw = localStorage.getItem(SOURCE_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as SourceCache) : {};
  } catch {
    return {};
  }
};

const rememberSource = (key: string, src: string): void => {
  try {
    const cache = readSourceCache();
    cache[key] = { src, at: Date.now() };
    localStorage.setItem(SOURCE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage band — sirf cache ka fayda miss hoga */
  }
};

const forgetSource = (key: string): void => {
  try {
    const cache = readSourceCache();
    if (cache[key]) {
      delete cache[key];
      localStorage.setItem(SOURCE_CACHE_KEY, JSON.stringify(cache));
    }
  } catch {
    /* ignore */
  }
};

const cachedSourceFor = (key: string): string | null => {
  const hit = readSourceCache()[key];
  if (!hit || !hit.src) return null;
  if (Date.now() - Number(hit.at || 0) > SOURCE_CACHE_TTL_MS) return null;
  return hit.src;
};

type NCERTHubProps = {
  /** Library ka "School Library" hissa kholne ke liye (empty state se). */
  onShowSchoolLibrary?: () => void;
  /** Student overview can open an existing catalog book or resume its chapter. */
  initialReading?: { book: string; chapter?: number };
  /** Focused chapter list and reader used inside the student catalog dialog. */
  compactReader?: boolean;
};

export const NCERTHub: React.FC<NCERTHubProps> = ({ onShowSchoolLibrary, initialReading, compactReader = false }) => {
  const {
    currentUser,
    currentExam,
    setCurrentView,
    triggerAIQuickPrompt,
  } = useApp();

  // Only the student catalog follows the live exam switch; staff retain profile scope.
  const ncertUser = currentUser.role === 'student' && !isSchoolOnly(currentUser) && (currentUser.targetExam || currentUser.enrolledExams?.length) ? { ...currentUser, targetExam: currentExam } : currentUser;
  const classes = ncertClassesFor(ncertUser);
  const [focus] = useState(() => consumeNcertFocus());
  const initialBook = NCERT_BOOKS.find(b => b.id === initialReading?.book && classes.includes(b.classLevel) && ncertSubjectsForClass(b.classLevel, ncertUser).includes(b.subject as never));
  const [selectedClass, setSelectedClass] = useState<number>((initialBook?.classLevel) || (focus?.classLevel && classes.includes(focus.classLevel) ? focus.classLevel : undefined) || (focus?.subject && classes.find(c => ncertSubjectsForClass(c, ncertUser).includes(focus.subject as never))) || classes[0] || 12);
  /* Subject chips selected class se aate hain: Class 10 tak NCERT me Science +
     Mathematics hai, 11–12 me exam ka PCM/PCB set. Class badalne par galat
     subject chuna na rahe, isliye pickup bhi yahin hota hai. */
  const subjects = ncertSubjectsForClass(selectedClass, ncertUser);
  const [selectedSubject, setSelectedSubject] = useState<string>(
    () => initialBook?.subject || (focus?.subject && ncertSubjectsForClass(selectedClass, ncertUser).includes(focus.subject as never) ? focus.subject : (ncertSubjectsForClass(selectedClass, ncertUser)[0] ?? 'Physics')),
  );
  const changeClass = (cl: number) => {
    setSelectedClass(cl);
    setBook('');
    const next = ncertSubjectsForClass(cl, ncertUser);
    const current = next.find((s) => s === selectedSubject);
    if (!current) setSelectedSubject(next[0]);
  };
  /* Profile ki class/exam badalte hi (ProfileModal overlay se, ya navbar exam
     switch se) shelf aur subject usi scope me aayein — pehle dono sirf mount
     par padhe jaate the, to JEE→NEET par Mathematics selected reh jaata tha. */
  const classesKey = classes.join('|');
  useEffect(() => {
    const scopedClass = classes.includes(selectedClass) ? selectedClass : (classes[0] ?? 12);
    const scopedSubjects = ncertSubjectsForClass(scopedClass, ncertUser);
    if (scopedClass !== selectedClass) {
      setSelectedClass(scopedClass);
      setBook('');
    }
    if (!(scopedSubjects as string[]).includes(selectedSubject)) setSelectedSubject(scopedSubjects[0]);
  }, [classesKey, ncertUser.targetExam, currentUser.standardClass]);
  const [searchQuery, setSearchQuery] = useState(focus?.query || '');

  /* NCERT-style reader: class apne aap, book select karo, chapter select karo,
     PDF app ke andar khulti hai — koi extra control nahi. */
  const { rows, put } = usePreparation();
  const [book, setBook] = useState(initialBook?.id || '');
  const [chapter, setChapter] = useState<number | null>(null);
  const [pdfSrc, setPdfSrc] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfFallback, setPdfFallback] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const pdfTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pdfRequest = useRef(0);
  const entry = NCERT_BOOKS.find((b) => b.id === book);
  const chapterUrl =
    chapter !== null && book ? ncertPdf(book, chapter) : null;
  const saved = rows.find(
    (r) =>
      r.kind === 'reading' &&
      r.data.book === book &&
      r.data.chapter === chapter,
  );
  const isChapterRead = (id: string, n: number) =>
    rows.some(
      (r) =>
        r.kind === 'reading' &&
        r.data.book === id &&
        r.data.chapter === n &&
        r.data.completed === true,
    );
  useEffect(
    () => () => {
      pdfRequest.current += 1;
      if (pdfTimer.current) clearTimeout(pdfTimer.current);
    },
    [],
  );
  const openBook = (id: string) => {
    pdfRequest.current += 1;
    setPdfLoading(false);
    setBook(id);
    setChapter(null);
    setPdfSrc('');
    setPdfFallback(false);
  };
  const openChapter = (id: string, n: number) => {
    setBook(id);
    setChapter(n);
    put('reading', `${id}:${n}`, {
      ...rows.find((r) => r.kind === 'reading' && r.data.book === id && r.data.chapter === n)?.data,
      book: id,
      chapter: n,
      completed: isChapterRead(id, n),
    });
    document
      .getElementById('ncert-reader-panel')
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    resolvePdf(id, n);
  };

  /**
   * Chapter ka PDF source chuno: pehle wahi jo pichhli baar chala tha (cache),
   * warna apna proxy → Internet Archive → seedhi NCERT file.
   *
   * Teeno hi isi iframe me khulti hain (website par jump nahi hota), har probe
   * ka timeout hai taaki koi latka hua source reader ko hang na kare, aur
   * spinner iframe load hone tak chalta hai (30s cap).
   */
  const resolvePdf = (id: string, n: number, opts: { skipCache?: boolean } = {}) => {
    const request = ++pdfRequest.current;
    const official = ncertPdf(id, n);
    if (!official) {
      setPdfSrc('');
      setPdfLoading(false);
      return;
    }
    const cacheKey = `${id}:${n}`;
    const cached = opts.skipCache ? null : cachedSourceFor(cacheKey);
    if (cached) {
      setPdfFallback(!cached.startsWith('/api/ncert/book'));
      setPdfLoading(true);
      setPdfSrc(cached);
      startPdfCap();
      return;
    }

    const proxied = ncertProxySrc(official, 1);
    const archived = ncertArchiveSrc(official);
    setPdfLoading(true);
    setPdfSrc('');

    void probePdf(proxied)
      .then(async (proxyState) => {
        if (request !== pdfRequest.current) return;
        if (proxyState === 'pdf') {
          setPdfFallback(false);
          setPdfSrc(proxied);
          rememberSource(cacheKey, proxied);
          return;
        }
        // NCERT ki site aksar down rehti hai (Cloudflare 502), isliye
        // archive ko seedhi NCERT file par tarjeeh: sirf tabhi official
        // file use karo jab archive ne saaf mana kar diya ho.
        const archiveState = await probePdf(archived);
        if (request !== pdfRequest.current) return;
        const chosen =
          archiveState === 'no' ? `${official}#page=1` : archived;
        setPdfFallback(true);
        setPdfSrc(chosen);
        rememberSource(cacheKey, chosen);
      })
      .catch(() => {
        if (request !== pdfRequest.current) return;
        // Without this the probe's rejection was unhandled and the reader sat on
        // its spinner until the 30s cap expired with nothing said.
        setPdfFallback(true);
        setPdfSrc(archived);
      })
      .finally(() => { if (request === pdfRequest.current) startPdfCap(); });
  };

  useEffect(() => {
    if (!initialBook || !initialReading?.chapter) return;
    if (!Number.isInteger(initialReading.chapter) || initialReading.chapter < 1 || initialReading.chapter > initialBook.chapters) return;
    openChapter(initialBook.id, initialReading.chapter);
  }, []);

  /** Spinner tabhi band jab iframe load ho (onLoad) ya 30s cap. */
  const startPdfCap = () => {
    if (pdfTimer.current) clearTimeout(pdfTimer.current);
    pdfTimer.current = setTimeout(() => setPdfLoading(false), 30000);
  };

  /** Iframe ne load hi nahi kiya (ya user ne retry dabaya): cache hatao, dobara. */
  const retryPdf = () => {
    if (!book || chapter === null) return;
    forgetSource(`${book}:${chapter}`);
    resolvePdf(book, chapter, { skipCache: true });
  };
  const toggleRead = (completed: boolean) => {
    if (chapter === null) return;
    put('reading', `${book}:${chapter}`, { ...saved?.data, book, chapter, completed });
  };
  const bookmarkedPages = Array.isArray(saved?.data.bookmarks)
    ? (saved.data.bookmarks as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : [];
  const toggleBookmark = (page: number) => {
    if (chapter === null) return;
    const bookmarks = bookmarkedPages.includes(page) ? bookmarkedPages.filter((n) => n !== page) : [...bookmarkedPages, page];
    put('reading', `${book}:${chapter}`, { completed: false, ...saved?.data, book, chapter, bookmarks });
  };
  const closeReader = () => {
    pdfRequest.current += 1;
    if (pdfTimer.current) clearTimeout(pdfTimer.current);
    setPdfLoading(false);
    setChapter(null);
    setPdfSrc('');
  };
  // Saved reading position for the open chapter (page resume): the reader
  // reports every page it shows, and the row spreads whatever is already
  // saved (completed/bookmarks) so position writes never clobber progress.
  const savedPageRaw = rows.find((r) => r.kind === 'reading' && r.data.book === book && r.data.chapter === chapter)?.data.page;
  const savedPage = Number.isInteger(Number(savedPageRaw)) && Number(savedPageRaw) >= 1 ? Number(savedPageRaw) : undefined;
  const persistPage = (page: number, totalPages: number) => {
    if (!book || chapter === null || !Number.isInteger(page) || page < 1 || !Number.isInteger(totalPages) || totalPages < 1) return;
    put('reading', `${book}:${chapter}`, {
      ...rows.find((r) => r.kind === 'reading' && r.data.book === book && r.data.chapter === chapter)?.data,
      book, chapter, page, totalPages,
    });
  };
  /** The full-screen phone reader; the desktop page mounts its own inline one. */
  const phoneReader = pdfSrc && entry && chapter !== null ? (
    <SinglePagePdfReader
      key={`${book}:${chapter}:${pdfSrc}`}
      title={`${entry.name} · ${entry.chapterTitles[chapter - 1] || `Chapter ${chapter}`}`}
      src={pdfSrc}
      onSettled={() => { if (pdfTimer.current) clearTimeout(pdfTimer.current); setPdfLoading(false); }}
      onClose={closeReader}
      bookChapters={entry.chapterTitles.map((title, index) => ({ title, current: chapter === index + 1, onOpen: () => openChapter(book, index + 1) }))}
      bookmarkedPages={bookmarkedPages}
      onToggleBookmark={toggleBookmark}
      initialPage={savedPage}
      onPageChange={persistPage}
      onAskAi={triggerAIQuickPrompt ? ({ page }) => {
        const topic = entry.chapterTitles[chapter - 1] || `Chapter ${chapter}`;
        closeReader();
        triggerAIQuickPrompt(`I am reading page ${page} of ${entry.name}, "${topic}" (NCERT Class ${entry.classLevel}). Explain the main ideas of this chapter in simple words.`);
      } : undefined}
    />
  ) : null;
  const booksInView = NCERT_BOOKS.filter(
    (b) => b.classLevel === selectedClass && b.subject === selectedSubject,
  );

  /**
   * "Padhna jaari rakho" — jahan aakhri baar padha tha wahi ek click me.
   *
   * Reading entries hi source hain (put('reading', ...) se banti hain), isliye
   * yeh har device par apne aap chalta hai. Jo chapter abhi khula hai use skip
   * karte hain, aur sirf wahi books dikhate hain jo app me hain.
   */
  const lastRead = useMemo(() => {
    const readings = rows
      .filter(
        (r) =>
          r.kind === 'reading' &&
          r.data.book !== book &&
          NCERT_BOOKS.some((b) => b.id === r.data.book),
      )
      .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
    const top = readings[0];
    if (!top) return null;
    const found = NCERT_BOOKS.find((b) => b.id === top.data.book);
    const n = Number(top.data.chapter);
    if (!found || !Number.isFinite(n) || n < 1 || n > found.chapters) return null;
    return { book: found, chapter: n, done: top.data.completed === true };
  }, [rows, book]);

  const openLastRead = () => {
    if (!lastRead) return;
    setSelectedClass(lastRead.book.classLevel);
    setSelectedSubject(lastRead.book.subject);
    openChapter(lastRead.book.id, lastRead.chapter);
  };

  const q = searchQuery.trim().toLowerCase();
  const otherChapters = ncertChaptersFor(selectedClass, selectedSubject)
    .filter((ref) => !q || ref.title.toLowerCase().includes(q));

  if (compactReader && entry) {
    return (<>
      {isMobileViewport && (
        <MobileShell tone="student">
          <MobileSectionTitle tone="student">{chapter === null ? 'Chapters' : `${entry.name} · Chapter ${chapter}`}</MobileSectionTitle>
          {chapter === null ? (
            <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Select a chapter</p></MobileCard>
          ) : (
            <>
              <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{entry.chapterTitles[chapter - 1]}</p>
              <div className="flex flex-wrap gap-2">
                {!chapterUrl && <p className="sc-text-11 text-amber-500">This chapter does not have a PDF link available.</p>}
                {pdfSrc && <MobileButton tone="student" variant="ghost" onClick={retryPdf}>Retry PDF</MobileButton>}
                <MobileButton tone="student" variant="solid" onClick={() => toggleRead(!isChapterRead(book, chapter))}>{isChapterRead(book, chapter) ? 'Mark unread' : 'Mark read'}</MobileButton>
              </div>
              {pdfLoading && <p className="sc-text-11" role="status">Loading chapter PDF…</p>}
              {phoneReader}
            </>
          )}
          <MobilePillStrip items={entry.chapterTitles.map((title, index) => ({ id: String(index + 1), label: `Ch ${index + 1}`, active: chapter === index + 1 }))} onSelect={(id) => openChapter(book, Number(id))} />
        </MobileShell>
      )}
      <DesktopShell className="h-full">
      <div className="ncert-dialog-content">
      <div className="ncert-chapter-list" aria-label="Chapters">
        <div className="ncert-chapter-heading"><strong>Chapters</strong><span>{entry.chapters} chapters</span></div>
        {entry.chapterTitles.map((title, index) => <TemplateButton key={index} type="button" aria-label={`Chapter ${index + 1}`} aria-pressed={chapter === index + 1} onClick={() => openChapter(entry.id, index + 1)}><span>{String(index + 1).padStart(2, '0')}</span><span><strong>{title}</strong><small>{isChapterRead(entry.id, index + 1) ? 'Completed' : 'Read chapter'}</small></span></TemplateButton>)}
      </div>
      <div className="ncert-dialog-reader" id="ncert-reader-panel">
        {chapter === null ? <div className="ncert-reader-empty"><BookOpen size={32}/><strong>Select a chapter to start reading</strong><p>Choose a chapter to open its NCERT PDF here.</p></div> : <>
          <div className="ncert-reader-heading"><div><span>CHAPTER {chapter}</span><h3>{entry.chapterTitles[chapter - 1]}</h3></div><label><input type="checkbox" aria-label={`Chapter ${chapter} read`} checked={saved?.data.completed === true} onChange={e => toggleRead(e.target.checked)}/> Mark as read</label></div>
          {!chapterUrl && <p role="alert">This chapter does not have a PDF link available.</p>}
          {pdfLoading && <p role="status">Loading chapter PDF…</p>}
          {pdfSrc && <div className="ncert-reader-status"><TemplateButton type="button" onClick={retryPdf}>Retry PDF</TemplateButton>{pdfFallback && <span>Using an alternate source. <a href={pdfSrc} target="_blank" rel="noopener noreferrer">Open PDF in a new tab</a></span>}</div>}
          {pdfSrc && !isMobileViewport && <SinglePagePdfReader key={`${book}:${chapter}:${pdfSrc}`} title={`${entry.name} Chapter ${chapter}`} src={pdfSrc} initialPage={savedPage} onPageChange={persistPage} onSettled={() => { if (pdfTimer.current) clearTimeout(pdfTimer.current); setPdfLoading(false); }}/>}
        </>}
      </div>
    </div>
      </DesktopShell>
    </>);
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">NCERT Hub</MobileSectionTitle>
        <MobilePillStrip items={classes.map((cl) => ({ id: String(cl), label: `Class ${cl}`, active: selectedClass === cl }))} onSelect={(id) => changeClass(Number(id))} />
        <MobilePillStrip items={subjects.map((sub) => ({ id: sub, label: sub, active: selectedSubject === sub }))} onSelect={(id) => { setSelectedSubject(id); setBook(''); setChapter(null); }} />
        <MobileSearch aria-label="Search NCERT chapters" placeholder="Search NCERT chapters..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        {lastRead && <MobileButton tone="student" variant="ghost" onClick={openLastRead}>{lastRead.done ? 'Yaad kar lo' : 'Padhna jaari rakho'} — Chapter {lastRead.chapter}</MobileButton>}
        {booksInView.map((b) => {
          const doneCount = Array.from({ length: b.chapters }, (_, i) => i + 1).filter((n) => isChapterRead(b.id, n)).length;
          return (
            <MobileRowCard key={b.id} tone="student" title={b.name} sub={`NCERT · Class ${b.classLevel} · ${doneCount}/${b.chapters} chapters read`} onClick={() => openBook(b.id)} />
          );
        })}
        {phoneReader}
        {pdfLoading && chapter !== null && <p className="sc-text-11" role="status">Loading chapter PDF…</p>}
        {chapter !== null && !pdfLoading && !chapterUrl && <p className="sc-text-11 text-amber-700 dark:text-amber-400">This chapter does not have a PDF link available.</p>}
        {entry && (
          <MobileCard tone="student" className="space-y-2">
            <p className="text-sm font-bold">{entry.name}</p>
            {Array.from({ length: entry.chapters }, (_, i) => (
              <MobileButton key={i} tone="student" variant={isChapterRead(book, i + 1) ? 'solid' : 'ghost'} onClick={() => openChapter(book, i + 1)}>Chapter {i + 1}{entry.chapterTitles[i] ? ` · ${entry.chapterTitles[i]}` : ''}</MobileButton>
            ))}
            <div className="flex flex-wrap gap-2">
              {onShowSchoolLibrary && <MobileButton tone="student" variant="ghost" onClick={onShowSchoolLibrary}>School Library</MobileButton>}
              <MobileButton tone="student" variant="ghost" onClick={() => setCurrentView('book-store' as never)}>Book Store</MobileButton>
            </div>
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="nested-hero p-5 rounded-xl bg-gradient-to-r from-emerald-950/70 via-slate-900 to-slate-900 border border-emerald-500/30 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              NCERT Textbook Library
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            NCERT Library
          </h1>
          <p className="text-xs text-slate-300">
            Choose a book or chapter to read the NCERT textbook.
          </p>
        </div>

      </div>

      {/* Class, subject and chapter search */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700 text-xs overflow-x-auto custom-scrollbar">
            {classes.map((cl) => (
              <Button variant="ghost"
                key={cl}
                onClick={() => changeClass(cl)}
                className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                  selectedClass === cl
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`} stateful>
                Class {cl} NCERT
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700 text-xs overflow-x-auto custom-scrollbar">
            {subjects.map((sub) => (
              <Button variant="ghost"
                key={sub}
                onClick={() => {
                  setSelectedSubject(sub);
                  setBook('');
                }}
                className={`px-3 py-1 rounded-md transition whitespace-nowrap ${
                  selectedSubject === sub
                    ? 'bg-slate-700 text-emerald-300 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`} stateful>
                {sub}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64 sm:ml-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search NCERT chapters"
              placeholder="Search NCERT chapters & traps..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Jahan chhoda tha wahin se — ek click me. */}
      {lastRead && (
        <Button variant="ghost"
          type="button"
          onClick={openLastRead}
          aria-label={`${lastRead.done ? 'Yaad kar lo' : 'Padhna jaari rakho'} — Chapter ${lastRead.chapter}`}
          className="w-full flex items-center gap-3 p-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 hover:bg-emerald-950/35 transition text-left"
        >
          <span
            className={`w-9 h-9 shrink-0 grid place-items-center rounded-lg ${
              lastRead.done ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
            }`}
            aria-hidden="true"
          >
            {lastRead.done ? <CheckCircle2 className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold uppercase tracking-wider text-emerald-300">
              {lastRead.done ? 'Yaad kar lo — yahi chapter padha tha' : 'Padhna jaari rakho'}
            </span>
            <span className="block text-sm font-bold text-white truncate">
              {lastRead.book.name} · Chapter {lastRead.chapter}
            </span>
          </span>
          <span className="ml-auto text-xs font-semibold text-emerald-300 whitespace-nowrap">
            Kholo →
          </span>
        </Button>
      )}

      {/* Textbook library + in-app reader (merged with the highlights below) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {booksInView.map((b) => {
            const done = rows.filter(
              (r) =>
                r.kind === 'reading' &&
                r.data.book === b.id &&
                r.data.completed === true,
            ).length;
            return (
              <Button variant="ghost"
                key={b.id}
                fullWidth
                wrap
                onClick={() => openBook(b.id)}
                // flex-col: the shared Button lays children out in a ROW; the
                // three lines below must stack or they spill over the card.
                className={`flex-col items-stretch p-3 text-left rounded-xl border transition ${
                  book === b.id
                    ? 'border-emerald-500 bg-emerald-950/30'
                    : 'border-slate-800 bg-slate-900 hover:border-emerald-500/40'
                }`} stateful>
                <p className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
                  NCERT · Class {b.classLevel}
                </p>
                <h3 className="text-sm font-bold text-white my-1">{b.name}</h3>
                <p className="text-xs text-slate-400">
                  {done}/{b.chapters} chapters read · Open →
                </p>
              </Button>
            );
          })}
          {booksInView.length === 0 && (
            <div className="p-5 rounded-xl border border-slate-800 bg-slate-900 text-center text-sm text-slate-400 sm:col-span-2 lg:col-span-3 space-y-3">
              <div className="space-y-1">
                <p className="text-slate-200 font-semibold">
                  Class {selectedClass} · {selectedSubject} ki NCERT book file abhi app me nahi hai.
                </p>
                <p className="text-xs">
                  Filhal Class 10–12 ki books app me hain (Class 10: Science + Mathematics; Class
                  11–12: Physics, Chemistry, Mathematics, Biology). Class 6–9 ki nayi NCERT books
                  (Ganita Prakash / Curiosity / Exploration) ke official file codes verify hone ke
                  baad unke liye bhi yahi in-app reader khulega; tab tak official catalog se padho.
                  Baaki chapters ka material School Library me school teachers upload karte hain.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="ghost"
                  type="button"
                  onClick={onShowSchoolLibrary}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                >
                  School Library kholo
                </Button>
                <Button variant="ghost"
                  type="button"
                  onClick={() => setCurrentView('book-store' as never)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-semibold transition"
                >
                  Book Store ↗
                </Button>
                <a
                  className="px-3 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-800 text-emerald-300 text-xs font-semibold underline transition"
                  href="https://ncert.nic.in/textbook.php"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Official NCERT catalog ↗
                </a>
              </div>
            </div>
          )}
        </div>

        {entry && (
          <div
            id="ncert-reader-panel"
            className="p-3 rounded-xl border border-slate-800 bg-slate-900 space-y-2.5"
          >
            <h3 className="text-sm font-bold text-white">{entry.name}</h3>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: entry.chapters }, (_, i) => (
                <Button variant="ghost"
                  key={i}
                  onClick={() => openChapter(book, i + 1)}
                  className={`px-3 py-1.5 rounded-lg border text-xs transition ${
                    chapter === i + 1
                      ? 'border-emerald-500 bg-emerald-600 text-white font-bold'
                      : isChapterRead(book, i + 1)
                        ? 'border-emerald-700 bg-emerald-950/40 text-emerald-300'
                        : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-emerald-500/40'
                  }`} stateful>
                  {isChapterRead(book, i + 1) ? '✓ ' : ''}
                  Chapter {i + 1}
                </Button>
              ))}
            </div>
            {chapter !== null && chapterUrl && (
              <>
                <label className="flex gap-2 items-center text-xs text-slate-300">
                  <input
                    type="checkbox"
                    aria-label={`Chapter ${chapter} read`}
                    checked={saved?.data.completed === true}
                    onChange={(e) => toggleRead(e.target.checked)}
                  />
                  Chapter {chapter} padh liya
                </label>
                {pdfLoading && (
                  <p className="text-xs text-slate-400 animate-pulse">
                    PDF load ho raha hai…
                  </p>
                )}
                {pdfSrc && (
                  <Button variant="ghost"
                    type="button"
                    onClick={retryPdf}
                    className="text-xs font-semibold text-slate-400 hover:text-slate-200 underline"
                  >
                    Load nahi hua? Dobara try karo
                  </Button>
                )}
                {pdfFallback && (
                  <p className="text-xs text-slate-500">
                    {pdfSrc.includes('web.archive.org')
                      ? 'NCERT ki archived copy (Internet Archive) load ho rahi hai.'
                      : 'Official NCERT file direct load ho rahi hai.'}{' '}
                    <a
                      className="text-emerald-300 underline"
                      href={pdfSrc}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      PDF naye tab me kholo ↗
                    </a>
                  </p>
                )}
                {pdfSrc && !isMobileViewport && (
                  <SinglePagePdfReader
                    key={`${book}:${chapter}:${pdfSrc}`}
                    title={`${entry.name} Chapter ${chapter}`}
                    src={pdfSrc}
                    initialPage={savedPage}
                    onPageChange={persistPage}
                    onSettled={() => {
                      if (pdfTimer.current) clearTimeout(pdfTimer.current);
                      setPdfLoading(false);
                    }}
                  />
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Chapters Cards */}
      {otherChapters.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-2">
          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-slate-300 text-sm font-semibold">No chapters found for this filter.</p>
          <p className="text-slate-500 text-xs">Try selecting a different subject, class level, or clearing your search.</p>
        </div>
      ) : (
        <>
        {otherChapters.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {otherChapters.map((ref) => (
              <div
                key={`${ref.bookId}-${ref.fileNo}`}
                className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 transition flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    Chapter {ref.globalNo} · {ref.bookName}
                  </p>
                  <h4 className="text-sm font-bold text-white">
                    {isChapterRead(ref.bookId, ref.fileNo) ? '✓ ' : ''}
                    {ref.title}
                  </h4>
                </div>
                <Button variant="ghost"
                  onClick={() => openChapter(ref.bookId, ref.fileNo)}
                  className="px-3 py-1.5 rounded-lg border border-emerald-500/50 text-emerald-300 text-xs font-bold hover:bg-emerald-600 hover:text-white transition whitespace-nowrap"
                >
                  Open PDF →
                </Button>
              </div>
            ))}
          </div>
        )}
        </>
      )}

    </div>
    </DesktopShell>
  </>);
};
