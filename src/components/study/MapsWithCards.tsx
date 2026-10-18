import React, { useEffect, useMemo, useRef, useState } from 'react';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import type { Flashcard, ReviewGrade } from '../../types';
import { isDue, studyQueue } from '../../lib/studyKit';
import {
  BookOpen,
  Bookmark,
  Check,
  FileText,
  Flame,
  Loader2,
  MoreHorizontal,
  Network,
  PencilLine,
  Search,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { MindMapView } from '../mindmap/MindMapView';
import { buildChapterDeck } from '../../lib/revisionContent';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { useExamChapterScope } from '../../lib/useExamChapterScope';
import { seesPYQ } from '../../lib/trackRules';
import { requestPyqOpen, requestRevisionOpen, requestStudyOpen, LAST_DECK_KEY } from '../../lib/studyHandoff';

/**
 * Mind Map & Flashcards — one revision home for the two study tools.
 *
 * This replaces the old FlashcardStudio (Study / Manage decks / Deck library)
 * with a study-first flow: pick a deck, flip cards, grade them. Managing
 * (edit/delete via the "⋯" menu) and content intake (chapter decks auto-add,
 * AI topic deck, bookmark import) live behind one subtle "+ add" panel —
 * students come here to READ, not to author. Mind maps sit on the next tab of
 * the same section because they do the same job (revision) at a different zoom
 * level: the map shows the chapter, the cards test it.
 */

const inputCls = 'form-control';
type Tab = 'map' | 'cards';
type Grade = Extract<ReviewGrade, 'again' | 'good'>;

export const MapsWithCards: React.FC = () => {
  const {
    flashcards,
    decks,
    dueCount,
    updateFlashcard,
    deleteFlashcard,
    reviewFlashcard,
    toggleMastered,
    importQuestionAsCard,
    importLibraryCards,
    generateCardsWithAI,
  } = useStudy();
  const { bookmarks, questions, currentExam, setCurrentView, triggerAIQuickPrompt, currentUser } = useApp();
  // Prep-track only — the PYQ view is refused for a school-only student
  // (trackRules.seesPYQ), so the button is hidden instead of bouncing them.
  const pyqAllowed = seesPYQ(currentUser);
  const { items: knowledge } = useChapterKnowledge();

  const [tab, setTab] = useState<Tab>('map');
  const [deck, setDeck] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [ahead, setAhead] = useState(false);
  const [sessionStats, setSessionStats] = useState({ done: 0, correct: 0 });
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nextReview, setNextReview] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState<Flashcard | null>(null);
  const [editDraft, setEditDraft] = useState({ front: '', back: '', formula: '' });
  const [addOpen, setAddOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiSubject, setAiSubject] = useState<Flashcard['subject']>('Physics');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // An AI topic deck saved from the mentor / AI Study Tools lands here.
  useEffect(() => {
    try {
      const last = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(LAST_DECK_KEY) : null;
      if (!last) return;
      const match = decks.find((d) => d.name === last) || flashcards.some((c) => c.deck === last);
      if (match) {
        setDeck(last);
        setTab('cards');
        setIndex(0);
        setAhead(false);
        sessionStorage.removeItem(LAST_DECK_KEY);
      }
    } catch {
      /* ignore */
    }
  }, [decks.length, flashcards.length]);

  /* ------------------------------ cards data ------------------------------ */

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

  const queue = useMemo(
    () => studyQueue(ahead ? scoped : scoped.filter((c) => isDue(c))),
    [scoped, ahead]
  );
  const current = queue[Math.min(index, Math.max(0, queue.length - 1))];
  const dueInScope = scoped.filter((c) => isDue(c)).length;

  /* --------------------------- chapter deck picker ------------------------ */

  // Chapter decks belong to the student's exam — this list used to offer every
  // bundled chapter (JEE, NEET and Boards mixed) whichever exam was selected.
  const examScope = useExamChapterScope(knowledge);
  const chapterDecks = useMemo(
    () => knowledge.filter((k) => (examScope.covered ? examScope.matches(k) : false)).map((k) => buildChapterDeck(k)),
    [knowledge, examScope]
  );

  /* -------------------------------- actions ------------------------------- */

  const advanceAfterGrade = (keep: boolean) => {
    setFlipped(false);
    setIndex((i) => {
      if (queue.length <= 1) return 0;
      return keep ? (i + 1 >= queue.length ? 0 : i + 1) : i >= queue.length - 1 ? 0 : i;
    });
  };

  const grade = (key: Grade) => {
    if (!current) return;
    const res = reviewFlashcard(current.id, key);
    if (!res) {
      setToast({ kind: 'err', text: 'Ye card gayab ho gayi — doosre tab se delete hui hogi.' });
      setIndex(0);
      return;
    }
    setNextReview(key === 'again' ? 'Thodi der me dobara aayegi (10 min).' : `Aayegi: ${res.intervalDays} din me.`);
    setSessionStats((s) => ({ done: s.done + 1, correct: s.correct + (key === 'good' ? 1 : 0) }));
    advanceAfterGrade(key === 'again');
  };

  const markCurrentMastered = (card: Flashcard) => {
    toggleMastered(card.id);
    setToast({ kind: 'ok', text: card.mastered ? 'Mastered hataya — wapas queue me.' : 'Mastered! Queue se hata di.' });
    if (!card.mastered) {
      setSessionStats((s) => ({ done: s.done + 1, correct: s.correct + 1 }));
      advanceAfterGrade(false);
    }
    setMenuOpen(false);
  };

  // Space flips; 1 = Nahi yaad, 2 = Yaad hua.
  useEffect(() => {
    if (tab !== 'cards' || editing) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === '1' && flipped) grade('again');
      else if (e.key === '2' && flipped) grade('good');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, flipped, current, editing]);

  const importAllBookmarks = () => {
    let added = 0;
    for (const b of bookmarks) if (importQuestionAsCard(b.question, 'From Bookmarks')) added += 1;
    setToast({
      kind: added ? 'ok' : 'err',
      text: added
        ? `${added} bookmark${added === 1 ? '' : 's'} cards ban gaye (correct option + solution ke saath).`
        : 'Kuch naya nahi mila — wo bookmarks pehle se cards hain.',
    });
    setAddOpen(false);
  };

  const generateDeck = async () => {
    const topic = aiTopic.trim();
    if (!topic) return;
    setIsGenerating(true);
    try {
      const res = await generateCardsWithAI(topic, aiSubject, topic);
      setToast({ kind: res.ok ? 'ok' : 'err', text: res.message });
      if (res.ok && res.added > 0) {
        setDeck(topic);
        setTab('cards');
        setIndex(0);
        setAhead(false);
        setAiTopic('');
        setAddOpen(false);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const saveEdit = () => {
    if (!editing) return;
    if (!editDraft.front.trim() || !editDraft.back.trim()) {
      setToast({ kind: 'err', text: 'Card me sawaal aur jawab dono chahiye.' });
      return;
    }
    updateFlashcard(editing.id, {
      front: editDraft.front.trim(),
      back: editDraft.back.trim(),
      formula: editDraft.formula.trim() || undefined,
    } as Partial<Flashcard>);
    setEditing(null);
    setToast({ kind: 'ok', text: 'Card update ho gayi.' });
  };

  const openChapterDeck = (d: ReturnType<typeof buildChapterDeck>) => {
    const r = importLibraryCards(d.cards, d.deck, d.id);
    if (r.added === 0 && r.existing === 0) {
      setToast({ kind: 'err', text: 'Cards ki limit bhar gayi — kuch delete karke dobara try karo.' });
      return;
    }
    setToast({
      kind: 'ok',
      text: `“${d.chapter}” — ${r.added} cards add${r.existing ? ` (${r.existing} pehle se the)` : ''}.`,
    });
    setDeck(d.deck);
    setTab('cards');
    setIndex(0);
    setFlipped(false);
    setAhead(false);
  };

  // "⋯" closes on outside click.
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  const currentChapter = useMemo(
    () => chapterDecks.find((d) => d.deck === (current?.deck || deck)),
    [chapterDecks, current, deck]
  );

  const isDemoOnly = flashcards.length > 0 && flashcards.every((c) => String(c.id).startsWith('fc_starter_'));

  /* --------------------------------- UI ---------------------------------- */

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16" data-testid="maps-with-cards">
      {toast && (
        <div
          className={`flex items-center justify-between gap-2 ${
            toast.kind === 'ok' ? 'form-success' : 'form-warn'
          }`}
          role="status"
        >
          <span>{toast.text}</span>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setToast(null)} aria-label="Band karo">
            <X className="ic" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ------------------------------ header ------------------------------ */}
      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">
            <Network className="ic" aria-hidden="true" /> Mind map &amp; flashcards
          </p>
          <h1 className="page-title">Chapter ka bada picture, ek screen par</h1>
          <p className="lede">
            Chapter ka bada picture mind map me, recall cards me — revision ek hi jagah.
          </p>
        </div>
        <div className="page-head-actions">
          <span className={`chip ${dueCount > 0 ? 'chip-marking' : 'chip-emerald'}`}>
            {dueCount > 0 ? `${dueCount} due today` : 'Sab revise ho gaya'}
          </span>
          <div className="seg seg-sm" aria-label="Mind map and cards">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={tab === 'map'}
              onClick={() => setTab('map')}
              data-testid="map-tab"
            >
              <Network className="ic" aria-hidden="true" /> Mind Map
            </button>
            <button
              type="button"
              className="seg-btn"
              aria-pressed={tab === 'cards'}
              onClick={() => setTab('cards')}
              data-testid="cards-tab"
            >
              <Flame className="ic" aria-hidden="true" /> Cards
              {dueCount > 0 && <span>{dueCount} due</span>}
            </button>
          </div>
        </div>
      </section>

      {/* ------------------------------ map tab ----------------------------- */}
      {tab === 'map' && <MindMapView />}

      {/* ----------------------------- cards tab ---------------------------- */}
      {tab === 'cards' && (
        <div className="space-y-3">
          {/* deck picker + search + add funnel */}
          <section className="card-desk">
            <div className="toolbar">
            <select
              className="form-control"
              value={deck}
              onChange={(e) => {
                const v = e.target.value;
                if (v.startsWith('add:')) {
                  const d = chapterDecks.find((x) => x.id === v.slice(4));
                  if (d) openChapterDeck(d);
                  return;
                }
                setDeck(v);
                setIndex(0);
                setFlipped(false);
                setAhead(false);
              }}
              aria-label="Deck chuno"
              style={{ maxWidth: 240 }}
              data-testid="deck-picker"
            >
              <option value="All">Sab decks ({flashcards.length})</option>
              {decks.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} · {d.due > 0 ? `${d.due} due · ` : ''}
                  {d.total}
                </option>
              ))}
              {chapterDecks.length > 0 && (
                <optgroup label="Chapter deck add karo">
                  {chapterDecks.map((d) => (
                    <option key={d.id} value={`add:${d.id}`}>
                      + {d.subject} · {d.chapter}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <div className="relative flex-1" style={{ minWidth: 140 }}>
              <Search
                className="ic absolute"
                aria-hidden="true"
                style={{ left: '.6rem', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="form-control w-full"
                placeholder="Cards me dhoondho…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Cards me search"
                style={{ paddingLeft: '2rem' }}
              />
            </div>

            <div className="relative">
              <button
                type="button"
                className="btn btn-outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setAddOpen((v) => !v);
                }}
                data-testid="add-cards-btn"
              >
                <Sparkles className="ic" aria-hidden="true" /> Add cards
              </button>
              {addOpen && (
                <div
                  className="card-desk absolute right-0 z-20 mt-2 p-3 space-y-2" style={{ width: 288 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <p className="card-eyebrow mb-0">AI se topic deck</p>
                  <input
                    className="form-control w-full"
                    placeholder="Topic — jaise “Electrochemistry”"
                    aria-label="AI topic"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                  />
                  <select
                    className="form-control w-full"
                    aria-label="AI subject"
                    value={aiSubject}
                    onChange={(e) => setAiSubject(e.target.value as Flashcard['subject'])}
                  >
                    {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary w-full"
                    disabled={isGenerating || !aiTopic.trim()}
                    onClick={() => void generateDeck()}
                  >
                    {isGenerating ? <Loader2 className="ic animate-spin" aria-hidden="true" /> : <Sparkles className="ic" aria-hidden="true" />}
                    {isGenerating ? 'Cards likh rahe hain…' : 'Deck banao'}
                  </button>
                  <div className="pt-2" style={{ borderTop: '1px solid var(--line-soft)' }}>
                    <button
                      type="button"
                      className="btn btn-outline w-full"
                      onClick={importAllBookmarks}
                      disabled={bookmarks.length === 0}
                      title={
                        bookmarks.length === 0
                          ? 'Disabled — you have not bookmarked any PYQs yet. Bookmark a question from the PYQ bank and it becomes importable here.'
                          : 'Bookmarked PYQs ko flashcards banao'
                      }
                    >
                      <Bookmark className="ic" aria-hidden="true" /> Import {bookmarks.length} bookmark
                      {bookmarks.length === 1 ? '' : 's'}
                    </button>
                  </div>
                </div>
              )}
            </div>
            </div>
          </section>

          {isDemoOnly && (
            <p className="gb-note text-center">
              Ye demo cards hain — upar <strong>Add cards</strong> se apni topic deck banao, ya
              picker me se chapter add karo.
            </p>
          )}

          {/* study area */}
          {!current ? (
            <section className="card-desk text-center" style={{ borderStyle: 'dashed' }}>
              <Check className="mx-auto mb-2" style={{ width: 30, height: 30, color: 'var(--brand-ink)' }} aria-hidden="true" />
              <p className="card-title">
                {scoped.length === 0 ? 'Is deck me abhi cards nahi hain' : ahead ? 'Khatam — itna hi tha' : 'Aaj ka revision ho gaya!'}
              </p>
              {sessionStats.done > 0 && (
                <p className="gb-note font-mono" data-testid="session-progress">
                  <span>{sessionStats.done} reviewed</span> ·{' '}
                  <span style={{ color: 'var(--brand-ink)', fontWeight: 700 }}>
                    {Math.round((sessionStats.correct / sessionStats.done) * 100)}% correct
                  </span>{' '}
                  · <span style={{ color: 'var(--warn-ink)' }}>{dueInScope} due</span>
                </p>
              )}
              <p className="gb-note" style={{ maxWidth: '46ch', margin: '0 auto' }}>
                {scoped.length === 0
                  ? 'Picker se chapter add karo, “Add cards” se AI deck banao, ya bookmarks import karo.'
                  : 'Cards apne schedule ke hisaab se aati rahengi — chaaho to abhi aage padh lo.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {scoped.length > 0 && !ahead && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setAhead(true);
                      setIndex(0);
                      setFlipped(false);
                    }}
                  >
                    Aage padh lo (study ahead)
                  </button>
                )}
                <button type="button" className="btn btn-outline" onClick={() => setTab('map')}>
                  <Network className="ic" aria-hidden="true" /> Mind map dekho
                </button>
              </div>
            </section>
          ) : editing ? (
            <section className="card-desk">
              <div className="card-desk-head">
                <h2 className="card-title mb-0">Card edit karo</h2>
                <button type="button" className="btn btn-quiet btn-sm" onClick={() => setEditing(null)} aria-label="Cancel">
                  <X className="ic" aria-hidden="true" />
                </button>
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="card-front">Sawaal (front)</label>
                <textarea
                  id="card-front"
                  className="form-control w-full"
                  rows={2}
                  value={editDraft.front}
                  onChange={(e) => setEditDraft({ ...editDraft, front: e.target.value })}
                />
              </div>
              <div className="toolbar-field">
                <label className="toolbar-label" htmlFor="card-back">Jawab (back)</label>
                <textarea
                  id="card-back"
                  className="form-control w-full"
                  rows={3}
                  value={editDraft.back}
                  onChange={(e) => setEditDraft({ ...editDraft, back: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  className="form-control flex-1"
                  placeholder="Formula (optional)"
                  aria-label="Formula (optional)"
                  value={editDraft.formula}
                  onChange={(e) => setEditDraft({ ...editDraft, formula: e.target.value })}
                />
                <button type="button" className="btn btn-primary" onClick={saveEdit}>
                  Save
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 gb-note">
                <span>
                  Card {Math.min(index + 1, queue.length)} of {queue.length} · “{current.deck}”
                  {ahead && <span style={{ color: 'var(--brand-ink)' }}> (aage padh rahe ho)</span>}
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-mono">{sessionStats.done} reviewed</span>
                  <span style={{ color: 'var(--brand-ink)', fontWeight: 700 }}>
                    {sessionStats.done ? Math.round((sessionStats.correct / sessionStats.done) * 100) : 0}% correct
                  </span>
                </span>
              </div>

              <div className="h-1 overflow-hidden" style={{ borderRadius: 999, background: 'var(--surface-3)' }}>
                <div
                  className="h-1 transition-all"
                  style={{
                    borderRadius: 999,
                    background: 'var(--brand-fill)',
                    width: `${queue.length ? (Math.min(index + 1, queue.length) / queue.length) * 100 : 0}%`,
                  }}
                />
              </div>

              // The card IS the surface: its fill is the deck's identity and the
              // whole card is the hit area, so it keeps its own look, marked.
              <button
                type="button"
                data-surface=""
                onClick={() => setFlipped((f) => !f)}
                className="flip-card"
                data-testid="flip-card"
              >
                <div className="flex items-center justify-between gap-2 card-eyebrow mb-0">
                  <span>
                    {flipped ? 'Jawab' : 'Sawaal'} · {current.subject}
                  </span>
                  <span>{flipped ? 'chipkane ke liye tap' : 'dekhne ke liye tap'}</span>
                </div>

                <p className="my-6 whitespace-pre-line" style={{ fontSize: '1.35rem', fontWeight: 600, lineHeight: 1.5 }}>
                  {flipped ? current.back : current.front}
                </p>

                {flipped && current.formula && (
                  <p className="font-mono inset-panel px-3 py-2 mb-0" style={{ fontSize: '.82rem' }}>
                    {current.formula}
                  </p>
                )}
              </button>

              {flipped ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => grade('again')}
                    data-testid="grade-again"
                  >
                    Nahi yaad <span className="block text-xs font-mono opacity-80">1 · dobara</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => grade('good')}
                    data-testid="grade-good"
                  >
                    Yaad hua <span className="block text-xs font-mono opacity-80">2 · aage</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <button type="button" className="btn btn-outline flex-1" onClick={() => setFlipped(true)}>
                    Jawab dikhao
                  </button>
                  <div className="relative">
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen((v) => !v);
                      }}
                      aria-label="Card options"
                      data-testid="card-menu"
                    >
                      <MoreHorizontal className="ic" aria-hidden="true" />
                    </button>
                    {menuOpen && (
                      <div
                        className="card-desk absolute right-0 z-20 mt-2 p-1.5" style={{ width: 208 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm w-full justify-start"
                          onClick={() => markCurrentMastered(current)}
                          data-testid="mark-mastered"
                        >
                          <Check className="ic" aria-hidden="true" />
                          {current.mastered ? 'Mastered hatayo' : 'Mark mastered'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm w-full justify-start"
                          onClick={() => {
                            setEditing(current);
                            setEditDraft({ front: current.front, back: current.back, formula: current.formula || '' });
                            setMenuOpen(false);
                          }}
                        >
                          <PencilLine className="ic" aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-text btn-sm w-full justify-start"
                          onClick={() => {
                            setMenuOpen(false);
                            if (window.confirm('Ye card delete kar dein?')) {
                              deleteFlashcard(current.id);
                              setIndex(0);
                              setToast({ kind: 'ok', text: 'Card delete ho gayi.' });
                            }
                          }}
                        >
                          <Trash2 className="ic" aria-hidden="true" /> Delete
                        </button>
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm w-full justify-start"
                          onClick={() => {
                            setMenuOpen(false);
                            triggerAIQuickPrompt(
                              `Explain this flashcard answer more deeply so I actually understand it:\nQ: ${current.front}\nA: ${current.back}`,
                            );
                          }}
                        >
                          <Sparkles className="ic" aria-hidden="true" /> AI se samjhao
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {nextReview && (
                <p className="form-success text-center mb-0" role="status">
                  {nextReview}
                </p>
              )}

              {/* chapter related links — one quiet row */}
              {currentChapter && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    onClick={() => {
                      requestStudyOpen({ knowledgeId: currentChapter.knowledgeId, kind: 'guide' });
                      setCurrentView('study');
                    }}
                  >
                    <BookOpen className="ic" aria-hidden="true" /> Guide
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    onClick={() => {
                      requestRevisionOpen({ tab: 'formulas', knowledgeId: currentChapter.knowledgeId });
                      setCurrentView('revise');
                    }}
                  >
                    <Target className="ic" aria-hidden="true" /> Formulas
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm"
                    onClick={() => {
                      requestRevisionOpen({ tab: 'shortnotes', knowledgeId: currentChapter.knowledgeId });
                      setCurrentView('revise');
                    }}
                  >
                    <FileText className="ic" aria-hidden="true" /> Notes
                  </button>
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => setTab('map')}>
                    <Network className="ic" aria-hidden="true" /> Mind map
                  </button>
                  {pyqAllowed && (
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => {
                        requestPyqOpen({ subject: currentChapter.subject, chapter: currentChapter.chapter });
                        setCurrentView('pyq');
                      }}
                    >
                      <Target className="ic" aria-hidden="true" /> PYQs
                    </button>
                  )}
                </div>
              )}

              <p className="gb-note text-center">
                Space = flip · 1 = Nahi yaad · 2 = Yaad hua. Cards “Yaad hua” par apne gap ke hisaab se dobara aati hain.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default MapsWithCards;
