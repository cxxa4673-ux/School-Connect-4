/**
 * Weak-topic detection + the "Weak-topic AI pack" record.
 *
 * Everything the pack builds (flashcard deck, mind map, revision notes, 7-day
 * plan, booster test) starts from ONE ranked list of weak chapters, and that
 * list is derived only from what the student actually did:
 *
 *   - mock-test mistakes   → `TestAttempt.incorrectDetails` (subject/chapter/topic per wrong answer)
 *   - AI weakness analysis → `TestAttempt.aiAnalysis.weakTopics` (free-text labels, matched to chapters)
 *   - PYQ / drill practice → wrong answers recorded by PreparationContext
 *
 * Nothing here calls a model. The functions are pure so they can be unit-tested
 * and reused by the panel, the scorecard and the dashboard alike.
 */
import type { ChapterKnowledge } from '../data/chapterKnowledge';
import type { Question, SubjectName, TestAttempt } from '../types';
import { findChapterKnowledge, normalizeChapterKey } from './chapterContent';
import { examMatches } from './pyqExamMatch';
import type { WrongAnswer } from './revisionContent';
import { mulberry32, shuffled } from './shuffle';

const SUBJECTS: readonly string[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];

export interface WeakTopic {
  /** Stable identity: `<subject>|<knowledgeId or normalised chapter>`. */
  key: string;
  subject: string;
  chapter: string;
  /** Sub-topics that went wrong inside the chapter (unique, most frequent first). */
  topics: string[];
  /** Wrong answers in mocks + practice that point at this chapter. */
  wrongCount: number;
  mockWrong: number;
  practiceWrong: number;
  /** The post-mock AI analysis named this chapter as a weakness. */
  aiFlagged: boolean;
  knowledgeId?: string;
  latestAt?: string;
  /** Ranking score — exposed so the UI can explain the order. */
  score: number;
}

export interface WeakTopicInput {
  attempts: TestAttempt[];
  practiceWrong?: WrongAnswer[];
  knowledge: ChapterKnowledge[];
  /** Subjects in the student's scope (exam stream / institution roster). Null = no filter. */
  subjects?: SubjectName[] | null;
  userId?: string;
  limit?: number;
  /** Only this many most-recent attempts count (older mocks are stale evidence). */
  recentAttempts?: number;
}

interface Bucket extends WeakTopic {
  topicCounts: Map<string, number>;
}

const stamp = (a: TestAttempt): number => {
  const raw = (a as { completedAt?: string; createdAt?: string }).completedAt || (a as { createdAt?: string }).createdAt;
  const t = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(t) ? t : 0;
};

const cleanLabel = (s: unknown, max = 90): string =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Strips a trailing "(3 wrong)" / "· topic" tail the chat context adds to labels. */
const stripCountTail = (label: string): string => label.replace(/\s*\(\d+\s+wrong\)\s*$/i, '').trim();

