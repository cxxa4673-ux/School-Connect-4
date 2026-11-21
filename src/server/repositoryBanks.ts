/**
 * Repository-backed question banks — activation + serving (server only).
 *
 * WHY THIS EXISTS
 * ---------------
 * The ten community PYQ banks (JEE Advanced, BITSAT, MHT CET, KCET PCM,
 * KCET Biology, AP EAPCET, TG EAPCET, GUJCET, COMEDK, VITEEE) ship their
 * questions and images inside this repository. Before activation existed, the
 * only way to "install" them would have been to copy their content into
 * Supabase — which is exactly what must NEVER happen: Supabase is reserved
 * for SQL/queries/application state, not for the question bank.
 *
 * So activation is a CATALOG entry, nothing more:
 *
 *   activate   → sha256 the bank as shipped, upsert ONE row in
 *                `bank_activations` (bank id, on/off, content hash, counts).
 *   deactivate → flip `active` to false. The row stays for the audit trail.
 *   serve      → students get papers/hydration/scoring directly from the
 *                repository content of ACTIVE banks only. Supabase is never
 *                consulted for question text, options, keys or images here.
 *
 * Everything below is pure-ish: the Supabase client is passed in, so unit
 * tests inject a fake. The content itself comes from the same lazy-loaded
 * bundle `loadQuestionBank()` already uses (esbuild inlines the JSON; no
 * runtime file reads).
 */
import { createHash } from 'node:crypto';
import {
  loadQuestionBank,
  listQuestionBanks,
  stripAnswerKey,
  type QuestionBank,
  type BankQuestion,
  type BankTest,
  type QuestionBankSummary,
} from './questionBanks';
import { REPOSITORY_PYQ_BANK_IDS } from './repositoryBankPolicy';
import { examMatches } from '../lib/pyqExamMatch';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  PaperError,
  questionHasScorableAnswerKey,
  loadScorablePaper,
} from './preparationPaper';
import { parsePracticeQuestionIds } from '../lib/practiceRequest';
import { normalizeIndices } from '../lib/multiCorrect';

// --------------------------------------------------------------------------- types

/** Narrow slice of the Supabase client used for activation metadata. */
export interface ActivationClient {
  from(table: string): {
    select(columns?: string): PromiseLike<{ data: Record<string, unknown>[] | null; error: { message?: string; code?: string } | null }>;
    upsert(row: Record<string, unknown>, opts: { onConflict: string }): PromiseLike<{ error: { message?: string; code?: string } | null }>;
  };
}

export interface BankActivation {
  bankId: string;
  active: boolean;
  contentVersion: string;
  questionCount: number;
  testCount: number;
  activatedAt: string | null;
  activatedBy: string | null;
  updatedAt: string | null;
}

export class RepositoryBankError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'RepositoryBankError';
  }
}

const repoIdSet: ReadonlySet<string> = new Set(REPOSITORY_PYQ_BANK_IDS);

/** True for the ten repository-backed banks (never for JEE Main / NEET / WBJEE / bundled). */
export function isRepositoryBankId(bankId: string): boolean {
  return repoIdSet.has(String(bankId || '').trim());
}

// --------------------------------------------------------------------------- content hash

const contentHashCache = new Map<string, string>();

/**
 * sha256 over the bank's full content (questions + papers + id), memoized per
 * process. A deploy that changes any question, option, key or explanation
 * produces a new version, which is what lets the student-side stub cache
 * invalidate itself.
 */
export function contentHashFor(bank: QuestionBank): string {
  const cached = contentHashCache.get(bank.id);
  if (cached) return cached;
  const hash = createHash('sha256')
    .update(JSON.stringify({ id: bank.id, questions: bank.questions, tests: bank.tests }))
    .digest('hex');
  contentHashCache.set(bank.id, hash);
  return hash;
}

/** Test hook: drop memoized hashes (content fixtures change between tests). */
export function clearContentHashCache(): void {
  contentHashCache.clear();
}

