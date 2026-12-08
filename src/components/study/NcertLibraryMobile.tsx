import { Button } from '../ui/Button';
import React, { useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, ExternalLink } from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';

/**
 * NCERT Library — the supplied phone designs
 * (student/mobile/NcertLibrary.tsx + ChapterDetail.tsx).
 *
 * NcertLibrary: a 2×2 grid of book cards — "OFFICIAL NCERT" chip, "Class 12 ·
 * Ch 1–8" sub-line, title, and a blue progress bar of chapters read.
 * ChapterDetail: a back-arrow header ("Ch 7 · Rotational Motion / Physics ·
 * Class 11") over a topic mastery checklist.
 *
 * BOTH map onto the data this screen already has: `NCERT_BOOKS` rows with their
 * `chapters` count, and the `reading` rows (one per read chapter) that already
 * drive the "12/14 chapters read" line. Nothing new is fetched; every control
 * calls the same `openBook` / `openChapter` / `toggleRead` the desktop uses.
 * The PDF itself stays in the shared `SinglePagePdfReader`.
 */

export interface NcertBookRow {
  id: string;
  name: string;
  classLevel: number;
  subject: string;
  chapters: number;
  /** How many chapters of this book the student has marked read. */
  done: number;
}

export interface NcertChapterRow {
  no: number;
  title: string;
  read: boolean;
}

interface NcertLibraryMobileProps {
  classes: number[];
  selectedClass: number;
  changeClass: (cls: number) => void;
  subjects: string[];
  selectedSubject: string;
  setSelectedSubject: (subject: string) => void;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  books: NcertBookRow[];
  /** The open book, or null while browsing the shelf. */
  open: { book: NcertBookRow; chapters: NcertChapterRow[]; activeChapter: number | null } | null;
  onOpenBook: (id: string) => void;
  onOpenChapter: (no: number) => void;
  onCloseBook: () => void;
  onToggleRead: (completed: boolean) => void;
  lastRead: { book: NcertBookRow; chapter: number; done: boolean } | null;
  onResumeLastRead: () => void;
  onShowSchoolLibrary?: () => void;
  /** Open-PDF fallback: the shared reader renders below the chapter list. */
  reader: React.ReactNode;
  pdfLoading: boolean;
  pdfSrc: string;
  pdfFallback: boolean;
  onRetryPdf: () => void;
}

