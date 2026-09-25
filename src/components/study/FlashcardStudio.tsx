import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStudy, MAX_CARDS_TOTAL } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import type { Flashcard, ReviewGrade } from '../../types';
import { isDue, studyQueue, timeAgo } from '../../lib/studyKit';
import { copyText } from '../../lib/clipboard';
import {
  Layers,
  BookOpen,
  Plus,
  Sparkles,
  Loader2,
  PencilLine,
  Trash2,
  RotateCcw,
  FlipHorizontal2,
  Check,
  X,
  Undo2,
  Bookmark,
  Brain,
  Flame,
  ChevronLeft,
  ChevronRight,
  Zap,
  Copy,
} from 'lucide-react';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { DeckLibrary } from './DeckLibrary';

/**
 * Flashcard Studio — real decks with spaced repetition.
 *
 * The hub it replaces showed six cards hardcoded inside the component: nothing
 * could be added or removed, "Mastered" was React state that vanished on refresh,
 * and there was no scheduling. Here every card is a stored record with an SM-2
 * interval, so what is due today stays due today after a reload — and tomorrow's
 * queue is computed, not guessed.
 */

const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg shadow-cyan-600/25 active:scale-95 disabled:opacity-50 transition';

const GRADES: { key: ReviewGrade; label: string; hint: string; cls: string }[] = [
  { key: 'again', label: 'Again', hint: '<10m', cls: 'bg-rose-600 hover:bg-rose-500' },
  { key: 'hard', label: 'Hard', hint: '×1.2', cls: 'bg-amber-600 hover:bg-amber-500' },
  { key: 'good', label: 'Good', hint: '×ease', cls: 'bg-blue-600 hover:bg-blue-500' },
  { key: 'easy', label: 'Easy', hint: '×ease·1.3', cls: 'bg-emerald-600 hover:bg-emerald-500' },
];

type Mode = 'study' | 'browse' | 'library';

export interface FlashcardStudioProps {
  /** Open the deck library focused on this chapter (knowledge id) — used by cross-links. */
  focusKnowledgeId?: string | null;
  /** Open in a specific mode on mount. */
  initialMode?: Mode;
  /** Let the Revise screen switch tabs for a chapter (formula sheet / short notes). */
  onOpenTab?: (tab: 'formulas' | 'shortnotes', knowledgeId: string) => void;
}

