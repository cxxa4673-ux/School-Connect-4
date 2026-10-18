import { seesPYQ } from '../../lib/trackRules';
import { Pager } from '../ui/Pager';
import { useClientPage } from '../../lib/useClientPage';
import { PrepSyncNotice } from '../preparation/PrepUI';
import { SolutionPanel } from '../study/SolutionPanel';
import { BookmarkCollections } from '../preparation/BookmarkCollections';
import { usePreparation } from '../../context/PreparationContext';
import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import type { BookmarkItem, Question, Test } from '../../types';
import { SubjectName } from '../../types';
import { compareBookmarkRecency, formatBookmarkSavedAt } from '../../lib/bookmarkRecency';
import {
  Bookmark,
  Trash2,
  Sparkles,
  Search,
  Tag,
  StickyNote,
  Layers,
  Timer,
  Download,
  Check,
  X,
  Filter,
} from 'lucide-react';
import { RichText } from '../../utils/mathRenderer';
import { isMultiCorrectQuestion, optionLetters, resolveCorrectIndices } from '../../lib/multiCorrect';

/**
 * Bookmarks — from a flat list to a workable review queue.
 *
 * The view already read real saved questions, but you could only filter by
 * subject and remove. This adds search, tags, saved notes you can edit in place,
 * sorting, bulk selection with CSV export, one-click "make this a flashcard",
 * and "practise these" which builds a real CBT test out of the bookmarked
 * questions instead of leaving you to re-find them.
 */

type SortKey = 'newest' | 'oldest' | 'subject' | 'year';


