/**
 * Repository-backed question banks — the client half.
 *
 * The ten community PYQ banks (BITSAT, MHT CET, KCET, AP EAPCET, TG EAPCET,
 * GUJCET, COMEDK, VITEEE, JEE Advanced back-catalogue) ship INSIDE this app.
 * An admin "activates" one from the Question Bank panel; the server then
 * serves its papers, question stubs, hydrated questions and answer checks
 * straight from the repository — never from the `questions` table.
 *
 * These endpoints require a signed-in session and answer:
 *
 *   GET  /api/repo-banks/papers           → published paper list (answer-free)
 *   GET  /api/repo-banks/stubs            → compact id+tags feed for the explorer
 *   POST /api/repo-banks/hydrate          → full answer-free rows for stub ids
 *   GET  /api/repo-banks/paper/:testId    → one full paper (answer-free)
 *
 * Every function here is null-tolerant by design: a deployment without the
 * activation store (the migration not applied yet) or with the feature simply
 * sees "no repository banks", never a half-loaded screen.
 */
import type { Question, Test } from '../types';
import { authorizedFetch } from './serverAuth';
import type { PyqStubTuple } from './dataService';

export interface RepositoryPaperList {
  version: string;
  papers: Test[];
}

export interface RepositoryStubsResult {
  version: string;
  rows: PyqStubTuple[] | null;
  unchanged: boolean;
}

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Published papers of every ACTIVE repository bank. Null = unavailable. */
export async function fetchRepositoryPapers(): Promise<RepositoryPaperList | null> {
  try {
    const res = await authorizedFetch('/api/repo-banks/papers', { method: 'GET' });
    const data = await readJson(res);
    if (!res.ok || data?.ok !== true || !Array.isArray(data.papers)) return null;
    return {
      version: typeof data.version === 'string' ? data.version : '',
      papers: data.papers as unknown as Test[],
    };
  } catch {
    return null;
  }
}

/**
 * Compact id+tags feed for the CURRENT exam. `knownVersion` lets the server
 * answer with ~100 bytes when nothing changed. Null = the feature is not
 * configured on this deployment (or the call failed).
 */
export async function fetchRepositoryStubs(
  exam?: string,
  knownVersion?: string | null,
): Promise<RepositoryStubsResult | null> {
  try {
    const params = new URLSearchParams();
    if (exam && exam !== 'All') params.set('exam', exam);
    if (knownVersion) params.set('known_version', knownVersion);
    const qs = params.toString();
    const url = qs ? `/api/repo-banks/stubs?${qs}` : '/api/repo-banks/stubs';
    const res = await authorizedFetch(url, { method: 'GET' });
    const data = await readJson(res);
    if (!res.ok || data?.ok !== true || typeof data.version !== 'string') return null;
    return {
      version: data.version,
      rows: Array.isArray(data.rows) ? (data.rows as PyqStubTuple[]) : null,
      unchanged: Boolean(data.unchanged),
    };
  } catch {
    return null;
  }
}

/** Full answer-free rows for the given stub ids (ACTIVE banks only). */
export async function fetchRepositoryQuestions(ids: readonly string[]): Promise<Question[]> {
  const wanted = [...new Set(ids.map((id) => String(id || '').trim()).filter(Boolean))].slice(0, 200);
  if (!wanted.length) return [];
  try {
    const res = await authorizedFetch('/api/repo-banks/hydrate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: wanted }),
    });
    const data = await readJson(res);
    if (!res.ok || data?.ok !== true || !Array.isArray(data.questions)) return [];
    return (data.questions as Record<string, unknown>[]).map((row) => ({
      ...row,
      repositoryBacked: true,
    })) as unknown as Question[];
  } catch {
    return [];
  }
}

export type RepositoryPaperResult =
  | { ok: true; questions: Question[] }
  | { ok: false; reason: 'unavailable'; message: string };

/** One published repository paper — answer-free, for the CBT engine. */
export async function fetchRepositoryPaper(testId: string): Promise<RepositoryPaperResult> {
  const id = String(testId || '').trim();
  if (!id) return { ok: false, reason: 'unavailable', message: 'A test id is required.' };
  try {
    const res = await authorizedFetch(`/api/repo-banks/paper/${encodeURIComponent(id)}`, { method: 'GET' });
    const data = await readJson(res);
    if (!res.ok || data?.ok !== true) {
      const message =
        typeof data?.message === 'string'
          ? data.message
          : 'This paper is not available right now. Please pick another paper.';
      return { ok: false, reason: 'unavailable', message };
    }
    const questions = Array.isArray(data.questions) ? (data.questions as Question[]) : [];
    if (!questions.length) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'This paper has no questions yet. Ask whoever activated the bank to check it.',
      };
    }
    return { ok: true, questions };
  } catch {
    return { ok: false, reason: 'unavailable', message: 'Could not reach the server. Please retry.' };
  }
}
