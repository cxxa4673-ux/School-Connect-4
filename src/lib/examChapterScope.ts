/**
 * Exam → chapter scope for the Revision Studio.
 *
 * The bundled editorial chapter set (`data/study-content/*.json`) is authored
 * for JEE Main and NEET UG only. `knowledgeExamFilter` therefore *disables*
 * itself for every other exam — "an empty page helps nobody" — and that turned
 * an exam switch into a no-op: a student moving to an admin-added exam (IIT JAM,
 * SSC, BITSAT…) kept staring at the exact same JEE/NEET chapter decks, formula
 * sheets, short notes and trap lists, with only the heading changing.
 *
 * This module answers the question the Revision Studio actually needs:
 * **which chapters belong to THIS exam?** — in this order:
 *
 *   1. `bundle`   — records tagged for the exam (JEE Main / NEET UG today).
 *   2. `bank`     — chapters named by the exam's own question bank
 *                   (a WBJEE / custom bank the admin installed), mapped onto the
 *                   bundled records through `findChapterKnowledge`.
 *   3. `syllabus` — chapters the published syllabus tagged for the exam.
 *   4. `none`     — nothing belongs to the exam yet: report that honestly, let
 *                   the UI offer "AI se banao" / "general material" instead of
 *                   silently re-serving another exam's chapters.
 *
 * It is deliberately pure: components pass `questions` / `syllabus` in, so the
 * rules are unit-testable without booting the app.
 */
import type { ChapterKnowledge } from '../data/chapterKnowledge';
import { findChapterKnowledge, knowledgeIdOfResource, normalizeChapterKey } from './chapterContent';
import { knowledgeExamFilter, type KnowledgeLike } from './knowledgeScope';
import { examMatches } from './pyqExamMatch';

export type ExamChapterSource = 'all' | 'bundle' | 'bank' | 'syllabus' | 'none';

/** A content row that can be exam-scoped: generated resources carry the
 * knowledge id inside their own id (`sc_<knowledgeId>_<kind>`), hand-written
 * repository rows carry subject + chapter, uploads carry neither. */
export interface ExamScopeRow {
  id?: string;
  subject?: string | null;
  chapter?: string | null;
  examType?: string;
  targetExam?: string;
  exams?: readonly string[];
}

/** Whatever a question bank / syllabus row looks like (Question, SyllabusChapter…). */
export interface ExamContentRow {
  examType?: string;
  subject?: string;
  chapter?: string;
  name?: string;
  targetExam?: string;
  exams?: string[];
}

export interface ExamContentInput {
  questions?: readonly ExamContentRow[];
  syllabus?: readonly ExamContentRow[];
}

export interface ExamChapterScope {
  exam: string;
  /** True when chapters belonging to this exam were found (steps 1–3). */
  covered: boolean;
  source: ExamChapterSource;
  /** The exam's own chapters — a predicate over bundled chapter records. */
  matches: (k: KnowledgeLike) => boolean;
  /** The exam-agnostic fallback (every chapter), gated behind an explicit opt-in. */
  general: (k: KnowledgeLike) => boolean;
  /** Chapter names the exam's bank/syllabus mention (for copy + AI prompts). */
  chapters: { subject: string; chapter: string }[];
  /**
   * Same scope, for a content ROW instead of a chapter record — a `ResourceItem`
   * (guide / notes / formula sheet / map), a school upload, a syllabus row.
   * Editorial rows are chapter material: they must follow the exam exactly like
   * the chapter records do.
   */
  chapterInScope: (row: ExamScopeRow) => boolean;
  /** How many of those names have a bundled formula sheet / notes record. */
  withRecords: number;
  /** Countable caption for the UI ('' when the exam is simply the bundle). */
  note: string;
}

const clean = (v: unknown): string => String(v ?? '').replace(/\s+/g, ' ').trim();

const taggedForExam = (row: ExamContentRow, exam: string): boolean => {
  const tags = [...(row.exams || []), ...(row.targetExam ? [row.targetExam] : []), ...(row.examType ? [row.examType] : [])]
    .map(clean)
    .filter(Boolean);
  if (!tags.length) return false;
  return tags.some((t) => examMatches(t, exam));
};

/** Dedup key for a (subject, chapter) pair that survives "Thermodynamics (C)". */
const pairKey = (subject: string, chapter: string) =>
  `${subject.toLowerCase()}::${normalizeChapterKey(chapter.replace(/\s*\([a-z]\)\s*$/i, '')) || chapter.toLowerCase()}`;

function collectChapters(rows: readonly ExamContentRow[] | undefined, exam: string): { subject: string; chapter: string }[] {
  const out = new Map<string, { subject: string; chapter: string }>();
  for (const row of rows || []) {
    if (!row || !taggedForExam(row, exam)) continue;
    const chapter = clean(row.chapter || row.name);
    if (!chapter) continue;
    const subject = clean(row.subject);
    const key = pairKey(subject, chapter);
    if (!out.has(key)) out.set(key, { subject, chapter });
  }
  return [...out.values()];
}