export function NcertLibraryMobile({
  classes, selectedClass, changeClass, subjects, selectedSubject, setSelectedSubject,
  searchQuery, setSearchQuery, books, open, onOpenBook, onOpenChapter, onCloseBook,
  onToggleRead, lastRead, onResumeLastRead, onShowSchoolLibrary, reader, pdfLoading,
  pdfSrc, pdfFallback, onRetryPdf,
}: NcertLibraryMobileProps) {
  const [showFilters, setShowFilters] = useState(false);

  if (open) {
    const pct = Math.round((open.book.done / Math.max(1, open.book.chapters)) * 100);
    return (
      <StudentNavigationPortal title="NCERT chapter" active="ncert">
        <div className="smp-page">
          <div className="smp-stack flex flex-col">
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Back to NCERT library" onClick={onCloseBook}>
                <ArrowLeft size={16} aria-hidden="true" />
              </Button>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-smp-ink">
                  {open.activeChapter !== null ? `Ch ${open.activeChapter} · ` : ''}{open.book.name}
                </h1>
                <p className="text-xs text-smp-ink3">
                  {open.book.subject} · Class {open.book.classLevel} · {open.book.done}/{open.book.chapters} read
                </p>
              </div>
            </div>

            <div className="smp-card smp-card--pad">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-smp-ink">Chapter checklist</p>
                <span className="text-xs font-semibold text-smp-brand">{pct}%</span>
              </div>
              <div className="smp-track smp-track--lg mt-1.5" aria-hidden="true">
                <span style={{ width: `${pct}%` }} />
              </div>
              <ul className="mt-2.5">
                {open.chapters.map((chapter) => (
                  <li key={chapter.no} className="flex items-center gap-2 border-b border-smp-soft py-2 last:border-b-0">
                    <Button
                      type="button"
                      variant="ghost"
                      aria-label={`Mark chapter ${chapter.no} ${chapter.read ? 'unread' : 'read'}`}
                      aria-pressed={chapter.read}
                      className="smp-iconbtn shrink-0"
                      onClick={() => (chapter.no === open.activeChapter ? onToggleRead(!chapter.read) : onOpenChapter(chapter.no))}
                    >
                      <span className={`grid h-4 w-4 place-items-center rounded border ${chapter.read ? 'border-smp-brand bg-smp-brand text-white' : 'border-smp'}`}>
                        {chapter.read ? <CheckCircle2 size={11} aria-hidden="true" /> : null}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-w-0 flex-1 justify-start py-0 text-left text-xs font-semibold text-smp-ink"
                      aria-current={chapter.no === open.activeChapter ? 'true' : undefined}
                      onClick={() => onOpenChapter(chapter.no)}
                    >
                      <span className="truncate">{chapter.no}. {chapter.title}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>

            {open.activeChapter !== null && (
              <div id="ncert-reader-panel" className="smp-card smp-card--pad">
                <p className="text-xs font-bold text-smp-ink">Chapter {open.activeChapter} PDF</p>
                {pdfLoading && <p className="mt-1 text-xs text-smp-ink3" role="status">PDF load ho raha hai…</p>}
                {pdfSrc && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <Button type="button" variant="ghost" className="font-semibold text-smp-brand underline" onClick={onRetryPdf}>
                      Load nahi hua? Retry
                    </Button>
                    <a className="text-smp-brand underline" href={pdfSrc} target="_blank" rel="noopener noreferrer">
                      Naye tab me kholo <ExternalLink size={11} className="inline" aria-hidden="true" />
                    </a>
                  </div>
                )}
                {pdfFallback && <p className="mt-1 text-xs text-smp-ink4">Archived / alternate NCERT source load ho raha hai.</p>}
                {reader}
              </div>
            )}
          </div>
        </div>
      </StudentNavigationPortal>
    );
  }

  return (
    <StudentNavigationPortal title="NCERT & Library" active="ncert">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div>
            <p className="smp-eyebrow text-smp-brand">NCERT textbook library</p>
            <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">NCERT &amp; Library</h1>
            <p className="mt-0.5 text-xs text-smp-ink3">Choose a book, then a chapter — the PDF opens in-app.</p>
          </div>

          {lastRead && (
            <Button
              type="button"
              variant="ghost"
              className="smp-card smp-card--tight flex w-full items-center gap-2.5 text-left"
              onClick={onResumeLastRead}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-smp-brand-tint text-smp-brand" aria-hidden="true">
                {lastRead.done ? <CheckCircle2 size={16} /> : <BookOpen size={16} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-smp-brand">
                  {lastRead.done ? 'Yaad kar lo — yahi chapter padha tha' : 'Padhna jaari rakho'}
                </span>
                <span className="block truncate text-xs font-semibold text-smp-ink">
                  {lastRead.book.name} · Chapter {lastRead.chapter}
                </span>
              </span>
              <span className="shrink-0 text-xs font-bold text-smp-brand">Kholo →</span>
            </Button>
          )}

          <div className="smp-tabs" aria-label="Shelf">
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed onClick={() => setShowFilters(false)}>NCERT books</Button>
            <Button type="button" variant="ghost" className="smp-tab" aria-pressed={showFilters} onClick={() => setShowFilters(true)}>Filters</Button>
            {onShowSchoolLibrary && (
              <Button type="button" variant="ghost" className="smp-tab" aria-pressed={false} onClick={onShowSchoolLibrary}>School</Button>
            )}
          </div>

          {showFilters && (
            <div className="smp-card smp-card--pad space-y-2">
              <p className="text-xs font-bold text-smp-ink">Class</p>
              <div className="flex flex-wrap gap-1.5">
                {classes.map((cls) => (
                  <Button key={cls} type="button" variant="ghost" className={`smp-pill ${selectedClass === cls ? 'smp-pill--brand' : 'smp-pill--muted'}`} aria-pressed={selectedClass === cls} onClick={() => changeClass(cls)}>
                    Class {cls}
                  </Button>
                ))}
              </div>
              <p className="pt-1 text-xs font-bold text-smp-ink">Subject</p>
              <div className="flex flex-wrap gap-1.5">
                {subjects.map((subject) => (
                  <Button key={subject} type="button" variant="ghost" className={`smp-pill ${selectedSubject === subject ? 'smp-pill--brand' : 'smp-pill--muted'}`} aria-pressed={selectedSubject === subject} onClick={() => setSelectedSubject(subject)}>
                    {subject}
                  </Button>
                ))}
              </div>
              <input
                aria-label="Search NCERT books"
                placeholder="Search a book…"
                className="smp-input mt-1"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>
          )}

          {!showFilters && (
            <p className="text-xs text-smp-ink3">
              Class {selectedClass} · {selectedSubject} · {books.length} book{books.length === 1 ? '' : 's'}
              <Button type="button" variant="ghost" className="ml-1 font-bold text-smp-brand" onClick={() => setShowFilters(true)}>
                Change
              </Button>
            </p>
          )}

          {books.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">
                Class {selectedClass} · {selectedSubject} ki NCERT book app me nahi hai.
              </strong>
              <p className="mt-1">Filhal Class 10–12 ki books in-app hain. Baaki chapters school teachers School Library me daalte hain.</p>
              {onShowSchoolLibrary && (
                <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block mt-3" onClick={onShowSchoolLibrary}>
                  School Library kholo
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {books.map((book) => {
                const pct = Math.round((book.done / Math.max(1, book.chapters)) * 100);
                return (
                  <Button
                    key={book.id}
                    type="button"
                    variant="ghost"
                    className="smp-card smp-card--tight flex min-w-0 flex-col items-stretch gap-1.5 text-left"
                    onClick={() => onOpenBook(book.id)}
                  >
                    <span className="self-start rounded bg-smp-brand-tint px-2 py-0.5 text-xs font-extrabold uppercase text-smp-brand">
                      Official NCERT
                    </span>
                    <span className="text-xs text-smp-ink3">Class {book.classLevel} · {book.chapters} ch</span>
                    <span className="line-clamp-2 text-xs font-bold text-smp-ink">{book.name}</span>
                    <span className="smp-track mt-auto" aria-hidden="true">
                      <span style={{ width: `${pct}%` }} />
                    </span>
                    <span className="text-xs font-semibold text-smp-ink4">{book.done}/{book.chapters} read</span>
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default NcertLibraryMobile;
