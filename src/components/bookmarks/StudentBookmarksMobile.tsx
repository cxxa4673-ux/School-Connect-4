import { Button } from '../ui/Button';
import React from 'react';
import {
  Atom, Bookmark, ChevronLeft, ChevronRight, ExternalLink, FlaskConical, Leaf,
  Search, Sigma, Trash2,
} from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { QuestionCard } from '../pyq/QuestionCard';
import { RichText } from '../../utils/mathRenderer';
import { formatBookmarkSavedAt } from '../../lib/bookmarkRecency';
import type { BookmarkItem } from '../../types';

/**
 * Saved Questions — the supplied phone design (student/mobile/SavedQuestions.tsx).
 *
 * The mockup is one card: a blue subject · chapter · exam chip, a filled
 * bookmark icon, and two lines of the question stem.
 *
 * That card is a `BookmarkItem` rendered from `b.question` — the same objects
 * the desktop grid already draws. So this screen re-uses every computed list
 * the desktop built (subject chips, topic summary, sort, search, the 8-per-page
 * window) and only changes the layout: a one-column list of those cards plus a
 * topic filter row. Open / remove / clear-all call the SAME handlers; opening a
 * question still mounts `QuestionCard`, so solutions and notes behave as before.
 */

const icons: Record<string, typeof Atom> = { Physics: Atom, Chemistry: FlaskConical, Mathematics: Sigma, Biology: Leaf };

export interface MobileBookmarkTopic {
  key: string;
  name: string;
  subject: string;
  count: number;
}

interface StudentBookmarksMobileProps {
  subjectOptions: string[];
  subject: string;
  setFilter: (subject: string) => void;
  query: string;
  setQuery: (value: string) => void;
  sort: 'newest' | 'oldest' | 'subject' | 'year';
  setSort: (value: 'newest' | 'oldest' | 'subject' | 'year') => void;
  topics: MobileBookmarkTopic[];
  selectedTopic: string;
  onToggleTopic: (key: string) => void;
  onClearTopic: () => void;
  shown: BookmarkItem[];
  filteredCount: number;
  totalPages: number;
  currentPage: number;
  setPage: (page: number) => void;
  usableCount: number;
  ownCount: number;
  selected: BookmarkItem | undefined;
  onOpen: (id: string) => void;
  onClose: () => void;
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onFindQuestions: () => void;
  tools: boolean;
  onOpenTools: () => void;
  onCloseTools: () => void;
  toolsPanel: React.ReactNode;
}

