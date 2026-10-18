import React, { useEffect, useMemo, useState } from 'react';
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
import { consumeStudyOpen } from '../../lib/studyHandoff';
import { orderShelvesByUsage, readShelfUsage, recordShelfUse } from '../../lib/shelfUsage';
import { storeBadge } from '../../lib/storeScope';
import { loadOrders } from '../../services/storeService';
import { entitledItemIds } from '../../services/storeService';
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
  /**
   * Bundled guides/notes/formula sheets/concept maps belong to the student's
   * EXAM — they are the same chapter records the Revision Studio shows. This
   * list used to be exam-blind (all 38 chapters, every exam), so switching the
   * exam left the library identical. An exam the bundle does not cover shows
   * the notice below and offers the general (JEE/NEET) material as an opt-in.
   */
  const { scope: examScope, showGeneral, setShowGeneral, keep } = useExamBundledFilter(chapterKnowledge);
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
  }, [chapterKnowledge.length]);

  const shelfUsage = useMemo(
    () => readShelfUsage(currentUser?.id),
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
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">Study library · {currentExam || 'Aapka exam'}</p>
          <h1 className="page-title">Padhai, bina clutter ke.</h1>
          <p className="lede">
            Guides, notes, formula sheets aur concept maps — jo chahiye, use dhoondo aur seedha
            padhna shuru karo.
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn btn-primary" onClick={() => launchAIFormulaSheet(currentExam)}>
            <Sparkles className="ic" aria-hidden="true" />
            AI Formula Sheet
          </button>
          <button type="button" className="btn btn-outline" onClick={() => setCurrentView('book-store' as never)}>
            <Store className="ic" aria-hidden="true" />
            Book Store
          </button>
        </div>
      </section>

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
      <section className="card-desk rounded-2xl p-3 sm:p-4" aria-label="Study material finder">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div aria-label="Study sections" className="seg seg-sm">
              {(
                [
                  ['explore', 'Explore'],
                  ['mine', `Meri Study (${myItems.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  type="button"
                  aria-pressed={tab === key}
                  key={key}
                  onClick={() => setTab(key)}
                  className="seg-btn min-w-32"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="gb-note mb-0 text-right">
              {tab === 'explore'
                ? `${visible.length} of ${allItems.length} resources`
                : 'Saved material'}
            </p>
          </div>

          {tab === 'explore' && (
            <>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="study-search">
                  Study material me dhoondo
                </label>
                <div className="relative">
                  <Search
                    className="ic pointer-events-none absolute"
                    aria-hidden="true"
                    style={{ left: '.75rem', top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    id="study-search"
                    type="text"
                    placeholder="Topic, chapter ya teacher dhoondo…"
                    aria-label="Study material me dhoondo"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="form-control w-full"
                    style={{ paddingLeft: '2.1rem' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Material type">
                {shelves.map((s) => {
                  const selected = shelf === s;
                  const count = allItems.filter((item) => itemMatchesShelf(item, s)).length;
                  const material = MATERIAL_CARDS[s];
                  return (
                    <button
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
                      className="class-card p-3 text-start"
                      style={
                        selected
                          ? { borderColor: 'var(--brand-fill)', background: 'var(--brand-soft)' }
                          : undefined
                      }
                    >
                      <span style={{ color: 'var(--brand-ink)' }} aria-hidden="true">{material.icon}</span>
                      <span className="class-title mt-2" style={{ fontSize: '.95rem' }}>
                        {s === 'All' ? 'All material' : s}
                      </span>
                      <span className="gb-note mb-0 mt-0.5">
                        {material.description} · {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {classFilterOptions.length > 0 && (
                <div className="seg seg-sm" aria-label="Class filters">
                  <button
                    type="button"
                    className="seg-btn"
                    onClick={() => setClassFilter('All')}
                    aria-pressed={classFilter === 'All'}
                  >
                    All Classes
                  </button>
                  {classFilterOptions.map((cls) => (
                    <button
                      type="button"
                      className="seg-btn"
                      key={cls}
                      onClick={() => setClassFilter(cls)}
                      aria-pressed={classFilter === cls}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              )}

              {subjects.length > 0 && (
                <div className="seg seg-sm" aria-label="Subject filters">
                  {(['All', ...subjects] as const).map((sub) => (
                    <button
                      type="button"
                      className="seg-btn"
                      key={sub}
                      onClick={() => setSubject(sub as SubjectName | 'All')}
                      aria-pressed={subject === sub}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}

              {(query || shelf !== 'All' || subject !== 'All' || classFilter !== 'All') && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    onClick={() => {
                      setQuery('');
                      setShelf('All');
                      setSubject('All');
                      setClassFilter('All');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <div>
        <p className="card-eyebrow mb-1">
          {tab === 'explore' ? 'Browse resources' : 'Your collection'}
        </p>
        <h2 className="card-title">
          {tab === 'explore' ? 'Find the right material and get started.' : 'Continue from where you left off.'}
        </h2>
      </div>

      {/* ------------------------------------------------------- grid */}
      {visible.length === 0 ? (
        <section className="card-desk text-center">
          <BookOpen
            className="mx-auto mb-2"
            style={{ width: 30, height: 30, color: 'var(--line-2)' }}
            aria-hidden="true"
          />
          <p className="card-title">
            {tab === 'mine'
              ? 'Meri Study abhi khali hai.'
              : examScope.covered || showGeneral
                ? 'Is filter me kuch nahi mila.'
                : `${currentExam} ka bundled material abhi nahi hai.`}
          </p>
          <p className="gb-note" style={{ maxWidth: '52ch', margin: '0 auto' }}>
            {tab === 'mine'
              ? 'Book Store se koi book lo ya Library kholo — wo yahan apne aap aa jayegi.'
              : examScope.covered || showGeneral
                ? 'Dusra material type, subject ya search try karo.'
                : 'Upar se AI sheet banao, ya general (JEE/NEET) material dikhao — kuch bhi doosre exam ka nahi dikhega.'}
          </p>
          <button
            type="button"
            className="btn btn-primary mt-3"
            onClick={() => setCurrentView((tab === 'mine' ? 'book-store' : 'ncert') as never)}
          >
            {tab === 'mine' ? 'Book Store kholo' : 'Library kholo'}
            <ArrowRight className="ic" aria-hidden="true" />
          </button>
        </section>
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
                  className="card-desk relative flex h-full flex-col gap-3 rounded-2xl p-5"
                >
                  <div className="flex items-start gap-2">
                    <span className="chip chip-quiet">
                      {item.subject || 'General'} · {item.contentType}
                    </span>
                    <span className="ml-auto whitespace-nowrap gb-note">
                      {readTimeFor(item)}
                    </span>
                  </div>

                  {/* The body grows so the action row can be pinned to the
                      bottom of every card: titles/descriptions differ in length,
                      so without this the "AI" and "Padho" buttons sit at
                      different heights across a row (audit #10). */}
                  <div className="flex-1">
                    <h2 className="class-title leading-snug">{item.title}</h2>
                    {item.description && (
                      <p className="gb-note mt-1.5 mb-0 line-clamp-3">{item.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 gb-note">
                    <span className="truncate">{item.authorName || 'School Connect'}</span>
                    {points > 0 && (
                      <>
                        <span>·</span>
                        <span>{points} key points</span>
                      </>
                    )}
                    {item.chapter && (
                      <>
                        <span>·</span>
                        <span className="truncate">{item.chapter}</span>
                      </>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className={`chip ${owned || badge.kind === 'free' ? 'chip-emerald' : 'chip-marking'}`}>
                      {owned ? 'MERI STUDY' : badge.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() =>
                          triggerAIQuickPrompt(
                            `Give me an interactive quiz and study guide on: ${item.title}`,
                          )
                        }
                        title="AI Study Guide"
                        aria-label={`AI se padho: ${item.title}`}
                      >
                        <Sparkles className="ic" aria-hidden="true" />
                        Ask AI
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openGuide(item)}
                        aria-label={`Open ${item.title}`}
                      >
                        <BookOpen className="ic" aria-hidden="true" />
                        Padho
                      </button>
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
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(20, 30, 24, .55)' }}
            onClick={() => setOpenItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label={openItem.title}
              className="card-desk w-full max-w-2xl max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-start gap-3 pb-3" style={{ borderBottom: '1px solid var(--line-soft)' }}>
                <div className="min-w-0">
                  <span className="chip chip-quiet">
                    {openItem.subject || 'General'} • {openItem.contentType}
                  </span>
                  <h2 className="card-title mt-1">{openItem.title}</h2>
                  <p className="gb-note mt-0.5 mb-0">
                    {openItem.authorName || 'School Connect'}
                    {openItem.classLevel ? ` · ${openItem.classLevel}` : ''}
                    {openItem.chapter ? ` · ${openItem.chapter}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  onClick={() => setOpenItem(null)}
                  aria-label="Band karo"
                >
                  <X className="ic" aria-hidden="true" />
                </button>
              </div>

              {openItem.description && (
                <p className="inset-panel p-3.5 text-xs leading-relaxed">
                  {openItem.description}
                </p>
              )}

              {(openItem.sections || []).map((section, idx) => (
                <div key={`${section.heading}-${idx}`} className="space-y-1.5 mt-3">
                  <h3 className="card-eyebrow mb-0 flex items-center gap-2">
                    <CheckCircle2 className="ic" aria-hidden="true" style={{ color: 'var(--brand-ink)' }} />
                    {section.heading}
                  </h3>
                  {section.body && <p className="inset-panel p-3 gb-note mb-0">{section.body}</p>}
                  {(section.points || []).map((point, pIdx) => (
                    <div key={pIdx} className="inset-panel p-2.5 flex items-start gap-2">
                      <span
                        className="mt-1 shrink-0"
                        style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--brand-fill)' }}
                        aria-hidden="true"
                      />
                      <span className="gb-note mb-0 font-mono">{point}</span>
                    </div>
                  ))}
                </div>
              ))}

              {(openItem.rating || 0) > 0 && (
                <p className="flex items-center gap-1.5 gb-note" style={{ color: 'var(--warn-ink)' }}>
                  <Star className="ic" aria-hidden="true" style={{ fill: 'currentColor' }} />
                  {Number(openItem.rating).toFixed(1)}
                  {openItem.totalRatings ? ` · ${openItem.totalRatings} rating` : ''}
                </p>
              )}

              <div
                className="flex flex-col sm:flex-row sm:items-center gap-2 mt-4 pt-3"
                style={{ borderTop: '1px solid var(--line-soft)' }}
              >
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    triggerAIQuickPrompt(
                      `Generate 5 challenging practice questions with full explanations based on: ${openItem.title}`,
                    );
                    setOpenItem(null);
                  }}
                >
                  <Sparkles className="ic" aria-hidden="true" />
                  Practice with Connect AI
                </button>
                {(openItem.url || ownedIds.includes(openItem.id)) && (
                  <button type="button" className="btn btn-outline" onClick={() => void openFile(openItem)}>
                    <ExternalLink className="ic" aria-hidden="true" />
                    PDF / file kholo ↗
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-quiet sm:ml-auto"
                  onClick={() => {
                    setOpenItem(null);
                    setOpenFileNote('');
                  }}
                >
                  Band karo
                </button>
                {openFileNote && (
                  <p role="status" className="form-warn mb-0">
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
