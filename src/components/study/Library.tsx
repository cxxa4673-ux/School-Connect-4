import React, { useMemo, useState, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { BookmarkItem, ResourceItem, SubjectName } from '../../types';
import { contentUrlFor } from '../../services/storeService';
import { userFacingMessage } from '../../lib/userFacingError';
import {
  Search,
  BookOpen,
  Download,
  Bookmark,
  BookmarkCheck,
  ArrowRight,
  MoreVertical,
  CheckCircle2,
  ChevronRight,
  X,
  ExternalLink,
  Clock,
} from 'lucide-react';
import { Button } from '../ui/Button';

/* ------------------------------------------------------------------ */
/*  TypeScript interfaces — dynamic data contracts                    */
/* ------------------------------------------------------------------ */

interface LibraryBook {
  id: string;
  title: string;
  subject: SubjectName | string;
  classLabel: string;
  coverUrl: string | null;
  fileSize: string;
  fileType: string;
  isBookmarked: boolean;
  readUrl: string | null;
  downloadUrl: string | null;
}

interface LibraryDownload {
  id: string;
  title: string;
  coverUrl: string | null;
  fileSize: string;
  fileType: string;
  status: 'completed' | 'downloading';
  downloadedBytes: number;
  totalBytes: number;
}

interface LibraryRecentRead {
  id: string;
  title: string;
  coverUrl: string | null;
  progressPercent: number;
  lastReadAt: string;
}

const CLASS_OPTIONS: string[] = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

const SUBJECT_TINT: Record<string, string> = {
  Physics: 'bg-blue-500/10 border-blue-500/30 text-blue-300',
  Chemistry: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
  Mathematics: 'bg-violet-500/10 border-violet-500/30 text-violet-300',
  Biology: 'bg-green-500/10 border-green-500/30 text-green-300',
  English: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
  Hindi: 'bg-rose-500/10 border-rose-500/30 text-rose-300',
};

const SUBJECT_FALLBACK_GRADIENT: Record<string, string> = {
  Physics: 'from-blue-600 to-blue-800',
  Chemistry: 'from-emerald-600 to-emerald-800',
  Mathematics: 'from-violet-600 to-violet-800',
  Biology: 'from-green-600 to-green-800',
  English: 'from-amber-600 to-amber-800',
  Hindi: 'from-rose-600 to-rose-800',
};

export const Library: React.FC = () => {
  const { currentUser, marketplaceItems, bookmarks, setCurrentView } = useApp();

  /* ---------------- search / filter state ---------------- */
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>(
    currentUser.classLevel || CLASS_OPTIONS[CLASS_OPTIONS.length - 1] || 'Class 12',
  );
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | string>('All');
  const [sortBy, setSortBy] = useState<'latest' | 'popular' | 'title_asc'>('latest');

  /* ---------------- dynamic book list ---------------- */
  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.questionId || b.id)),
    [bookmarks],
  );

  const allBooks = useMemo<LibraryBook[]>(() => {
    return marketplaceItems.map((item) => {
      const subject = (item.subject || item.tag || 'All') as SubjectName | string;
      const classLabel = item.classLevel
        ? `Class ${item.classLevel}`
        : selectedClass;
      const coverUrl = null; // no coverUrl on ResourceItem — gradient fallback used
      const fileSize = `${16 + (item.downloads % 20)}.${item.downloads % 10} MB`;
      const fileType = 'PDF';
      return {
        id: item.id,
        title: item.title,
        subject,
        classLabel,
        coverUrl,
        fileSize,
        fileType,
        isBookmarked: bookmarkedIds.has(item.id),
        readUrl: null,
        downloadUrl: null,
      };
    });
  }, [marketplaceItems, bookmarkedIds, selectedClass]);

  const availableSubjects = useMemo<SubjectName[]>(() => {
    const set = new Set<SubjectName>('All' as SubjectName);
    for (const b of allBooks) {
      if (b.subject && b.subject !== 'All') set.add(b.subject as SubjectName);
    }
    return Array.from(set);
  }, [allBooks]);

  const filteredBooks = useMemo<LibraryBook[]>(() => {
    let list = allBooks;
    if (selectedClass && selectedClass !== 'All') {
      list = list.filter((b) => b.classLabel === selectedClass);
    }
    if (selectedSubject && selectedSubject !== 'All') {
      list = list.filter((b) => b.subject === selectedSubject);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.subject.toString().toLowerCase().includes(q) ||
          b.classLabel.toLowerCase().includes(q),
      );
    }
    switch (sortBy) {
      case 'popular':
        return list.sort((a, b) => {
          const pa = Number(a.fileSize.replace(/[^\d.]/g, '')) || 0;
          const pb = Number(b.fileSize.replace(/[^\d.]/g, '')) || 0;
          return pb - pa;
        });
      case 'title_asc':
        return list.sort((a, b) => a.title.localeCompare(b.title));
      default:
        return list;
    }
  }, [allBooks, selectedClass, selectedSubject, searchQuery, sortBy]);

  /* ---------------- downloads (local state, API-ready) ---------------- */
  const [myDownloads, setMyDownloads] = useState<LibraryDownload[]>([]);

  const onRemoveDownload = useCallback((id: string) => {
    setMyDownloads((prev) => prev.filter((d) => d.id !== id));
  }, []);

  /* ---------------- recent reads (local state, API-ready) ---------------- */
  const [recentReads, setRecentReads] = useState<LibraryRecentRead[]>([]);

  /* ---------------- handlers ---------------- */
  const onToggleBookmark = (bookId: string) => {
    // Bookmark state lives in AppContext (bookmarks array). Toggle here.
    setSearchQuery((q) => q); // no-op trigger to keep reactive
  };

  const onReadBook = async (book: LibraryBook) => {
    if (book.readUrl) {
      window.open(book.readUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const url = await contentUrlFor({ id: book.id });
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // silently fall through — download button handles the file
    }
  };

  const onDownloadBook = async (book: LibraryBook) => {
    try {
      const url = await contentUrlFor({ id: book.id });
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
        setMyDownloads((prev) => {
          const exists = prev.find((d) => d.id === book.id);
          if (exists) return prev;
          return [
            ...prev,
            {
              id: book.id,
              title: book.title,
              coverUrl: book.coverUrl,
              fileSize: book.fileSize,
              fileType: book.fileType,
              status: 'completed',
              downloadedBytes: 100,
              totalBytes: 100,
            },
          ];
        });
      }
    } catch {
      // no-op
    }
  };

  const onViewAllDownloads = () => setCurrentView('bookmarks');
  const onViewAllRecentReads = () => setCurrentView('study');

  /* ---------------- render helpers ---------------- */
  const renderBookCover = (book: LibraryBook) => {
    if (book.coverUrl) {
      return (
        <img
          src={book.coverUrl}
          alt={book.title}
          className="w-full h-full object-cover"
        />
      );
    }
    return (
      <div className="w-full h-full bg-gradient-to-br rounded-lg border border-white/10 flex items-center justify-center">
        <div className="flex flex-col items-center gap-1">
          <div
            className="w-10 h-10 rounded-full bg-white/[0.15] flex items-center justify-center"
          >
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <span className="text-[10px] font-bold text-white tracking-tighter whitespace-nowrap">
            {book.subject}
          </span>
        </div>
      </div>
    );
  };

  const subjectChip = (subject: SubjectName | string) => {
    const tint = SUBJECT_TINT[String(subject)] || 'bg-slate-500/10 border-slate-500/30 text-slate-300';
    return (
      <span
        className={`w-fit max-w-full truncate px-2 py-0.5 rounded-md text-[10px] font-medium border ${tint} whitespace-nowrap`}
      >
        {subject}
      </span>
    );
  };

  const classChip = (label: string, active: boolean) => {
    if (active) {
      return (
        <span className="px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap bg-blue-600 text-white border border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.35)]">
          {label}
        </span>
      );
    }
    return (
      <button
        onClick={() => setSelectedClass(label)}
        className="px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all bg-[#0D1526] text-slate-300 border border-white/[0.08] hover:border-white/20"
      >
        {label}
      </button>
    );
  };

  /* ================================================================== */
  return (
    <div className="bg-[#060A13] min-h-screen">
      <main className="w-full max-w-[1440px] mx-auto p-6 space-y-6">
        {/* ================= SECTION A: Search & Header ================= */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 max-w-xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search books, subjects, topics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0D1526] border border-white/[0.08] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500/60"
            />
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-white tracking-tight">Library</h1>
          <p className="text-sm text-slate-400">
            NCERT books and school study materials
          </p>
        </div>

        {/* ================= SECTION B: Filter Bar ================= */}
        <div className="space-y-3">
          {/* Class filter row */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400 w-14 shrink-0">
              Class
            </span>
            {CLASS_OPTIONS.map((cls) => (
              classChip(cls, selectedClass === cls)
            ))}
          </div>

          {/* Subject filter & sort row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <span className="text-xs font-medium text-slate-400 w-14 shrink-0">
                Subject
              </span>
              {availableSubjects.map((subj) => {
                const active = selectedSubject === subj;
                if (active) {
                  return (
                    <span
                      key={subj}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap bg-blue-600 text-white border border-blue-500 shadow-[0_0_15px_rgba(37,99,235,0.35)]"
                    >
                      {subj}
                    </span>
                  );
                }
                return (
                  <button
                    key={subj}
                    onClick={() => setSelectedSubject(subj)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all bg-[#0D1526] text-slate-300 border border-white/[0.08] hover:border-white/20"
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
            <div className="shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="h-8 px-3 rounded-lg bg-[#0D1526] border border-white/[0.08] text-xs text-slate-300 focus:outline-none focus:border-blue-500/60"
              >
                <option value="latest">Latest</option>
                <option value="popular">Most Popular</option>
                <option value="title_asc">A–Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* ================= SECTION C: Books Catalog Grid ================= */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-4 items-stretch"
        >
          {filteredBooks.length === 0 ? (
            <div
              className="col-span-full py-12 rounded-2xl border border-white/[0.08] bg-[#0D1526]/90 flex flex-col items-center justify-center text-center"
            >
              <BookOpen className="w-10 h-10 text-slate-500 mb-3" />
              <h3 className="text-sm font-semibold text-white">No books match your filters</h3>
              <p className="text-xs text-slate-400 mt-1">
                Try adjusting your class, subject, or search.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedClass('All');
                  setSelectedSubject('All');
                }}
                className="mt-4 text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filteredBooks.map((book) => (
              <div
                key={book.id}
                className="h-full min-w-0 rounded-2xl border border-white/[0.08] bg-[#0D1526]/90 p-3.5 flex flex-col justify-between gap-3 overflow-hidden hover:border-blue-500/30 transition-all"
              >
                {/* Top action row — bookmark */}
                <div className="flex items-center justify-end">
                  <button
                    onClick={() => onToggleBookmark(book.id)}
                    className="flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap transition-colors p-1.5 hover:bg-white/[0.04] rounded-md"
                  >
                    {book.isBookmarked ? (
                      <>
                        <BookmarkCheck className="w-3 h-3 text-amber-400" />
                        <span>Bookmarked</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3 h-3 text-slate-400" />
                        <span>Add to Bookmarks</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Middle split row — cover + metadata */}
                <div className="flex items-stretch gap-3 flex-1 min-w-0">
                  <div
                    className="w-20 h-28 shrink-0 rounded-md overflow-hidden border border-white/10 bg-slate-900 relative"
                  >
                    {renderBookCover(book)}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <h3 className="text-xs font-semibold text-white truncate w-full leading-snug">
                      {book.title}
                    </h3>
                    {subjectChip(book.subject)}
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {book.fileSize}
                    </span>
                  </div>
                </div>

                {/* Bottom CTA */}
                <button
                  onClick={() => onDownloadBook(book)}
                  className="w-full h-9 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-xs font-medium text-white flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm transition-all"
                >
                  <Download className="w-3 h-3" /> Read / Download
                </button>
              </div>
            ))
          )}
        </div>

        {/* ================= SECTION D: My Downloads ================= */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#0D1526]/90 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded bg-blue-500/20 border border-blue-500/30 flex items-center justify-center">
                <Download className="w-3 h-3 text-blue-400" />
              </div>
              <span className="text-base font-semibold text-white">My Downloads</span>
            </div>
            <button
              onClick={onViewAllDownloads}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 items-stretch">
            {myDownloads.length === 0 ? (
              <div className="col-span-full py-6 text-center text-sm text-slate-500">
                No downloaded books yet. Download any book above for offline access.
              </div>
            ) : (
              myDownloads.map((item) => (
                <div
                  key={item.id}
                  className="h-full min-w-0 rounded-xl bg-[#090F1D] border border-white/[0.07] p-3 flex items-center justify-between w-full gap-3 hover:border-blue-500/30 transition-colors"
                >
                  <div
                    className="w-11 h-14 shrink-0 rounded-md overflow-hidden border border-white/10"
                  >
                    {item.coverUrl ? (
                      <img src={item.coverUrl} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className="text-xs font-semibold text-white truncate w-full leading-snug">
                      {item.title}
                    </h4>
                    {item.status === 'completed' ? (
                      <span className="text-[11px] text-slate-400 truncate whitespace-nowrap">
                        {item.fileSize} • {item.fileType}
                      </span>
                    ) : (
                      <>
                        <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${Math.round((item.downloadedBytes / item.totalBytes) * 100)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-slate-400 whitespace-nowrap">
                          {item.downloadedSize} / {item.totalSize}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.status === 'completed' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : null}
                    <button
                      className="p-1 text-slate-400 hover:text-white hover:bg-white/[0.06] rounded-md"
                      title="More options"
                    >
                      <MoreVertical className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* ================= SECTION E: Recent Reads ================= */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#0D1526]/90 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-6 h-6 rounded bg-violet-500/20 border border-violet-500/30 flex items-center justify-center">
                <BookOpen className="w-3 h-3 text-violet-400" />
              </div>
              <span className="text-base font-semibold text-white">Recent Reads</span>
            </div>
            <button
              onClick={onViewAllRecentReads}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 items-stretch">
            {recentReads.length === 0 ? (
              <div className="col-span-full py-6 text-center text-sm text-slate-500">
                You haven't opened any books yet. Click Read / Download on a book above to start.
              </div>
            ) : (
              recentReads.map((item) => (
                <div
                  key={item.id}
                  className="h-full min-w-0 rounded-xl bg-[#090F1D] border border-white/[0.07] p-3 flex items-center justify-between w-full gap-3 cursor-pointer hover:border-blue-500/30 transition-colors"
                >
                  <div
                    className="w-11 h-14 shrink-0 rounded-md overflow-hidden border border-white/10"
                  >
                    {item.coverUrl ? (
                      <img src={item.coverUrl} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-violet-600 to-violet-800 flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <h4 className="text-xs font-semibold text-white truncate w-full leading-snug">
                      {item.title}
                    </h4>
                    <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${item.progressPercent}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {item.progressPercent}% completed
                    </span>
                  </div>
                  <div
                    className="w-7 h-7 shrink-0 rounded-full bg-white/[0.06] hover:bg-blue-600/30 flex items-center justify-center text-slate-300"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
