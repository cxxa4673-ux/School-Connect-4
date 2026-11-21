/**
 * PYQ bank — the "stub + hydrate" loader.
 *
 * The problem it replaces
 * -----------------------
 * After the ExamGOAL JEE Main import the bank holds ~15,200 questions. The app
 * used to download 5,000 full rows at boot and the whole bank again when the
 * PYQ Explorer opened — ~20–25 MB on EVERY refresh, serialised back into
 * localStorage on every change (which silently failed past 5 MB).
 *
 * The design now
 * --------------
 *   STUB    one RPC (`pyq_bank_stubs`) → compact positional arrays: id,
 *           subject, chapter, topic, year, paper, type, difficulty, exam.
 *           ~290 KB gzipped for all of JEE Main, cached in IndexedDB under a
 *           server version string. Every later refresh sends the version and
 *           gets ~100 bytes back when nothing changed.
 *   HYDRATE question text + options (never answers) are read from
 *           `questions_safe` by id, only for the chapter / paper / list the
 *           student actually opens (`fetchQuestionsByIds`).
 *   KEY     answers still arrive only through /api/tests/:id/submit and
 *           /api/pyq/check — nothing here touches them.
 *
 * Every screen that counts, filters or groups questions (subject cards,
 * year/shift papers, chapter lists, weak-topic packs, goals …) keeps working
 * on stubs unchanged because they only read the tagging fields. A stub is
 * recognisable by `questionText === ''` (see `isQuestionStub`).
 */
import type { Question } from '../types';
import { fetchPyqBankStubs, fetchQuestionsByIds, type PyqStubTuple } from './dataService';
import {
  fetchRepositoryQuestions,
  fetchRepositoryStubs,
} from './repositoryBanks';
import { idbDelete, idbGet, idbSet } from '../lib/idbCache';

const CACHE_PREFIX = 'pyq-bank:';
const cacheKey = (exam: string) => `${CACHE_PREFIX}${exam || 'All'}`;

interface CachedBank {
  version: string;
  rows: PyqStubTuple[];
}

/** A stub carries tags only — no text, no options — and must be hydrated before display. */
export function isQuestionStub(q: Pick<Question, 'questionText'> | null | undefined): boolean {
  return !!q && (typeof q.questionText !== 'string' || q.questionText.length === 0);
}

export function stubToQuestion(t: PyqStubTuple): Question {
  const [id, subject, chapter, topic, year, shiftOrSet, questionType, difficulty, examType] = t;
  return {
    id: String(id),
    subject: (subject || '') as Question['subject'],
    chapter: chapter || '',
    topic: topic || '',
    examType: (examType || '') as Question['examType'],
    year: Number(year) || 0,
    ...(shiftOrSet ? { shiftOrSet } : {}),
    questionText: '',
    questionType: (questionType as Question['questionType']) || 'single_correct',
    options: [],
    correctOptionIndex: -1,
    explanation: '',
    difficulty: (difficulty as Question['difficulty']) || 'Medium',
    tags: [],
  };
}

export interface LoadBankResult {
  questions: Question[];
  version: string;
  /** 'network' = fresh feed downloaded, 'cache' = server said unchanged, 'cache-offline' = server unreachable */
  source: 'network' | 'cache' | 'cache-offline';
}

/**
 * Load the stub bank for an exam. Returns `null` when the RPC is unavailable
 * (older deploy) AND nothing is cached, so the caller can fall back.
 */
export async function loadPyqBankStubs(exam: string): Promise<LoadBankResult | null> {
  const key = cacheKey(exam);
  const cached = await idbGet<CachedBank>(key);
  const res = await fetchPyqBankStubs(exam, cached?.version ?? null);
  if (!res) {
    if (cached && Array.isArray(cached.rows)) {
      return { questions: cached.rows.map(stubToQuestion), version: cached.version, source: 'cache-offline' };
    }
    return null;
  }
  if (res.rows === null) {
    if (cached && Array.isArray(cached.rows)) {
      return { questions: cached.rows.map(stubToQuestion), version: res.version, source: 'cache' };
    }
    // Server thinks we have it but the cache is gone — ask again without a version.
    const fresh = await fetchPyqBankStubs(exam, null);
    if (!fresh || fresh.rows === null) return null;
    void idbSet<CachedBank>(key, { version: fresh.version, rows: fresh.rows });
    return { questions: fresh.rows.map(stubToQuestion), version: fresh.version, source: 'network' };
  }
  void idbSet<CachedBank>(key, { version: res.version, rows: res.rows });
  return { questions: res.rows.map(stubToQuestion), version: res.version, source: 'network' };
}

/**
 * Repository-backed counterpart of `loadPyqBankStubs`: the compact id+tags
 * feed for the ACTIVE community PYQ banks (BITSAT … VITEEE, JEE Advanced
 * back-catalogue), served by the app itself. Cached in IndexedDB under the
 * server's own version string; absent when the feature is not deployed (or no
 * bank is activated), in which case the caller merges an empty list.
 */
