/**
 * Repository-backed banks inside the Admin Console's platform-content routes.
 *
 * THE GAP THIS CLOSES
 * -------------------
 * The ten community PYQ banks (JEE Advanced … VITEEE) ship inside this
 * repository and are "installed" by flipping ONE row in `bank_activations`.
 * Their questions deliberately never enter the `questions` table. But the
 * Admin Console's bank list, its filter dropdowns (facets) and its paper
 * composer ALL read the `questions` table — so after installing every bank,
 * the admin picked e.g. BITSAT in Test Studio and got ZERO rows.
 *
 * The rule that must not move: activation is metadata-only; content stays in
 * the repository. So instead of copying rows into Supabase, these helpers
 * read the ACTIVE repository banks server-side and emit rows in the SAME
 * snake_case shape PostgREST `select(…)` returns. Every existing consumer
 * (list mapper, facet counter, publish embedder) then works unchanged on
 * the union.
 *
 * Fail-safe: a failure in the repository leg logs and returns EMPTY — the
 * DB-backed part of the bank still answers, exactly as before.
 */
import { normalizeIndices } from '../lib/multiCorrect';
import { examMatches } from '../lib/pyqExamMatch';
import { activeRepositoryEntries, type ActivationClient } from './repositoryBanks';
import type { BankQuestion, QuestionBank } from './questionBanks';

/** Filter contract, mirroring `readQuestionBankFilters` — type-only copy so
 * this module cannot drift into importing the route module (cycle). */
export interface RepositoryBankFilters {
  exam: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: string;
  year: number;
  paper: string;
  search: string;
}

const ci = (input: unknown): string => String(input ?? '').trim().toLowerCase();

/** True when the repository question passes every active filter. */
export function repoQuestionMatches(
  q: BankQuestion,
  bankExam: string,
  f: RepositoryBankFilters,
): boolean {
  if (f.exam && !examMatches(q.examType || bankExam, f.exam)) return false;
  if (f.subject && ci(q.subject) !== ci(f.subject)) return false;
  if (f.chapter && !ci(q.chapter).includes(ci(f.chapter))) return false;
  if (f.topic && !ci(q.topic).includes(ci(f.topic))) return false;
  if (f.difficulty && ci(q.difficulty) !== ci(f.difficulty)) return false;
  if (f.year && Number(q.year) !== f.year) return false;
  if (f.paper && ci(q.shiftOrSet) !== ci(f.paper)) return false;
  if (f.search) {
    const term = ci(f.search);
    if (term) {
      const hay = [q.questionText, q.chapter, q.topic, q.subject].map(ci).join('\n');
      if (!hay.includes(term)) return false;
    }
  }
  return true;
}

/**
 * One repo question as the snake_case row PostgREST would have returned.
 * `source: 'repository'` rides along so the admin UI can badge it and hide
 * edit/withdraw (the content is versioned in this repository — editing it
 * through the console would silently do nothing).
 */
export function repoQuestionToSnakeRow(bank: QuestionBank, q: BankQuestion): Record<string, unknown> {
  const multi =
    q.questionType === 'multi_correct' &&
    Array.isArray(q.correctOptionIndices) &&
    q.correctOptionIndices.length > 0;
  return {
    id: q.id,
    test_id: q.testId ?? null,
    subject: q.subject ?? '',
    chapter: q.chapter ?? '',
    topic: q.topic ?? '',
    question_text: q.questionText ?? '',
    question_type: q.questionType ?? 'single_correct',
    exam_type: q.examType || bank.exam,
    year: typeof q.year === 'number' ? q.year : null,
    shift_or_set: q.shiftOrSet ?? null,
    options: Array.isArray(q.options) ? q.options.map(String) : [],
    correct_option_index: multi ? Math.min(...q.correctOptionIndices!) : (q.correctOptionIndex ?? 0),
    correct_option_indices: multi ? normalizeIndices(q.correctOptionIndices) : null,
    numerical_answer: typeof q.numericalAnswer === 'number' ? q.numericalAnswer : null,
    numerical_tolerance: typeof q.numericalTolerance === 'number' ? q.numericalTolerance : null,
    explanation: q.explanation ?? '',
    formula_used: q.formulaUsed ?? null,
    key_concept: q.keyConcept ?? null,
    difficulty: q.difficulty ?? '',
    tags: Array.isArray(q.tags) ? q.tags.map(String) : [],
    author_id: '',
    source: 'repository',
  };
}

/**
 * Every repository question in ACTIVE banks matching the filters. Order is
 * stable (activation order, then the bank's own question order), so the
 * merged listing pages deterministically. Never throws — a broken/unreadable
 * bank yields an empty leg and the DB part of the bank still answers.
 */
export async function repositoryPlatformRows(
  db: ActivationClient | null,
  filters: RepositoryBankFilters,
): Promise<Record<string, unknown>[]> {
  if (!db) return [];
  try {
    const entries = await activeRepositoryEntries(db);
    const out: Record<string, unknown>[] = [];
    for (const entry of entries) {
      for (const q of entry.bank.questions) {
        if (!repoQuestionMatches(q, entry.bank.exam, filters)) continue;
        out.push(repoQuestionToSnakeRow(entry.bank, q));
      }
    }
    return out;
  } catch (err) {
    console.warn('[platform-content] repository bank leg failed:', (err as Error)?.message || err);
    return [];
  }
}

/**
 * Repository rows for SPECIFIC ids (publish path): resolves ids the `questions`
 * table does not know about. Returns a map id → snake row.
 */
export async function repositoryPlatformRowsByIds(
  db: ActivationClient | null,
  ids: readonly string[],
): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>();
  const wanted = new Set(ids.map((id) => String(id || '').trim()).filter(Boolean));
  if (!db || !wanted.size) return out;
  try {
    for (const entry of await activeRepositoryEntries(db)) {
      for (const id of wanted) {
        const q = entry.questionById.get(id);
        if (q) out.set(id, repoQuestionToSnakeRow(entry.bank, q));
      }
    }
  } catch (err) {
    console.warn('[platform-content] repository id lookup failed:', (err as Error)?.message || err);
  }
  return out;
}

/**
 * The DB-first merge needs exact page arithmetic: repository rows occupy the
 * pages AFTER the whole DB bank, so the boundary is `offset - dbCount` and
 * the fill is `limit - dbRowsOnPage`. A wrong sign here duplicates or skips
 * hundreds of questions on page boundaries — unit-tested, not eyeballed.
 */
export function mergedRepositorySlice<T>(
  repoRows: T[],
  opts: { dbRowsOnPage: number; dbCount: number | null; offset: number; limit: number },
): T[] {
  const { dbRowsOnPage, dbCount, offset, limit } = opts;
  if (dbCount === null) return []; // degraded path: serve DB only, never re-serve repo rows
  const repoStart = Math.max(0, offset - dbCount);
  const repoWant = Math.max(0, Math.min(limit - dbRowsOnPage, limit));
  return repoWant > 0 ? repoRows.slice(repoStart, repoStart + repoWant) : [];
}
