/**
 * Weak-topic AI pack — orchestration.
 *
 * One click turns the student's weakest chapters (derived from their own mock
 * mistakes, AI weakness analysis and PYQ practice) into things that live inside
 * the app instead of a chat transcript:
 *
 *   flashcard deck  → Revise › Flashcards (deck "Weak · <chapter>")
 *   mind map        → Mind Maps (AI-enhanced version of the bundled chapter map)
 *   revision notes  → Revise › Weak topics + Short notes (AI, or the editorial notes when AI is off)
 *   7-day plan      → `/api/ai/smart-revision`, or an on-device week
 *   booster test    → verified bank questions from the weak chapters (never model output)
 *
 * Every AI step degrades to bundled material, so the pack always exists; the
 * record says which parts a model wrote. The pack is persisted as one
 * preparation row (`kind: 'weakpack'`), the cards/maps in their own stores.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { usePreparation } from '../../context/PreparationContext';
import { useChapterKnowledge, type ChapterKnowledge } from '../../data/chapterKnowledge';
import { getSmartRevisionPlan } from '../../services/aiService';
import { runStudyTool } from '../../services/freeaiStudyService';
import { loadLastSelection } from '../../lib/studyToolOptions';
import type { StudyLanguageId } from '../../lib/studyTools';
import { buildChapterDeck, correctlyAnsweredIds, latestWrongAnswers } from '../../lib/revisionContent';
import { relatedFormulas } from '../../lib/chapterContent';
import { subjectScope } from '../../lib/subjectScope';
import {
  buildLocalRevisionWeek,
  deriveWeakTopics,
  pickBoosterQuestions,
  readWeakPack,
  WEAK_PACK_KEY,
  weakDeckName,
  weakTopicLabels,
  weakTopicPrompt,
  type WeakPack,
  type WeakPackItem,
  type WeakTopic,
} from '../../lib/weakTopics';
import type { Flashcard, Question, SubjectName, TestAttempt } from '../../types';

const SUBJECTS: readonly string[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const TOPIC_LIMIT = 3;

const subjectFor = (w: WeakTopic): Flashcard['subject'] => (SUBJECTS.includes(w.subject) ? (w.subject as SubjectName) : 'General');

/** Editorial notes for a weak chapter, weak sub-topics first. Used when AI is unavailable. */
export function editorialNotesText(k: ChapterKnowledge, topics: string[]): string {
  const needles = topics.map((t) => t.toLowerCase()).filter(Boolean);
  const mentions = (text: string) => needles.some((n) => text.toLowerCase().includes(n));
  const sections = [...k.notes].sort((a, b) => {
    const am = mentions(`${a.heading} ${a.points.join(' ')}`) ? 1 : 0;
    const bm = mentions(`${b.heading} ${b.points.join(' ')}`) ? 1 : 0;
    return bm - am;
  });
  const formulas = relatedFormulas(k, topics.join(' '), undefined, 5);
  const parts: string[] = [];
  parts.push(`## ${k.chapter} — quick revision${topics.length ? ` (focus: ${topics.join(', ')})` : ''}`);
  parts.push(k.summary);
  sections.slice(0, 5).forEach((s) => {
    parts.push(`### ${s.heading}`);
    parts.push(s.points.slice(0, 6).map((p) => `• ${p}`).join('\n'));
  });
  if (formulas.length) {
    parts.push('### Formulas to keep on your fingertips');
    parts.push(formulas.map((f) => `• ${f.name}: ${f.expr}${f.note ? ` — ${f.note}` : ''}`).join('\n'));
  }
  if (k.mistakes.length) {
    parts.push('### Common mistakes');
    parts.push(k.mistakes.slice(0, 4).map((m) => `• ${m}`).join('\n'));
  }
  return parts.join('\n\n').slice(0, 6000);
}