// --------------------------------------------------------------------------- activation store

const ACTIVATION_COLUMNS = 'bank_id,active,content_version,question_count,test_count,activated_at,activated_by,updated_at';

const isMissingActivationStore = (error: { message?: string; code?: string } | null | undefined): boolean => {
  const message = String(error?.message || '');
  const code = String(error?.code || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    /bank_activations/i.test(message) && /(does not exist|could not find|schema cache|not find)/i.test(message)
  );
};

/**
 * Read the activation rows for every repository bank. Throws
 * RepositoryBankError(503) when the store cannot be read — callers decide
 * whether that is fatal (admin endpoints, student paper list) or a soft
 * fallback (question hydration, where Supabase content is the other source).
 */
export async function readActivationRows(db: ActivationClient): Promise<Map<string, BankActivation>> {
  let result: { data: Record<string, unknown>[] | null; error: { message?: string; code?: string } | null };
  try {
    result = await db.from('bank_activations').select(ACTIVATION_COLUMNS);
  } catch (err) {
    throw new RepositoryBankError(503, 'ACTIVATION_STORE_UNREADABLE', `The bank activation store could not be read: ${(err as Error)?.message || String(err)}`);
  }
  const { data, error } = result;
  if (error) {
    if (isMissingActivationStore(error)) {
      throw new RepositoryBankError(
        503,
        'ACTIVATION_STORE_MISSING',
        'The bank activation store is not set up yet. Apply supabase/migrations/20261120120000_bank_activations.sql (or dashboard_setup.sql) and reload.',
      );
    }
    throw new RepositoryBankError(503, 'ACTIVATION_STORE_UNREADABLE', `The bank activation store could not be read: ${error.message || 'unknown error'}`);
  }
  const out = new Map<string, BankActivation>();
  for (const row of data || []) {
    const bankId = String(row.bank_id || '').trim();
    if (!bankId) continue;
    out.set(bankId, {
      bankId,
      active: row.active !== false,
      contentVersion: String(row.content_version || ''),
      questionCount: Number(row.question_count) || 0,
      testCount: Number(row.test_count) || 0,
      activatedAt: typeof row.activated_at === 'string' ? row.activated_at : null,
      activatedBy: typeof row.activated_by === 'string' ? row.activated_by : null,
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    });
  }
  return out;
}

/** Activation status for the repo banks (inactive/absent banks are simply not in the active set). */
export async function activeRepositoryBanks(db: ActivationClient): Promise<Array<{ bank: QuestionBank; activation: BankActivation }>> {
  const rows = await readActivationRows(db);
  const activeIds = REPOSITORY_PYQ_BANK_IDS.filter((id) => rows.get(id)?.active);
  const out: Array<{ bank: QuestionBank; activation: BankActivation }> = [];
  for (const id of activeIds) {
    const bank = await loadQuestionBank(id);
    if (!bank) continue;
    out.push({ bank, activation: rows.get(id)! });
  }
  return out;
}

// --------------------------------------------------------------------------- admin activation

/**
 * Activate (or refresh) one repository bank. Loads and validates the bank
 * FIRST — an empty/corrupt bundle must fail before anything flips — then
 * upserts the single metadata row. No question, option, key or image is
 * written anywhere.
 */