/** Splits an AI label like "Physics — Rotational Motion · Torque" into candidate chapter phrases. */
export function chapterCandidates(label: string): { subject?: string; phrases: string[] } {
  let text = stripCountTail(cleanLabel(label, 160));
  let subject: string | undefined;
  for (const s of SUBJECTS) {
    const re = new RegExp(`^${s}\\s*[—–:\\-]\\s*`, 'i');
    if (re.test(text)) {
      subject = s;
      text = text.replace(re, '');
      break;
    }
  }
  const parts = text
    .split(/[—–:·(/]|\s-\s/)
    .map((p) => p.trim())
    .filter(Boolean);
  const phrases = Array.from(new Set([text, ...parts].filter((p) => p.length >= 3)));
  return { subject, phrases };
}

export function resolveWeakChapter(
  knowledge: ChapterKnowledge[],
  subject: string | undefined,
  chapter: string | undefined,
  topic?: string
): { key: string; subject: string; chapter: string; knowledgeId?: string } | null {
  const subj = subject && SUBJECTS.includes(subject) ? subject : undefined;
  const tries = [chapter, topic].map((c) => cleanLabel(c)).filter(Boolean);
  for (const name of tries) {
    const k = findChapterKnowledge(knowledge, subj, name);
    if (k) return { key: `${k.subject}|${k.id}`, subject: k.subject, chapter: k.chapter, knowledgeId: k.id };
  }
  const raw = tries[0];
  if (!raw) return null;
  const norm = normalizeChapterKey(raw);
  if (!norm) return null;
  return { key: `${subj || subject || ''}|${norm}`, subject: subj || cleanLabel(subject) || '', chapter: raw };
}

/**
 * Ranks the chapters a student keeps getting wrong. Recent mock mistakes weigh
 * most, then practice mistakes, and an AI flag on the same chapter adds to it.
 */
export function deriveWeakTopics(input: WeakTopicInput): WeakTopic[] {
  const limit = Math.max(1, Math.min(input.limit ?? 3, 6));
  const recent = Math.max(1, input.recentAttempts ?? 5);
  const buckets = new Map<string, Bucket>();

  const bucketFor = (resolved: { key: string; subject: string; chapter: string; knowledgeId?: string }): Bucket => {
    let b = buckets.get(resolved.key);
    if (!b) {
      b = {
        key: resolved.key,
        subject: resolved.subject,
        chapter: resolved.chapter,
        knowledgeId: resolved.knowledgeId,
        topics: [],
        wrongCount: 0,
        mockWrong: 0,
        practiceWrong: 0,
        aiFlagged: false,
        score: 0,
        topicCounts: new Map(),
      };
      buckets.set(resolved.key, b);
    }
    return b;
  };
  const noteTopic = (b: Bucket, topic: unknown) => {
    const t = cleanLabel(topic, 60);
    if (!t || normalizeChapterKey(t) === normalizeChapterKey(b.chapter)) return;
    b.topicCounts.set(t, (b.topicCounts.get(t) || 0) + 1);
  };
  const noteTime = (b: Bucket, at: string | undefined) => {
    if (!at) return;
    if (!b.latestAt || at > b.latestAt) b.latestAt = at;
  };

  const rows = (Array.isArray(input.attempts) ? input.attempts : [])
    .filter((a) => a && typeof a === 'object' && !(a as { isSample?: boolean }).isSample)
    .filter((a) => !input.userId || a.userId === input.userId)
    .sort((a, b) => stamp(b) - stamp(a))
    .slice(0, recent);

  rows.forEach((attempt, index) => {
    // The newest mock counts fully, each older one a little less.
    const weight = Math.max(0.4, 1 - index * 0.15);
    const at = (attempt as { completedAt?: string }).completedAt;
    const namedDetails = (attempt.incorrectDetails || []).filter((row) => row && typeof row === 'object');
    for (const row of namedDetails) {
      const resolved = resolveWeakChapter(input.knowledge, row.subject, row.chapter, row.topic);
      if (!resolved) continue;
      const b = bucketFor(resolved);
      b.mockWrong += 1;
      b.score += weight;
      noteTopic(b, row.topic);
      noteTime(b, at);
    }
    // Fallback source: Supabase-restored and seeded attempts carry their wrong
    // answers inside `questionResponses` (each wrong row names its chapter and
    // topic) while `incorrectDetails` is empty. Reading only `incorrectDetails`
    // told a student with 24 recorded mocks "0 in mocks / No weak topics
    // detected yet" — the evidence was sitting in the same attempt, under the
    // other key. Mined only when `incorrectDetails` named nothing, so the same
    // wrong answer is never counted twice.
    if (namedDetails.length === 0) {
      Object.values(attempt.questionResponses || {}).forEach((response) => {
        if (!response || response.isCorrect !== false) return;
        const r = response as { chapter?: string; topic?: string; questionSnapshot?: { subject?: string; chapter?: string; topic?: string } };
        const subject = r.questionSnapshot?.subject;
        const chapter = r.questionSnapshot?.chapter || r.chapter;
        const topic = r.questionSnapshot?.topic || r.topic;
        if (!chapter && !topic) return;
        const resolved = resolveWeakChapter(input.knowledge, subject, chapter, topic);
        if (!resolved) return;
        const b = bucketFor(resolved);
        b.mockWrong += 1;
        b.score += weight;
        noteTopic(b, topic);
        noteTime(b, at);
      });
    }
    for (const label of attempt.aiAnalysis?.weakTopics || []) {
      const { subject, phrases } = chapterCandidates(String(label || ''));
      let resolved: ReturnType<typeof resolveWeakChapter> = null;
      for (const phrase of phrases) {
        const k = findChapterKnowledge(input.knowledge, subject, phrase);
        if (k) {
          resolved = { key: `${k.subject}|${k.id}`, subject: k.subject, chapter: k.chapter, knowledgeId: k.id };
          break;
        }
      }
      if (!resolved) resolved = resolveWeakChapter(input.knowledge, subject, phrases[0]);
      if (!resolved) continue;
      const b = bucketFor(resolved);
      if (!b.aiFlagged) b.score += 1.5 * weight;
      b.aiFlagged = true;
      // The sub-topic is the first phrase that is not just another name for the chapter itself.
      const tail = phrases.slice(1).find((p) => {
        if (normalizeChapterKey(p) === normalizeChapterKey(b.chapter)) return false;
        const same = findChapterKnowledge(input.knowledge, subject, p);
        return !(same && b.knowledgeId && same.id === b.knowledgeId);
      });
      if (tail) noteTopic(b, tail);
      noteTime(b, at);
    }
  });

  for (const wrong of input.practiceWrong || []) {
    const q = wrong.question;
    if (!q) continue;
    const resolved = resolveWeakChapter(input.knowledge, q.subject, q.chapter, q.topic);
    if (!resolved) continue;
    const b = bucketFor(resolved);
    b.practiceWrong += 1;
    b.score += 0.5;
    noteTopic(b, q.topic);
    noteTime(b, wrong.at);
  }

  const scope = input.subjects && input.subjects.length ? new Set<string>(input.subjects) : null;
  return Array.from(buckets.values())
    .filter((b) => !scope || !SUBJECTS.includes(b.subject) || scope.has(b.subject))
    .map<WeakTopic>(({ topicCounts, ...rest }) => ({
      ...rest,
      wrongCount: rest.mockWrong + rest.practiceWrong,
      topics: Array.from(topicCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([t]) => t),
    }))
    .sort((a, b) => b.score - a.score || (b.latestAt || '').localeCompare(a.latestAt || '') || a.chapter.localeCompare(b.chapter))
    .slice(0, limit);
}

/** "Rotational Motion — torque, angular momentum" — what the AI is asked to focus on. */
export const weakTopicPrompt = (w: WeakTopic): string =>
  w.topics.length ? `${w.chapter} — focus on: ${w.topics.join(', ')}` : w.chapter;

/** Deck name the pack creates for a weak chapter. */
export const weakDeckName = (w: WeakTopic): string => `Weak · ${w.chapter}`.slice(0, 60);

/* ------------------------------------------------------------------ */
/* Booster test                                                         */
/* ------------------------------------------------------------------ */

const chapterKeys = (w: WeakTopic, knowledge: ChapterKnowledge[]): string[] => {
  const k = w.knowledgeId ? knowledge.find((x) => x.id === w.knowledgeId) : undefined;
  const names = k ? [k.chapter, ...(k.aliases || [])] : [w.chapter];
  return names.map(normalizeChapterKey).filter(Boolean);
};

const nameMatches = (name: string | undefined, keys: string[]): boolean => {
  const n = normalizeChapterKey(name);
  if (!n) return false;
  return keys.some((k) => k === n || (k.length >= 6 && n.length >= 6 && (n.includes(k) || k.includes(n))));
};

/** True when a bank question belongs to the weak chapter. */
export function questionInWeakTopic(q: Question, w: WeakTopic, knowledge: ChapterKnowledge[]): boolean {
  if (w.subject && SUBJECTS.includes(w.subject) && q.subject !== w.subject) return false;
  const keys = chapterKeys(w, knowledge);
  return nameMatches(q.chapter, keys) || nameMatches(q.topic, keys);
}

export interface BoosterOptions {
  exam: string;
  perTopic?: number;
  max?: number;
  /** Questions answered correctly before — used last so the drill stays fresh. */
  exclude?: Set<string>;
  seed?: number;
}

export interface BoosterPick {
  questions: Question[];
  /** How many questions each weak topic contributed (by topic key). */
  perTopic: Record<string, number>;
}

/**
 * Real, verified bank questions from the weak chapters — round-robin across the
 * topics so one chapter cannot crowd the others out. No model output: a booster
 * test is only ever built from questions whose answer key the bank ships.
 */
export function pickBoosterQuestions(questions: Question[], weak: WeakTopic[], knowledge: ChapterKnowledge[], opts: BoosterOptions): BoosterPick {
  const perTopic = Math.max(1, Math.min(opts.perTopic ?? 5, 25));
  const max = Math.max(1, Math.min(opts.max ?? 15, 60));
  const rand = mulberry32(opts.seed ?? 1);
  const shuffle = <T,>(arr: T[]): T[] => shuffled(arr, rand);
  const pool = questions.filter((q) => q && examMatches(q.examType, opts.exam) && q.questionText);
  const seen = new Set<string>();
  const buckets = weak.map((w) => {
    const mine = pool.filter((q) => !seen.has(q.id) && questionInWeakTopic(q, w, knowledge));
    mine.forEach((q) => seen.add(q.id));
    const shuffled = shuffle(mine);
    const fresh = opts.exclude ? shuffled.filter((q) => !opts.exclude!.has(q.id)) : shuffled;
    const stale = opts.exclude ? shuffled.filter((q) => opts.exclude!.has(q.id)) : [];
    return { key: w.key, rows: [...fresh, ...stale].slice(0, perTopic) };
  });
  const picked: Question[] = [];
  const counts: Record<string, number> = {};
  let round = 0;
  while (picked.length < max && buckets.some((b) => b.rows.length > round)) {
    for (const b of buckets) {
      if (picked.length >= max) break;
      const q = b.rows[round];
      if (q) {
        picked.push(q);
        counts[b.key] = (counts[b.key] || 0) + 1;
      }
    }
    round += 1;
  }
  return { questions: picked, perTopic: counts };
}

/* ------------------------------------------------------------------ */
/* 7-day plan                                                           */
/* ------------------------------------------------------------------ */

export interface RevisionDay {
  day: string;
  subject: string;
  topic: string;
  timeEstimate: string;
  taskType: string;
}

export interface RevisionPlan {
  days: RevisionDay[];
  aiTip: string;
  /** 'local' when built on-device; otherwise the provider that answered. */
  source: string;
}

const TASKS = [
  'Short notes + formula sheet re-read',
  'PYQ drill — 15 questions',
  'Flashcards (Weak deck) + mistake notebook',
  'Mind map from memory, then compare',
  'Rapid drill — timed 5 questions',
  'Mixed PYQ set — all weak chapters',
  'Booster test + review every wrong answer',
];

/**
 * On-device week: rotates the weak chapters through re-read → drill → recall,
 * ending with a mixed booster. Used when the AI plan is unavailable, and it says so.
 */
export function buildLocalRevisionWeek(weak: WeakTopic[], exam: string): RevisionPlan {
  if (!weak.length) {
    return {
      days: TASKS.map((task, i) => ({
        day: `Day ${i + 1}`,
        subject: '',
        topic: `${exam} — any chapter from your syllabus`,
        timeEstimate: '45 mins',
        taskType: task,
      })),
      aiTip: 'No weak topic is recorded yet, so this is a general rotation. Attempt a mock or practise PYQs and rebuild the pack for a personal plan.',
      source: 'local',
    };
  }
  const days: RevisionDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const w = i === 6 ? null : weak[i % weak.length];
    days.push({
      day: `Day ${i + 1}`,
      subject: w ? w.subject : weak.map((x) => x.subject).filter((s, idx, arr) => s && arr.indexOf(s) === idx).join(' / '),
      topic: w ? weakTopicPrompt(w) : `Mixed: ${weak.map((x) => x.chapter).join(', ')}`,
      timeEstimate: i === 6 ? '60 mins' : '45 mins',
      taskType: TASKS[i],
    });
  }
  return {
    days,
    aiTip: `Repeat this week until every weak chapter's drill accuracy crosses 80%. Weakest first: ${weak[0].chapter}.`,
    source: 'local',
  };
}

