import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import type { ResourceItem, SubjectName } from '../../types';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { contentUrlFor } from '../../services/storeService';
import { itemMatchesShelf, libraryClassesFor, LIBRARY_SHELVES, visibleLibraryItems, type LibraryShelf } from '../../lib/libraryScope';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { buildAllChapterResources } from '../../lib/chapterContent';
import { consumeStudyOpen } from '../../lib/studyHandoff';
import { orderShelvesByUsage, readShelfUsage, recordShelfUse } from '../../lib/shelfUsage';
import { storeBadge } from '../../lib/storeScope';
import { loadOrders } from '../../services/storeService';
import { entitledItemIds } from '../../services/storeService';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { StaggerItem, StaggerList } from '../ui/animations';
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

export const StudyHub: React.FC = () => {
  const { currentUser, marketplaceItems, currentExam, triggerAIQuickPrompt, launchAIFormulaSheet, setCurrentView } =
    useApp();

  const [tab, setTab] = useState<'explore' | 'mine'>('explore');
  const [shelf, setShelf] = useState<string>('All');
  const [subject, setSubject] = useState<SubjectName | 'All'>('All');
  const [classFilter, setClassFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  // Shelf chips ka apna hisaab: jo zyada use hota hai wo pehle (per account).
  const [usageTick, setUsageTick] = useState(0);
  const [openItem, setOpenItem] = useState<StudyItem | null>(null);
  const [openFileNote, setOpenFileNote] = useState('');
  const [ownedIds, setOwnedIds] = useState<string[]>([]);

  // Bundled chapter library (main): JSON se ek baar load hote hain.
  const { items: chapterKnowledge } = useChapterKnowledge();
  const chapterItems = useMemo<StudyItem[]>(
    () => buildAllChapterResources(chapterKnowledge) as StudyItem[],
    [chapterKnowledge],
  );

  /**
   * Cross-screen handoff: mind map / chapter links / revision deck ne "Study me
   * kholo" bheja ho to us shelf par khulo aur (mil jaye to) wahi item kholo —
   * `sc_<knowledgeId>_<kind>` id se match hota hai.
   */
  useEffect(() => {
    if (!chapterItems.length) return;
    const req = consumeStudyOpen();
    if (!req) return;
    const suffix =
      req.kind === 'formulas' ? '_formulas' : req.kind === 'map' ? '_map' : req.kind === 'notes' ? '_notes' : '_guide';
    const shelfForKind: Record<string, string> = {
      guide: 'Guides',
      notes: 'Notes',
      formulas: 'Formula Sheets',
      map: 'Concept Maps',
    };
    setTab('explore');
    setShelf(shelfForKind[req.kind] || 'All');
    const item = allItems.find((it) => it.id === `sc_${req.knowledgeId}${suffix}`);
    if (item) setOpenItem(item);
    // Sirf ek baar — request consume ho chuki hai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterItems]);

  const shelfUsage = useMemo(
    () => readShelfUsage(currentUser?.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentUser?.id, usageTick],
  );
  const shelves = useMemo(() => orderShelvesByUsage(LIBRARY_SHELVES, shelfUsage), [shelfUsage]);

  // Meri Study = student ne jo liya/kharida (Book Store orders + purchasedItems).
  useEffect(() => {
    const local = loadOrders(currentUser?.id || 'guest');
    const merged = Array.from(
      new Set([...(currentUser?.purchasedItems || []), ...entitledItemIds(local)]),
    );
    setOwnedIds(merged);
  }, [currentUser?.id, currentUser?.purchasedItems]);

  /**
   * Ek hi list: bundled editorial material + teacher/admin uploads (marketplace
   * store). Duplicate id ek hi baar — Library me jo hai wahi yahan.
   */
  const allItems = useMemo<StudyItem[]>(() => {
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

  const subjects = useMemo(() => {
    const found = new Set<string>();
    allItems.forEach((i) => {
      if (i.subject) found.add(i.subject);
    });
    return [...found].sort();
  }, [allItems]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFilterOptions.join('|'), ownClass]);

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
  const myItems = useMemo(
    () => allItems.filter((i) => ownedIds.includes(i.id)),
    [allItems, ownedIds],
  );

  const visible = tab === 'mine' ? myItems : exploreItems;

  const openGuide = (item: StudyItem) => {
    setOpenItem(item);
    setOpenFileNote('');
  };

  /**
   * File kholo — paid/school material ka link private table me rehta hai (RLS
   * sirf kharidne wale ko deta hai), isliye seedha `item.url` par bharosa
   * nahi karte.
   */
  const openFile = async (item: StudyItem) => {
    const url = await contentUrlFor(item);
    if (!url) {
      setOpenFileNote('Is material ka file link abhi nahi hai — author se poocho.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-3 pb-8">
      {/* Focused Study home: one clear purpose, two deliberate actions, then a compact finder. */}
      <header className="rounded-2xl bg-slate-900/70 p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em]">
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
            <p className="justify-self-end text-right text-[11px] text-slate-400">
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
                      <span className={selected ? 'mt-0.5 text-[11px] text-blue-100/80' : 'mt-0.5 text-[11px] text-slate-400'}>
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
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-400">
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
              : 'Is filter me kuch nahi mila.'}
          </p>
          <p className="text-slate-500 text-xs">
            {tab === 'mine'
              ? 'Book Store se koi book lo ya Library kholo — wo yahan apne aap aa jayegi.'
              : 'Dusra material type, subject ya search try karo.'}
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
                    <span className="rounded-full bg-blue-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-blue-300">
                      {item.subject || 'General'} · {item.contentType}
                    </span>
                    <span className="ml-auto whitespace-nowrap text-[11px] font-medium text-slate-400">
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
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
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
    </div>
  );
};