export async function activateRepositoryBank(
  db: ActivationClient,
  bankId: string,
  userId: string | null,
): Promise<BankActivation> {
  const clean = String(bankId || '').trim();
  if (!isRepositoryBankId(clean)) {
    throw new RepositoryBankError(404, 'BANK_NOT_FOUND', 'That question bank is not a repository-backed bank.');
  }
  const bank = await loadQuestionBank(clean);
  if (!bank || !Array.isArray(bank.questions) || bank.questions.length === 0 || !Array.isArray(bank.tests) || bank.tests.length === 0) {
    throw new RepositoryBankError(500, 'BANK_CONTENT_MISSING', 'The repository bank failed its integrity check — nothing was activated.');
  }
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  if (byId.size !== bank.questions.length) {
    throw new RepositoryBankError(500, 'BANK_CONTENT_MISSING', 'The repository bank has duplicate question ids — nothing was activated.');
  }
  const testIds = new Set<string>();
  for (const test of bank.tests) {
    if (testIds.has(test.id)) {
      throw new RepositoryBankError(500, 'BANK_CONTENT_MISSING', `The repository bank has a duplicate paper id (${test.id}) — nothing was activated.`);
    }
    testIds.add(test.id);
    if (!Array.isArray(test.questionIds) || test.questionIds.length === 0) {
      throw new RepositoryBankError(500, 'BANK_CONTENT_MISSING', `The repository bank has an empty paper (${test.id}) — nothing was activated.`);
    }
    for (const questionId of test.questionIds) {
      if (!byId.has(questionId)) {
        throw new RepositoryBankError(500, 'BANK_CONTENT_MISSING', `The repository paper ${test.id} references a question that does not exist (${questionId}) — nothing was activated.`);
      }
    }
  }
  // Scorability is part of activation: a bank that cannot be scored must
  // never flip live. This checks every question the scoring path would need.
  const keyRows = repoKeyRows(bank);
  const unscorable: string[] = [];
  for (const row of keyRows.values()) {
    if (!questionHasScorableAnswerKey(row)) unscorable.push(String(row.id));
  }
  if (unscorable.length) {
    throw new RepositoryBankError(
      500,
      'BANK_NOT_SCORABLE',
      `The repository bank has ${unscorable.length} question(s) without a usable answer key (first: ${unscorable.slice(0, 5).join(', ')}) — nothing was activated.`,
    );
  }
  const contentVersion = contentHashFor(bank);
  const now = new Date().toISOString();
  const row = {
    bank_id: clean,
    active: true,
    content_version: contentVersion,
    question_count: bank.questions.length,
    test_count: bank.tests.length,
    activated_at: now,
    activated_by: userId || null,
    updated_at: now,
  };
  let result: { error: { message?: string; code?: string } | null };
  try {
    result = await db.from('bank_activations').upsert(row, { onConflict: 'bank_id' });
  } catch (err) {
    throw new RepositoryBankError(503, 'ACTIVATION_WRITE_FAILED', `The bank could not be activated: ${(err as Error)?.message || String(err)}`);
  }
  const { error } = result;
  if (error) {
    if (isMissingActivationStore(error)) {
      throw new RepositoryBankError(
        503,
        'ACTIVATION_STORE_MISSING',
        'The bank activation store is not set up yet. Apply supabase/migrations/20261120120000_bank_activations.sql (or dashboard_setup.sql) and retry.',
      );
    }
    throw new RepositoryBankError(503, 'ACTIVATION_WRITE_FAILED', `The bank could not be activated: ${error.message || 'unknown error'}`);
  }
  return {
    bankId: clean,
    active: true,
    contentVersion,
    questionCount: bank.questions.length,
    testCount: bank.tests.length,
    activatedAt: now,
    activatedBy: userId || null,
    updatedAt: now,
  };
}