export const BookmarksView: React.FC = () => {
  const { bookmarks, toggleBookmark, removeBookmark, updateBookmark, createTest, startCBTTest, triggerAIQuickPrompt, setCurrentView, currentUser, currentExam } = useApp();
  // Prep-track only: "Browse PYQs" is a dead end for a school-only student
  // (trackRules.seesPYQ refuses the view and bounces them back with a notice).
  // Bookmarks themselves stay available — they can bookmark from a school
  // paper's solution, a study chapter or an NCERT example.
  const pyqAllowed = seesPYQ(currentUser);
  const { importQuestionAsCard } = useStudy();

  const {rows: prepRows, startPractice} = usePreparation();
  const [activeCollection, setActiveCollection] = useState('');
  const [examFilter, setExamFilter] = useState('All');
  const collection = prepRows.find(r => r.id === activeCollection && !r.data.deleted);
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>('All');
  const [showSolution, setShowSolution] = useState<{ [qId: string]: boolean }>({});
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string | 'All'>('All');
  const [sort, setSort] = useState<SortKey>('newest');
  const [noteDraft, setNoteDraft] = useState<{ id: string; text: string } | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const tags = useMemo(() => {
    const set = new Set<string>();
    bookmarks.forEach((b) => b.tag && set.add(b.tag));
    return Array.from(set).sort();
  }, [bookmarks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = bookmarks.filter((b) => {
      if (collection && !(collection.data.questionIds as string[]).includes(b.questionId)) return false;
      if (examFilter !== 'All' && b.question.examType !== examFilter) return false;
      if (selectedSubject !== 'All' && b.question.subject !== selectedSubject) return false;
      if (tagFilter !== 'All' && b.tag !== tagFilter) return false;
      if (!q) return true;
      return (
        b.question.questionText.toLowerCase().includes(q) ||
        b.question.chapter.toLowerCase().includes(q) ||
        (b.note || '').toLowerCase().includes(q) ||
        (b.tag || '').toLowerCase().includes(q)
      );
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return compareBookmarkRecency(a, b, 'oldest');
        case 'subject':
          return a.question.subject.localeCompare(b.question.subject) || a.question.chapter.localeCompare(b.question.chapter) || compareBookmarkRecency(a, b, 'newest');
        case 'year':
          return (b.question.year || 0) - (a.question.year || 0) || compareBookmarkRecency(a, b, 'newest');
        case 'newest':
        default:
          return compareBookmarkRecency(a, b, 'newest');
      }
    });
    return list;
  }, [bookmarks, selectedSubject, tagFilter, query, sort, collection, examFilter]);
  // 20 cards a page — the list is already local; this only bounds the DOM.
  const bookmarkPage = useClientPage(filtered, 20, `${selectedSubject}|${tagFilter}|${query}|${sort}|${examFilter}|${collection ? String(collection.id ?? '') : ''}`);

  const checkedIds = Object.keys(checked).filter((k) => checked[k]);

  const say = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3500);
  };

  const toFlashcard = (q: Question) => {
    const added = importQuestionAsCard(q, 'From Bookmarks');
    say(added ? 'ok' : 'err', added ? 'Saved as a flashcard — it now follows your revision schedule.' : 'That question is already a flashcard.');
  };

  const practiseSet = (items: BookmarkItem[]) => {
    if (items.length === 0) return;
    try {
      startPractice(items.map(b => b.question), collection ? String(collection.data.name) : 'Bookmarked practice');
    } catch (e) { say('err', (e as Error).message); }
  };

  const exportCsv = () => {
    const rows = [
      ['subject', 'chapter', 'exam', 'year', 'question', 'correctOption', 'note', 'tag'].join(','),
      ...filtered.map((b) =>
        [
          b.question.subject,
          b.question.chapter,
          b.question.examType,
          b.question.year,
          `"${b.question.questionText.replace(/"/g, '""')}"`,
          `"${optionLetters(resolveCorrectIndices(b.question))
            .split(', ')
            .map((letter) => {
              const idx = letter.charCodeAt(0) - 65;
              return b.question.options?.[idx] || '';
            })
            .filter(Boolean)
            .join(' | ')
            .replace(/"/g, '""')}"`,
          `"${(b.note || '').replace(/"/g, '""')}"`,
          b.tag || '',
        ].join(',')
      ),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([rows], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `school-connect-bookmarks-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    say('ok', 'CSV exported.');
  };

  const removeById = (id: string) => removeBookmark(id);

  const saveNote = (id: string, text: string, tag: string) => {
    updateBookmark(id, { note: text.trim().slice(0, 500), tag: tag || 'Important' });
  };

  return (
    <div className="max-w-7xl mx-auto w-full pb-10">
      <PrepSyncNotice />

      {toast && (
        <div
          className={toast.kind === 'ok' ? 'form-success flex items-center justify-between gap-2' : 'form-warn flex items-center justify-between gap-2'}
          role="status"
        >
          <span>{toast.text}</span>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            <X className="ic" aria-hidden="true" />
          </button>
        </div>
      )}

      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            Saved questions &amp; notes · {bookmarks.length} saved · {tags.length} tag
            {tags.length === 1 ? '' : 's'}
          </p>
          <h1 className="page-title">
            Bookmark queue ({filtered.length}
            {filtered.length !== bookmarks.length ? ` of ${bookmarks.length}` : ''})
          </h1>
          <p className="lede">
            Everything you flagged as hard — searchable, taggable, and one click away from a
            flashcard or a practice test.
          </p>
        </div>
        <div className="page-head-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => practiseSet(filtered)}
            disabled={filtered.length === 0}
            title={
              filtered.length === 0
                ? 'Disabled — no bookmarked questions to practise yet. Use “Find more PYQs” below to bookmark some first.'
                : 'Build a CBT test from every question listed here'
            }
          >
            <Timer className="ic" aria-hidden="true" /> Practise these {filtered.length}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setCurrentView(pyqAllowed ? 'pyq' : 'test-series')}
          >
            {pyqAllowed ? 'Find more PYQs' : 'Find more questions'}
          </button>
        </div>
      </section>

      <BookmarkCollections
        active={activeCollection}
        onSelect={(id) => {
          setActiveCollection(id);
          setChecked({});
        }}
        selectedIds={checkedIds}
      />

      {/* Controls */}
      <section className="card-desk">
        <div className="toolbar">
          <div className="toolbar-field toolbar-grow">
            <label className="toolbar-label" htmlFor="bookmark-search">
              Search
            </label>
            <input
              id="bookmark-search"
              className="form-control"
              placeholder="Search question text, chapter, note or tag…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="toolbar-field">
            <label className="toolbar-label" htmlFor="bookmark-exam">
              Exam-wise bookmarks
            </label>
            <select
              id="bookmark-exam"
              className="form-control"
              value={examFilter}
              onChange={(e) => {
                setExamFilter(e.target.value);
                setChecked({});
              }}
            >
              <option value="All">All exams</option>
              {[...new Set(bookmarks.map((b) => b.question.examType))].map((exam) => (
                <option key={exam}>{exam}</option>
              ))}
            </select>
          </div>
          {/* FIX(a8): a sort control with no accessible name at all — a screen
              reader announced "combo box" with nothing to say what it sorts. */}
          <div className="toolbar-field">
            <label className="toolbar-label" htmlFor="bookmark-sort">
              Sort by
            </label>
            <select
              id="bookmark-sort"
              className="form-control"
              aria-label="Sort bookmarks"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="subject">Group by subject</option>
              <option value="year">Latest exam year</option>
            </select>
          </div>
          {/* FIX(INFO): this read "CSV" with no title and no aria-label, so when
              it was disabled there was nothing to tell the user why or what would
              enable it. A disabled control owes an explanation. */}
          <button
            type="button"
            className="btn btn-outline"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            aria-label={
              filtered.length === 0
                ? 'Export bookmarks as CSV — disabled, no bookmarks to export yet'
                : `Export ${filtered.length} bookmarked questions as CSV`
            }
            title={
              filtered.length === 0
                ? 'Disabled — there are no bookmarks to export yet. Bookmark a question from the PYQ bank first.'
                : 'Download the listed bookmarks as a CSV file'
            }
          >
            <Download className="ic" aria-hidden="true" /> CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="card-eyebrow mb-0 flex items-center gap-1 shrink-0">
            <Filter className="ic" aria-hidden="true" /> Subject
          </span>
          <div className="seg seg-sm">
            {(['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => (
              <button
                key={sub}
                type="button"
                className="seg-btn"
                aria-pressed={selectedSubject === sub}
                onClick={() => setSelectedSubject(sub)}
              >
                {sub}
              </button>
            ))}
          </div>
          {tags.length > 0 && (
            <>
              <span className="card-eyebrow mb-0 flex items-center gap-1 shrink-0 pl-2">
                <Tag className="ic" aria-hidden="true" /> Tag
              </span>
              <div className="seg seg-sm">
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={tagFilter === 'All'}
                  onClick={() => setTagFilter('All')}
                >
                  All
                </button>
                {tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="seg-btn"
                    aria-pressed={tagFilter === t}
                    onClick={() => setTagFilter(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {filtered.length > 0 && (
          <div
            className="flex flex-wrap items-center gap-2 mt-3 pt-3"
            style={{ borderTop: '1px solid var(--line-soft)' }}
          >
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={() => {
                const all = filtered.every((b) => checked[b.id]);
                setChecked(all ? {} : Object.fromEntries(filtered.map((b) => [b.id, true])));
              }}
            >
              {filtered.every((b) => checked[b.id]) ? 'Clear selection' : 'Select all'}
            </button>
            {checkedIds.length > 0 && (
              <>
                <span className="gb-note mb-0">{checkedIds.length} selected</span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    let n = 0;
                    for (const b of filtered)
                      if (checked[b.id] && importQuestionAsCard(b.question, 'From Bookmarks')) n += 1;
                    say(
                      n ? 'ok' : 'err',
                      n
                        ? `${n} card${n === 1 ? '' : 's'} created from the selection.`
                        : 'Those bookmarks are already flashcards.',
                    );
                    setChecked({});
                  }}
                >
                  <Layers className="ic" aria-hidden="true" /> Make flashcards
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    practiseSet(filtered.filter((b) => checked[b.id]));
                    setChecked({});
                  }}
                >
                  <Timer className="ic" aria-hidden="true" /> Practise selection
                </button>
                <button
                  type="button"
                  className="btn btn-danger-text btn-sm"
                  onClick={() => {
                    if (!window.confirm(`Remove ${checkedIds.length} bookmark(s)?`)) return;
                    checkedIds.forEach((id) => removeById(id));
                    setChecked({});
                    say('ok', 'Bookmarks removed.');
                  }}
                >
                  <Trash2 className="ic" aria-hidden="true" /> Remove
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {filtered.length === 0 ? (
        <section className="card-desk text-center">
          <Bookmark
            className="mx-auto mb-2"
            style={{ width: 30, height: 30, color: 'var(--line-2)' }}
            aria-hidden="true"
          />
          <p className="card-title">
            {bookmarks.length === 0 ? 'No bookmarks yet' : 'Nothing matches these filters'}
          </p>
          <p className="gb-note" style={{ maxWidth: '52ch', margin: '0 auto' }}>
            {bookmarks.length === 0
              ? pyqAllowed
                ? 'Tap the bookmark on any PYQ, test solution or NCERT example — it lands here with your note, and can become a flashcard or a practice set.'
                : 'Tap the bookmark on any test solution, study chapter or NCERT example — it lands here with your note, and can become a flashcard or a practice set.'
              : 'Clear the search, subject or tag filter to see the rest.'}
          </p>
          {bookmarks.length === 0 && (
            <button
              type="button"
              className="btn btn-primary mt-3"
              onClick={() => setCurrentView(pyqAllowed ? 'pyq' : 'test-series')}
            >
              {pyqAllowed ? 'Browse PYQs to bookmark' : 'Open practice papers to bookmark'}
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          {bookmarkPage.visible.map(({ id: bookmarkId, question: q, note, tag, savedAt }) => {
            const isExp = showSolution[q.id];
            const isMarked = Boolean(checked[bookmarkId]);
            const isNumerical = q.questionType === 'numerical';
            const isMulti = isMultiCorrectQuestion(q);
            const correctSet = isMulti ? resolveCorrectIndices(q) : [];
            const options = Array.isArray(q.options) ? q.options : [];
            return (
              <section
                key={bookmarkId}
                className="card-desk"
                style={
                  isMarked
                    ? { borderColor: 'var(--brand-fill)', background: 'var(--surface-2)' }
                    : undefined
                }
              >
                <div
                  className="flex items-center justify-between gap-2 pb-2"
                  style={{ borderBottom: '1px solid var(--line-soft)' }}
                >
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <input
                      type="checkbox"
                      checked={isMarked}
                      onChange={() =>
                        setChecked((prev) => ({ ...prev, [bookmarkId]: !prev[bookmarkId] }))
                      }
                      style={{ accentColor: 'var(--brand)' }}
                      aria-label="Select bookmark"
                    />
                    <span className="chip chip-quiet">{q.subject}</span>
                    <span className="gb-note mb-0" style={{ fontWeight: 600, color: 'var(--ink-2)' }}>
                      {q.chapter}
                    </span>
                    <span className="gb-note mb-0 font-mono">
                      {q.examType} {q.year}
                    </span>
                    {tag && <span className="chip chip-quiet">{tag}</span>}
                    <time
                      className="gb-note mb-0 font-mono"
                      dateTime={savedAt}
                      title={`Exact saved time: ${savedAt} · stable key ${bookmarkId}`}
                      data-recency-key={`${savedAt}|${bookmarkId}`}
                    >
                      saved {formatBookmarkSavedAt(savedAt)}
                    </time>
                  </div>

                  <button
                    type="button"
                    className="btn btn-quiet btn-sm shrink-0"
                    onClick={() => removeBookmark(bookmarkId)}
                    title="Remove from bookmarks"
                  >
                    <Trash2 className="ic" aria-hidden="true" />
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </div>

                <div className="mt-3 whitespace-pre-line" style={{ fontWeight: 500, lineHeight: 1.6 }}>
                  <RichText text={q.questionText} />
                </div>

                {!isNumerical && options.length === 0 && (
                  <p className="form-warn mt-3 mb-0">
                    Options were not saved with this bookmark. The solution is still available.
                  </p>
                )}
                {isNumerical && q.numericalAnswer !== undefined && (
                  <p className="form-success mt-3 mb-0 font-mono">
                    Correct numerical answer: {String(q.numericalAnswer)}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                  {(!isNumerical ? options : []).map((opt, idx) => {
                    const correct = isMulti
                      ? correctSet.includes(idx)
                      : idx === q.correctOptionIndex;
                    return (
                      <div
                        key={idx}
                        className="p-2.5 flex items-start gap-2"
                        style={{
                          background: correct ? 'var(--ok-soft)' : 'var(--surface-2)',
                          border: `1px solid ${correct ? 'var(--brand-fill)' : 'var(--line)'}`,
                          borderRadius: 10,
                          color: correct ? 'var(--ok-ink)' : 'var(--ink-2)',
                          fontWeight: correct ? 600 : 400,
                        }}
                      >
                        <span
                          className="flex items-center justify-center font-mono text-xs"
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            border: '1px solid var(--line-2)',
                            flexShrink: 0,
                            fontWeight: 700,
                          }}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <div className="min-w-0">
                          <RichText text={opt} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* note */}
                <div className="inset-panel p-2.5 mt-3">
                  {noteDraft?.id === bookmarkId ? (
                    <div className="space-y-2">
                      <textarea
                        autoFocus
                        className="form-control w-full"
                        rows={2}
                        maxLength={500}
                        value={noteDraft.text}
                        onChange={(e) => setNoteDraft({ id: bookmarkId, text: e.target.value })}
                        placeholder="Why did you save this? Which step broke you?"
                        aria-label="Bookmark note"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm"
                          onClick={() => setNoteDraft(null)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            // Notes are part of the bookmark record: re-saving with the
                            // same question + tag updates the row in place.
                            saveNote(bookmarkId, noteDraft.text, tag);
                            setNoteDraft(null);
                            say('ok', 'Note saved.');
                          }}
                        >
                          <Check className="ic" aria-hidden="true" /> Save note
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p className="gb-note mb-0">
                        <StickyNote
                          className="ic inline mr-1"
                          aria-hidden="true"
                          style={{ color: 'var(--warn-ink)' }}
                        />
                        {note ? (
                          note
                        ) : (
                          <span>
                            No note yet — one line here is what makes this useful in March.
                          </span>
                        )}
                      </p>
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm shrink-0"
                        onClick={() => setNoteDraft({ id: bookmarkId, text: note || '' })}
                      >
                        {note ? 'Edit' : 'Add note'}
                      </button>
                    </div>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2"
                  style={{ borderTop: '1px solid var(--line-soft)' }}
                >
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setShowSolution((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                  >
                    {isExp ? 'Hide solution' : 'View full solution'}
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => toFlashcard(q)}
                      title="Add to your flashcard decks"
                    >
                      <Layers className="ic" aria-hidden="true" /> To flashcard
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() =>
                        practiseSet([
                          {
                            id: bookmarkId,
                            question: q,
                            note,
                            tag,
                            savedAt,
                            userId: currentUser.id,
                            questionId: q.id,
                          },
                        ])
                      }
                    >
                      <Timer className="ic" aria-hidden="true" /> Practise
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() =>
                        triggerAIQuickPrompt(
                          `Explain this bookmarked question in detail, step by step: "${q.questionText}"`,
                        )
                      }
                    >
                      <Sparkles className="ic" aria-hidden="true" /> Ask AI tutor
                    </button>
                  </div>
                </div>

                {isExp && (
                  <div className="inset-panel p-3.5 mt-3 space-y-2">
                    <span className="card-eyebrow mb-0 block">Step-by-step solution</span>
                    <SolutionPanel
                      subject={q.subject}
                      chapter={q.chapter}
                      topic={q.topic}
                      questionText={q.questionText}
                      explanation={q.explanation}
                      finalAnswer={
                        isMulti && correctSet.length
                          ? `Option${correctSet.length > 1 ? 's' : ''} ${optionLetters(correctSet)} — ${correctSet
                              .map((i) => options[i])
                              .filter(Boolean)
                              .join(' / ')}`
                          : q.correctOptionIndex !== undefined &&
                              options[q.correctOptionIndex] !== undefined
                            ? `Option ${String.fromCharCode(65 + q.correctOptionIndex)} — ${options[q.correctOptionIndex]}`
                            : q.numericalAnswer !== undefined
                              ? String(q.numericalAnswer)
                              : undefined
                      }
                    />
                    {q.keyConcept && (
                      <p className="gb-note mb-0">
                        <span style={{ fontWeight: 700, color: 'var(--ink)' }}>Key concept:</span>{' '}
                        {q.keyConcept}
                      </p>
                    )}
                    {q.formulaUsed && (
                      <span className="chip chip-quiet font-mono">Formula: {q.formulaUsed}</span>
                    )}
                  </div>
                )}
              </section>
            );
          })}
          <Pager
            page={bookmarkPage.page}
            pageSize={bookmarkPage.pageSize}
            total={bookmarkPage.total}
            noun="bookmarks"
            onPageChange={bookmarkPage.setPage}
          />
        </div>
      )}
    </div>
  );
};