/** What the notes tool is asked to write (weak sub-topics + a slice of the editorial base). */
function notesPrompt(w: WeakTopic, k: ChapterKnowledge | undefined, exam: string): string {
  const base = k
    ? k.notes
        .slice(0, 4)
        .map((s) => `${s.heading}: ${s.points.slice(0, 3).join('; ')}`)
        .join(' | ')
        .slice(0, 1200)
    : '';
  return [
    `Compact exam revision notes for "${w.chapter}" (${exam}).`,
    w.topics.length
      ? `The student answered these wrongly in tests: ${w.topics.join(', ')} — explain exactly these first, with the reasoning that avoids the mistake.`
      : `The student lost marks in this chapter — cover the highest-yield ideas first.`,
    'Include: key formulas with units and when each applies, 3 common traps, 2 quick tricks, and a 5-line summary at the end.',
    base ? `Build on this base material (keep it consistent, add depth): ${base}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 3900);
}

export interface WeakPackBasis {
  attempts: number;
  latestTitle?: string;
  latestAt?: string;
  mockWrong: number;
  practiceWrong: number;
}

export interface UseWeakTopicPack {
  weak: WeakTopic[];
  basis: WeakPackBasis;
  pack: WeakPack | null;
  /** Newer evidence exists than the saved pack was built from. */
  stale: boolean;
  building: boolean;
  progress: string[];
  error: string | null;
  aiConfigured: boolean | null;
  ready: boolean;
  knowledge: ChapterKnowledge[];
  latestAnalysis: TestAttempt['aiAnalysis'] | undefined;
  revisionQueue: string[];
  boosterQuestions: Question[];
  build: () => Promise<void>;
  startBooster: () => { ok: boolean; message: string };
}

export function useWeakTopicPack(): UseWeakTopicPack {
  const { currentUser, institution, currentExam, testAttempts, questions } = useApp();
  const { flashcards, mindMaps, generateCardsWithAI, importLibraryCards, generateMindMapWithAI, importEditorialMindMap } = useStudy();
  const { rows, events, put, startPractice } = usePreparation();
  const { items: knowledge, ready } = useChapterKnowledge();

  const [building, setBuilding] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/ai/status', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (alive.current) setAiConfigured(data ? Boolean(data.configured) : null);
      })
      .catch(() => {
        if (alive.current) setAiConfigured(null);
      });
    return () => controller.abort();
  }, []);

  const myAttempts = useMemo(
    () => testAttempts.filter((a) => a && a.userId === currentUser.id && !a.isSample),
    [testAttempts, currentUser.id]
  );
  const scope = useMemo(() => subjectScope(currentUser, institution, currentExam), [currentUser, institution, currentExam]);
  const practiceWrong = useMemo(() => latestWrongAnswers(events, questions), [events, questions]);

  const weak = useMemo(
    () =>
      deriveWeakTopics({
        attempts: myAttempts,
        practiceWrong,
        knowledge,
        subjects: scope.subjects.length ? scope.subjects : null,
        userId: currentUser.id,
        limit: TOPIC_LIMIT,
      }),
    [myAttempts, practiceWrong, knowledge, scope.subjects, currentUser.id]
  );

  const latest = useMemo(() => {
    const t = (a: TestAttempt) => Date.parse((a as { completedAt?: string }).completedAt || '') || 0;
    return [...myAttempts].sort((a, b) => t(b) - t(a))[0];
  }, [myAttempts]);

  const basis: WeakPackBasis = useMemo(
    () => ({
      attempts: myAttempts.length,
      latestTitle: latest?.testTitle,
      latestAt: latest ? (latest as { completedAt?: string }).completedAt : undefined,
      mockWrong: myAttempts.slice(0, 5).reduce((n, a) => n + (a.incorrectDetails?.length || 0), 0),
      practiceWrong: practiceWrong.length,
    }),
    [myAttempts, latest, practiceWrong.length]
  );

  const pack = useMemo(() => readWeakPack(rows), [rows]);

  const stale = useMemo(() => {
    if (!pack) return false;
    const packKeys = pack.items.map((i) => i.key).join('|');
    const liveKeys = weak.map((w) => w.key).join('|');
    if (packKeys !== liveKeys) return true;
    const latestAt = basis.latestAt ? Date.parse(basis.latestAt) : 0;
    return latestAt > (Date.parse(pack.builtAt) || 0);
  }, [pack, weak, basis.latestAt]);

  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const boosterQuestions = useMemo(
    () => (pack?.booster?.questionIds || []).map((id) => byId.get(id)).filter((q): q is Question => Boolean(q)),
    [pack, byId]
  );

  const say = useCallback((line: string) => {
    if (alive.current) setProgress((prev) => [...prev, line]);
  }, []);

  const build = useCallback(async () => {
    if (building) return;
    if (!weak.length) {
      setError('No weak topic is recorded yet. Attempt a mock test or practise PYQs first — the pack is built from your own wrong answers.');
      return;
    }
    setBuilding(true);
    setError(null);
    setProgress([]);
    const startedAt = new Date().toISOString();
    const log: string[] = [];
    const note = (line: string) => {
      log.push(line);
      say(line);
    };
    let aiOK = aiConfigured !== false;
    let aiFailures = 0;
    let aiUsed = false;
    const giveUpAI = (why: string) => {
      aiFailures += 1;
      if (aiFailures >= 2 && aiOK) {
        aiOK = false;
        note(`AI is not answering (${why}) — the remaining parts use the bundled material.`);
      }
    };
    const language = ((loadLastSelection(currentUser.id).language as StudyLanguageId | undefined) || 'hinglish') as StudyLanguageId;
    const items: WeakPackItem[] = [];

    try {
      for (const w of weak) {
        const k = w.knowledgeId ? knowledge.find((x) => x.id === w.knowledgeId) : undefined;
        const prev = pack?.items.find((i) => i.key === w.key);
        const item: WeakPackItem = {
          key: w.key,
          subject: w.subject,
          chapter: w.chapter,
          topics: w.topics,
          wrongCount: w.wrongCount,
          aiFlagged: w.aiFlagged,
          knowledgeId: w.knowledgeId,
        };
        note(`${w.chapter}: ${w.wrongCount} wrong answer${w.wrongCount === 1 ? '' : 's'}${w.topics.length ? ` (${w.topics.join(', ')})` : ''}`);

        // 1. Flashcards ------------------------------------------------------
        const deck = weakDeckName(w);
        const already = flashcards.filter((c) => c.deck === deck).length;
        if (already > 0 && !stale && prev?.deck === deck) {
          item.deck = deck;
          item.deckCards = already;
          item.deckSource = prev.deckSource || 'ai';
          note(`  flashcards: kept the existing “${deck}” deck (${already} cards)`);
        } else if (aiOK) {
          const res = await generateCardsWithAI(weakTopicPrompt(w), subjectFor(w), deck);
          if (res.ok && res.added > 0) {
            item.deck = deck;
            item.deckCards = res.added + already;
            item.deckSource = 'ai';
            aiUsed = true;
            note(`  flashcards: AI wrote ${res.added} cards → deck “${deck}”`);
          } else {
            giveUpAI(res.message || 'no cards');
          }
        }
        if (!item.deck && k) {
          const lib = buildChapterDeck(k);
          const r = importLibraryCards(lib.cards, lib.deck, lib.id);
          item.deck = lib.deck;
          item.deckCards = r.added + r.existing;
          item.deckSource = 'library';
          note(`  flashcards: using the chapter deck “${lib.deck}” (${r.added + r.existing} cards, bundled)`);
        }

        // 2. Mind map --------------------------------------------------------
        const prevMapAlive = prev?.mapId && mindMaps.some((m) => m.id === prev.mapId);
        if (prevMapAlive && (prev!.mapSource === 'ai' || !aiOK)) {
          item.mapId = prev!.mapId;
          item.mapSource = prev!.mapSource;
          note(`  mind map: kept the existing map`);
        } else if (aiOK) {
          const res = await generateMindMapWithAI(k ? k.chapter : w.chapter, subjectFor(w), k ? { baseKnowledgeId: k.id } : undefined);
          if (res.ok && res.mapId) {
            item.mapId = res.mapId;
            item.mapSource = res.source;
            if (res.source === 'ai') {
              aiUsed = true;
              note(`  mind map: AI extended the ${k ? 'editorial' : 'chapter'} map`);
            } else {
              giveUpAI('mind map');
              note(`  mind map: ${res.source === 'editorial' ? 'opened the editorial map' : 'created a starter map'}`);
            }
          } else {
            giveUpAI(res.message || 'mind map');
          }
        }
        if (!item.mapId && k) {
          const existing = mindMaps.find((m) => m.chapter === k.chapter && m.userId === currentUser.id);
          if (existing) {
            item.mapId = existing.id;
            item.mapSource = existing.title.includes('AI') ? 'ai' : 'editorial';
            note(`  mind map: linked your existing “${existing.title}” map`);
          } else {
            const res = await importEditorialMindMap(k.id);
            if (res.ok && res.mapId) {
              item.mapId = res.mapId;
              item.mapSource = 'editorial';
              note(`  mind map: added the editorial map for ${k.chapter}`);
            }
          }
        }

        // 3. Revision notes --------------------------------------------------
        if (aiOK) {
          try {
            const r = await runStudyTool({
              task: 'notes',
              subject: SUBJECTS.includes(w.subject) ? w.subject : undefined,
              level: currentUser.standardClass ? `${currentExam} · ${currentUser.standardClass}` : currentExam,
              topic: notesPrompt(w, k, currentExam),
              language,
              count: 1,
            });
            if (r.text && r.text.trim().length > 80) {
              item.notes = { text: r.text.trim().slice(0, 6000), source: 'ai', provider: r.provider, generatedAt: new Date().toISOString() };
              aiUsed = true;
              note(`  notes: AI wrote focused revision notes`);
            } else {
              giveUpAI('empty notes');
            }
          } catch (err) {
            giveUpAI(err instanceof Error ? err.message : 'notes');
          }
        }
        if (!item.notes && k) {
          item.notes = { text: editorialNotesText(k, w.topics), source: 'editorial', generatedAt: new Date().toISOString() };
          note(`  notes: using the editorial short notes (weak sub-topics first)`);
        }
        items.push(item);
      }

      // 4. Seven-day plan -----------------------------------------------------
      let plan = buildLocalRevisionWeek(weak, currentExam);
      if (aiOK) {
        const remote = await getSmartRevisionPlan({ weakTopics: weakTopicLabels(weak), targetExam: currentExam });
        if (remote && remote.source !== 'local') {
          plan = remote;
          aiUsed = true;
          note(`7-day plan: written by AI`);
        } else {
          note(`7-day plan: built on-device from your weak chapters`);
        }
      } else {
        note(`7-day plan: built on-device from your weak chapters`);
      }

      // 5. Booster test -----------------------------------------------------
      const pick = pickBoosterQuestions(questions, weak, knowledge, {
        exam: currentExam,
        perTopic: 5,
        max: 15,
        exclude: correctlyAnsweredIds(events),
        seed: Date.now(),
      });
      note(
        pick.questions.length
          ? `Booster test: ${pick.questions.length} verified ${currentExam} questions from ${Object.keys(pick.perTopic).length} weak chapter(s)`
          : `Booster test: the installed ${currentExam} bank has no questions tagged with these chapters yet`
      );

      const next: WeakPack = {
        version: 1,
        builtAt: new Date().toISOString(),
        exam: currentExam,
        basis: {
          attempts: basis.attempts,
          latestTitle: basis.latestTitle,
          latestAt: basis.latestAt,
          mockWrong: basis.mockWrong,
          practiceWrong: basis.practiceWrong,
        },
        items,
        plan: { ...plan, generatedAt: new Date().toISOString() },
        booster: pick.questions.length
          ? {
              title: `AI Booster · ${weak.map((w) => w.chapter).slice(0, 3).join(' • ')}`.slice(0, 120),
              questionIds: pick.questions.map((q) => q.id),
              perTopic: pick.perTopic,
              builtAt: new Date().toISOString(),
            }
          : undefined,
        aiUsed,
        log: log.slice(0, 60),
      };
      put('weakpack', WEAK_PACK_KEY, next);
      note(aiUsed ? 'Pack saved.' : 'Pack saved (built from bundled material — AI was unavailable).');
      void startedAt;
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : 'The pack could not be built. Please try again.');
    } finally {
      if (alive.current) setBuilding(false);
    }
  }, [
    building,
    weak,
    aiConfigured,
    currentUser.id,
    currentUser.standardClass,
    knowledge,
    pack,
    flashcards,
    stale,
    generateCardsWithAI,
    importLibraryCards,
    mindMaps,
    generateMindMapWithAI,
    importEditorialMindMap,
    currentExam,
    questions,
    events,
    basis,
    put,
    say,
  ]);

  const startBooster = useCallback((): { ok: boolean; message: string } => {
    if (!pack?.booster || boosterQuestions.length === 0) {
      return { ok: false, message: 'No booster questions are available for these chapters yet.' };
    }
    const chapters = Array.from(new Set(pack.items.map((i) => i.chapter)));
    const subjects = Array.from(new Set(boosterQuestions.map((q) => q.subject)));
    try {
      startPractice(boosterQuestions, pack.booster.title, Math.min(90, Math.max(10, boosterQuestions.length * 3)), {
        testType: 'AI Booster',
        subject: subjects.length === 1 ? subjects[0] : 'All',
        chapter: chapters.join(', '),
        instructions: [
          `Built from your weak chapters: ${chapters.join(', ')}.`,
          'Every question is a verified bank question with its official answer key — no question here was written by a model.',
        ],
      });
      return { ok: true, message: 'Booster started.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Could not start the booster test.' };
    }
  }, [pack, boosterQuestions, startPractice]);

  return {
    weak,
    basis,
    pack,
    stale,
    building,
    progress,
    error,
    aiConfigured,
    ready,
    knowledge,
    latestAnalysis: latest?.aiAnalysis,
    revisionQueue: latest?.aiAnalysis?.suggestedRevisionQueue || [],
    boosterQuestions,
    build,
    startBooster,
  };
}