/** Deactivate (never delete) one repository bank. The row stays for the audit trail. */
export async function deactivateRepositoryBank(
  db: ActivationClient,
  bankId: string,
  userId: string | null,
): Promise<BankActivation> {
  const clean = String(bankId || '').trim();
  if (!isRepositoryBankId(clean)) {
    throw new RepositoryBankError(404, 'BANK_NOT_FOUND', 'That question bank is not a repository-backed bank.');
  }
  const existing = await readActivationRows(db);
  const prior = existing.get(clean);
  const now = new Date().toISOString();
  const bank = await loadQuestionBank(clean);
  const contentVersion = bank ? contentHashFor(bank) : prior?.contentVersion || '';
  const row = {
    bank_id: clean,
    active: false,
    content_version: contentVersion,
    question_count: bank?.questions.length ?? prior?.questionCount ?? 0,
    test_count: bank?.tests.length ?? prior?.testCount ?? 0,
    activated_at: prior?.activatedAt || now,
    activated_by: prior?.activatedBy || userId || null,
    updated_at: now,
  };
  let result: { error: { message?: string; code?: string } | null };
  try {
    result = await db.from('bank_activations').upsert(row, { onConflict: 'bank_id' });
  } catch (err) {
    throw new RepositoryBankError(503, 'ACTIVATION_WRITE_FAILED', `The bank could not be deactivated: ${(err as Error)?.message || String(err)}`);
  }
  const { error } = result;
  if (error) {
    if (isMissingActivationStore(error)) {
      throw new RepositoryBankError(
        503,
        'ACTIVATION_STORE_MISSING',
        'The bank activation store is not set up yet. Apply supabase/migrations/20261120120000_bank_activations.sql (or dashboard_setup.sql) and retry.',
      );
    }
    throw new RepositoryBankError(503, 'ACTIVATION_WRITE_FAILED', `The bank could not be deactivated: ${error.message || 'unknown error'}`);
  }
  return {
    bankId: clean,
    active: false,
    contentVersion,
    questionCount: row.question_count,
    testCount: row.test_count,
    activatedAt: row.activated_at,
    activatedBy: row.activated_by,
    updatedAt: now,
  };
}

/**
 * Statuses for GET /api/question-banks: the ten repo banks report activation
 * ({tests, questions}) instead of counting DB rows (they were never copied
 * there). `null` = the store could not be read; the panel shows "unavailable".
 */
export async function repositoryBankStatuses(
  db: ActivationClient,
  banks: readonly QuestionBankSummary[],
): Promise<Map<string, { tests: number; questions: number } | null>> {
  const out = new Map<string, { tests: number; questions: number } | null>();
  let rows: Map<string, BankActivation> | null = null;
  try {
    rows = await readActivationRows(db);
  } catch (err) {
    if (!(err instanceof RepositoryBankError)) throw err;
    rows = null;
  }
  for (const summary of banks) {
    if (!isRepositoryBankId(summary.id)) continue;
    if (!rows) {
      out.set(summary.id, null);
      continue;
    }
    const activation = rows.get(summary.id);
    out.set(
      summary.id,
      activation?.active
        ? { tests: activation.testCount, questions: activation.questionCount }
        : { tests: 0, questions: 0 },
    );
  }
  return out;
}

// --------------------------------------------------------------------------- index + lookups

export interface RepositoryIndexEntry {
  bank: QuestionBank;
  questionById: Map<string, BankQuestion>;
  testById: Map<string, BankTest>;
  contentHash: string;
}

const indexCache = new Map<string, RepositoryIndexEntry>();

async function indexEntry(bank: QuestionBank): Promise<RepositoryIndexEntry> {
  const cached = indexCache.get(bank.id);
  if (cached) return cached;
  const entry: RepositoryIndexEntry = {
    bank,
    questionById: new Map(bank.questions.map((q) => [q.id, q])),
    testById: new Map(bank.tests.map((t) => [t.id, t])),
    contentHash: contentHashFor(bank),
  };
  indexCache.set(bank.id, entry);
  return entry;
}

/** Test hook: drop memoized indexes. */
export function clearRepositoryIndexCache(): void {
  indexCache.clear();
}

/** Active banks with their lookup indexes, cheapest-first for `exam` filters. */
export async function activeRepositoryEntries(db: ActivationClient): Promise<RepositoryIndexEntry[]> {
  const active = await activeRepositoryBanks(db);
  const entries: RepositoryIndexEntry[] = [];
  for (const { bank } of active) entries.push(await indexEntry(bank));
  return entries;
}

