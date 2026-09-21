import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { trackEvent } from '../../lib/analytics';
import { isSafeExternalUrl, safeExternalUrl } from '../../lib/validate';
import { ResourceItem, SubjectName } from '../../types';
import {
  ShoppingBag,
  Search,
  Download,
  CreditCard,
  Star,
  FileText,
  BadgeCheck,
  X,
  CheckCircle2,
  BookOpen,
  Network,
  ChevronRight,
  Library,
} from 'lucide-react';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { STUDY_REPOSITORY_ITEMS } from '../../data/studyRepository';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { buildAllChapterResources, knowledgeIdOfResource } from '../../lib/chapterContent';
import { requestStudyOpen } from '../../lib/studyHandoff';
import { fetchSharedMarketplace } from '../../services/marketplaceService';
import { isDemoUser } from '../../lib/userScope';
import type { ExamType } from '../../types';

// Exam -> subjects mapping for auto filter
const EXAM_SUBJECTS: Record<string, Array<'Physics' | 'Chemistry' | 'Mathematics' | 'Biology'>> = {
  'JEE Main': ['Physics', 'Chemistry', 'Mathematics'],
  'JEE Advanced': ['Physics', 'Chemistry', 'Mathematics'],
  'NEET UG': ['Physics', 'Chemistry', 'Biology'],
  'Boards': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  'CBSE Class 12': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  'CBSE Class 11': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  'CBSE Class 10': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  'CUET UG': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  'NDA / CDS': ['Mathematics', 'Physics', 'Chemistry', 'Biology'],
  'SSC CGL': ['Mathematics'],
  'UPSC CSE': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  'Other': ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
};

function subjectsForExam(exam?: string): Array<'Physics' | 'Chemistry' | 'Mathematics' | 'Biology'> {
  if (!exam) return ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  return EXAM_SUBJECTS[exam] || EXAM_SUBJECTS['Other'];
}


type CollectionFilter = 'All Resources' | 'Guides' | 'Notes' | 'Concept Maps' | 'Formula Sheets' | 'Practice';
type SubjectFilter = 'All Subjects' | SubjectName;

const COLLECTIONS: CollectionFilter[] = ['All Resources', 'Guides', 'Notes', 'Concept Maps', 'Formula Sheets', 'Practice'];
const SUBJECTS: SubjectFilter[] = ['All Subjects', 'Physics', 'Chemistry', 'Mathematics', 'Biology'];

const belongsToCollection = (item: ResourceItem, collection: CollectionFilter): boolean => {
  if (collection === 'All Resources') return true;
  if (collection === 'Guides') return item.contentType === 'Guide' || item.contentType === 'Course';
  if (collection === 'Notes') return item.contentType === 'Notes';
  if (collection === 'Concept Maps') return item.contentType === 'Concept Map';
  if (collection === 'Formula Sheets') return item.contentType === 'Formula Sheet';
  return item.contentType === 'Practice Set' || item.contentType === 'Test Series';
};