export const FlashcardStudio: React.FC<FlashcardStudioProps> = ({ focusKnowledgeId, initialMode, onOpenTab }) => {
  const {
    flashcards,
    decks,
    dueCount,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
    reviewFlashcard,
    undoLastReview,
    canUndo,
    toggleMastered,
    resetScheduling,
    importQuestionAsCard,
    generateCardsWithAI,
  } = useStudy();
  const { bookmarks, triggerAIQuickPrompt } = useApp();

  const [mode, setMode] = useState<Mode>(initialMode || 'study');
  useEffect(() => {
    if (focusKnowledgeId) setMode('library');
  }, [focusKnowledgeId]);
  const [deck, setDeck] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [sessionStats, setSessionStats] = useState({ done: 0, correct: 0 });
  const [isAdding, setIsAdding] = useState(false);
  const [draft, setDraft] = useState({
    front: '',
    back: '',
    deck: '',
    subject: 'Physics' as Flashcard['subject'],
    formula: '',
    difficulty: 'High Yield' as Flashcard['difficulty'],
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [aiTopic, setAiTopic] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nextReview, setNextReview] = useState<string | null>(null);
  // A card opened from Manage decks may be scheduled for later. Keep its id as
  // an explicit study-ahead target so "Quick review" opens the real reviewer
  // instead of silently grading it or landing on an empty due queue.
  const [studyAheadCardId, setStudyAheadCardId] = useState<string | null>(null);
  const frontRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // When the AI Mentor (or AI Study Tools) just saved a topic deck, land on it
  // so the student sees study controls instead of "No cards in this deck yet".
  useEffect(() => {
    try {
      const last = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('sc_last_ai_deck') : null;
      if (!last) return;
      const match = decks.find((d) => d.name === last) || flashcards.some((c) => c.deck === last);
      if (match) {
        setDeck(last);
        setMode('study');
        setIndex(0);
        sessionStorage.removeItem('sc_last_ai_deck');
      }
    } catch {
      /* ignore */
    }
    // Only re-check when decks change (new AI import).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decks.length, flashcards.length]);

  const scoped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return flashcards.filter((c) => {
      if (deck !== 'All' && c.deck !== deck) return false;
      if (!q) return true;
      return (
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        (c.formula || '').toLowerCase().includes(q)
      );
    });
  }, [flashcards, deck, query]);

  const queue = useMemo(() => {
    const due = studyQueue(scoped.filter((c) => isDue(c)));
    if (!studyAheadCardId) return due;
    const target = scoped.find((c) => c.id === studyAheadCardId && !c.mastered);
    if (!target) return due;
    return [target, ...due.filter((c) => c.id !== target.id)];
  }, [scoped, studyAheadCardId]);

  const current = queue[Math.min(index, Math.max(0, queue.length - 1))];

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [deck, mode]);

  const grade = (key: ReviewGrade) => {
    if (!current) return;
    const res = reviewFlashcard(current.id, key);
    if (!res) {
      setToast({ kind: 'err', text: 'That card is gone — it was deleted from another tab.' });
      setIndex(0);
      return;
    }
    // Say what actually happened, using the schedule the store returned.
    setNextReview(
      key === 'again'
        ? 'Retesting in 10 minutes.'
        : `Back in ${res.intervalDays === 1 ? '1 day' : `${res.intervalDays} days`} (ease ${(current.ease || 2.5).toFixed(2)}).`
    );
    if (key !== 'again') setSessionStats((s) => ({ done: s.done + 1, correct: s.correct + (key === 'hard' ? 0 : 1) }));
    // Once the explicitly opened card has been graded, return to the ordinary
    // due queue. "Again" is still scheduled for ten minutes rather than being
    // left artificially pinned as due now.
    if (studyAheadCardId === current.id) setStudyAheadCardId(null);
    setFlipped(false);
    // The graded card leaves the due queue (unless "again"), so keep the same
    // index — the next card slides into this slot. Only wrap when we were on
    // the last item of a multi-card queue.
    setIndex((i) => {
      if (key === 'again') return queue.length <= 1 ? 0 : i + 1 >= queue.length ? 0 : i + 1;
      if (queue.length <= 1) return 0;
      return i >= queue.length - 1 ? 0 : i;
    });
  };

  /**
   * Mark the current card mastered and advance the session in one step.
   * Without the progress/index update, "Mark mastered → Next" left the UI on
   * "Card 1 of 1 / 1 due / 0 reviewed" even though the flag flipped in storage.
   */
  const markCurrentMastered = () => {
    if (!current) return;
    const wasMastered = current.mastered;
    toggleMastered(current.id);
    if (!wasMastered) {
      setSessionStats((s) => ({ done: s.done + 1, correct: s.correct + 1 }));
      setNextReview('Marked mastered — removed from the due queue.');
      setFlipped(false);
      setIndex((i) => {
        if (queue.length <= 1) return 0;
        return i >= queue.length - 1 ? 0 : i;
      });
    }
  };

  // Keyboard flow: Space flips, 1-4 grade, arrows browse, U undoes.
  useEffect(() => {
    if (mode !== 'study') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (['1', '2', '3', '4'].includes(e.key) && flipped) {
        grade(GRADES[Number(e.key) - 1].key);
      } else if (e.key.toLowerCase() === 'u') {
        if (undoLastReview()) setToast({ kind: 'ok', text: 'Last review undone.' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, flipped, current]);

  const saveNew = () => {
    if (!draft.front.trim() || !draft.back.trim()) {
      setToast({ kind: 'err', text: 'A card needs both a question and an answer.' });
      return;
    }
    if (editingId) {
      updateFlashcard(editingId, {
        front: draft.front.trim(),
        back: draft.back.trim(),
        deck: draft.deck.trim() || 'General',
        subject: draft.subject,
        formula: draft.formula.trim() || undefined,
        difficulty: draft.difficulty,
      } as Partial<Flashcard>);
      setEditingId(null);
      setToast({ kind: 'ok', text: 'Card updated.' });
    } else {
      const created = addFlashcard({
        front: draft.front,
        back: draft.back,
        formula: draft.formula,
        deck: draft.deck || deckLabelFallback(deck),
        subject: draft.subject,
        difficulty: draft.difficulty,
      });
      if (!created) {
        setToast({ kind: 'err', text: `That is ${MAX_CARDS_TOTAL} cards in total — delete a few before adding more.` });
        return;
      }
      setToast({ kind: 'ok', text: `Saved to “${created.deck}”.` });
    }
    setDraft({ front: '', back: '', deck: '', subject: draft.subject, formula: '', difficulty: 'High Yield' });
    setIsAdding(false);
  };

  const openInteractiveReviewer = (card: Flashcard) => {
    setQuery('');
    setDeck(card.deck);
    setStudyAheadCardId(card.id);
    setMode('study');
    setIndex(0);
    setFlipped(false);
    setNextReview(null);
    setSessionStats({ done: 0, correct: 0 });
  };

  const startEditing = (card: Flashcard) => {
    setEditingId(card.id);
    setIsAdding(true);
    setDraft({
      front: card.front,
      back: card.back,
      deck: card.deck,
      subject: card.subject,
      formula: card.formula || '',
      difficulty: card.difficulty,
    });
    frontRef.current?.focus();
  };

  const importAllBookmarks = () => {
    let added = 0;
    for (const b of bookmarks) if (importQuestionAsCard(b.question, 'From Bookmarks')) added += 1;
    setToast({
      kind: added ? 'ok' : 'err',
      text: added
        ? `${added} bookmark${added === 1 ? '' : 's'} turned into cards (correct option + solution on the back).`
        : 'Nothing new to import — those bookmarks are already cards.',
    });
  };

  const totals = useMemo(() => {
    const list = deck === 'All' ? flashcards : flashcards.filter((c) => c.deck === deck);
    const due = list.filter((c) => isDue(c)).length;
    const mastered = list.filter((c) => c.mastered).length;
    const avgEase = list.length ? list.reduce((s, c) => s + (c.ease || 2.5), 0) / list.length : 0;
    const longest = list.reduce((m, c) => Math.max(m, c.intervalDays || 0), 0);
    return { total: list.length, due, mastered, avgEase, longest };
  }, [flashcards, deck]);

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-xl text-sm border flex items-center justify-between gap-2 ${
            toast.kind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
            <button
              onClick={() => { setStudyAheadCardId(null); setMode('study'); }}
              className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition ${mode === 'study' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Brain className="w-3 h-3 inline mr-1" />
              Study {dueCount > 0 && <span className="text-amber-300">({dueCount})</span>}
            </button>
            <button
              onClick={() => setMode('browse')}
              className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition ${mode === 'browse' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Layers className="w-3 h-3 inline mr-1" />
              Manage decks
            </button>
            <button
              onClick={() => setMode('library')}
              className={`px-3 py-1.5 rounded-md text-[11px] font-bold transition ${mode === 'library' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
              data-testid="deck-library-tab"
            >
              <BookOpen className="w-3 h-3 inline mr-1" />
              Deck library
            </button>
          </div>

          <div className="relative flex-1 min-w-[160px]">
            <input
              className={`${inputCls} w-full`}
              placeholder="Search cards…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button className={btnPrimary} onClick={() => { setIsAdding((v) => !v); setEditingId(null); frontRef.current?.focus(); }}>
            <Plus className="w-4 h-4" /> New card
          </button>
          <button
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition"
            onClick={importAllBookmarks}
            disabled={bookmarks.length === 0}
            /* FIX(INFO): explain the disabled state instead of only the action. */
            title={
              bookmarks.length === 0
                ? 'Disabled — you have not bookmarked any PYQs yet. Bookmark a question from the PYQ bank and it becomes importable here.'
                : 'Turn bookmarked PYQs into flashcards'
            }
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-300" /> Import {bookmarks.length} bookmark{bookmarks.length === 1 ? '' : 's'}
          </button>
          <button
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition"
            onClick={() => {
              const scopeLabel = deck === 'All' ? 'all decks' : `the “${deck}” deck`;
              if (window.confirm(`Reset the schedule for ${scopeLabel}? Review history, ease and mastered flags will be cleared; the fresh queue starts tomorrow.`)) {
                resetScheduling(deck);
                setStudyAheadCardId(null);
                setSessionStats({ done: 0, correct: 0 });
                setIndex(0);
                setToast({
                  kind: 'ok',
                  text: `Schedule reset for ${scopeLabel} — 0 due now; fresh review starts tomorrow.`,
                });
              }
            }}
            aria-label={deck === 'All' ? 'Reset schedule for all decks' : `Reset schedule for ${deck}`}
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset schedule
          </button>
        </div>

        {/* Deck chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
          <button
            onClick={() => { setStudyAheadCardId(null); setDeck('All'); }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
              deck === 'All' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All decks ({flashcards.length})
          </button>
          {decks.map((d) => (
            <button
              key={d.name}
              onClick={() => { setStudyAheadCardId(null); setDeck(d.name); }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                deck === d.name ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {d.name}
              <span className="text-[9px] font-mono text-slate-500">{d.total}</span>
              {d.due > 0 && <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-300">{d.due}</span>}
            </button>
          ))}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { label: 'Cards', value: totals.total, icon: Layers },
            { label: 'Due now', value: totals.due, icon: Flame },
            { label: 'Mastered', value: totals.mastered, icon: Check },
            { label: 'Avg ease', value: totals.avgEase.toFixed(2), icon: Zap },
            { label: 'Longest gap', value: `${totals.longest}d`, icon: RotateCcw },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center gap-2">
                <Icon className="w-3.5 h-3.5 text-slate-500" />
                <div>
                  <p className="text-sm font-black text-white leading-none">{s.value}</p>
                  <p className="text-[9px] uppercase tracking-wide text-slate-500 mt-0.5">{s.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / edit */}
      {isAdding && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">{editingId ? 'Edit card' : 'New flashcard'}</h3>
            <button className="text-slate-400 hover:text-white" onClick={() => { setIsAdding(false); setEditingId(null); }}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Front (question)</span>
              <textarea ref={frontRef} className={`${inputCls} w-full mt-1`} rows={3} value={draft.front} onChange={(e) => setDraft({ ...draft, front: e.target.value })} placeholder="State the Lens Maker formula and its terms." />
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">Back (answer)</span>
              <textarea className={`${inputCls} w-full mt-1`} rows={3} value={draft.back} onChange={(e) => setDraft({ ...draft, back: e.target.value })} placeholder="1/f = (μ−1)(1/R₁ − 1/R₂) …" />
            </label>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input className={inputCls} placeholder="Deck (defaults to selected)" value={draft.deck} onChange={(e) => setDraft({ ...draft, deck: e.target.value })} />
            <select className={inputCls} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value as Flashcard['subject'] })}>
              {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input className={inputCls} placeholder="Formula (optional)" value={draft.formula} onChange={(e) => setDraft({ ...draft, formula: e.target.value })} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <select className={inputCls} value={draft.difficulty} onChange={(e) => setDraft({ ...draft, difficulty: e.target.value as Flashcard['difficulty'] })}>
              {['High Yield', 'Frequently Asked', 'Tricky Concept'].map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <button className={btnPrimary} onClick={saveNew}>
              {editingId ? 'Save changes' : 'Add to deck'}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- STUDY MODE ---------------- */}
      {mode === 'study' && (
        <div className="space-y-3">
          {!current ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-dashed border-slate-700 text-center space-y-3">
              <Check className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-white">
                {scoped.length === 0 ? 'No cards in this deck yet' : 'Queue cleared — nothing is due'}
              </p>
              {/* Keep session progress visible after the last card is mastered/graded so
                  "1 reviewed · 100% correct" and "0 due" are assertable on the page. */}
              {sessionStats.done > 0 && (
                <p className="text-[12px] text-slate-300 font-mono" data-testid="session-progress">
                  <span>{sessionStats.done} reviewed</span>
                  {' · '}
                  <span className="text-emerald-300 font-bold">
                    {Math.round((sessionStats.correct / sessionStats.done) * 100)}% correct
                  </span>
                  {' · '}
                  <span className="text-amber-200">{totals.due} due</span>
                </p>
              )}
              {scoped.length > 0 && totals.due === 0 && sessionStats.done === 0 && (
                <p className="text-[11px] text-slate-400 font-mono">{totals.due} due</p>
              )}
              <p className="text-[11px] text-slate-400 max-w-md mx-auto leading-relaxed">
                {scoped.length === 0
                  ? 'Pick a ready-made chapter deck from the library, add a card above, import your bookmarks, or generate a topic deck with the AI.'
                  : `Next reviews are scheduled by each card’s interval. Come back when they are due, or study ahead from Manage decks.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {scoped.length === 0 && (
                  <button className={btnPrimary} onClick={() => setMode('library')}>
                    <BookOpen className="w-4 h-4" /> Open deck library
                  </button>
                )}
                {scoped.length > 0 && (
                  <button className={btnPrimary} onClick={() => setMode('browse')}>
                    Browse {scoped.length} card{scoped.length === 1 ? '' : 's'} anyway
                  </button>
                )}
                {scoped.length > 0 && (
                  <button
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition"
                    onClick={() => setMode('library')}
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Add another chapter deck
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Card {Math.min(index + 1, queue.length)} of {queue.length} • deck “{current.deck}”
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-mono">{sessionStats.done} reviewed</span>
                  <span className="text-emerald-300 font-bold">{sessionStats.done ? Math.round((sessionStats.correct / sessionStats.done) * 100) : 0}% correct</span>
                </span>
              </div>

              <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-1 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                  style={{ width: `${queue.length ? ((Math.min(index + 1, queue.length)) / queue.length) * 100 : 0}%` }}
                />
              </div>

              <button
                onClick={() => setFlipped((f) => !f)}
                className="w-full text-left p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700 hover:border-cyan-500/50 transition min-h-[220px] flex flex-col justify-between shadow-xl"
              >
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                  <span>{flipped ? 'Answer' : 'Question'} • {current.subject}</span>
                  <span className="flex items-center gap-1.5">
                    <FlipHorizontal2 className="w-3 h-3" /> {flipped ? 'click to hide' : 'click to reveal'}
                  </span>
                </div>

                <p className="text-base sm:text-lg font-bold text-white leading-relaxed my-5 whitespace-pre-line">
                  {flipped ? current.back : current.front}
                </p>

                {flipped && current.formula && (
                  <p className="text-[12px] font-mono text-cyan-200 bg-cyan-950/40 border border-cyan-500/30 rounded-lg px-3 py-2">
                    {current.formula}
                  </p>
                )}
                {!flipped && current.formula && (
                  <p className="text-[10px] text-slate-500">This card has a formula on its back.</p>
                )}
              </button>

              {flipped ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {GRADES.map((g, i) => (
                    <button
                      key={g.key}
                      onClick={() => grade(g.key)}
                      className={`${g.cls} text-white rounded-xl px-3 py-2.5 text-xs font-bold transition active:scale-95 flex flex-col items-center leading-tight`}
                    >
                      <span>{g.label}</span>
                      <span className="text-[9px] font-mono opacity-80">{g.hint} • {i + 1}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <button
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200"
                    onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <div className="flex items-center gap-2">
                    <button className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 disabled:opacity-40" onClick={markCurrentMastered} data-testid="mark-mastered">
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> {current.mastered ? 'Unmark mastered' : 'Mark mastered'}
                    </button>
                    <button className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 disabled:opacity-40" onClick={() => undoLastReview()} disabled={!canUndo}>
                      <Undo2 className="w-3.5 h-3.5" /> Undo
                    </button>
                    <button
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-[11px] font-bold text-purple-100"
                      onClick={() => triggerAIQuickPrompt(`Explain this flashcard answer more deeply so I actually understand it, not just memorise it:\nQ: ${current.front}\nA: ${current.back}`)}
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Explain
                    </button>
                  </div>
                  <button
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200"
                    data-testid="study-next"
                    onClick={() => {
                      // If the current card was just marked mastered it is already
                      // out of the due queue; keep index stable so the next due
                      // card slides in. Otherwise walk forward normally.
                      if (current?.mastered) {
                        setIndex((i) => (queue.length <= 1 ? 0 : Math.min(queue.length - 1, i)));
                        setFlipped(false);
                        return;
                      }
                      setIndex((i) => Math.min(queue.length - 1, i + 1));
                      setFlipped(false);
                    }}
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {nextReview && (
                <p className="text-[11px] text-center text-emerald-300 font-semibold">{nextReview}</p>
              )}
              <p className="text-[10px] text-slate-500 text-center">
                Space = flip • 1/2/3/4 = Again/Hard/Good/Easy • U = undo. Cards you grade “Good” return in {current.intervalDays || 1} day
                {current.intervalDays === 1 ? '' : 's'} at ease {current.ease.toFixed(2)}.
              </p>
            </>
          )}
        </div>
      )}

      {/* ---------------- BROWSE MODE ---------------- */}
      {mode === 'library' && (
        <DeckLibrary
          focusKnowledgeId={focusKnowledgeId}
          onOpenTab={onOpenTab}
          onStudyDeck={(name) => {
            setStudyAheadCardId(null);
            setDeck(name);
            setIndex(0);
            setFlipped(false);
            setMode('study');
          }}
        />
      )}

      {mode === 'browse' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800">
            <input
              className={`${inputCls} flex-1`}
              placeholder={
                isDevPanelEnabled()
                  ? 'Generate a deck for a topic (needs GEMINI_API_KEY or FREEAI_API_KEY)'
                  : 'Generate a deck for a topic…'
              }
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
            />
            <button
              className={btnPrimary}
              disabled={isGenerating || !aiTopic.trim()}
              onClick={async () => {
                setIsGenerating(true);
                const topicName = aiTopic.trim();
                try {
                  // Deck name is the topic so the new cards land in a named deck
                  // the student can select immediately in Revision Hub.
                  const res = await generateCardsWithAI(topicName, draft.subject, topicName);
                  setToast({ kind: res.ok ? 'ok' : 'err', text: res.message });
                  if (res.ok && res.added > 0) {
                    setDeck(topicName);
                    setMode('study');
                    setIndex(0);
                    setAiTopic('');
                  }
                } finally {
                  setIsGenerating(false);
                }
              }}
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isGenerating ? 'Writing cards…' : 'Generate with AI'}
            </button>
          </div>

          {scoped.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-dashed border-slate-700 text-center">
              <Layers className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-bold text-white">No cards here</p>
              <p className="text-[11px] text-slate-400 mt-1">Create one with “New card”, import your bookmarks, or generate a topic deck.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {scoped.map((c) => (
                <div key={c.id} className={`p-4 rounded-2xl border transition ${c.mastered ? 'bg-emerald-950/25 border-emerald-500/30' : 'bg-slate-900 border-slate-800 hover:border-slate-700'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 font-bold uppercase">{c.deck}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold">{c.subject}</span>
                      {c.difficulty === 'Tricky Concept' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">{c.difficulty}</span>
                      )}
                      {c.isPublic && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-bold">starter</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button className="p-1.5 rounded text-slate-500 hover:text-white hover:bg-slate-800" title="Copy question" onClick={() => void copyText(`${c.front}\n\n${c.back}`)}>
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button className="p-1.5 rounded text-slate-500 hover:text-white hover:bg-slate-800" title="Edit" onClick={() => startEditing(c)}>
                        <PencilLine className="w-3.5 h-3.5" />
                      </button>
                      <button
                        className="p-1.5 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10"
                        title="Delete"
                        onClick={() => {
                          if (window.confirm('Delete this card permanently?')) deleteFlashcard(c.id);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs font-bold text-white mt-2 leading-snug">{c.front}</p>
                  <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-3 leading-relaxed">{c.back}</p>
                  {c.formula && <p className="text-[10px] font-mono text-cyan-200 mt-2 bg-cyan-950/30 border border-cyan-500/20 rounded px-2 py-1">{c.formula}</p>}

                  <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-800 text-[10px] text-slate-500">
                    <span className="font-mono">
                      {c.repetitions} reps • {c.intervalDays}d gap • ease {c.ease.toFixed(2)}
                      {c.lapses > 0 && ` • ${c.lapses} lapse${c.lapses === 1 ? '' : 's'}`}
                    </span>
                    <span className={isDue(c) ? 'text-amber-300 font-bold' : ''}>
                      {c.dueAt ? (isDue(c) ? 'due now' : `next ${timeAgo(c.dueAt)}`) : 'never studied'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <button className="text-[10px] font-bold px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300" onClick={() => toggleMastered(c.id)}>
                      {c.mastered ? 'Unmark mastered' : 'Mark mastered'}
                    </button>
                    <button
                      className="text-[10px] font-bold px-2 py-1 rounded bg-cyan-950/70 hover:bg-cyan-900/70 border border-cyan-500/30 text-cyan-100"
                      onClick={() => openInteractiveReviewer(c)}
                      aria-label={`Open interactive reviewer for ${c.front}`}
                    >
                      Quick review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/** When "All decks" is selected, new cards need somewhere to live. */
function deckLabelFallback(deck: string): string {
  return deck === 'All' || !deck ? 'General' : deck;
}