/** Find one question across the ACTIVE repo banks. */
export async function findRepositoryQuestion(
  db: ActivationClient,
  questionId: string,
): Promise<{ entry: RepositoryIndexEntry; question: BankQuestion } | null> {
  const clean = String(questionId || '').trim();
  if (!clean) return null;
  for (const entry of await activeRepositoryEntries(db)) {
    const question = entry.questionById.get(clean);
    if (question) return { entry, question };
  }
  return null;
}

/** Find one paper across the ACTIVE repo banks. */
export async function findRepositoryTest(
  db: ActivationClient,
  testId: string,
): Promise<{ entry: RepositoryIndexEntry; test: BankTest } | null> {
  const clean = String(testId || '').trim();
  if (!clean) return null;
  for (const entry of await activeRepositoryEntries(db)) {
    const test = entry.testById.get(clean);
    if (test) return { entry, test };
  }
  return null;
}

// --------------------------------------------------------------------------- stubs + hydration

export type RepositoryStubTuple = [
  id: string,
  subject: string | null,
  chapter: string | null,
  topic: string | null,
  year: number | null,
  shiftOrSet: string | null,
  questionType: string | null,
  difficulty: string | null,
  examType: string | null,
];

/**
 * The compact bank feed for the ACTIVE repository banks, mirroring what the
 * `pyq_bank_stubs` RPC returns for Supabase-stored content. `knownVersion`
 * lets the client keep its IndexedDB copy when nothing changed. Version =
 * sha256 over (bank id, content hash, activation updated_at) of the ACTIVE
 * set: a re-deployed key, a new question, or an (de)activation all change it.
 */
export async function repositoryStubs(
  db: ActivationClient,
  exam?: string | null,
  knownVersion?: string | null,
): Promise<{ version: string; rows: RepositoryStubTuple[] | null; unchanged: boolean }> {
  const entries = await activeRepositoryEntries(db);
  const activeSet = entries
    .map((e) => `${e.bank.id}:${e.contentHash}`)
    .sort()
    .join('|');
  const version = createHash('sha256').update(`repo-stubs:${activeSet}`).digest('hex');
  if (knownVersion && knownVersion === version) {
    return { version, rows: null, unchanged: true };
  }
  const wanted = exam && exam !== 'All' ? exam : null;
  const rows: RepositoryStubTuple[] = [];
  for (const entry of entries) {
    for (const q of entry.bank.questions) {
      if (wanted && !examMatches(q.examType, wanted)) continue;
      rows.push([
        q.id,
        q.subject ?? null,
        q.chapter ?? null,
        q.topic ?? null,
        typeof q.year === 'number' ? q.year : null,
        q.shiftOrSet ?? null,
        q.questionType ?? null,
        q.difficulty ?? null,
        q.examType ?? null,
      ]);
    }
  }
  rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { version, rows, unchanged: false };
}

/** Full answer-free rows for the requested ids (ACTIVE banks only), order not guaranteed. */
export async function hydrateRepositoryQuestions(
  db: ActivationClient,
  ids: readonly string[],
): Promise<Record<string, unknown>[]> {
  const wanted = new Set(ids.map((id) => String(id || '').trim()).filter(Boolean));
  if (!wanted.size) return [];
  const out: Record<string, unknown>[] = [];
  for (const entry of await activeRepositoryEntries(db)) {
    for (const id of wanted) {
      const q = entry.questionById.get(id);
      if (q) out.push(stripAnswerKey(q));
    }
  }
  return out;
}

// --------------------------------------------------------------------------- papers

interface StrippedRepoQuestion extends Record<string, unknown> {}