export function StudentBookmarksMobile({
  subjectOptions, subject, setFilter, query, setQuery, sort, setSort, topics,
  selectedTopic, onToggleTopic, onClearTopic, shown, filteredCount, totalPages,
  currentPage, setPage, usableCount, ownCount, selected, onOpen, onClose, onRemove,
  onClearAll, onFindQuestions, tools, onOpenTools, onCloseTools, toolsPanel,
}: StudentBookmarksMobileProps) {
  if (tools) {
    return (
      <StudentNavigationPortal title="Bookmark tools" active="bookmarks">
        <div className="smp-page">
          <div className="smp-stack flex flex-col">
            <Button type="button" variant="ghost" className="self-start text-xs font-bold text-smp-brand" onClick={onCloseTools}>
              ← Bookmark overview
            </Button>
            {toolsPanel}
          </div>
        </div>
      </StudentNavigationPortal>
    );
  }

  return (
    <StudentNavigationPortal title="Saved Questions" active="bookmarks">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="smp-eyebrow text-smp-brand">Saved questions</p>
              <h1 className="mt-0.5 text-lg font-extrabold text-smp-ink">{ownCount} bookmarked</h1>
              <p className="text-xs text-smp-ink3">Search, filter and practise what you saved.</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              className="smp-btn smp-btn--sm shrink-0 text-smp-red"
              disabled={!ownCount}
              onClick={onClearAll}
            >
              <Trash2 size={13} aria-hidden="true" /> Clear
            </Button>
          </div>

          <label className="smp-card smp-card--tight flex items-center gap-2">
            <Search size={16} className="shrink-0 text-smp-ink3" aria-hidden="true" />
            <input
              aria-label="Search bookmarks"
              placeholder="Search your bookmarked questions…"
              className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <div className="smp-tabs overflow-x-auto" aria-label="Filter by subject">
            {subjectOptions.map((option) => {
              const Icon = icons[option];
              return (
                <Button
                  key={option}
                  type="button"
                  variant="ghost"
                  className="smp-tab shrink-0"
                  aria-pressed={subject === option}
                  onClick={() => setFilter(option)}
                >
                  {Icon ? <Icon size={13} aria-hidden="true" /> : null}
                  {option}
                </Button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label className="flex flex-1 items-center gap-1.5 text-xs text-smp-ink3">
              Sort
              <select
                aria-label="Sort bookmarks"
                className="smp-select min-w-0 flex-1"
                value={sort}
                onChange={(event) => setSort(event.target.value as 'newest' | 'oldest' | 'subject' | 'year')}
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="subject">Subject</option>
                <option value="year">Exam year</option>
              </select>
            </label>
            {selectedTopic && (
              <Button type="button" variant="ghost" className="smp-pill smp-pill--brand" onClick={onClearTopic}>
                Topic ×
              </Button>
            )}
          </div>

          {topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5" aria-label="Topic-wise bookmark summary">
              {topics.slice(0, 8).map((topic) => (
                <Button
                  key={topic.key}
                  type="button"
                  variant="ghost"
                  className={`smp-pill ${selectedTopic === topic.key ? 'smp-pill--brand' : 'smp-pill--muted'}`}
                  aria-pressed={selectedTopic === topic.key}
                  aria-label={`${topic.name}, ${topic.subject}, ${topic.count} question${topic.count === 1 ? '' : 's'}`}
                  onClick={() => onToggleTopic(topic.key)}
                >
                  {topic.name} · {topic.count}
                </Button>
              ))}
            </div>
          )}

          {ownCount > usableCount && (
            <p className="smp-note">{ownCount - usableCount} saved bookmark(s) have no question data and cannot be shown.</p>
          )}

          {shown.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <Bookmark size={26} className="mx-auto text-smp-ink4" aria-hidden="true" />
              <strong className="mt-1 block text-sm font-bold text-smp-ink">
                {usableCount ? 'No questions match these filters.' : 'No bookmarks yet'}
              </strong>
              <p className="mt-1">
                {usableCount
                  ? 'Try a different subject, topic or search.'
                  : 'Save questions from your practice or test solutions to see them here.'}
              </p>
              {!usableCount && (
                <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-3" onClick={onFindQuestions}>
                  Find questions
                </Button>
              )}
            </div>
          ) : shown.map((bookmark) => {
            const question = bookmark.question!;
            const Icon = icons[question.subject] || Bookmark;
            return (
              <article key={bookmark.id} className="smp-card smp-card--pad">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 rounded bg-smp-brand-tint px-2 py-0.5 text-xs font-bold text-smp-brand">
                    {[question.subject, question.topic || question.chapter, question.year ? `JEE ${question.year}` : '']
                      .filter(Boolean).join(' · ')}
                  </span>
                  <Bookmark size={15} className="mt-0.5 shrink-0 fill-current text-smp-brand" aria-label="Saved" />
                </div>
                <div className="mt-1.5 text-xs leading-relaxed text-smp-ink2">
                  <RichText text={question.questionText || 'Question text unavailable.'} />
                </div>
                <p className="mt-1.5 text-xs text-smp-ink4">
                  {question.chapter ? `Chapter: ${question.chapter}` : 'Chapter unavailable'}
                  {' · '}Saved {formatBookmarkSavedAt(bookmark.savedAt)}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    className="smp-btn smp-btn--primary flex-1"
                    aria-label={`View question: ${question.questionText || question.id}`}
                    onClick={() => onOpen(bookmark.id)}
                  >
                    View question <ExternalLink size={12} aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="smp-btn smp-btn--sm text-smp-red"
                    aria-label={`Remove bookmark: ${question.questionText || question.id}`}
                    onClick={() => onRemove(bookmark.id)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </Button>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-smp-ink3">
                {(currentPage - 1) * 8 + 1}–{Math.min(currentPage * 8, filteredCount)} of {filteredCount}
              </span>
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
                  <ChevronLeft size={15} aria-hidden="true" />
                </Button>
                <span className="px-1 text-xs font-bold text-smp-ink">{currentPage}/{totalPages}</span>
                <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Next page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>
                  <ChevronRight size={15} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={onOpenTools}>
            Notes, collections &amp; practice <ChevronRight size={13} aria-hidden="true" />
          </Button>

          {selected && (
            <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={onClose} role="presentation">
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Saved question"
                className="max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-smp-line bg-smp-card p-3"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-smp-ink">Saved question</h2>
                  <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Close question" onClick={onClose}>
                    ×
                  </Button>
                </div>
                <QuestionCard key={selected.id} q={selected.question!} index={0} />
              </div>
            </div>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudentBookmarksMobile;
