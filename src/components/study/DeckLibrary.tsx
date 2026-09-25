import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Download, Layers, Network, Play, Search, Sigma, Sparkles, Target } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { buildChapterDeck, chapterQuestionGroups, libraryCardId, type LibraryDeck } from '../../lib/revisionContent';
import { requestPyqOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { subjectScope } from '../../lib/subjectScope';
import { usePyqIndex } from './usePyqIndex';
import type { Question, SubjectName } from '../../types';

interface DeckLibraryProps {
  /** Called after a deck was added (or already existed) so the studio can open it. */
  onStudyDeck: (deckName: string) => void;
  /** Optional chapter to scroll/highlight on mount (knowledge id). */
  focusKnowledgeId?: string | null;
  /** Switch the Revise screen to another tab for this chapter. */
  onOpenTab?: (tab: 'formulas' | 'shortnotes', knowledgeId: string) => void;
}

const SUBJECT_TONE: Record<string, string> = {
  Physics: 'bg-blue-950 text-blue-300 border-blue-800',
  Chemistry: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  Mathematics: 'bg-purple-950 text-purple-300 border-purple-800',
  Biology: 'bg-rose-950 text-rose-300 border-rose-800',
};

const PYQ_DECK_SIZE = 12;

/** Questions worth turning into cards first: MCQs with a written solution, newest papers first. */
function rankForCards(list: Question[]): Question[] {
  return list
    .slice()
    .sort((a, b) => {
      const ea = a.explanation && a.explanation.length > 40 ? 1 : 0;
      const eb = b.explanation && b.explanation.length > 40 ? 1 : 0;
      if (ea !== eb) return eb - ea;
      const ma = a.questionType === 'single_correct' ? 1 : 0;
      const mb = b.questionType === 'single_correct' ? 1 : 0;
      if (ma !== mb) return mb - ma;
      return (b.year || 0) - (a.year || 0);
    });
}

export const DeckLibrary: React.FC<DeckLibraryProps> = ({ onStudyDeck, focusKnowledgeId, onOpenTab }) => {
  const { currentUser, institution, currentExam, questions, setCurrentView } = useApp();
  const { flashcards, importLibraryCards, importQuestionAsCard } = useStudy();
  const { items, ready } = useChapterKnowledge();
  const uid = currentUser.id;

  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const scopedSubjects: SubjectName[] = scope.subjects.length ? scope.subjects : ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
  const [subject, setSubject] = useState<SubjectName | 'All'>('All');
  const [query, setQuery] = useState('');
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3600);
    return () => window.clearTimeout(t);
  }, [flash]);

  const decks = useMemo(
    () => items.filter((k) => scopedSubjects.includes(k.subject)).map(buildChapterDeck),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, scopedSubjects.join('|')]
  );

  /** Bank questions for this exam grouped by chapter; chapters without a bundled guide are listed separately. */
  const { questionsFor } = usePyqIndex();
  const unmatchedPyq = useMemo(() => {
    const groups = chapterQuestionGroups(questions, currentExam, scopedSubjects);
    const unmatched: { subject: SubjectName; chapter: string; list: Question[] }[] = [];
    groups.forEach((g) => {
      if (findChapterKnowledge(items, g.subject, g.chapter)) return;
      unmatched.push({ subject: g.subject, chapter: g.chapter, list: questions.filter((q) => q.examType === currentExam && q.subject === g.subject && q.chapter === g.chapter) });
    });
    return unmatched;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, currentExam, items, scopedSubjects.join('|')]);

  const ownIds = useMemo(() => new Set(flashcards.map((c) => c.id)), [flashcards]);
  const ownSourceIds = useMemo(() => new Set(flashcards.map((c) => c.sourceQuestionId).filter(Boolean)), [flashcards]);
  const importedCount = (d: LibraryDeck) => d.cards.filter((c) => ownIds.has(libraryCardId(uid, d.id, c.key))).length;

  const visible = decks.filter((d) => {
    if (subject !== 'All' && d.subject !== subject) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return d.chapter.toLowerCase().includes(q) || d.summary.toLowerCase().includes(q);
  });

  const totalCards = visible.reduce((n, d) => n + d.cards.length, 0);
  const missing = visible.filter((d) => importedCount(d) < d.cards.length);

  const addDeck = (d: LibraryDeck, thenStudy: boolean) => {
    const r = importLibraryCards(d.cards, d.deck, d.id);
    if (r.added === 0 && r.existing === 0) {
      setFlash('No room left for new cards — delete a few cards first.');
      return;
    }
    if (r.skipped > 0) setFlash(`Added ${r.added} cards; ${r.skipped} did not fit under the card limit.`);
    else if (r.added > 0) setFlash(`“${d.chapter}” — ${r.added} cards added${r.existing ? ` (${r.existing} were already in your deck)` : ''}.`);
    if (thenStudy) onStudyDeck(d.deck);
  };

  const addAll = () => {
    let added = 0;
    let skipped = 0;
    missing.forEach((d) => {
      const r = importLibraryCards(d.cards, d.deck, d.id);
      added += r.added;
      skipped += r.skipped;
    });
    setFlash(added ? `${added} cards added from ${missing.length} chapter decks${skipped ? ` (${skipped} did not fit)` : ''}.` : 'Every deck here is already in your collection.');
  };

  const addPyqDeck = (chapter: string, list: Question[], thenStudy: boolean) => {
    const deckName = `PYQ · ${chapter}`.slice(0, 60);
    let added = 0;
    for (const q of rankForCards(list).slice(0, PYQ_DECK_SIZE)) {
      if (ownSourceIds.has(q.id)) continue;
      if (importQuestionAsCard(q, deckName)) added += 1;
    }
    setFlash(added ? `${added} PYQ cards added to “${deckName}”.` : `“${deckName}” is already in your collection.`);
    if (thenStudy) onStudyDeck(deckName);
  };

  const openStudy = (knowledgeId: string, kind: 'guide' | 'formulas' | 'map') => {
    requestStudyOpen({ knowledgeId, kind });
    setCurrentView(kind === 'map' ? 'mind-maps' : 'study');
  };

  const openPyq = (subj: string, chapter: string) => {
    requestPyqOpen({ subject: subj, chapter });
    setCurrentView('pyq');
  };

  useEffect(() => {
    if (!focusKnowledgeId || !ready) return;
    const el = document.getElementById(`deck-${focusKnowledgeId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusKnowledgeId, ready]);

  return (
    <div className="space-y-4" data-testid="deck-library">
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-300" /> Deck library
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Ready-made revision decks built from the chapter guides and the {currentExam} question bank. Add a deck once — it becomes yours, with spaced repetition.
            </p>
          </div>
          <button
            type="button"
            onClick={addAll}
            disabled={missing.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold transition"
          >
            <Download className="w-3.5 h-3.5" />
            {missing.length === 0 ? 'All decks added' : `Add all ${missing.length} decks (${missing.reduce((n, d) => n + d.cards.length - importedCount(d), 0)} cards)`}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
            {(['All', ...scopedSubjects] as (SubjectName | 'All')[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubject(s)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${subject === s ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              className="w-full bg-slate-900/60 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              placeholder="Find a chapter…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <span className="text-[11px] text-slate-500 font-mono">
            {visible.length} chapters · {totalCards} cards
          </span>
        </div>

        {flash && <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-xs">{flash}</div>}
      </div>

      {!ready && <div className="p-6 text-center text-xs text-slate-400 bg-slate-900 rounded-2xl border border-slate-800">Loading chapter decks…</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {visible.map((d) => {
          const have = importedCount(d);
          const complete = have >= d.cards.length;
          const pyqs = questionsFor(d.knowledgeId);
          const pyqHave = pyqs.filter((q) => ownSourceIds.has(q.id)).length;
          const focused = focusKnowledgeId === d.knowledgeId;
          return (
            <div
              key={d.id}
              id={`deck-${d.knowledgeId}`}
              className={`p-4 rounded-2xl bg-slate-900 border space-y-3 flex flex-col ${focused ? 'border-cyan-500 shadow-lg shadow-cyan-500/10' : 'border-slate-800 hover:border-cyan-500/40'} transition`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${SUBJECT_TONE[d.subject] || 'bg-slate-800 text-slate-300 border-slate-700'}`}>{d.subject}</span>
                <span className="text-[10px] text-slate-500 font-mono">{d.classLevel}{d.weightage ? ` · ${d.weightage}` : ''}</span>
              </div>
              <div className="space-y-1 flex-1">
                <h4 className="text-sm font-bold text-white leading-snug">{d.chapter}</h4>
                <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">{d.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800"><Sigma className="w-3 h-3 inline mr-0.5 text-cyan-300" />{d.formulaCards} formula</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800"><Sparkles className="w-3 h-3 inline mr-0.5 text-amber-300" />{d.conceptCards} concept</span>
                {pyqs.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800"><Target className="w-3 h-3 inline mr-0.5 text-rose-300" />{pyqs.length} PYQs</span>
                )}
                {have > 0 && (
                  <span className={`px-1.5 py-0.5 rounded border ${complete ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300' : 'bg-slate-950 border-slate-800'}`}>
                    <Check className="w-3 h-3 inline mr-0.5" />{have}/{d.cards.length} in your deck
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => addDeck(d, true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold transition"
                >
                  <Play className="w-3 h-3" /> {complete ? 'Study deck' : have > 0 ? 'Complete & study' : 'Add & study'}
                </button>
                {pyqs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => addPyqDeck(d.chapter, pyqs, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold transition"
                    title={`Turn up to ${PYQ_DECK_SIZE} previous-year questions from this chapter into flashcards`}
                  >
                    <Target className="w-3 h-3 text-rose-300" /> {pyqHave > 0 ? `PYQ deck (${pyqHave})` : 'Add PYQ deck'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-slate-800">
                <button type="button" onClick={() => openStudy(d.knowledgeId, 'guide')} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><BookOpen className="w-3 h-3" /> Guide</button>
                <button type="button" onClick={() => (onOpenTab ? onOpenTab('formulas', d.knowledgeId) : openStudy(d.knowledgeId, 'formulas'))} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Sigma className="w-3 h-3" /> Formulas</button>
                <button type="button" onClick={() => (onOpenTab ? onOpenTab('shortnotes', d.knowledgeId) : openStudy(d.knowledgeId, 'guide'))} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Sparkles className="w-3 h-3" /> Notes</button>
                <button type="button" onClick={() => openStudy(d.knowledgeId, 'map')} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Network className="w-3 h-3" /> Mind map</button>
                {pyqs.length > 0 && (
                  <button type="button" onClick={() => openPyq(d.subject, pyqs[0].chapter)} className="text-slate-400 hover:text-cyan-300 inline-flex items-center gap-1"><Target className="w-3 h-3" /> Solve PYQs</button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {unmatchedPyq.filter((u) => subject === 'All' || u.subject === subject).length > 0 && (
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
          <h4 className="text-xs font-bold text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-rose-300" /> More PYQ decks from the {currentExam} bank
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {unmatchedPyq
              .filter((u) => subject === 'All' || u.subject === subject)
              .filter((u) => !query.trim() || u.chapter.toLowerCase().includes(query.trim().toLowerCase()))
              .map((u) => {
                const have = u.list.filter((q) => ownSourceIds.has(q.id)).length;
                return (
                  <div key={`${u.subject}|${u.chapter}`} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-200 truncate">{u.chapter}</div>
                      <div className="text-[10px] text-slate-500">{u.subject} · {u.list.length} questions{have ? ` · ${have} in your deck` : ''}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => addPyqDeck(u.chapter, u.list, true)} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-slate-200">Add deck</button>
                      <button type="button" onClick={() => openPyq(u.subject, u.chapter)} className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-slate-200">Solve</button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
};

export default DeckLibrary;