/** Answer-free ordered paper for the CBT engine. `null` when unknown/inactive. */
export async function repositoryOpenPaper(
  db: ActivationClient,
  testId: string,
): Promise<{ meta: Record<string, unknown>; questions: StrippedRepoQuestion[] } | null> {
  const found = await findRepositoryTest(db, testId);
  if (!found) return null;
  const { entry, test } = found;
  const questions = test.questionIds
    .map((id) => entry.questionById.get(id))
    .filter((q): q is BankQuestion => Boolean(q))
    .map((q) => stripAnswerKey(q));
  return {
    meta: repositoryTestMeta(entry, test),
    questions,
  };
}

export function repositoryTestMeta(entry: RepositoryIndexEntry, test: BankTest): Record<string, unknown> {
  const { bank } = entry;
  return {
    id: test.id,
    title: test.title,
    duration_minutes: test.durationMinutes,
    total_marks: test.totalMarks,
    target_exam: test.targetExam,
    test_type: test.testType,
    series_title: test.seriesTitle ?? null,
    subject: test.subject ?? 'All',
    chapter: test.chapter ?? null,
    year: test.year ?? null,
    instructions: test.instructions || [],
    author_name: test.authorName ?? 'School-Connect',
    author_id: null,
    institution_id: null,
    is_public: true,
    difficulty: test.difficulty,
    marks_per_question: test.marksPerQuestion ?? 4,
    negative_marks: test.negativeMarks ?? 1,
    question_count: test.questionIds.length,
    status: 'published',
    repository_backed: true,
    bank_id: bank.id,
    content_version: entry.contentHash,
  };
}

/** Student-facing paper list (camelCase, answer-free) for every ACTIVE repo bank. */
export async function repositoryPaperList(db: ActivationClient): Promise<{
  version: string;
  papers: Record<string, unknown>[];
}> {
  const entries = await activeRepositoryEntries(db);
  const versionSource = entries.map((e) => `${e.bank.id}:${e.contentHash}`).sort().join('|');
  const version = createHash('sha256').update(`repo-papers:${versionSource}`).digest('hex');
  const papers: Record<string, unknown>[] = [];
  for (const entry of entries) {
    for (const t of entry.bank.tests) {
      papers.push({
        id: t.id,
        title: t.title,
        durationMinutes: t.durationMinutes,
        totalMarks: t.totalMarks,
        targetExam: t.targetExam,
        testType: t.testType,
        seriesTitle: t.seriesTitle,
        subject: t.subject,
        chapter: t.chapter,
        year: t.year,
        instructions: t.instructions || [],
        authorName: t.authorName ?? 'School-Connect',
        isPublic: true,
        difficulty: t.difficulty,
        marksPerQuestion: t.marksPerQuestion ?? 4,
        negativeMarks: t.negativeMarks ?? 1,
        attemptsCount: 0,
        avgScore: 0,
        questionCount: t.questionIds.length,
        questions: [],
        status: 'published',
        repositoryBacked: true,
        bankId: entry.bank.id,
      });
    }
  }
  return { version, papers };
}

// --------------------------------------------------------------------------- scoring rows

const keyRowCache = new WeakMap<QuestionBank, Map<string, Record<string, unknown>>>();

/** snake_case key rows for a repo bank, built once per bank object. */
function repoKeyRows(bank: QuestionBank): Map<string, Record<string, unknown>> {
  const cached = keyRowCache.get(bank);
  if (cached) return cached;
  const map = new Map<string, Record<string, unknown>>();
  for (const q of bank.questions) {
    const multi = q.questionType === 'multi_correct' && Array.isArray(q.correctOptionIndices) && q.correctOptionIndices.length > 0;
    map.set(q.id, {
      id: q.id,
      test_id: q.testId ?? null,
      subject: q.subject,
      chapter: q.chapter,
      topic: q.topic,
      question_text: q.questionText,
      question_type: q.questionType,
      exam_type: q.examType,
      year: q.year ?? null,
      options: q.options,
      correct_option_index: multi ? Math.min(...q.correctOptionIndices!) : q.correctOptionIndex,
      correct_option_indices: multi ? normalizeIndices(q.correctOptionIndices) : null,
      numerical_answer: typeof q.numericalAnswer === 'number' ? q.numericalAnswer : null,
      numerical_tolerance: typeof q.numericalTolerance === 'number' ? q.numericalTolerance : null,
      explanation: q.explanation || null,
      difficulty: q.difficulty,
      formula_used: q.formulaUsed ?? null,
      key_concept: q.keyConcept ?? null,
    });
  }
  keyRowCache.set(bank, map);
  return map;
}

