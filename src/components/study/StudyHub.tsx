import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import type { ResourceItem, SubjectName } from '../../types';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { contentUrlFor } from '../../services/storeService';
import { itemMatchesShelf, LIBRARY_SHELVES, visibleLibraryItems } from '../../lib/libraryScope';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { buildAllChapterResources } from '../../lib/chapterContent';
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
  Library,
  Star,
  ArrowRight,
  CheckCircle2,
  Layers,
  Store,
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

const ICON_FOR: Record<string, React.ReactNode> = {
  Guides: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />,
  Notes: <FileText className="w-3.5 h-3.5" aria-hidden="true" />,
  'Concept Maps': <Network className="w-3.5 h-3.5" aria-hidden="true" />,
  'Formula Sheets': <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />,
  'Lecture Notes': <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />,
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

  const matches = (item: StudyItem) => {
    if (shelf !== 'All' && !itemMatchesShelf(item, shelf as never)) return false;
    if (subject !== 'All' && item.subject !== subject) return false;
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

  const exploreItems = useMemo(() => allItems.filter(matches), [allItems, shelf, subject, query]);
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
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* ---------------------------------------------------------- header */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-950/70 via-slate-900 to-indigo-950 border border-blue-500/30 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Study
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                {currentExam || 'Aapka exam'} • {allItems.length} material
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              Padho, revise karo, practice karo — sab ek jagah
            </h1>
            <p className="text-xs text-slate-300">
              Guides, notes, formula sheets, concept maps aur practice — Library aur Book Store se
              seedha yahan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <button
              type="button"
              onClick={() => launchAIFormulaSheet(currentExam)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition"
            >
              <Sparkles className="w-4 h-4 text-blue-200" aria-hidden="true" />
              AI Formula Sheet
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('book-store' as never)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition"
            >
              <Store className="w-4 h-4 text-amber-300" aria-hidden="true" />
              Book Store
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('ncert' as never)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition"
            >
              <Library className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              Library
            </button>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------- tabs + filters */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 shadow-sm">
        {/* Tabs (Explore | Meri Study) exactly beech me — 3-column grid par
            pehla column sirf spacer hai aur search aakhri me, isliye tabs
            screen ke centre par hi rehte hain (dono side barabar jagah). */}
        <div className="flex flex-col sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center gap-3">
          <div
            aria-hidden="true"
            className="hidden sm:block order-3 sm:order-1"
          />
          <div className="order-1 sm:order-2 mx-auto flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700">
            {(
              [
                ['explore', 'Explore'],
                ['mine', `Meri Study (${myItems.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-pressed={tab === key}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  tab === key ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative order-2 sm:order-3 w-full sm:w-72 sm:justify-self-end">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Topic, chapter ya teacher dhoondo…"
              aria-label="Study material me dhoondo"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {tab === 'explore' && (
          <>
            {/* Shelves — wahi jo Library me hain */}
            <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
              {shelves.map((s) => {
                const count = allItems.filter((i) => itemMatchesShelf(i, s)).length;
                return (
                  <button
                    key={s}
                    type="button"
                    data-shelf={s}
                    title={
                      s === 'All' || !shelfUsage[s]
                        ? s
                        : `${s} — tumne ${shelfUsage[s]} baar khola, isliye aage hai`
                    }
                    onClick={() => {
                      setShelf(s);
                      // Jo chip chala wo aage aa jaye — agli baar pehle wahi.
                      if (s !== 'All') {
                        recordShelfUse(currentUser?.id, s);
                        setUsageTick((n) => n + 1);
                      }
                    }}
                    aria-pressed={shelf === s}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap transition ${
                      shelf === s
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    {ICON_FOR[s] || <Layers className="w-3.5 h-3.5" aria-hidden="true" />}
                    {s}
                    {count > 0 && <span className="text-[10px] text-slate-400">{count}</span>}
                  </button>
                );
              })}
            </div>

            {subjects.length > 0 && (
              <div className="flex items-center gap-1.5 bg-slate-800/60 p-1 rounded-lg border border-slate-700 overflow-x-auto custom-scrollbar">
                {(['All', ...subjects] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubject(sub as SubjectName | 'All')}
                    aria-pressed={subject === sub}
                    className={`px-3 py-1 rounded-md text-xs whitespace-nowrap transition ${
                      subject === sub
                        ? 'bg-slate-700 text-blue-300 font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ------------------------------------------------------- grid */}
      {visible.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl space-y-2">
          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" aria-hidden="true" />
          <p className="text-slate-300 text-sm font-semibold">
            {tab === 'mine'
              ? 'Meri Study abhi khali hai.'
              : 'Is filter me kuch nahi mila.'}
          </p>
          <p className="text-slate-500 text-xs">
            {tab === 'mine'
              ? 'Book Store se koi book lo ya Library kholo — wo yahan apne aap aa jayegi.'
              : 'Dusra shelf, subject ya search try karo.'}
          </p>
          <button
            type="button"
            onClick={() => setCurrentView((tab === 'mine' ? 'book-store' : 'ncert') as never)}
            className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold"
          >
            {tab === 'mine' ? 'Book Store kholo' : 'Library kholo'}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <StaggerList className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((item) => {
            const badge = storeBadge(item);
            const owned = ownedIds.includes(item.id);
            const points = (item.sections || []).reduce((n, s) => n + (s.points?.length || 0), 0);
            return (
              <StaggerItem key={item.id}>
                <motion.article
                  whileHover={{ y: -3 }}
                  className="relative h-full p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-blue-500/40 transition flex flex-col gap-3 shadow-sm"
                >
                  <div className="flex items-start gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      {item.subject || 'General'} • {item.contentType}
                    </span>
                    <span className="ml-auto text-[11px] font-mono text-slate-400 whitespace-nowrap">
                      {readTimeFor(item)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>
                    {item.description && (
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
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

                  <div className="mt-auto flex items-center gap-2 pt-3 border-t border-slate-800">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        owned || badge.kind === 'free'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {owned ? 'MERI STUDY' : badge.label}
                    </span>
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          triggerAIQuickPrompt(
                            `Give me an interactive quiz and study guide on: ${item.title}`,
                          )
                        }
                        className="p-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 transition"
                        title="AI Study Guide"
                        aria-label={`AI se padho: ${item.title}`}
                      >
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openGuide(item)}
                        aria-label={`Open ${item.title}`}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition flex items-center gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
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
                  <span className="text-[11px] font-bold text-blue-400 uppercase tracking-wider">
                    {openItem.subject || 'General'} • {openItem.contentType}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">{openItem.title}</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {openItem.authorName || 'School Connect'}
                    {openItem.classLevel ? ` · ${openItem.classLevel}` : ''}
                    {openItem.chapter ? ` · ${openItem.chapter}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenItem(null)}
                  aria-label="Band karo"
                  className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {openItem.description && (
                <p className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                  {openItem.description}
                </p>
              )}

              {(openItem.sections || []).map((section, idx) => (
                <div key={`${section.heading}-${idx}`} className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    {section.heading}
                  </h4>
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
                <p className="flex items-center gap-1.5 text-[11px] text-amber-300">
                  <Star className="w-3.5 h-3.5 fill-amber-300" aria-hidden="true" />
                  {Number(openItem.rating).toFixed(1)}
                  {openItem.totalRatings ? ` · ${openItem.totalRatings} rating` : ''}
                </p>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    triggerAIQuickPrompt(
                      `Generate 5 challenging practice questions with full explanations based on: ${openItem.title}`,
                    );
                    setOpenItem(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  Practice with Connect AI
                </button>
                {(openItem.url || ownedIds.includes(openItem.id)) && (
                  <button
                    type="button"
                    onClick={() => void openFile(openItem)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF / file kholo ↗
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenItem(null);
                    setOpenFileNote('');
                  }}
                  className="sm:ml-auto px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-medium transition"
                >
                  Band karo
                </button>
                {openFileNote && (
                  <p role="status" className="text-[11px] text-amber-300">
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