export async function loadRepositoryStubs(exam: string): Promise<LoadBankResult | null> {
  const key = `repo-pyq-stubs:${exam || 'All'}`;
  const cached = await idbGet<CachedBank>(key);
  const res = await fetchRepositoryStubs(exam, cached?.version ?? null);
  if (!res) {
    if (cached && Array.isArray(cached.rows)) {
      return { questions: cached.rows.map(repoStubToQuestion), version: cached.version, source: 'cache-offline' };
    }
    return null;
  }
  if (res.rows === null) {
    if (cached && Array.isArray(cached.rows)) {
      return { questions: cached.rows.map(repoStubToQuestion), version: res.version, source: 'cache' };
    }
    const fresh = await fetchRepositoryStubs(exam, null);
    if (!fresh || fresh.rows === null) return null;
    void idbSet<CachedBank>(key, { version: fresh.version, rows: fresh.rows });
    return { questions: fresh.rows.map(repoStubToQuestion), version: fresh.version, source: 'network' };
  }
  void idbSet<CachedBank>(key, { version: res.version, rows: res.rows });
  return { questions: res.rows.map(repoStubToQuestion), version: res.version, source: 'network' };
}

/** Stub → Question tagged as repository-backed (never written back to the DB). */
const repoStubToQuestion = (t: PyqStubTuple): Question => ({ ...stubToQuestion(t), repositoryBacked: true });

export async function forgetPyqBankCache(exam?: string): Promise<void> {
  if (exam) return Promise.all([idbDelete(cacheKey(exam)), idbDelete(`repo-pyq-stubs:${exam || 'All'}`)]).then(() => undefined);
  // Without an exam we cannot enumerate cheaply; the common keys are enough.
  await Promise.all(['All', 'JEE Main', 'NEET UG', 'JEE Advanced'].flatMap((e) => [idbDelete(cacheKey(e)), idbDelete(`repo-pyq-stubs:${e}`)]));
}

/** Merge a refreshed directory while retaining this user's unsynced uploads.
 * A newly downloaded directory may describe updated questions, so hydrated
 * copies from an older version must not shadow its stubs. */
export function mergeBankDirectory(
  previous: Question[], incoming: Question[], userId: string, preserveHydrated: boolean,
): Question[] {
  const previousById = new Map(previous.map((q) => [q.id, q]));
  const serverIds = new Set(incoming.map((q) => q.id));
  const merged = incoming.map((q) => {
    const old = previousById.get(q.id);
    return preserveHydrated && old && isQuestionStub(q) && !isQuestionStub(old) ? { ...q, ...old } : q;
  });
  const ownUnsynced = previous.filter(
    (q) => !serverIds.has(q.id) && (q.authorId === userId || q.teacherId === userId),
  );
  return ownUnsynced.length ? [...ownUnsynced, ...merged] : merged;
}

/* ------------------------------------------------------------------ hydrate */

const inflight = new Map<string, Promise<Question | null>>();

/**
 * Fetch full rows for the stubs among `questions` (deduplicated across
 * callers) and return a map id → full row. Rows that are already hydrated are
 * not re-fetched.
 */
export async function hydrateStubs(questions: readonly Question[]): Promise<Map<string, Question>> {
  const need = questions.filter(isQuestionStub).map((q) => q.id);
  const result = new Map<string, Question>();
  if (!need.length) return result;

  const fresh: string[] = [];
  const waits: Promise<void>[] = [];
  for (const id of new Set(need)) {
    const pending = inflight.get(id);
    if (pending) {
      waits.push(
        pending.then((q) => {
          if (q) result.set(id, q);
        }),
      );
    } else fresh.push(id);
  }

  if (fresh.length) {
    // Two sources, one batch: `questions_safe` for Supabase-stored content and
    // the repository for the activated community banks (their ids are not in
    // the database at all). Whichever source has a row answers for it.
    const batch = fetchQuestionsByIds(fresh)
      .then(async (rows) => {
        const found = new Set(rows.map((r) => r.id));
        const missing = fresh.filter((id) => !found.has(id));
        if (!missing.length) return rows;
        const repoRows = await fetchRepositoryQuestions(missing);
        return repoRows.length ? [...rows, ...repoRows] : rows;
      })
      .then((rows) => new Map(rows.map((r) => [r.id, r])));
    for (const id of fresh) {
      const p = batch.then((m) => m.get(id) ?? null).finally(() => inflight.delete(id));
      inflight.set(id, p);
      waits.push(
        p.then((q) => {
          if (q) result.set(id, q);
        }),
      );
    }
  }
  await Promise.all(waits);
  return result;
}

/** Merge hydrated rows into a question list, keeping order and untouched rows. */
export function applyHydration(questions: readonly Question[], full: Map<string, Question>): Question[] {
  if (!full.size) return questions as Question[];
  let changed = false;
  const out = questions.map((q) => {
    const f = full.get(q.id);
    if (f && isQuestionStub(q)) {
      changed = true;
      return { ...q, ...f };
    }
    return q;
  });
  return changed ? out : (questions as Question[]);
}