/** Key rows for specific question ids across ACTIVE banks (for /api/pyq/check). */
export async function repositoryKeyRowsFor(
  db: ActivationClient,
  ids: readonly string[],
): Promise<Map<string, Record<string, unknown>>> {
  const wanted = new Set(ids.map((id) => String(id || '').trim()).filter(Boolean));
  const out = new Map<string, Record<string, unknown>>();
  if (!wanted.size) return out;
  for (const entry of await activeRepositoryEntries(db)) {
    const rows = repoKeyRows(entry.bank);
    for (const id of wanted) {
      const row = rows.get(id);
      if (row) out.set(id, row);
    }
  }
  return out;
}

/**
 * One key row for /api/pyq/check — null when the id is not in an ACTIVE bank.
 * Callers fall back to Supabase, which is where non-repo questions live.
 */
export async function repositoryKeyRow(
  db: ActivationClient,
  questionId: string,
): Promise<Record<string, unknown> | null> {
  const clean = String(questionId || '').trim();
  if (!clean) return null;
  const rows = await repositoryKeyRowsFor(db, [clean]);
  return rows.get(clean) ?? null;
}

// --------------------------------------------------------------------------- scorable paper

export interface RepositoryScorableResult {
  custom: boolean;
  meta: Record<string, unknown> & { title?: string; duration_minutes?: number; marks_per_question?: number; negative_marks?: number; target_exam?: string };
  questions: Record<string, unknown>[];
  /** Set when any leg came from the repository — lets callers skip percentile if desired. */
  repository: { bankIds: string[] };
}

/**
 * loadScorablePaper(), but repository-backed. Returns null when the request is
 * not for a repository bank at all, so callers can fall back to Supabase.
 *
 *   • A repo test id → the full paper straight from the ACTIVE bank (repo
 *     papers are platform content: every signed-in student may sit them once
 *     the bank is activated — activation IS the publication act).
 *   • A `practice_…` custom drill → repo-bank questions are scored from the
 *     repository; the remaining questions go through the usual questions_safe
 *     visibility check (fail closed when either leg cannot be resolved).
 *
 * Activation-store outages never leak content and never break Supabase-backed
 * scoring: the repo leg soft-fails to null and the caller falls back to the
 * Supabase path (which answers 404 for ids it does not hold — honest, safe).
 */
