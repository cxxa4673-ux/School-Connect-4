import React, { useEffect, useMemo, useState } from 'react';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import { displayError } from '../../lib/userFacingError';
import type { Flashcard, ReviewGrade } from '../../types';
import { isDue, studyQueue } from '../../lib/studyKit';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileIconButton, MobileInput, MobileSelect, MobileTextArea, MobileBadge, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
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

const inputCls =
  'bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500';
type Tab = 'map' | 'cards';
type Grade = Extract<ReviewGrade, 'again' | 'good'>;

export const MapsWithCards: React.FC<{ initialTab?: 'map' | 'cards'; initialMapId?: string; initialDeck?: string; embedded?: boolean }> = ({ initialTab = 'map', initialMapId, initialDeck, embedded = false }) => {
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

  const [tab, setTab] = useState<Tab>(initialTab);
  const [deck, setDeck] = useState<string>(initialDeck || 'All');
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
  const isMobileViewport = useIsMobileViewport();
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
    } catch (err) {
      // The generator throws on a network/provider failure; without a catch the
      // "Generate with AI" button just stopped spinning and said nothing.
      setToast({
        kind: 'err',
        text: displayError(String((err as Error)?.message || err), 'AI cards nahi bane. Dobara try karein.'),
      });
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        {toast && (
          <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 sc-text-11 ${toast.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500 dark:text-rose-300'}`}>
            <span>{toast.text}</span>
            <MobileButton tone="student" variant="ghost" onClick={() => setToast(null)}>X</MobileButton>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <MobileSectionTitle tone="student">Mind Map &amp; Flashcards</MobileSectionTitle>
          <MobileBadge tone="student">{dueCount > 0 ? `${dueCount} due today` : 'Sab revise ho gaya'}</MobileBadge>
        </div>
        <MobilePillStrip items={[{ id: 'map', label: 'Mind Map', active: tab === 'map' }, { id: 'cards', label: dueCount > 0 ? `Cards (${dueCount} due)` : 'Cards', active: tab === 'cards' }]} onSelect={(id) => setTab(id as Tab)} />
        {tab === 'map' && <MindMapView initialMapId={initialMapId} embedded={embedded} />}
        {tab === 'cards' && (
          <div className="space-y-3">
            <MobileSelect aria-label="Deck chuno" value={deck} onChange={(e) => setDeck(e.target.value)} data-testid="deck-picker">
              <option value="All">Sab decks ({flashcards.length})</option>
              {decks.map((d) => (
                <option key={d.name} value={d.name}>{d.name} {d.due > 0 ? `\u00b7 ${d.due} due ` : ''}\u00b7 {d.total}</option>
              ))}
              {chapterDecks.length > 0 && (
                <optgroup label="Chapter deck add karo">
                  {chapterDecks.map((d) => (
                    <option key={d.id} value={`add:${d.id}`}>+ {d.subject} \u00b7 {d.chapter}</option>
                  ))}
                </optgroup>
              )}
            </MobileSelect>
            <MobileInput aria-label="Cards me search" placeholder="Cards me search..." value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <MobileButton tone="student" variant="solid" onClick={() => setAddOpen(!addOpen)}><Sparkles size={14} /> Add cards</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => { setAhead(true); setIndex(0); setFlipped(false); }}>Study ahead</MobileButton>
              <MobileButton tone="student" variant="ghost" onClick={() => setTab('map')}>Mind Map</MobileButton>
            </div>
            {addOpen && (
              <MobileCard tone="student" className="space-y-2">
                <p className="sc-text-11 font-bold">AI se topic deck</p>
                <MobileInput placeholder="Topic likho..." value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} />
                <MobileSelect value={aiSubject} onChange={(e) => setAiSubject(e.target.value as Flashcard['subject'])}>
                  {(['Physics', 'Chemistry', 'Mathematics', 'Biology'] as const).map((subName) => <option key={subName} value={subName}>{subName}</option>)}
                </MobileSelect>
                <MobileButton tone="student" variant="solid" onClick={() => void generateDeck()} disabled={isGenerating || !aiTopic.trim()}><Sparkles size={14} /> {isGenerating ? 'Generate ho raha hai...' : 'Generate'}</MobileButton>
              </MobileCard>
            )}
            {!current ? (
              <MobileCard tone="student">
                <p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Is scope me abhi koi due card nahi.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <MobileButton tone="student" variant="solid" onClick={() => { setAhead(true); setIndex(0); setFlipped(false); }}>Study ahead</MobileButton>
                  <MobileButton tone="student" variant="ghost" onClick={() => setTab('map')}>Mind Map dekho</MobileButton>
                </div>
              </MobileCard>
            ) : editing ? (
              <MobileCard tone="student" className="space-y-2">
                <p className="text-sm font-bold">Card edit karo</p>
                <MobileTextArea rows={2} value={editDraft.front} onChange={(e) => setEditDraft({ ...editDraft, front: e.target.value })} placeholder="Sawaal (front)" />
                <MobileTextArea rows={3} value={editDraft.back} onChange={(e) => setEditDraft({ ...editDraft, back: e.target.value })} placeholder="Jawab (back)" />
                <MobileInput placeholder="Formula (optional)" value={editDraft.formula} onChange={(e) => setEditDraft({ ...editDraft, formula: e.target.value })} />
                <div className="flex gap-2">
                  <MobileButton tone="student" variant="solid" onClick={saveEdit}>Save</MobileButton>
                  <MobileButton tone="student" variant="ghost" onClick={() => setEditing(null)}>Cancel</MobileButton>
                </div>
              </MobileCard>
            ) : (
              <>
                <MobileCard tone="student" className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="sc-text-11 font-bold">{flipped ? 'Jawab' : 'Sawaal'} {current.subject}</p>
                    <MobileBadge tone="student">{index + 1} / {queue.length}</MobileBadge>
                  </div>
                  <MobileButton tone="student" variant="ghost" full onClick={() => setFlipped(!flipped)} className="w-full text-left">
                    <p className="text-sm">{flipped ? current.back : current.front}</p>
                  </MobileButton>
                  {current.formula && <p className="rounded-lg bg-blue-500/10 px-2 py-1 sc-text-11">{current.formula}</p>}
                  <div className="flex flex-wrap gap-2">
                    {!flipped && <MobileButton tone="student" variant="solid" onClick={() => setFlipped(true)}>Jawab dikhao</MobileButton>}
                    <MobileButton tone="student" variant="ghost" onClick={() => grade('again')} data-testid="grade-again">Nahi yaad</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => grade('good')} data-testid="grade-good">Yaad hua</MobileButton>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                    <MobileButton tone="student" variant="ghost" onClick={() => { markCurrentMastered(current); }}>{current.mastered ? 'Mastered hatayo' : 'Mark mastered'}</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => { setEditing(current); setEditDraft({ front: current.front, back: current.back, formula: current.formula || '' }); }}>Edit</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => { if (window.confirm('Ye card delete kar dein?')) { deleteFlashcard(current.id); setIndex(0); setToast({ kind: 'ok', text: 'Card delete ho gayi.' }); } }}>Delete</MobileButton>
                    <MobileButton tone="student" variant="ghost" onClick={() => { triggerAIQuickPrompt(`Explain this flashcard answer more deeply so I actually understand it:\nQ: ${current.front}\nA: ${current.back}`); }}>AI se samjhao</MobileButton>
                  </div>
                </MobileCard>
                {nextReview && <p className="sc-text-11 text-emerald-500 dark:text-emerald-300">{nextReview}</p>}
                <p className={`sc-text-10 text-center ${MOBILE_TONES.student.muted}`}>Cards "Yaad hua" par apne gap ke hisaab se dobara aate hain.</p>
              </>
            )}
          </div>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="space-y-4 max-w-7xl mx-auto pb-16" data-testid="maps-with-cards">
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-xl text-sm border flex items-center justify-between gap-2 ${
            toast.kind === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
          }`}
        >
          <span>{toast.text}</span>
          <Button variant="ghost" onClick={() => setToast(null)} aria-label="Band karo">
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* ------------------------------ header ------------------------------ */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-[#0c4a6e] via-[#0369a1] to-[#0284c7] text-white shadow-xl border border-cyan-400/30">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
              <Network className="w-5 h-5 text-cyan-200" /> Mind Map &amp; Flashcards
            </h1>
            <p className="text-xs sm:text-sm text-cyan-100/90 mt-1">
              Chapter ka bada picture mind map me, recall cards me — revision ek hi jagah.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-bold px-3 py-1.5 rounded-full border ${
                dueCount > 0
                  ? 'bg-amber-400/20 text-amber-300 border-amber-300/40'
                  : 'bg-emerald-400/20 text-emerald-300 border-emerald-300/40'
              }`}
            >
              {dueCount > 0 ? `${dueCount} due today` : 'Sab revise ho gaya'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-xl p-1 mt-4 w-fit">
          <Chip selected={tab === 'map'} onClick={() => setTab('map')} data-testid="map-tab">
            <Network className="w-3.5 h-3.5 inline mr-1.5" /> Mind Map
          </Chip>
          <Chip selected={tab === 'cards'} onClick={() => setTab('cards')} data-testid="cards-tab">
            <Flame className="w-3.5 h-3.5 inline mr-1.5" /> Cards
            {dueCount > 0 && <span className="ml-1.5 text-xs px-1.5 py-0.5 rounded bg-amber-500/30 border border-amber-300/40">{dueCount} due</span>}
          </Chip>
        </div>
      </div>

      {/* ------------------------------ map tab ----------------------------- */}
      {tab === 'map' && <MindMapView initialMapId={initialMapId} embedded={embedded} />}

      {/* ----------------------------- cards tab ---------------------------- */}
      {tab === 'cards' && (
        <div className="space-y-3">
          {/* deck picker + search + add funnel */}
          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-2">
            <select
              className={`${inputCls} max-w-[240px]`}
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

            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                className={`${inputCls} w-full pl-8 py-2`}
                placeholder="Cards me dhoondho…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Cards me search"
              />
            </div>

            <div className="relative">
              <Button variant="secondary" onClick={(e) => {
                  e.stopPropagation();
                  setAddOpen((v) => !v);
                }} data-testid="add-cards-btn">
                <Sparkles className="w-3.5 h-3.5" /> Add cards
              </Button>
              {addOpen && (
                <div
                  className="absolute right-0 z-20 mt-2 w-72 p-3 rounded-xl bg-slate-900 border border-purple-500/40 shadow-2xl space-y-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <p className="text-xs font-bold text-purple-300 uppercase tracking-wide">AI se topic deck</p>
                  <input
                    className={`${inputCls} w-full`}
                    placeholder="Topic — jaise “Electrochemistry”"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                  />
                  <select
                    className={`${inputCls} w-full`}
                    value={aiSubject}
                    onChange={(e) => setAiSubject(e.target.value as Flashcard['subject'])}
                  >
                    {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <Button variant="primary" fullWidth disabled={isGenerating || !aiTopic.trim()} onClick={() => void generateDeck()}>
                    {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {isGenerating ? 'Cards likh rahe hain…' : 'Deck banao'}
                  </Button>
                  <div className="border-t border-slate-800 pt-2">
                    <Button variant="secondary" fullWidth onClick={importAllBookmarks} disabled={bookmarks.length === 0} title={
                        bookmarks.length === 0
                          ? 'Disabled — you have not bookmarked any PYQs yet. Bookmark a question from the PYQ bank and it becomes importable here.'
                          : 'Bookmarked PYQs ko flashcards banao'
                      }>
                      <Bookmark className="w-3.5 h-3.5 text-amber-300" /> Import {bookmarks.length} bookmark
                      {bookmarks.length === 1 ? '' : 's'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {isDemoOnly && (
            <p className="text-xs text-slate-400 text-center">
              Ye demo cards hain — upar <span className="text-purple-300 font-bold">Add cards</span> se apni topic deck banao, ya picker me se chapter add karo.
            </p>
          )}

          {/* study area */}
          {!current ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-dashed border-slate-700 text-center space-y-3">
              <Check className="w-8 h-8 text-emerald-300 mx-auto" />
              <p className="text-sm font-bold text-white">
                {scoped.length === 0 ? 'Is deck me abhi cards nahi hain' : ahead ? 'Khatam — itna hi tha' : 'Aaj ka revision ho gaya!'}
              </p>
              {sessionStats.done > 0 && (
                <p className="text-[12px] text-slate-300 font-mono" data-testid="session-progress">
                  <span>{sessionStats.done} reviewed</span> ·{' '}
                  <span className="text-emerald-300 font-bold">
                    {Math.round((sessionStats.correct / sessionStats.done) * 100)}% correct
                  </span>{' '}
                  · <span className="text-amber-200">{dueInScope} due</span>
                </p>
              )}
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                {scoped.length === 0
                  ? 'Picker se chapter add karo, “Add cards” se AI deck banao, ya bookmarks import karo.'
                  : 'Cards apne schedule ke hisaab se aati rahengi — chaaho to abhi aage padh lo.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {scoped.length > 0 && !ahead && (
                  <Button variant="primary" onClick={() => {
                      setAhead(true);
                      setIndex(0);
                      setFlipped(false);
                    }}>
                    Aage padh lo (study ahead)
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setTab('map')}>
                  <Network className="w-3.5 h-3.5" /> Mind map dekho
                </Button>
              </div>
            </div>
          ) : editing ? (
            <div className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Card edit karo</h3>
                <Button variant="ghost" onClick={() => setEditing(null)} aria-label="Cancel">
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Sawaal (front)</span>
                <textarea
                  className={`${inputCls} w-full mt-1`}
                  rows={2}
                  value={editDraft.front}
                  onChange={(e) => setEditDraft({ ...editDraft, front: e.target.value })}
                />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Jawab (back)</span>
                <textarea
                  className={`${inputCls} w-full mt-1`}
                  rows={3}
                  value={editDraft.back}
                  onChange={(e) => setEditDraft({ ...editDraft, back: e.target.value })}
                />
              </label>
              <div className="flex items-center gap-2">
                <input
                  className={`${inputCls} flex-1`}
                  placeholder="Formula (optional)"
                  value={editDraft.formula}
                  onChange={(e) => setEditDraft({ ...editDraft, formula: e.target.value })}
                />
                <Button variant="primary" onClick={saveEdit}>
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Card {Math.min(index + 1, queue.length)} of {queue.length} · “{current.deck}”
                  {ahead && <span className="ml-2 text-cyan-300">(aage padh rahe ho)</span>}
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-mono">{sessionStats.done} reviewed</span>
                  <span className="text-emerald-300 font-bold">
                    {sessionStats.done ? Math.round((sessionStats.correct / sessionStats.done) * 100) : 0}% correct
                  </span>
                </span>
              </div>

              <div className="h-1 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-1 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all"
                  style={{ width: `${queue.length ? (Math.min(index + 1, queue.length) / queue.length) * 100 : 0}%` }}
                />
              </div>

              // The card IS the surface: its fill is the deck's identity and the
              // whole card is the hit area, so it keeps its own look, marked.
              <Button variant="ghost"
                data-surface=""
                onClick={() => setFlipped((f) => !f)}
                className="w-full text-left p-6 sm:p-10 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700 hover:border-cyan-500/50 transition min-h-[240px] flex flex-col justify-between shadow-xl"
                data-testid="flip-card"
              >
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-500 font-bold">
                  <span>
                    {flipped ? 'Jawab' : 'Sawaal'} · {current.subject}
                  </span>
                  <span>{flipped ? 'chipkane ke liye tap' : 'dekhne ke liye tap'}</span>
                </div>

                <p className="text-lg sm:text-2xl font-bold text-white leading-relaxed my-6 whitespace-pre-line">
                  {flipped ? current.back : current.front}
                </p>

                {flipped && current.formula && (
                  <p className="text-[13px] font-mono text-cyan-200 bg-cyan-950/40 border border-cyan-500/30 rounded-lg px-3 py-2">
                    {current.formula}
                  </p>
                )}
              </Button>

              {flipped ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="danger" onClick={() => grade('again')} data-testid="grade-again">
                    Nahi yaad <span className="block text-xs font-mono opacity-80">1 · dobara</span>
                  </Button>
                  <Button variant="success" onClick={() => grade('good')} data-testid="grade-good">
                    Yaad hua <span className="block text-xs font-mono opacity-80">2 · aage</span>
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <Button variant="secondary" className="flex-1" onClick={() => setFlipped(true)}>
                    Jawab dikhao
                  </Button>
                  <div className="relative">
                    <Button variant="secondary" onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpen((v) => !v);
                      }} aria-label="Card options" data-testid="card-menu">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                    {menuOpen && (
                      <div
                        className="absolute right-0 z-20 mt-2 w-52 p-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button variant="ghost" className="w-full justify-start" onClick={() => markCurrentMastered(current)} data-testid="mark-mastered">
                          <Check className="w-3.5 h-3.5 inline mr-1.5 text-emerald-300" />
                          {current.mastered ? 'Mastered hatayo' : 'Mark mastered'}
                        </Button>
                        <Button variant="ghost" className="w-full justify-start" onClick={() => {
                            setEditing(current);
                            setEditDraft({ front: current.front, back: current.back, formula: current.formula || '' });
                            setMenuOpen(false);
                          }}>
                          <PencilLine className="w-3.5 h-3.5 inline mr-1.5 text-cyan-300" /> Edit
                        </Button>
                        <Button variant="danger" className="w-full justify-start" onClick={() => {
                            setMenuOpen(false);
                            if (window.confirm('Ye card delete kar dein?')) {
                              deleteFlashcard(current.id);
                              setIndex(0);
                              setToast({ kind: 'ok', text: 'Card delete ho gayi.' });
                            }
                          }}>
                          <Trash2 className="w-3.5 h-3.5 inline mr-1.5" /> Delete
                        </Button>
                        <Button variant="ghost" className="w-full justify-start" onClick={() => {
                            setMenuOpen(false);
                            triggerAIQuickPrompt(
                              `Explain this flashcard answer more deeply so I actually understand it:\nQ: ${current.front}\nA: ${current.back}`
                            );
                          }}>
                          <Sparkles className="w-3.5 h-3.5 inline mr-1.5" /> AI se samjhao
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {nextReview && <p className="text-xs text-center text-emerald-300 font-semibold">{nextReview}</p>}

              {/* chapter related links — one quiet row */}
              {currentChapter && (
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs pt-1">
                  <Button variant="ghost" onClick={() => {
                      requestStudyOpen({ knowledgeId: currentChapter.knowledgeId, kind: 'guide' });
                      setCurrentView('study');
                    }}>
                    <BookOpen className="w-3 h-3" /> Guide
                  </Button>
                  <Button variant="ghost" onClick={() => {
                      requestRevisionOpen({ tab: 'formulas', knowledgeId: currentChapter.knowledgeId });
                      setCurrentView('revise');
                    }}>
                    <Target className="w-3 h-3" /> Formulas
                  </Button>
                  <Button variant="ghost" onClick={() => {
                      requestRevisionOpen({ tab: 'shortnotes', knowledgeId: currentChapter.knowledgeId });
                      setCurrentView('revise');
                    }}>
                    <FileText className="w-3 h-3" /> Notes
                  </Button>
                  <Button variant="ghost" onClick={() => setTab('map')}>
                    <Network className="w-3 h-3" /> Mind map
                  </Button>
                  {pyqAllowed && (
                    <Button variant="ghost" onClick={() => {
                        requestPyqOpen({ subject: currentChapter.subject, chapter: currentChapter.chapter });
                        setCurrentView('pyq');
                      }}>
                      <Target className="w-3 h-3 text-rose-300" /> PYQs
                    </Button>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-500 text-center">
                Space = flip · 1 = Nahi yaad · 2 = Yaad hua. Cards “Yaad hua” par apne gap ke hisaab se dobara aati hain.
              </p>
            </>
          )}
        </div>
      )}
    </div>
    </DesktopShell>
  </>);
};

export default MapsWithCards;
