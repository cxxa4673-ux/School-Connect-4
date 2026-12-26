// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { toCsv } from '../../lib/csv';
import { seesPYQ } from '../../lib/trackRules';
import { Pager } from '../ui/Pager';
import { useClientPage } from '../../lib/useClientPage';
import { compareText } from '../../lib/sortText';
import { Chip } from '../ui/Chip';
import { PrepSyncNotice } from '../preparation/PrepUI';
import { SolutionPanel } from '../study/SolutionPanel';
import { BookmarkCollections } from '../preparation/BookmarkCollections';
import { usePreparation } from '../../context/PreparationContext';
import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileTextArea, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import type { BookmarkItem, Question } from '../../types';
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
import { dateInAppZone } from '../../lib/appDate';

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

const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500';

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
  const isMobileViewport = useIsMobileViewport();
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
        (b.question?.questionText || '').toLowerCase().includes(q) ||
        (b.question?.chapter || '').toLowerCase().includes(q) ||
        (b.note || '').toLowerCase().includes(q) ||
        (b.tag || '').toLowerCase().includes(q)
      );
    });
    list = [...list].sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return compareBookmarkRecency(a, b, 'oldest');
        case 'subject':
          // Cached snapshots from older versions may lack `chapter` / `subject`;
          // `undefined.localeCompare` used to throw inside sort() and blank the page.
          return (
            compareText(a.question?.subject, b.question?.subject) ||
            compareText(a.question?.chapter, b.question?.chapter) ||
            compareBookmarkRecency(a, b, 'newest')
          );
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

  const toastTimer = React.useRef<number | null>(null);
  const say = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    // Bulk actions fire `say` several times in a row; each call used to arm its
    // own timer, so the LAST message was the one cleared first.
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500) as unknown as number;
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
    // Every cell goes through the shared formula-safe helper: question and note
    // text is content-controlled, so a leading = + - @ must not evaluate.
    const correctText = (b: (typeof filtered)[number]) =>
      optionLetters(resolveCorrectIndices(b.question))
        .split(', ')
        .map((letter) => {
          const idx = letter.charCodeAt(0) - 65;
          return b.question.options?.[idx] || '';
        })
        .filter(Boolean)
        .join(' | ');
    const rows = toCsv(
      ['subject', 'chapter', 'exam', 'year', 'question', 'correctOption', 'note', 'tag'],
      filtered.map((b) => [
        b.question.subject,
        b.question.chapter,
        b.question.examType,
        b.question.year,
        b.question.questionText,
        correctText(b),
        b.note || '',
        b.tag || '',
      ])
    );
    const url = URL.createObjectURL(new Blob([rows], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `school-connect-bookmarks-${dateInAppZone()}.csv`;
    // Must be in the document for Firefox, and the object URL must outlive the
    // click — revoking synchronously (as this did) cancels the download on
    // Safari and anything else that reads the blob asynchronously.
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    say('ok', 'CSV exported.');
  };

  const removeById = (id: string) => removeBookmark(id);

  const saveNote = (id: string, text: string, tag: string) => {
    updateBookmark(id, { note: text.trim().slice(0, 500), tag: tag || 'Important' });
  };

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <MobileSectionTitle tone="student">Bookmark Queue ({filtered.length}{filtered.length !== bookmarks.length ? ` of ${bookmarks.length}` : ''})</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{bookmarks.length} saved · {tags.length} tag{tags.length === 1 ? '' : 's'}</p>
        <MobileInput tone="student" placeholder="Search saved questions" value={query} onChange={(e) => setQuery(e.target.value)} />
        <MobilePillStrip items={[{ id: 'All', label: 'All', active: selectedSubject === 'All' }, ...(['Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((subName) => ({ id: subName, label: subName, active: selectedSubject === subName }))]} onSelect={(id) => setSelectedSubject(id as SubjectName | 'All')} />
        <div className="flex flex-wrap gap-2">
          <MobileButton tone="student" variant="ghost" onClick={() => { const all = filtered.every((b) => checked[b.id]); setChecked(all ? {} : Object.fromEntries(filtered.map((b) => [b.id, true]))); }}>{filtered.every((b) => checked[b.id]) ? 'Clear selection' : 'Select all'}</MobileButton>
          {checkedIds.length > 0 && (
            <>
              <MobileBadge tone="student">{checkedIds.length} selected</MobileBadge>
              <MobileButton tone="student" variant="ghost" onClick={() => { let n = 0; for (const b of filtered) if (checked[b.id] && importQuestionAsCard(b.question, 'From Bookmarks')) n += 1; if (n) setChecked({}); }}>Import to flashcards</MobileButton>
              <MobileButton tone="student" variant="solid" onClick={() => practiseSet(filtered.filter((b) => checked[b.id]))}>Practise selection</MobileButton>
            </>
          )}
        </div>
        {filtered.length === 0 && <p className="sc-text-11">No saved questions match these filters.</p>}
        {filtered.map((b) => {
          const q = b.question;
          return (
            <MobileCard key={b.id} tone="student" className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="sc-text-11">{q.questionText}</p>
                  <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{q.subject} · {q.chapter || ''}{q.examType ? ` · ${q.examType}` : ''}{q.year ? ` · ${q.year}` : ''}</p>
                </div>
                <input type="checkbox" checked={!!checked[b.id]} onChange={(e) => setChecked((prev) => ({ ...prev, [b.id]: e.target.checked }))} aria-label="Select question" />
              </div>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="student" variant="ghost" onClick={() => setShowSolution((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}>{showSolution[q.id] ? 'Hide solution' : 'Show solution'}</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => setNoteDraft({ id: b.id, text: b.note || '' })}>Note</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => removeBookmark(b.id)}>Remove</MobileButton>
              </div>
              {showSolution[q.id] && (
                <div className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                  <p className="sc-text-10">{q.explanation || 'Solution teacher verification ke baad yahan dikhega.'}</p>
                </div>
              )}
              {noteDraft?.id === b.id && (
                <div className="space-y-2">
                  <MobileTextArea maxLength={500} value={noteDraft.text} onChange={(e) => setNoteDraft({ id: b.id, text: e.target.value })} rows={2} placeholder="Why did you save this?" className="w-full sc-text-11" />
                  <div className="flex gap-2">
                    <MobileButton tone="student" variant="solid" onClick={() => { saveNote(b.id, noteDraft.text, ''); setNoteDraft(null); }}>Save note</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => setNoteDraft(null)}>Cancel</MobileButton>
                  </div>
                </div>
              )}
              {b.note && !noteDraft && <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{b.note}</p>}
            </MobileCard>
          );
        })}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <PrepSyncNotice />
      {/* Banner */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/30 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Saved Questions & Notes
            </span>
            <span className="text-xs text-slate-400 font-mono">
              {bookmarks.length} saved • {tags.length} tag{tags.length === 1 ? '' : 's'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">
            Bookmark Queue ({filtered.length}{filtered.length !== bookmarks.length ? ` of ${bookmarks.length}` : ''})
          </h1>
          <p className="text-xs text-slate-300">
            Everything you flagged as hard — searchable, taggable, and one click away from a flashcard or a practice test.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => practiseSet(filtered)} disabled={filtered.length === 0} /* FIX(INFO): explain the disabled state instead of only the action. */
            title={
              filtered.length === 0
                ? 'Disabled — no bookmarked questions to practise yet. Use “Find more PYQs” below to bookmark some first.'
                : 'Build a CBT test from every question listed here'
            }>
            <Timer className="w-4 h-4" /> Practise these {filtered.length}
          </Button>
          <Button variant="secondary" onClick={() => setCurrentView(pyqAllowed ? 'pyq' : 'test-series')}>
            {pyqAllowed ? 'Find more PYQs' : 'Find more questions'}
          </Button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-2.5 rounded-xl text-sm border flex items-center justify-between gap-2 ${
            toast.kind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{toast.text}</span>
          <Button variant="ghost" aria-label="Dismiss notification" onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      <BookmarkCollections active={activeCollection} onSelect={id => {setActiveCollection(id);setChecked({});}} selectedIds={checkedIds} />
      <label className="block text-sm text-slate-300">Exam-wise bookmarks
        <select className={inputCls + ' ml-3'} value={examFilter} onChange={e => {setExamFilter(e.target.value);setChecked({});}}>
          <option value="All">All exams</option>{[...new Set(bookmarks.map(b => b.question.examType))].map(exam => <option key={exam}>{exam}</option>)}
        </select>
      </label>
      {/* Controls */}
      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2" />
            <input
              className={`${inputCls} w-full pl-9`}
              placeholder="Search question text, chapter, note or tag…"
              aria-label="Search bookmarks"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {/* FIX(a8): a sort control with no accessible name at all — a screen
              reader announced "combo box" with nothing to say what it sorts. */}
          <select className={inputCls} aria-label="Sort bookmarks" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="subject">Group by subject</option>
            <option value="year">Latest exam year</option>
          </select>
          {/* FIX(INFO): this read "CSV" with no title and no aria-label, so when
              it was disabled there was nothing to tell the user why or what would
              enable it. A disabled control owes an explanation. */}
          <Button variant="secondary" onClick={exportCsv} disabled={filtered.length === 0} aria-label={
              filtered.length === 0
                ? 'Export bookmarks as CSV — disabled, no bookmarks to export yet'
                : `Export ${filtered.length} bookmarked questions as CSV`
            } title={
              filtered.length === 0
                ? 'Disabled — there are no bookmarks to export yet. Bookmark a question from the PYQ bank first.'
                : 'Download the listed bookmarks as a CSV file'
            }>
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
          <span className="text-xs uppercase tracking-wide text-slate-500 font-bold shrink-0 flex items-center gap-1 pr-1">
            <Filter className="w-3 h-3" /> Subject
          </span>
          {(['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((sub) => (
            <Chip selected={selectedSubject === sub} key={sub} onClick={() => setSelectedSubject(sub)}>
              {sub}
            </Chip>
          ))}
          {tags.length > 0 && (
            <>
              <span className="text-xs uppercase tracking-wide text-slate-500 font-bold shrink-0 pl-2 flex items-center gap-1">
                <Tag className="w-3 h-3" /> Tag
              </span>
              <Chip selected={tagFilter === 'All'} onClick={() => setTagFilter('All')}>
                All
              </Chip>
              {tags.map((t) => (
                <Chip selected={tagFilter === t} key={t} onClick={() => setTagFilter(t)}>
                  {t}
                </Chip>
              ))}
            </>
          )}
        </div>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
            <Button variant="ghost" onClick={() => {
                const all = filtered.every((b) => checked[b.id]);
                setChecked(all ? {} : Object.fromEntries(filtered.map((b) => [b.id, true])));
              }}>
              {filtered.every((b) => checked[b.id]) ? 'Clear selection' : 'Select all'}
            </Button>
            {checkedIds.length > 0 && (
              <>
                <span className="text-xs text-slate-500">{checkedIds.length} selected</span>
                <Button variant="secondary" onClick={() => {
                    let n = 0;
                    for (const b of filtered) if (checked[b.id] && importQuestionAsCard(b.question, 'From Bookmarks')) n += 1;
                    say(n ? 'ok' : 'err', n ? `${n} card${n === 1 ? '' : 's'} created from the selection.` : 'Those bookmarks are already flashcards.');
                    setChecked({});
                  }}>
                  <Layers className="w-3 h-3" /> Make flashcards
                </Button>
                <Button variant="primary" onClick={() => {
                    practiseSet(filtered.filter((b) => checked[b.id]));
                    setChecked({});
                  }}>
                  <Timer className="w-3 h-3" /> Practise selection
                </Button>
                <Button variant="danger" onClick={() => {
                    if (!window.confirm(`Remove ${checkedIds.length} bookmark(s)?`)) return;
                    checkedIds.forEach((id) => removeById(id));
                    setChecked({});
                    say('ok', 'Bookmarks removed.');
                  }}>
                  <Trash2 className="w-3 h-3" /> Remove
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-xl space-y-3">
          <Bookmark className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-slate-300 text-sm font-semibold">
            {bookmarks.length === 0 ? 'No bookmarks yet' : 'Nothing matches these filters'}
          </p>
          <p className="text-slate-500 text-xs max-w-md mx-auto">
            {bookmarks.length === 0
              ? pyqAllowed
                ? 'Tap the bookmark on any PYQ, test solution or NCERT example — it lands here with your note, and can become a flashcard or a practice set.'
                : 'Tap the bookmark on any test solution, study chapter or NCERT example — it lands here with your note, and can become a flashcard or a practice set.'
              : 'Clear the search, subject or tag filter to see the rest.'}
          </p>
          {bookmarks.length === 0 && (
            <Button variant="primary" onClick={() => setCurrentView(pyqAllowed ? 'pyq' : 'test-series')}>
              {pyqAllowed ? 'Browse PYQs to bookmark' : 'Open practice papers to bookmark'}
            </Button>
          )}
        </div>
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
              <div
                key={bookmarkId}
                className={`p-5 rounded-xl border space-y-3 transition ${
                  isMarked ? 'bg-amber-950/20 border-amber-500/40' : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs gap-2">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <input
                      type="checkbox"
                      checked={isMarked}
                      onChange={() => setChecked((prev) => ({ ...prev, [bookmarkId]: !prev[bookmarkId] }))}
                      className="accent-amber-500 w-3.5 h-3.5"
                      aria-label="Select bookmark"
                    />
                    <span className="font-bold text-amber-400">{q.subject}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-300 font-semibold">{q.chapter}</span>
                    <span className="text-slate-500 font-mono">
                      {q.examType} {q.year}
                    </span>
                    {tag && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-bold uppercase">
                        {tag}
                      </span>
                    )}
                    <time
                      className="text-xs text-slate-500 font-mono"
                      dateTime={savedAt}
                      title={`Exact saved time: ${savedAt} · stable key ${bookmarkId}`}
                      data-recency-key={`${savedAt}|${bookmarkId}`}
                    >
                      saved {formatBookmarkSavedAt(savedAt)}
                    </time>
                  </div>

                  <Button variant="ghost" onClick={() => removeBookmark(bookmarkId)} title="Remove from bookmarks">
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Remove</span>
                  </Button>
                </div>

                <div className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed whitespace-pre-line"><RichText text={q.questionText} /></div>

                {!isNumerical && options.length === 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    Options were not saved with this bookmark. The solution is still available.
                  </div>
                )}
                {isNumerical && q.numericalAnswer !== undefined && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-mono text-emerald-200">
                    Correct numerical answer: {String(q.numericalAnswer)}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {(!isNumerical ? options : []).map((opt, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg border flex items-start gap-2 ${
                        (isMulti ? correctSet.includes(idx) : idx === q.correctOptionIndex)
                          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200 font-bold'
                          : 'bg-slate-800/60 border-slate-700 text-slate-300'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full border border-slate-600 flex items-center justify-center font-mono text-xs font-bold">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <div className="min-w-0"><RichText text={opt} /></div>
                    </div>
                  ))}
                </div>

                {/* note */}
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  {noteDraft?.id === bookmarkId ? (
                    <div className="space-y-2">
                      <textarea
                        autoFocus
                        className={`${inputCls} w-full`}
                        rows={2}
                        maxLength={500} value={noteDraft.text}
                        onChange={(e) => setNoteDraft({ id: bookmarkId, text: e.target.value })}
                        placeholder="Why did you save this? Which step broke you?"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" onClick={() => setNoteDraft(null)}>
                          Cancel
                        </Button>
                        <Button variant="success" onClick={() => {
                            // Notes are part of the bookmark record: re-saving with the
                            // same question + tag updates the row in place.
                            saveNote(bookmarkId, noteDraft.text, tag);
                            setNoteDraft(null);
                            say('ok', 'Note saved.');
                          }}>
                          <Check className="w-3 h-3" /> Save note
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs text-slate-400 leading-relaxed">
                        <StickyNote className="w-3 h-3 inline mr-1 text-amber-400" />
                        {note ? note : <span className="text-slate-600">No note yet — one line here is what makes this useful in March.</span>}
                      </p>
                      <Button variant="ghost" onClick={() => setNoteDraft({ id: bookmarkId, text: note || '' })}>
                        {note ? 'Edit' : 'Add note'}
                      </Button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
                  <Button variant="ghost" onClick={() => setShowSolution((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}>
                    {isExp ? 'Hide solution' : 'View full solution'}
                  </Button>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="ghost" onClick={() => toFlashcard(q)} title="Add to your flashcard decks">
                      <Layers className="w-3.5 h-3.5" /> To flashcard
                    </Button>
                    <Button variant="ghost" onClick={() => practiseSet([{ id: bookmarkId, question: q, note, tag, savedAt, userId: currentUser.id, questionId: q.id }])}>
                      <Timer className="w-3.5 h-3.5" /> Practise
                    </Button>
                    <Button variant="ghost" onClick={() => triggerAIQuickPrompt(`Explain this bookmarked question in detail, step by step: "${q.questionText}"`)}>
                      <Sparkles className="w-3.5 h-3.5" /> Ask AI tutor
                    </Button>
                  </div>
                </div>

                {isExp && (
                  <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 space-y-2 mt-2">
                    <span className="font-bold text-white block">Step-by-step solution:</span>
                    <SolutionPanel
                      subject={q.subject}
                      chapter={q.chapter}
                      topic={q.topic}
                      questionText={q.questionText}
                      explanation={q.explanation}
                      finalAnswer={
                        isMulti && correctSet.length
                          ? `Option${correctSet.length > 1 ? 's' : ''} ${optionLetters(correctSet)} — ${correctSet.map((i) => options[i]).filter(Boolean).join(' / ')}`
                          : q.correctOptionIndex !== undefined && options[q.correctOptionIndex] !== undefined
                            ? `Option ${String.fromCharCode(65 + q.correctOptionIndex)} — ${options[q.correctOptionIndex]}`
                            : q.numericalAnswer !== undefined
                              ? String(q.numericalAnswer)
                              : undefined
                      }
                      tone="dark"
                    />
                    {q.keyConcept && (
                      <p className="text-xs text-cyan-200/90">
                        <span className="font-bold text-white">Key concept:</span> {q.keyConcept}
                      </p>
                    )}
                    {q.formulaUsed && (
                      <span className="inline-block text-xs font-mono bg-slate-900 text-slate-300 px-2 py-0.5 rounded border border-slate-800 mt-1">
                        Formula: {q.formulaUsed}
                      </span>
                    )}
                  </div>
                )}
              </div>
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
    </DesktopShell>
  </>);
};