export async function loadScorablePaperWithRepository(
  supabase: SupabaseClient | null,
  publicReader: SupabaseClient | null,
  input: { testId: string; userId: string; questionIds?: unknown; title?: string },
): Promise<RepositoryScorableResult | null> {
  const testId = String(input.testId || '').trim();
  const isPractice = /^practice_[0-9a-f-]{36}$/i.test(testId);
  const db = supabase as unknown as ActivationClient | null;

  // ---- non-practice: repo paper or nothing --------------------------------
  if (!isPractice) {
    if (!db) return null;
    let found: { entry: RepositoryIndexEntry; test: BankTest } | null = null;
    try {
      found = await findRepositoryTest(db, testId);
    } catch (err) {
      console.warn('[repo-banks] scorable-paper lookup failed; falling back to Supabase:', (err as Error)?.message);
      return null;
    }
    if (!found) return null; // not an active repo paper — fall back (404 for repo ids: correct)
    const { entry, test } = found;
    const byId = repoKeyRows(entry.bank);
    const questions = test.questionIds.map((id) => byId.get(id)!).filter(Boolean);
    if (questions.length !== test.questionIds.length) {
      throw new PaperError(409, 'INCOMPLETE_PAPER', 'Some questions of this repository paper are missing from the deployment.');
    }
    if (questions.some((q) => !questionHasScorableAnswerKey(q))) {
      throw new PaperError(409, 'ANSWER_KEY_INCOMPLETE', 'A question has no valid answer key. It cannot be scored yet.');
    }
    return {
      custom: false,
      meta: repositoryTestMeta(entry, test),
      questions,
      repository: { bankIds: [entry.bank.id] },
    };
  }

  // ---- practice drill: split repo vs Supabase ------------------------------
  if (isPractice) {
    const ids = parsePracticeQuestionIds(input.questionIds);
    if (!ids) return null; // malformed — let the Supabase path answer with its usual 400
    if (!db) {
      // No activation store configured: only Supabase-visible questions can be resolved.
      return null;
    }
    let repoRows = new Map<string, Record<string, unknown>>();
    try {
      repoRows = await repositoryKeyRowsFor(db, ids);
    } catch (err) {
      console.warn('[repo-banks] practice-drill lookup failed; falling back to Supabase:', (err as Error)?.message);
      return null;
    }
    if (!repoRows.size) return null; // nothing repo-backed here; fall back
    const dbIds = ids.filter((id) => !repoRows.has(id));
    let dbResult: { custom: boolean; meta: any; questions: any[] } | null = null;
    if (dbIds.length) {
      if (!supabase || !publicReader) {
        throw new PaperError(
          503,
          'PRACTICE_UNAVAILABLE',
          'Public question access is not configured for custom drills.',
        );
      }
      dbResult = await loadScorablePaper(supabase, publicReader, {
        ...input,
        questionIds: dbIds,
      });
    }
    const dbMap = new Map<string, Record<string, unknown>>(
      (dbResult?.questions || []).map((q: any) => [q.id as string, q]),
    );
    const byId = new Map<string, Record<string, unknown>>([...dbMap, ...repoRows]);
    const questions = ids.map((id) => byId.get(id)).filter((q): q is Record<string, unknown> => Boolean(q));
    if (questions.length !== ids.length) {
      throw new PaperError(403, 'PRACTICE_NOT_AVAILABLE', 'Some selected questions are not available in the public practice bank.');
    }
    const exams = new Set(questions.map((q) => String(q.exam_type || '')));
    if (exams.size !== 1) {
      throw new PaperError(400, 'INVALID_PRACTICE', 'Choose questions from one exam.');
    }
    if (questions.some((q) => !questionHasScorableAnswerKey(q))) {
      throw new PaperError(409, 'ANSWER_KEY_INCOMPLETE', 'A question has no valid answer key. It cannot be scored yet.');
    }
    const bankIds = new Set<string>();
    for (const entry of await activeRepositoryEntries(db)) {
      if (ids.some((id) => entry.questionById.has(id))) bankIds.add(entry.bank.id);
    }
    return {
      custom: true,
      meta: {
        title: input.title || dbResult?.meta?.title || 'Custom practice',
        marks_per_question: 4,
        negative_marks: 1,
        target_exam: questions[0]?.exam_type as string,
      },
      questions,
      repository: { bankIds: [...bankIds] },
    };
  }

  return null;
}

/** Answer-free rows for the requested ids for the ACTIVE banks (hydration endpoint). */
export async function repositoryHydrationPayload(
  db: ActivationClient,
  ids: readonly string[],
): Promise<{ questions: Record<string, unknown>[] }> {
  return { questions: await hydrateRepositoryQuestions(db, ids) };
}

/** Summaries of repo banks flagged for the admin panel (adds repositoryBacked: true). */
export function repositoryBankSummaries(): QuestionBankSummary[] {
  return listQuestionBanks()
    .filter((b) => isRepositoryBankId(b.id))
    .map((b) => ({ ...b, repositoryBacked: true }));
}
