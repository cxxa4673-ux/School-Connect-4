import { TemplateButton } from '../ui/TemplateButton';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React, { useEffect, useMemo, useState } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import type { ResourceItem, SubjectName } from '../../types';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { contentUrlFor } from '../../services/storeService';
import { itemMatchesShelf, libraryClassesFor, LIBRARY_SHELVES, visibleLibraryItems, type LibraryShelf } from '../../lib/libraryScope';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { buildAllChapterResources } from '../../lib/chapterContent';
import { useExamBundledFilter } from '../../lib/useExamChapterScope';
import { ncertSubjectsForClass } from '../../lib/ncertScope';
import { ExamScopeNotice } from './ExamScopeNotice';
import { consumeStudyOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import { requestReferenceBooks } from '../../lib/libraryFocus';
import { orderShelvesByUsage, readShelfUsage, recordShelfUse } from '../../lib/shelfUsage';
import { storeBadge } from '../../lib/storeScope';
import { loadOrders } from '../../services/storeService';
import { ownedItemIds } from '../../services/storeService';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { StaggerItem, StaggerList } from '../ui/animations';
import './StudyDetails.css';
import {
  BookOpen,
  Search,
  X,
  Sparkles,
  FileText,
  Network,
  GraduationCap,
  ExternalLink,
  Star,
  ArrowRight,
  CheckCircle2,
  Store,
  Layers,
  Sigma,
  ListChecks,
  RotateCcw,
} from 'lucide-react';

/**
 * Study — pehle yahan do page the ("Study" aur "Study Repository") aur dono me
 * same cheezein alag-alag dikhti thin. Ab ek hi page hai:
 *
 *   Explore    — poora material (editorial guides + Library/teacher uploads +
 *                Book Store ki books), wahi shelves jo Library me hain.
 *   Meri Study — jise student ne liya/kharida, wahi list (ek hi sach).
 *
 * Isliye admin/teacher Library ya Book Store me kuch bhi badle — yahan turant
 * badal jata hai. AI buttons (formula sheet, quiz, practice) bhi yahin hain.
 */

type StudyItem = ResourceItem & { readTime?: string; badgeText?: string };

const MATERIAL_CARDS: Record<LibraryShelf, { description: string; icon: React.ReactNode }> = {
  All: {
    description: 'Har type ka study material',
    icon: <Layers className="h-4 w-4" aria-hidden="true" />,
  },
  Books: {
    description: 'Books aur courses',
    icon: <BookOpen className="h-4 w-4" aria-hidden="true" />,
  },
  Guides: {
    description: 'Step-by-step study guides',
    icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
  },
  Notes: {
    description: 'Quick revision notes',
    icon: <FileText className="h-4 w-4" aria-hidden="true" />,
  },
  'Concept Maps': {
    description: 'Visual concept connections',
    icon: <Network className="h-4 w-4" aria-hidden="true" />,
  },
  'Formula Sheets': {
    description: 'Formulae and unit checks',
    icon: <Sigma className="h-4 w-4" aria-hidden="true" />,
  },
  Practice: {
    description: 'Practice sets and tests',
    icon: <ListChecks className="h-4 w-4" aria-hidden="true" />,
  },
  'Revision Papers': {
    description: 'Final revision papers',
    icon: <RotateCcw className="h-4 w-4" aria-hidden="true" />,
  },
};

const readTimeFor = (item: StudyItem): string => {
  const points = (item.sections || []).reduce((n, s) => n + (s.points?.length || 0), 0);
  const words = (item.description || '').split(/\s+/).length + points * 12;
  return `${Math.max(4, Math.round(words / 60))} min read`;
};

export interface StudyHubInitialFilters {
  shelf?: LibraryShelf;
  subject?: SubjectName | 'All';
  query?: string;
  showGeneral?: boolean;
}
export const StudyHub: React.FC<{ initialFilters?: StudyHubInitialFilters; embedded?: boolean; onBrowseAll?: () => void }> = ({ initialFilters, embedded = false, onBrowseAll }) => {
  const focusedShelf = embedded && Boolean(initialFilters?.shelf && initialFilters.shelf !== 'All');
  const { currentUser, marketplaceItems, currentExam, triggerAIQuickPrompt, launchAIFormulaSheet, setCurrentView } =
    useApp();

  const [tab, setTab] = useState<'explore' | 'mine'>('explore');
  const [shelf, setShelf] = useState<string>(initialFilters?.shelf || 'All');
  const [subject, setSubject] = useState<SubjectName | 'All'>(initialFilters?.subject || 'All');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [query, setQuery] = useState(initialFilters?.query || '');
  // Shelf chips ka apna hisaab: jo zyada use hota hai wo pehle (per account).
  const [usageTick, setUsageTick] = useState(0);
  const [openItem, setOpenItem] = useState<StudyItem | null>(null);
  // Escape closes the study-item sheet.
  useEscapeClose(Boolean(openItem), () => setOpenItem(null));
  const [openFileNote, setOpenFileNote] = useState('');
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);

  // Bundled chapter library (main): JSON se ek baar load hote hain.
  const { items: chapterKnowledge } = useChapterKnowledge();
  /**
   * Bundled guides/notes/formula sheets/concept maps belong to the student's
   * EXAM — they are the same chapter records the Revision Studio shows. This
   * list used to be exam-blind (all 38 chapters, every exam), so switching the
   * exam left the library identical. An exam the bundle does not cover shows
   * the notice below and offers the general (JEE/NEET) material as an opt-in.
   */
  const { scope: examScope, showGeneral, setShowGeneral, keep } = useExamBundledFilter(chapterKnowledge);
  useEffect(() => {
    if (initialFilters?.showGeneral) setShowGeneral(true);
  }, []);
  const visibleKnowledge = useMemo(() => {
    const inExam = examScope.covered ? examScope.matches : showGeneral ? examScope.general : () => false;
    return chapterKnowledge.filter((k) => inExam(k));
  }, [chapterKnowledge, examScope, showGeneral]);
  const chapterItems = useMemo<StudyItem[]>(
    () => buildAllChapterResources(visibleKnowledge) as StudyItem[],
    [visibleKnowledge],
  );

  /**
   * The hand-authored editorial records in `STUDY_REPOSITORY_ITEMS` (Ray Optics,
   * Integrals, Molecular Basis of Inheritance…) are chapter material too and
   * carry no exam tag, so they used to appear for every exam — including one
   * they were never written for. `keep()` applies the exam chapter scope plus
   * the exam's subject set (JEE → PCM, NEET → PCB) to bundled rows only.
   */
  const bundledInExam = keep;

  /**
   * Cross-screen handoff: mind map / chapter links / revision deck ne "Study me
   * kholo" bheja ho to us shelf par khulo aur (mil jaye to) wahi item kholo —
   * `sc_<knowledgeId>_<kind>` id se match hota hai.
   */
  useEffect(() => {
    // Guard on the RAW bundle, not the exam-scoped list: an exam with no
    // bundled chapters must still not leave a handoff request unconsumed.
    if (!chapterKnowledge.length) return;
    const req = consumeStudyOpen();
    if (!req) return;
    // 'map' handoffs target the Mind Maps view (uploaded maps only) — there is
    // no bundled concept-map item to open here any more.
    if (req.kind === 'map') return;
    const suffix =
      req.kind === 'formulas' ? '_formulas' : req.kind === 'notes' ? '_notes' : '_guide';
    const shelfForKind: Record<string, string> = {
      guide: 'Guides',
      notes: 'Notes',
      formulas: 'Formula Sheets',
    };
    setTab('explore');
    setShelf(shelfForKind[req.kind] || 'All');
    const item = allItems.find((it) => it.id === `sc_${req.knowledgeId}${suffix}`);
    if (item) setOpenItem(item);
    // Sirf ek baar — request consume ho chuki hai.
  }, [chapterKnowledge.length]);

  const shelfUsage = useMemo(
    () => readShelfUsage(currentUser?.id),
    [currentUser?.id, usageTick],
  );
  const shelves = useMemo(() => orderShelvesByUsage(LIBRARY_SHELVES, shelfUsage), [shelfUsage]);

  // Meri Study = student ne jo liya/kharida (Book Store orders + purchasedItems).
  useEffect(() => {
    const local = loadOrders(currentUser?.id || 'guest');
    setOwnedIds(ownedItemIds(currentUser?.purchasedItems, local));
  }, [currentUser?.id, currentUser?.purchasedItems]);

  /**
   * Ek hi list: bundled editorial material + teacher/admin uploads (marketplace
   * store). Duplicate id ek hi baar — Library me jo hai wahi yahan.
   */
  const everything = useMemo<StudyItem[]>(() => {
    // School ka material sirf usi school ke bachon ko (wahi rule jo Library me hai).
    const raw = Array.isArray(marketplaceItems) ? marketplaceItems : [];
    const authored = visibleLibraryItems(raw, currentUser || {});
    const authoredIds = new Set(authored.map((i) => i.id));
    // Main ka bundled chapter library (39 chapters × guide/notes/formula/map)
    // yahin wali shelves me aata hai — isliye merge ke baad kuch bhi chhupa
    // nahi rehta, aur handoff (`sc_<chapter>_<kind>`) bhi isi list se khulta hai.
    const chapterIds = new Set(chapterItems.map((i) => i.id));
    return [
      ...STUDY_REPOSITORY_ITEMS.filter((i) => !authoredIds.has(i.id) && !chapterIds.has(i.id)),
      ...chapterItems,
      ...authored,
    ] as StudyItem[];
  }, [marketplaceItems, currentUser, chapterItems]);

  /** Browse list: exam-scoped (see `bundledInExam`). */
  const allItems = useMemo(() => everything.filter(bundledInExam), [everything, bundledInExam]);

  /**
   * Meri Study = jo liya/kharida. Ye list exam-scope ke bahar rehti hai: exam
   * badalne par student ka kharida hua material gum nahi hona chahiye.
   */
  const myItems = useMemo(
    () => everything.filter((i) => ownedIds.includes(i.id)),
    [everything, ownedIds],
  );

  const classFilterOptions = useMemo(() => {
    const nums = new Set<number>(libraryClassesFor(currentUser || {}).map((c) => c.value));
    allItems.forEach((i) => {
      const n = parseInt(String(i.classLevel || '').replace(/\D/g, ''), 10);
      if (Number.isFinite(n) && n >= 1 && n <= 12) nums.add(n);
    });
    return [...nums].sort((a, b) => a - b).map((n) => `Class ${n}`);
  }, [allItems, currentUser]);

  // Class chuni hui ho aur profile/exam badalne se wo options se bahar chali
  // jaaye (ya student ki class badle) to filter us class par aa jaaye.
  const ownClass = (() => {
    const n = parseInt(String(currentUser?.standardClass || '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) && n >= 1 && n <= 12 ? `Class ${n}` : null;
  })();
  React.useEffect(() => {
    if (classFilter !== 'All' && !classFilterOptions.includes(classFilter)) {
      setClassFilter(ownClass && classFilterOptions.includes(ownClass) ? ownClass : 'All');
    }
  }, [classFilterOptions.join('|'), ownClass]);

  /**
   * Subject chips = the exam's own subject set (class + exam, same source as
   * Library: `ncertSubjectsForClass`), then any subject the visible material
   * genuinely carries. A teacher's Biology upload for a JEE student therefore
   * keeps its chip instead of becoming unreachable; a NEET-only chapter cannot
   * re-introduce Mathematics.
   */
  const subjects = useMemo(() => {
    // The LIVE switcher (`currentExam`) decides, not the profile field — the
    // navbar switch must move these chips before the profile is saved.
    const base = ncertSubjectsForClass(Number(ownClass?.replace(/\D/g, '')) || 12, { targetExam: currentExam });
    const present = new Set<string>();
    [...allItems, ...myItems].forEach((i) => {
      if (i.subject) present.add(i.subject);
    });
    const extra = [...present].filter((s) => !(base as string[]).includes(s)).sort();
    return [...base, ...extra];
  }, [allItems, myItems, currentExam, ownClass]);

  const matches = (item: StudyItem) => {
    if (shelf !== 'All' && !itemMatchesShelf(item, shelf as never)) return false;
    if (subject !== 'All' && item.subject !== subject) return false;
    if (classFilter !== 'All' && item.classLevel && item.classLevel !== classFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = [
        item.title,
        item.description || '',
        item.authorName || '',
        item.subject || '',
        ...(item.topics || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  const exploreItems = useMemo(() => allItems.filter(matches), [allItems, shelf, subject, classFilter, query]);
  const visible = tab === 'mine' ? (focusedShelf ? myItems.filter(matches) : myItems) : exploreItems;

  const openGuide = (item: StudyItem) => {
    if (embedded && currentUser.role === 'student') {
      const chapter = visibleKnowledge.find(k => item.id === `sc_${k.id}_formulas`);
      if (item.contentType === 'Formula Sheet' && chapter) {
        requestRevisionOpen({tab:'formulas', knowledgeId:chapter.id, showGeneral});
        setCurrentView('revise');
        return;
      }
      if (item.contentType === 'Book') {
        requestReferenceBooks({subject:item.subject, query:item.title});
        setCurrentView('ncert');
        return;
      }
    }
    setOpenItem(item);
    setOpenFileNote('');
  };

  /**
   * File kholo — paid/school material ka link private table me rehta hai (RLS
   * sirf kharidne wale ko deta hai), isliye seedha `item.url` par bharosa
   * nahi karte.
   */
  const openFile = async (item: StudyItem) => {
    let url: string | null = null;
    try {
      url = await contentUrlFor(item);
    } catch (err) {
      // Resolving a paid link needs a live session: offline or after an expired
      // sign-in the promise rejects, and the button simply did nothing.
      setOpenFileNote(
        userFacingMessage(String((err as Error)?.message || err), 'File link resolve nahi hua — connection check karke dobara try karein.'),
      );
      return;
    }
    if (!url) {
      setOpenFileNote('Is material ka file link abhi nahi hai — author se poocho.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const detailSheet = (
    <>
      {/* ------------------------------------------------- detail sheet */}
      <AnimatePresence>
        {openItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setOpenItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={openItem.title}
              className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-start gap-3 border-b border-slate-800 pb-3">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">
                    {openItem.subject || 'General'} • {openItem.contentType}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">{openItem.title}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {openItem.authorName || 'School Connect'}
                    {openItem.classLevel ? ` · ${openItem.classLevel}` : ''}
                    {openItem.chapter ? ` · ${openItem.chapter}` : ''}
                  </p>
                </div>
                <Button
                  variant="ghost"

                  onClick={() => setOpenItem(null)}
                  aria-label="Band karo"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </Button>
              </div>

              {openItem.description && (
                <p className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                  {openItem.description}
                </p>
              )}

              {(openItem.sections || []).map((section, idx) => (
                <div key={`${section.heading}-${idx}`} className="space-y-1.5">
                  <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    {section.heading}
                  </h3>
                  {section.body && (
                    <p className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300">
                      {section.body}
                    </p>
                  )}
                  {(section.points || []).map((point, pIdx) => (
                    <div
                      key={pIdx}
                      className="p-2.5 rounded-lg bg-blue-950/25 border border-blue-500/25 text-xs font-mono text-blue-200 flex items-start gap-2"
                    >
                      <span className="mt-1 w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                      <span>{point}</span>
                    </div>
                  ))}
                </div>
              ))}

              {(openItem.rating || 0) > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-amber-300" aria-hidden="true" />
                  {Number(openItem.rating).toFixed(1)}
                  {openItem.totalRatings ? ` · ${openItem.totalRatings} rating` : ''}
                </p>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-slate-800">
                <Button
                  variant="primary"

                  onClick={() => {
                    triggerAIQuickPrompt(
                      `Generate 5 challenging practice questions with full explanations based on: ${openItem.title}`,
                    );
                    setOpenItem(null);
                  }}
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  Practice with Connect AI
                </Button>
                {(openItem.url || ownedIds.includes(openItem.id)) && (
                  <Button
                    variant="secondary"

                    onClick={() => void openFile(openItem)}
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF / file kholo ↗
                  </Button>
                )}
                <Button
                  variant="ghost"
                  className="sm:ml-auto"

                  onClick={() => {
                    setOpenItem(null);
                    setOpenFileNote('');
                  }}
                >
                  Band karo
                </Button>
                {openFileNote && (
                  <p role="status" className="text-xs text-amber-300">
                    {openFileNote}
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  const mobileRows = (dense: boolean) => visible.length === 0 ? (
    <MobileCard tone={tone}><p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{tab === 'mine' ? 'Meri Study abhi khaali hai.' : 'Koi material nahi mila.'}</p></MobileCard>
  ) : visible.map((item) => {
    const owned = ownedIds.includes(item.id);
    return (
      <MobileRowCard key={item.id} tone={tone} title={item.title} sub={`${item.subject || 'General'} · ${item.contentType}${item.classLevel ? ` · ${item.classLevel}` : ''}`} right={<MobileBadge tone={tone}>{storeBadge(item).label}{owned ? ' · Owned' : (item.badgeText ? ` · ${item.badgeText}` : '')}</MobileBadge>} onClick={() => setOpenItem(item)}>
        {dense ? null : <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{item.authorName || 'School Connect'}{item.readTime ? ` · ${item.readTime}` : ''}</p>}
      </MobileRowCard>
    );
  });
  const mobileDetail = openItem && (
    <MobileCard tone={tone} className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="sc-text-11 font-bold">{openItem.subject || 'General'} · {openItem.contentType}</p>
          <h2 className="text-sm font-bold">{openItem.title}</h2>
          <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{openItem.authorName || 'School Connect'}{openItem.classLevel ? ` · ${openItem.classLevel}` : ''}{openItem.chapter ? ` · ${openItem.chapter}` : ''}</p>
        </div>
        <MobileButton tone={tone} variant="ghost" onClick={() => setOpenItem(null)}>X</MobileButton>
      </div>
      {openItem.description && <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{openItem.description}</p>}
      <div className="flex flex-wrap gap-2">
        <MobileButton tone={tone} variant="solid" onClick={() => { triggerAIQuickPrompt(`Generate 5 challenging practice questions with full explanations based on: ${openItem.title}`); setOpenItem(null); }}>AI practice</MobileButton>
        {(openItem.url || ownedIds.includes(openItem.id)) && <MobileButton tone={tone} variant="ghost" onClick={() => void openFile(openItem)}>Open</MobileButton>}
        <MobileButton tone={tone} variant="ghost" onClick={() => { setOpenItem(null); setOpenFileNote(''); }}>Add to My Study</MobileButton>
      </div>
      {openFileNote && <p className="sc-text-11">{openFileNote}</p>}
    </MobileCard>
  );

  if (embedded) {
    const shelfTitles: Record<string, string> = { Books: 'Reference Books', 'Formula Sheets': 'Formula Sheets', Notes: 'Revision Notes', Practice: 'Practice Worksheets' };
    const currentShelf = shelf === 'All' ? 'All study materials' : (shelfTitles[shelf] || shelf);
    return (<>
      {isMobileViewport && (
        <MobileShell tone={tone}>
          <MobileSectionTitle tone={tone}>{shelf === 'All' ? 'All study materials' : (shelfTitles[shelf] || shelf)}</MobileSectionTitle>
          {focusedShelf && onBrowseAll && <MobileButton tone={tone} variant="ghost" onClick={onBrowseAll}>Browse all</MobileButton>}
          <MobilePillStrip items={[{ id: 'explore', label: 'Explore', active: tab === 'explore' }, { id: 'mine', label: 'Meri Study', active: tab === 'mine' }]} onSelect={(id) => setTab(id as 'explore' | 'mine')} />
          {tab === 'explore' && (
            <>
              <MobileInput aria-label="Study material me dhoondo" placeholder="Study material me dhoondo..." value={query} onChange={(e) => setQuery(e.target.value)} />
              {!focusedShelf && <MobilePillStrip items={shelves.map((sh) => ({ id: sh, label: sh, active: shelf === sh }))} onSelect={(id) => setShelf(id)} />}
              {classFilterOptions.length > 0 && <MobilePillStrip items={['All', ...classFilterOptions].map((c) => ({ id: c, label: c, active: classFilter === c }))} onSelect={(id) => setClassFilter(id)} />}
              <MobilePillStrip items={['All', ...subjects].map((sub) => ({ id: sub, label: sub, active: subject === sub }))} onSelect={(id) => setSubject(id as typeof subject)} />
            </>
          )}
          {mobileDetail}
          {mobileRows(true)}
        </MobileShell>
      )}
      <DesktopShell className="h-full">
      <div className="study-details" data-testid="study-details">
      <header className="study-details-header">
        <div><span className="study-details-eyebrow">STUDY LIBRARY · {currentExam}</span><h1>{currentShelf}</h1><p>{focusedShelf ? `Explore ${currentShelf.toLowerCase()} for your subjects and start learning.` : 'Browse your available study resources by subject, class and material type.'}</p></div>
        <div className="study-details-header-actions">{focusedShelf && onBrowseAll && <TemplateButton type="button" onClick={onBrowseAll}><Layers size={16}/> Browse all materials</TemplateButton>}<TemplateButton type="button" onClick={() => launchAIFormulaSheet(currentExam)}><Sparkles size={16}/> AI Formula Sheet</TemplateButton><TemplateButton type="button" onClick={() => setCurrentView('book-store' as never)}><Store size={16}/> Book Store</TemplateButton></div>
      </header>
      <ExamScopeNotice scope={examScope} showGeneral={showGeneral} onToggleGeneral={setShowGeneral} onGenerate={() => triggerAIQuickPrompt(`Build a study guide + short notes set for ${currentExam}.`)} />
      <section className="study-details-finder" aria-label="Study material finder">
        <div className="study-details-toolbar"><div className="study-details-tabs" aria-label="Study sections"><TemplateButton type="button" aria-pressed={tab === 'explore'} onClick={() => setTab('explore')}>Explore</TemplateButton><TemplateButton type="button" aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>Meri Study ({myItems.length})</TemplateButton></div><span>{tab === 'explore' ? `${visible.length} of ${allItems.length} resources` : `${visible.length} saved resources`}</span></div>
        {tab === 'explore' && <>
          <label className="study-details-search"><Search size={18}/><span className="sr-only">Study material me dhoondo</span><input aria-label="Study material me dhoondo" placeholder="Search topics, chapters or teachers..." value={query} onChange={e => setQuery(e.target.value)} /></label>
          {!focusedShelf && <div className="study-details-shelves" aria-label="Material type">{shelves.map(s => <TemplateButton type="button" data-shelf={s} key={s} aria-pressed={shelf === s} onClick={() => { setShelf(s); if(s !== 'All') { recordShelfUse(currentUser?.id, s); setUsageTick(n => n + 1); } }}><span>{MATERIAL_CARDS[s].icon}</span><span>{s === 'All' ? 'All material' : s}</span><small>{allItems.filter(item => itemMatchesShelf(item, s)).length}</small></TemplateButton>)}</div>}
          {classFilterOptions.length > 0 && <div className="study-details-chips" aria-label="Class filters">{['All', ...classFilterOptions].map(cls => <TemplateButton type="button" key={cls} aria-pressed={classFilter === cls} onClick={() => setClassFilter(cls)}>{cls === 'All' ? 'All Classes' : cls}</TemplateButton>)}</div>}
          <div className="study-details-chips" aria-label="Subject filters">{['All', ...subjects].map(sub => <TemplateButton type="button" key={sub} aria-pressed={subject === sub} onClick={() => setSubject(sub as SubjectName | 'All')}>{sub === 'All' ? 'All Subjects' : sub}</TemplateButton>)}</div>
          {(query || (!focusedShelf && shelf !== 'All') || subject !== 'All' || classFilter !== 'All') && <TemplateButton className="study-details-clear" type="button" onClick={() => { setQuery(''); if (!focusedShelf) setShelf('All'); setSubject('All'); setClassFilter('All'); }}>Clear filters</TemplateButton>}
        </>}
      </section>
      <section aria-label="Study resources list"><div className="study-details-results"><h2>{tab === 'mine' ? 'Meri Study' : currentShelf}</h2><span>{visible.length} resources</span></div>
      {visible.length === 0 ? <div className="study-details-empty"><BookOpen size={26}/><strong>{tab === 'mine' ? 'Meri Study abhi khali hai.' : 'No resources found.'}</strong><p>Try another subject, class, material type or search.</p><TemplateButton type="button" onClick={() => setCurrentView((tab === 'mine' ? 'book-store' : 'ncert') as never)}>{tab === 'mine' ? 'Book Store kholo' : 'Library kholo'}</TemplateButton></div> : <div className="study-details-grid">{visible.map(item => {
        const badge = storeBadge(item); const owned = ownedIds.includes(item.id);
        return <article className="study-details-card" key={item.id}><div className="study-details-card-top"><span>{item.subject || 'General'} · {item.contentType}</span><small>{readTimeFor(item)}</small></div><div className="study-details-card-body"><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}</div><p className="study-details-meta">{item.authorName || 'School Connect'}{item.chapter ? ` · ${item.chapter}` : ''}</p><div className="study-details-card-actions"><span>{owned ? 'MERI STUDY' : badge.label}</span><div><TemplateButton type="button" onClick={() => triggerAIQuickPrompt(`Give me an interactive quiz and study guide on: ${item.title}`)} aria-label={`AI se padho: ${item.title}`}><Sparkles size={15}/> Ask AI</TemplateButton><TemplateButton type="button" className="primary" onClick={() => openGuide(item)} aria-label={`Open ${item.title}`}><BookOpen size={15}/> Open</TemplateButton></div></div></article>;
      })}</div>}</section>
      {detailSheet}
    </div>
      </DesktopShell>
    </>);
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        <MobileSectionTitle tone={tone}>Study Library</MobileSectionTitle>
        <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{currentExam} study material</p>
        <div className="flex flex-wrap gap-2">
          <MobileButton tone={tone} variant="solid" onClick={() => launchAIFormulaSheet(currentExam)}>AI Formula Sheet</MobileButton>
          <MobileButton tone={tone} variant="ghost" onClick={() => setCurrentView('book-store' as never)}>Book Store</MobileButton>
        </div>
        <MobilePillStrip items={[{ id: 'explore', label: 'Explore', active: tab === 'explore' }, { id: 'mine', label: 'Meri Study', active: tab === 'mine' }]} onSelect={(id) => setTab(id as 'explore' | 'mine')} />
        {tab === 'explore' && (
          <>
            <MobileInput aria-label="Study material me dhoondo" placeholder="Study material me dhoondo..." value={query} onChange={(e) => setQuery(e.target.value)} />
            <MobilePillStrip items={shelves.map((sh) => ({ id: sh, label: sh, active: shelf === sh }))} onSelect={(id) => setShelf(id)} />
            {classFilterOptions.length > 0 && <MobilePillStrip items={['All', ...classFilterOptions].map((c) => ({ id: c, label: c, active: classFilter === c }))} onSelect={(id) => setClassFilter(id)} />}
            <MobilePillStrip items={['All', ...subjects].map((sub) => ({ id: sub, label: sub, active: subject === sub }))} onSelect={(id) => setSubject(id as typeof subject)} />
          </>
        )}
        {mobileDetail}
        {mobileRows(false)}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="mx-auto max-w-7xl space-y-3 pb-8">
      {/* Focused Study home: one clear purpose, two deliberate actions, then a compact finder. */}
      <header className="rounded-2xl bg-slate-900/70 p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em]">
              <span className="text-blue-300">Study library</span>
              <span className="h-1 w-1 rounded-full bg-slate-500" aria-hidden="true" />
              <span className="text-slate-400">{currentExam || 'Aapka exam'}</span>
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
              Padhai, bina clutter ke.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Guides, notes, formula sheets aur concept maps — jo chahiye, use dhoondo aur seedha padhna shuru karo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <Button variant="primary" onClick={() => launchAIFormulaSheet(currentExam)}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI Formula Sheet
            </Button>
            <Button variant="secondary" onClick={() => setCurrentView('book-store' as never)}>
              <Store className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Book Store
            </Button>
          </div>
        </div>
      </header>

      {/* Which exam's bundled chapters are on screen (see src/lib/examChapterScope.ts). */}
      <ExamScopeNotice
        scope={examScope}
        showGeneral={showGeneral}
        onToggleGeneral={setShowGeneral}
        onGenerate={() =>
          triggerAIQuickPrompt(
            `Build a study guide + short notes set for ${currentExam}: the highest-weightage chapters, ` +
              `key concepts, formulas and traps in each. Use the ${currentExam} syllabus — not another exam's chapter list.`
          )
        }
      />

      {/* Browse controls: centred mode switch, then material cards and familiar subject chips. */}
      <section className="rounded-2xl bg-slate-900/70 p-3 shadow-sm sm:p-4" aria-label="Study material finder">
        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <span aria-hidden="true" />
            <div aria-label="Study sections" className="flex items-center gap-1 rounded-xl bg-slate-950/40 p-1">
              {(
                [
                  ['explore', 'Explore'],
                  ['mine', `Meri Study (${myItems.length})`],
                ] as const
              ).map(([key, label]) => (
                <Button
                  stateful
                  variant={tab === key ? 'primary' : 'ghost'}
                  type="button"
                  aria-pressed={tab === key}
                  key={key}
                  onClick={() => setTab(key)}
                  className={`min-w-32 rounded-lg px-5 ${
                    tab === key
                      ? 'shadow-sm shadow-blue-900/20'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  {label}
                </Button>
              ))}
            </div>
            <p className="justify-self-end text-right text-xs text-slate-400">
              {tab === 'explore'
                ? `${visible.length} of ${allItems.length} resources`
                : 'Saved material'}
            </p>
          </div>

          {tab === 'explore' && (
            <>
              <label className="relative block">
                <span className="sr-only">Study material me dhoondo</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Topic, chapter ya teacher dhoondo…"
                  aria-label="Study material me dhoondo"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-10 w-full rounded-xl bg-slate-950/50 py-2 pl-10 pr-3 text-xs text-white outline-none transition placeholder:text-slate-500 focus:ring-2 focus:ring-blue-500/60"
                />
              </label>

              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Material type">
                {shelves.map((s) => {
                  const selected = shelf === s;
                  const count = allItems.filter((item) => itemMatchesShelf(item, s)).length;
                  const material = MATERIAL_CARDS[s];
                  return (
                    <Button
                      stateful
                      variant={selected ? 'primary' : 'secondary'}
                      type="button"
                      data-shelf={s}
                      aria-pressed={selected}
                      key={s}
                      onClick={() => {
                        setShelf(s);
                        if (s !== 'All') {
                          recordShelfUse(currentUser?.id, s);
                          setUsageTick((n) => n + 1);
                        }
                      }}
                      className="h-full min-h-24 w-full flex-col items-start justify-start rounded-xl p-3 text-left"
                    >
                      <span className={selected ? 'text-blue-100' : 'text-blue-400'}>{material.icon}</span>
                      <span className="mt-2 text-sm font-bold">
                        {s === 'All' ? 'All material' : s}
                      </span>
                      <span className={selected ? 'mt-0.5 text-xs text-blue-100/80' : 'mt-0.5 text-xs text-slate-400'}>
                        {material.description} · {count}
                      </span>
                    </Button>
                  );
                })}
              </div>

              {classFilterOptions.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto rounded-lg bg-slate-800/60 p-1 custom-scrollbar" aria-label="Class filters">
                  <Chip
                    selected={classFilter === 'All'}
                    onClick={() => setClassFilter('All')}
                    aria-pressed={classFilter === 'All'}
                  >
                    All Classes
                  </Chip>
                  {classFilterOptions.map((cls) => (
                    <Chip
                      selected={classFilter === cls}
                      key={cls}
                      onClick={() => setClassFilter(cls)}
                      aria-pressed={classFilter === cls}
                    >
                      {cls}
                    </Chip>
                  ))}
                </div>
              )}

              {subjects.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto rounded-lg bg-slate-800/60 p-1 custom-scrollbar" aria-label="Subject filters">
                  {(['All', ...subjects] as const).map((sub) => (
                    <Chip
                      selected={subject === sub}
                      key={sub}
                      onClick={() => setSubject(sub as SubjectName | 'All')}
                      aria-pressed={subject === sub}
                    >
                      {sub}
                    </Chip>
                  ))}
                </div>
              )}

              {(query || shelf !== 'All' || subject !== 'All' || classFilter !== 'All') && (
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setShelf('All');
                      setSubject('All');
                      setClassFilter('All');
                    }}
                    className="text-slate-400 hover:text-slate-100"
                  >
                    Clear filters
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-400">
          {tab === 'explore' ? 'Browse resources' : 'Your collection'}
        </p>
        <h2 className="mt-1 text-lg font-bold text-white">
          {tab === 'explore' ? 'Find the right material and get started.' : 'Continue from where you left off.'}
        </h2>
      </div>

      {/* ------------------------------------------------------- grid */}
      {visible.length === 0 ? (
        <div className="space-y-2 rounded-2xl bg-slate-900/70 p-8 text-center shadow-sm">
          <BookOpen className="mx-auto h-8 w-8 text-slate-600" aria-hidden="true" />
          <p className="text-slate-300 text-sm font-semibold">
            {tab === 'mine'
              ? 'Meri Study abhi khali hai.'
              : examScope.covered || showGeneral
                ? 'Is filter me kuch nahi mila.'
                : `${currentExam} ka bundled material abhi nahi hai.`}
          </p>
          <p className="text-slate-500 text-xs">
            {tab === 'mine'
              ? 'Book Store se koi book lo ya Library kholo — wo yahan apne aap aa jayegi.'
              : examScope.covered || showGeneral
                ? 'Dusra material type, subject ya search try karo.'
                : 'Upar se AI sheet banao, ya general (JEE/NEET) material dikhao — kuch bhi doosre exam ka nahi dikhega.'}
          </p>
          <Button
            variant="primary"
            className="mt-1"

            onClick={() => setCurrentView((tab === 'mine' ? 'book-store' : 'ncert') as never)}
          >
            {tab === 'mine' ? 'Book Store kholo' : 'Library kholo'}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <StaggerList className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((item) => {
            const badge = storeBadge(item);
            const owned = ownedIds.includes(item.id);
            const points = (item.sections || []).reduce((n, s) => n + (s.points?.length || 0), 0);
            // `h-full` on the wrapper too: the article's own h-full needs a
            // parent with a definite height, otherwise the grid stretch never
            // reaches it (audit #10).
            return (
              <StaggerItem key={item.id} className="h-full">
                <motion.article
                  whileHover={{ y: -3 }}
                  className="relative flex h-full flex-col gap-3 rounded-2xl bg-slate-900/75 p-5 shadow-sm transition-[background-color,box-shadow] hover:bg-slate-900 hover:shadow-md"
                >
                  <div className="flex items-start gap-2">
                    <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-blue-300">
                      {item.subject || 'General'} · {item.contentType}
                    </span>
                    <span className="ml-auto whitespace-nowrap text-xs font-medium text-slate-400">
                      {readTimeFor(item)}
                    </span>
                  </div>

                  {/* The body grows so the action row can be pinned to the
                      bottom of every card: titles/descriptions differ in length,
                      so without this the "AI" and "Padho" buttons sit at
                      different heights across a row (audit #10). */}
                  <div className="flex-1">
                    <h2 className="text-[15px] font-bold leading-snug text-white">{item.title}</h2>
                    {item.description && (
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-300">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="truncate">{item.authorName || 'School Connect'}</span>
                    {points > 0 && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span>{points} key points</span>
                      </>
                    )}
                    {item.chapter && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="truncate">{item.chapter}</span>
                      </>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        owned || badge.kind === 'free'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {owned ? 'MERI STUDY' : badge.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="ghost"
                        onClick={() =>
                          triggerAIQuickPrompt(
                            `Give me an interactive quiz and study guide on: ${item.title}`,
                          )
                        }
                        title="AI Study Guide"
                        aria-label={`AI se padho: ${item.title}`}
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Ask AI
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => openGuide(item)}
                        aria-label={`Open ${item.title}`}
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Padho
                      </Button>
                    </div>
                  </div>
                </motion.article>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      {detailSheet}
    </div>
    </DesktopShell>
  </>);
};