/* ------------------------------------------------------------------ */
/* Pack record                                                          */
/* ------------------------------------------------------------------ */

export interface WeakPackItem {
  key: string;
  subject: string;
  chapter: string;
  topics: string[];
  wrongCount: number;
  aiFlagged: boolean;
  knowledgeId?: string;
  deck?: string;
  deckCards?: number;
  deckSource?: 'ai' | 'library';
  notes?: {
    text: string;
    source: 'ai' | 'editorial';
    provider?: string;
    generatedAt: string;
  };
}

export interface WeakPack {
  version: 1;
  builtAt: string;
  exam: string;
  basis: {
    attempts: number;
    latestTitle?: string;
    latestAt?: string;
    mockWrong: number;
    practiceWrong: number;
  };
  items: WeakPackItem[];
  plan?: RevisionPlan & { generatedAt: string };
  booster?: {
    title: string;
    questionIds: string[];
    perTopic: Record<string, number>;
    builtAt: string;
  };
  /** Any step was answered by an AI provider (vs. bundled material only). */
  aiUsed: boolean;
  log: string[];
}

export const WEAK_PACK_KEY = 'latest';

/** Reads the saved pack out of the preparation rows (null when none / unreadable). */
export function readWeakPack(
  rows: Array<{ kind: string; id: string; data: Record<string, unknown> }>,
  exam?: string | null,
): WeakPack | null {
  const row = rows.find((r) => r.kind === 'weakpack' && r.id.endsWith(`:${WEAK_PACK_KEY}`));
  const data = row?.data as Partial<WeakPack> | undefined;
  if (!data || data.version !== 1 || !Array.isArray(data.items)) return null;
  // A pack built for another exam (student switched JEE → NEET) is not this
  // exam's pack — the hook offers a rebuild instead of showing stale chapters.
  if (exam && data.exam && !examMatches(data.exam, exam)) return null;
  return data as WeakPack;
}

/** Labels the server's smart-revision route understands ("Physics — Rotational Motion"). */
export const weakTopicLabels = (weak: WeakTopic[]): string[] =>
  weak.map((w) => `${w.subject ? `${w.subject} — ` : ''}${weakTopicPrompt(w)}`.slice(0, 100));