/**
 * Chapter scope for the current exam.
 *
 * @param items   bundled chapter records (all subjects).
 * @param exam    the learner's exam (`currentExam`).
 * @param content the exam's own content rows — its question bank + syllabus.
 */
export function examChapterScope(
  items: readonly ChapterKnowledge[],
  exam: string | null | undefined,
  content: ExamContentInput = {},
): ExamChapterScope {
  const want = clean(exam);
  const general = () => true;

  // Filled in below; declared first so `rowInScope` can close over them.
  let scopeMatches: (k: KnowledgeLike) => boolean = () => true;
  /** (subject, chapter) pairs the exam's OWN bank / syllabus names. */
  const examNamed = new Set<string>();

  /**
   * Exam scope for a content row that carries a chapter NAME rather than a
   * bundled record id (a `ResourceItem` guide / notes / sheet, a school upload,
   * a syllabus row).
   *
   *   • explicitly tagged for this exam            → in
   *   • maps onto a bundled record                 → that record decides
   *   • named by this exam's bank / syllabus       → in
   *   • anything else (another exam's chapter)     → out
   */
  const rowInScope = (row: ExamScopeRow): boolean => {
    const tagList = [...(row.exams || []), ...(row.targetExam ? [row.targetExam] : []), ...(row.examType ? [row.examType] : [])]
      .map(clean)
      .filter(Boolean);
    if (tagList.length && tagList.some((t) => examMatches(t, want))) return true;
    // Generated editorial rows: the knowledge id is part of the resource id.
    const byId = row.id ? knowledgeIdOfResource({ id: row.id }) : null;
    const record = byId
      ? (items as ChapterKnowledge[]).find((k) => k.id === byId)
      : findChapterKnowledge(items as ChapterKnowledge[], clean(row.subject) || undefined, clean(row.chapter) || undefined);
    if (record) return scopeMatches(record);
    // Deliberately conservative: a row with no chapter is not chapter-specific,
    // so the CALLER's subject scope decides (an untagged row must never be
    // dropped by name-matching alone).
    if (!clean(row.chapter)) return true;
    return examNamed.has(pairKey(clean(row.subject), clean(row.chapter)));
  };

  // Nothing to scope yet (the chapter JSON loads lazily) — never report an exam
  // as "not covered" before the bundle has even arrived.
  if (!items.length || !want || want === 'All') {
    return {
      exam: want || 'All',
      covered: true,
      source: 'all',
      matches: () => true,
      general,
      chapters: [],
      withRecords: 0,
      note: '',
      chapterInScope: () => true,
    };
  }

  const bundle = knowledgeExamFilter(items, want);
  if (bundle.covered) {
    scopeMatches = (k) => bundle.matches(k as ChapterKnowledge);
    return {
      exam: want,
      covered: true,
      source: 'bundle',
      matches: scopeMatches,
      general,
      chapters: [],
      withRecords: 0,
      note: '',
      chapterInScope: rowInScope,
    };
  }

  // The bundle has no chapter for this exam — look at what the exam itself has.
  const bankChapters = collectChapters(content.questions, want);
  const syllabusChapters = collectChapters(content.syllabus, want);
  const seen = new Set<string>();
  const chapters = [...bankChapters, ...syllabusChapters].filter((c) => {
    const key = pairKey(c.subject, c.chapter);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  chapters.forEach((c) => examNamed.add(pairKey(c.subject, c.chapter)));

  const ids = new Set<string>();
  for (const c of chapters) {
    const hit = findChapterKnowledge(items as ChapterKnowledge[], c.subject || undefined, c.chapter);
    if (hit) ids.add(hit.id);
  }
  const source: ExamChapterSource = bankChapters.length ? 'bank' : syllabusChapters.length ? 'syllabus' : 'none';
  const where = source === 'bank' ? 'question bank' : 'published syllabus';

  if (!chapters.length || !ids.size) {
    scopeMatches = () => false;
    return {
      exam: want,
      covered: false,
      source,
      matches: scopeMatches,
      general,
      chapters,
      withRecords: 0,
      note: chapters.length
        ? `${chapters.length} ${want} chapter${chapters.length === 1 ? '' : 's'} in your ${where} — none of them has a bundled formula sheet / notes record yet.`
        : `Neither the bundled content nor your question bank has a ${want} chapter yet.`,
      chapterInScope: rowInScope,
    };
  }

  // Untagged records stay "exam-agnostic" (same rule as knowledgeExamFilter).
  const tagged = (k: KnowledgeLike) => Array.isArray(k.exams) && k.exams.length > 0;
  scopeMatches = (k) => (k.id ? ids.has(k.id) : false) || !tagged(k);
  return {
    exam: want,
    covered: true,
    source,
    matches: scopeMatches,
    general,
    chapters,
    withRecords: ids.size,
    note:
      ids.size === chapters.length
        ? `${ids.size} chapter${ids.size === 1 ? '' : 's'} from your ${want} ${where} — formula sheets and short notes for those chapters.`
        : `${ids.size} of the ${chapters.length} chapters in your ${want} ${where} have a bundled formula sheet / notes record — those are listed here.`,
    chapterInScope: rowInScope,
  };
}