export const StudentMarketplaceView: React.FC = () => {
  const { marketplaceItems, currentUser, updateUserProfile, setCurrentView, institution, currentExam } = useApp();
  const isReal = !isDemoUser(currentUser);
  // Per-chapter editorial material (guide / notes / formula sheet / concept map)
  // generated from the bundled knowledge base; arrives async in its own chunk.
  const { items: knowledge } = useChapterKnowledge();
  const chapterResources = useMemo(() => buildAllChapterResources(knowledge), [knowledge]);

  const [search, setSearch] = useState('');
  const [collection, setCollection] = useState<CollectionFilter>('All Resources');
  const [subject, setSubject] = useState<SubjectFilter>('All Subjects');
  const [tab, setTab] = useState<'browse' | 'library'>('browse');
  const [selectedItem, setSelectedItem] = useState<ResourceItem | null>(null);
  const [confirmItem, setConfirmItem] = useState<ResourceItem | null>(null);
  const [purchaseDone, setPurchaseDone] = useState<ResourceItem | null>(null);

  const purchased = currentUser.purchasedItems || [];
  // REAL marketplace read path: bundled editorial items + apni listings ke
  // alawa ab SERVER se shared rows bhi — platform ka audience-'all' content
  // (Official) aur apne institute ke teachers ka content. Server hi scoping
  // karta hai; client sirf merge + dedupe karta hai (own > shared > bundled).
  const [sharedItems, setSharedItems] = useState<ResourceItem[]>([]);
  React.useEffect(() => {
    let alive = true;
    void (async () => {
      const res = await fetchSharedMarketplace(currentUser as unknown as Record<string, unknown>);
      if (alive && res.ok && res.items) setSharedItems(res.items);
    })();
    return () => {
      alive = false;
    };
  }, [currentUser.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const allItems = useMemo(() => {
    const seen = new Set<string>();
    const merged: ResourceItem[] = [];
    const push = (list: ResourceItem[]) => {
      for (const item of list) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    };
    push(marketplaceItems);
    push(sharedItems);
    // Bundled editorial chapter material (guides, notes, formula sheets, concept
    // maps for every chapter) is real content for every account.
    push(chapterResources);
    // The sample STUDY_REPOSITORY_ITEMS are demo-only; real users see only
    // published + bundled editorial content.
    if (isDemoUser(currentUser)) push(STUDY_REPOSITORY_ITEMS);
    return merged;
  }, [marketplaceItems, sharedItems, chapterResources, currentUser]);

  // ── Auto subject list based on user ──────────────────────────────────
  const availableSubjects = React.useMemo(() => {
    // If institute-linked student: subjects from institute's faculty roster
    if (currentUser.institutionId && currentUser.institutionId !== 'indep' && institution?.enrolledTeachers?.length) {
      const uniq = new Set<string>();
      for (const t of institution.enrolledTeachers) {
        const s = (t.subject || '').trim();
        if (s && ['Physics','Chemistry','Mathematics','Biology'].includes(s)) uniq.add(s);
      }
      if (uniq.size) return ['All Subjects', ...Array.from(uniq)] as const;
      // fallback: subjects from institution batches' exams
      const batchExams = new Set<string>();
      for (const b of institution.batches || []) if (b.targetExam) batchExams.add(b.targetExam);
      const subjSet = new Set<string>();
      for (const ex of batchExams) for (const s of subjectsForExam(ex)) subjSet.add(s);
      if (subjSet.size) return ['All Subjects', ...Array.from(subjSet)] as const;
    }
    // Independent or no faculty: subjects from currentExam / targetExam
    const exam = (currentUser as any).targetExam || currentExam;
    const subs = subjectsForExam(exam);
    return ['All Subjects', ...subs] as const;
  }, [currentUser.institutionId, currentUser, institution?.enrolledTeachers, institution?.batches, currentExam]);

  // Auto-select first relevant subject if current selection not in available list
  React.useEffect(() => {
    // @ts-ignore availableSubjects is const array
    if (!availableSubjects.includes(subject)) {
      setSubject('All Subjects');
    }
  }, [availableSubjects]); // eslint-disable-line react-hooks/exhaustive-deps
  const libraryItems = useMemo(
    () => allItems.filter((item) => purchased.includes(item.id)),
    [allItems, purchased]
  );

  // Topic search covers the actual content vocabulary, not only card titles.
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (!belongsToCollection(item, collection)) return false;
      if (subject !== 'All Subjects' && item.subject !== subject) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.tag,
        item.authorName,
        item.contentType,
        item.subject,
        item.description,
        ...(item.topics || []),
        ...(item.sections || []).flatMap((section) => [section.heading, section.body, ...(section.points || [])]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allItems, search, collection, subject]);

  const isFree = (item: ResourceItem) => String(item.price ?? '').trim().toLowerCase() === 'free';
  const alreadyOwned = (item: ResourceItem) => purchased.includes(item.id);

  const confirmPurchase = () => {
    if (!confirmItem) return;
    const next = purchased.includes(confirmItem.id)
      ? purchased
      : [...purchased, confirmItem.id];
    updateUserProfile({ purchasedItems: next });
    setPurchaseDone(confirmItem);
    setConfirmItem(null);
    trackEvent('marketplace_purchase', { itemId: confirmItem.id, price: confirmItem.price });
    // Fire a (best-effort) receipt email to the buyer if their email is set.
    // M5: the endpoint requires the buyer's own session (receipts only go to
    // the signed-in account's address), so authorizedFetch() carries whichever
    // credential this login produced and retries once if it went stale — a
    // receipt used to fail silently with a 401 for exactly that reason.
    if (currentUser.email) {
      const item = confirmItem;
      void (async () => {
        try {
          const { authorizedFetch } = await import('../../services/serverAuth');
          // Best-effort receipt email: even a 401 must never block the purchase
          // itself. `profile` is what lets authorizedFetch re-mint an app
          // session when that (not a Supabase JWT) is the credential in play.
          await authorizedFetch(
            '/api/marketplace/purchase',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: currentUser.email, itemTitle: item.title, price: item.price }),
            },
            { profile: currentUser as unknown as Record<string, unknown> }
          ).catch(() => {});
        } catch {
          // ignore — email is best-effort, never break the purchase UI
        }
      })();
    }
  };

  const accessNow = (item: ResourceItem) => {
    // Free/owned access instantly — record it in the library AND open the
    // material. The old CTA only showed a toast, so "Access now" never actually
    // exposed a guide, map or note.
    if (!purchased.includes(item.id)) {
      updateUserProfile({ purchasedItems: [...purchased, item.id] });
      setPurchaseDone(item);
    }
    setSelectedItem(item);
    trackEvent('marketplace_access', { itemId: item.id, price: item.price });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-500/30 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Study Repository
              </span>
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                New
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
              Browse Study Guides, Notes &amp; Concept Maps ({allItems.length})
            </h1>
            <p className="text-xs text-slate-300">
              {isReal ? (
                currentUser.institutionId && currentUser.institutionId !== 'indep'
                  ? `Aap ${institution?.name || 'apne institute'} se linked ho — yahan ${availableSubjects.filter(s=>s!=='All Subjects').join(', ') || 'aapke school ke'} subjects dikh rahe hain (auto).`
                  : `Independent candidate — aapne ${currentExam} select kiya hai, isliye ${availableSubjects.filter(s=>s!=='All Subjects').join(', ')} subjects auto dikh rahe hain.`
              ) : 'Search topic-level content, filter by subject, and open every included resource directly.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-emerald-400" />
            <span className="text-xs text-slate-300">
              {purchased.length} item{purchased.length === 1 ? '' : 's'} in your library
            </span>
          </div>
        </div>
      </div>

      {/* Browse / Library tabs */}
      <div className="flex items-center gap-2 text-xs font-semibold">
        <button
          onClick={() => setTab('browse')}
          className={`px-3.5 py-1.5 rounded-lg transition ${tab === 'browse' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Browse All
        </button>
        <button
          onClick={() => setTab('library')}
          className={`px-3.5 py-1.5 rounded-lg transition ${tab === 'library' ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'}`}
        >
          My Library ({purchased.length})
        </button>
      </div>

      {tab === 'library' ? (
        libraryItems.length === 0 ? (
          <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
            <ShoppingBag className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-white">Your library is empty</p>
            <p className="text-slate-400 text-xs">Free materials land here instantly; paid ones appear here after checkout.</p>
            <button
              onClick={() => setTab('browse')}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              Browse materials
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {libraryItems.map((item) => (
              <div key={item.id} className="flex flex-col p-4 rounded-xl bg-slate-900 border border-emerald-500/30 shadow-sm">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded self-start">
                  {item.contentType}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="mt-2 text-left text-sm font-bold text-white leading-snug line-clamp-3 hover:text-emerald-300"
                  aria-label={`Open ${item.title}`}
                >
                  {item.title}
                </button>
                <p className="mt-1 text-[11px] text-slate-400">
                  by {item.authorName} • {item.tag}
                  {item.isOfficial && <span className="ml-1.5 text-indigo-300 font-semibold">✓ Official</span>}
                </p>
                <div className="mt-auto pt-4">
                  <button
                    type="button"
                    onClick={() => setSelectedItem(item)}
                    className="flex items-center justify-center gap-2 text-xs font-bold text-white w-full py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 transition"
                  >
                    <BookOpen className="w-4 h-4" />
                    Open resource
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
      <>
      {/* Search + Filter */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5">
          <Search className="w-4 h-4 text-slate-500 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search topics, chapters, subjects or authors…"
            aria-label="Search Study Repository topics"
            className="bg-transparent text-sm text-slate-200 placeholder:text-slate-500 outline-none flex-1 min-w-0"
          />
          {search && (
            <button onClick={() => setSearch('')} className="text-slate-500 hover:text-slate-300" aria-label="Clear search">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="space-y-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 flex-wrap text-xs font-semibold" aria-label="Repository collections">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">Collections</span>
            {COLLECTIONS.map((name) => (
              <button
                key={name}
                onClick={() => setCollection(name)}
                aria-pressed={collection === name}
                className={`px-3.5 py-1.5 rounded-lg transition ${
                  collection === name ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-wrap text-xs font-semibold" aria-label="Filter repository by subject">
            <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">Subject</span>
            {availableSubjects.map((name) => (
              <button
                key={name}
                onClick={() => setSubject(name as SubjectFilter)}
                aria-pressed={subject === name}
                className={`px-3 py-1.5 rounded-lg border transition ${
                  subject === name
                    ? 'bg-blue-600/25 border-blue-500 text-blue-100 font-bold'
                    : 'border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid */}
      {filteredItems.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
          <ShoppingBag className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-slate-200 text-sm font-bold">{!isDemoUser(currentUser) ? 'Study Repository khali hai — koi fake data nahi' : 'No study materials match your search.'}</p>
          <p className="text-slate-400 text-xs">{!isDemoUser(currentUser) ? 'Aapne koi material publish nahi kiya. Admin console se official notes publish hote hi yahan dikhenge. Fresh deploy = 0.' : 'No study materials match your search.'}</p>
          <button
            onClick={() => { setSearch(''); setCollection('All Resources'); setSubject('All Subjects'); }}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const free = isFree(item);
            const owned = alreadyOwned(item);
            return (
              <div
                key={item.id}
                className="flex flex-col p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm hover:border-emerald-500/40 hover:shadow-lg hover:shadow-emerald-900/20 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        {item.contentType}
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-black text-white shrink-0">{item.price}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  aria-label={`Open ${item.title}`}
                  className="mt-3 text-left text-sm font-bold text-white leading-snug line-clamp-3 hover:text-emerald-300 focus:outline-none focus:text-emerald-300"
                >
                  {item.title}
                </button>

                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  {item.subject && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-blue-950/50 text-blue-300 border border-blue-500/30">
                      {item.subject}
                    </span>
                  )}
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                    {item.tag}
                  </span>
                  {item.isOfficial && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/40 inline-flex items-center gap-1">
                      <BadgeCheck className="w-3 h-3" /> Official
                    </span>
                  )}
                  {Number(item.rating) > 0 && (
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      {item.rating}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] text-slate-300 truncate">by {item.authorName}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 shrink-0">
                    {Number(item.downloads) > 0 ? `${item.downloads} downloads` : 'New'}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2">
                  {owned ? (
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 w-full justify-center py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20"
                    >
                      <BookOpen className="w-4 h-4" />
                      Open from Library
                    </button>
                  ) : free ? (
                    <button
                      onClick={() => accessNow(item)}
                      className="flex items-center justify-center gap-2 text-xs font-bold text-white w-full py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 transition active:scale-[0.98]"
                    >
                      <BookOpen className="w-4 h-4" />
                      Open &amp; Save to Library
                    </button>
                  ) : (
                    <button
                      onClick={() => setConfirmItem(item)}
                      className="flex items-center justify-center gap-2 text-xs font-bold text-white w-full py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition active:scale-[0.98]"
                    >
                      <CreditCard className="w-4 h-4" />
                      Buy Now · {item.price}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      </>
      )}

      {/* Resource detail reader — cards and "Access" now open real content. */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-labelledby="repository-detail-title"
          onClick={() => setSelectedItem(null)}
        >
          <article
            className="w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-slate-900 border border-emerald-500/30 shadow-2xl flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="p-5 border-b border-slate-800 bg-gradient-to-r from-emerald-950/70 to-slate-900 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                {selectedItem.contentType === 'Concept Map' ? (
                  <Network className="w-5 h-5 text-emerald-300" />
                ) : (
                  <BookOpen className="w-5 h-5 text-emerald-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-emerald-300">{selectedItem.contentType}</span>
                  {selectedItem.subject && <span className="text-blue-300">{selectedItem.subject}</span>}
                  {selectedItem.isOfficial && (
                    <span className="rounded bg-indigo-500/15 border border-indigo-500/40 px-1.5 py-0.5 text-indigo-300 inline-flex items-center gap-1">
                      <BadgeCheck className="w-3 h-3" /> Official
                    </span>
                  )}
                  {selectedItem.isBundled && (
                    <span className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-slate-300">Included resource</span>
                  )}
                </div>
                <h2 id="repository-detail-title" className="mt-1 text-lg sm:text-xl font-black text-white leading-snug">
                  {selectedItem.title}
                </h2>
                <p className="mt-1 text-xs text-slate-400">by {selectedItem.authorName} • {selectedItem.tag}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                aria-label="Close resource"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
              {selectedItem.description && (
                <p className="text-sm text-slate-200 leading-relaxed">{selectedItem.description}</p>
              )}

              {(selectedItem.topics || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="Topics covered">
                  {selectedItem.topics!.map((topic) => (
                    <span key={topic} className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-300">
                      {topic}
                    </span>
                  ))}
                </div>
              )}

              {(selectedItem.sections || []).length > 0 ? (
                <div className={selectedItem.contentType === 'Concept Map' ? 'grid sm:grid-cols-2 gap-3' : 'space-y-3'}>
                  {selectedItem.sections!.map((section, index) => (
                    <section
                      key={`${section.heading}_${index}`}
                      className="rounded-xl bg-slate-950/55 border border-slate-800 p-4"
                    >
                      <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                        {selectedItem.contentType === 'Concept Map' ? (
                          <Network className="w-4 h-4 text-purple-300" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-emerald-300" />
                        )}
                        {section.heading}
                      </h3>
                      {section.body && <p className="mt-2 text-xs leading-relaxed text-slate-300">{section.body}</p>}
                      {(section.points || []).length > 0 && (
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                          {section.points!.map((point) => (
                            <li key={point} className="flex items-start gap-2">
                              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-amber-950/25 border border-amber-500/25 p-4 text-xs text-amber-200">
                  This author has listed the resource, but has not attached an in-app preview yet.
                </div>
              )}
            </div>

            <footer className="p-4 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Library className="w-4 h-4" />
                {alreadyOwned(selectedItem) ? 'Saved in My Library' : Number(selectedItem.downloads) > 0 ? `${selectedItem.downloads} learners accessed this` : 'Newly added resource'}
              </div>
              <div className="flex items-center gap-2 ml-auto">
                {selectedItem.contentType === 'Concept Map' && knowledgeIdOfResource(selectedItem) && (
                  <button
                    type="button"
                    onClick={() => {
                      requestStudyOpen({ knowledgeId: knowledgeIdOfResource(selectedItem)!, kind: 'map' });
                      setSelectedItem(null);
                      setCurrentView('mind-maps');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    <Network className="w-4 h-4" /> Open in Mind Maps
                  </button>
                )}
                {selectedItem.url && isSafeExternalUrl(selectedItem.url) && (isFree(selectedItem) || alreadyOwned(selectedItem)) && (
                  <a
                    href={safeExternalUrl(selectedItem.url)!}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700"
                  >
                    <Download className="w-4 h-4" /> Open attachment
                  </a>
                )}
                {isFree(selectedItem) && !alreadyOwned(selectedItem) && (
                  <button
                    type="button"
                    onClick={() => accessNow(selectedItem)}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <BadgeCheck className="w-4 h-4" /> Save to My Library
                  </button>
                )}
                {!isFree(selectedItem) && !alreadyOwned(selectedItem) && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmItem(selectedItem);
                      setSelectedItem(null);
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
                  >
                    <CreditCard className="w-4 h-4" /> Add to library · {selectedItem.price}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="rounded-lg px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            </footer>
          </article>
        </div>
      )}

      {/* Buy Now confirm modal */}
      {confirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-blue-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-300">Checkout</span>
                </div>
                <h3 className="text-base font-black text-white mt-1">
                  {isDevPanelEnabled() ? 'Checkout — demo purchase (no charge)' : 'Add to your library (no charge)'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isDevPanelEnabled()
                    ? "Live Razorpay / Stripe checkout is outside this demo's scope. Confirm below to add this title to your library."
                    : 'Card and UPI payments are not open yet. Confirm below to add this title to your library for now — no charge is made.'}
                </p>
              </div>
              <button onClick={() => setConfirmItem(null)} className="text-slate-400 hover:text-white p-1" aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{confirmItem.title}</span>
                <span className="font-bold text-white">{confirmItem.price}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Author</span>
                <span className="text-slate-200">{confirmItem.authorName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Type</span>
                <span className="text-slate-200">{confirmItem.contentType}</span>
              </div>
              {purchased.includes(confirmItem.id) && (
                <p className="text-[11px] text-emerald-300">This item is already in your library.</p>
              )}
            </div>

            <div className="p-4 pt-0 flex items-center gap-2">
              <button
                onClick={() => setConfirmItem(null)}
                className="flex-1 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={confirmPurchase}
                className="flex items-center justify-center gap-2 flex-1 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-bold active:scale-[0.98] transition"
              >
                <BadgeCheck className="w-4 h-4" />
                {purchased.includes(confirmItem.id)
                  ? 'Already Owned'
                  : isDevPanelEnabled()
                  ? 'Confirm Demo Purchase'
                  : 'Add to my library'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success toast */}
      {purchaseDone && (
        <div className="fixed bottom-24 md:bottom-6 right-4 z-50 animate-fadeIn">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-600 text-white shadow-lg shadow-emerald-900/40 border border-emerald-400/40">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="text-xs font-semibold">
              Added "{purchaseDone.title.slice(0, 40)}{purchaseDone.title.length > 40 ? '…' : ''}" to your library.
            </span>
            <button onClick={() => setPurchaseDone(null)} className="ml-1 text-emerald-100 hover:text-white" aria-label="Dismiss">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
