/**
 * Free-text chapters → one canonical syllabus row.
 *
 * The problem this solves is small and corrosive: a teacher types "Ray Optics",
 * another writes "ray optics", a third pastes "Ray Optics (Part 1)". Every
 * report, coverage count and filter then treats them as three chapters, and the
 * school's "we have 40 questions in optics" is wrong. Filters are only reliable
 * if chapters have IDs.
 *
 * Two rules keep the fix honest:
 *
 *  1. **No bulk guessing.** A suggestion is offered with its score and the
 *     chapter it points at; a human confirms it, one row at a time. A wrong
 *     bulk merge silently rewrites history.
 *  2. **A school does not edit the platform syllabus.** Editing a default
 *     chapter creates a COPY owned by that school (`copyOnWriteChapter`), so
 *     another school's curriculum is never touched.
 *
 * Pure functions, no React.
 */

import type { Question, SyllabusChapter } from '../types';

/** Lowercase, `&` → `and`, punctuation → space, collapse whitespace. */
export function normaliseChapterName(value: unknown): string {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Strip the noise a syllabus title picks up on its way into a spreadsheet. */
function tokens(value: string): string[] {
  return normaliseChapterName(value)
    .replace(/\b(part|unit|chapter|class|std|ncert|cbse|jee|neet)\b/g, ' ')
    .replace(/\b(i{1,3}|iv|v|1|2|3)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((word) => word.length > 1);
}

/**
 * 0–1 similarity between two chapter names.
 *
 * Token overlap dominates; a prefix bonus catches the common "Ray Optics" vs
 * "Ray Optics and Optical Instruments" case, which is a genuine match rather
 * than a partial one. Deliberately not Levenshtein: on short names it rewards
 * typos and penalises a longer official title.
 */
export function chapterSimilarity(a: string, b: string): number {
  const left = tokens(a);
  const right = tokens(b);
  if (!left.length || !right.length) return 0;
  const setRight = new Set(right);
  const shared = left.filter((word) => setRight.has(word)).length;
  const union = new Set([...left, ...right]).size;
  const jaccard = shared / union;
  const contained = shared / Math.min(left.length, right.length);
  return Math.round(Math.max(jaccard, contained * 0.9) * 100) / 100;
}

export interface ChapterMatch {
  chapter: SyllabusChapter;
  score: number;
}

export interface ChapterSuggestion {
  chapter: SyllabusChapter | null;
  score: number;
  /** True when the normalised names are identical — nothing to confirm. */
  exact: boolean;
  alternatives: ChapterMatch[];
}

/**
 * The best canonical row for a free-text name.
 *
 * `scope` limits the comparison to chapters this school may use (platform rows
 * plus its own copies). A name that matches nothing returns `chapter: null`
 * with the closest runner-up in `alternatives`, so the UI can say "closest is
 * X (42%)" instead of pretending there is no similar chapter.
 */
export function suggestChapter(
  text: string,
  chapters: SyllabusChapter[],
  options: { threshold?: number; institutionId?: string | null } = {},
): ChapterSuggestion {
  const threshold = options.threshold ?? 0.6;
  const pool = chapters.filter((chapter) => isChapterVisibleTo(chapter, options.institutionId));
  const target = normaliseChapterName(text);
  const ranked: ChapterMatch[] = pool
    .map((chapter) => ({ chapter, score: chapterSimilarity(text, chapter.name) }))
    .sort((a, b) => b.score - a.score);

  const exactHit = ranked.find((entry) => normaliseChapterName(entry.chapter.name) === target);
  if (exactHit) {
    return { chapter: exactHit.chapter, score: 1, exact: true, alternatives: ranked.slice(0, 4) };
  }
  const best = ranked[0];
  return {
    chapter: best && best.score >= threshold ? best.chapter : null,
    score: best?.score || 0,
    exact: false,
    alternatives: ranked.slice(0, 4),
  };
}

/**
 * A chapter row belongs to a school (its own copy), to the platform (NULL), or
 * to an older project that predates the column (treat as platform).
 */
export function isChapterVisibleTo(chapter: SyllabusChapter, institutionId?: string | null): boolean {
  const owner = (chapter as SyllabusChapter & { institutionId?: string | null }).institutionId;
  if (!owner) return true; // platform / NCERT default
  return Boolean(institutionId) && owner === institutionId;
}

export function isOwnedBySchool(chapter: SyllabusChapter, institutionId?: string | null): boolean {
  const owner = (chapter as SyllabusChapter & { institutionId?: string | null }).institutionId;
  return Boolean(owner) && owner === institutionId;
}

export type MappingStatus = 'exact' | 'suggested' | 'none' | 'already_mapped';

export interface MappingRow {
  /** The text as it appears on the questions. */
  text: string;
  /** How many questions carry it. */
  count: number;
  status: MappingStatus;
  /** What "apply" would write onto those questions. */
  target: SyllabusChapter | null;
  score: number;
  alternatives: ChapterMatch[];
  /** Already-set canonical ids found on those rows (usually one). */
  existingIds: string[];
}

/**
 * The admin's mapping report.
 *
 * One row per DISTINCT free-text chapter, biggest first: fixing the chapter
 * with 140 questions matters more than the one with 2. Rows whose questions
 * already carry a `chapterId` are listed as `already_mapped` and are not
 * touched again.
 */
export function buildMappingReport(
  questions: Question[],
  chapters: SyllabusChapter[],
  options: { institutionId?: string | null; threshold?: number } = {},
): MappingRow[] {
  const groups = new Map<string, { text: string; count: number; ids: Set<string> }>();
  for (const question of questions) {
    const text = String(question.chapter || '').trim();
    if (!text) continue;
    const key = normaliseChapterName(text);
    if (!key) continue;
    const entry = groups.get(key) || { text, count: 0, ids: new Set<string>() };
    entry.count += 1;
    const id = (question as Question & { chapterId?: string }).chapterId;
    if (id) entry.ids.add(id);
    groups.set(key, entry);
  }

  const rows: MappingRow[] = [];
  for (const entry of groups.values()) {
    const existingIds = Array.from(entry.ids);
    if (existingIds.length === 1) {
      const chapter = chapters.find((row) => row.id === existingIds[0]) || null;
      rows.push({
        text: entry.text,
        count: entry.count,
        status: 'already_mapped',
        target: chapter,
        score: chapter ? chapterSimilarity(entry.text, chapter.name) : 0,
        alternatives: [],
        existingIds,
      });
      continue;
    }
    const suggestion = suggestChapter(entry.text, chapters, options);
    rows.push({
      text: entry.text,
      count: entry.count,
      status: suggestion.exact ? 'exact' : suggestion.chapter ? 'suggested' : 'none',
      target: suggestion.chapter,
      score: suggestion.score,
      alternatives: suggestion.alternatives,
      existingIds,
    });
  }

  return rows.sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
}

export interface MappingProgress {
  total: number;
  mapped: number;
  exact: number;
  suggested: number;
  unmatched: number;
  questionsCovered: number;
  questionsTotal: number;
}

export function mappingProgress(rows: MappingRow[]): MappingProgress {
  const progress: MappingProgress = {
    total: rows.length,
    mapped: 0,
    exact: 0,
    suggested: 0,
    unmatched: 0,
    questionsCovered: 0,
    questionsTotal: 0,
  };
  for (const row of rows) {
    progress.questionsTotal += row.count;
    if (row.status === 'already_mapped') {
      progress.mapped += 1;
      progress.questionsCovered += row.count;
    } else if (row.status === 'exact') {
      progress.exact += 1;
    } else if (row.status === 'suggested') {
      progress.suggested += 1;
    } else {
      progress.unmatched += 1;
    }
  }
  return progress;
}

/**
 * Copy-on-write: edit a platform chapter as a school.
 *
 * Returns a NEW row owned by the school, with a fresh id and a pointer back to
 * the default it came from. The default is never mutated, so every other school
 * keeps the curriculum it bought.
 */
export function copyOnWriteChapter(
  source: SyllabusChapter,
  institutionId: string,
  options: { id: string; name?: string },
): SyllabusChapter & { institutionId: string; sourceChapterId: string } {
  return {
    ...source,
    id: options.id,
    name: options.name || source.name,
    // A copy starts its own progress; inheriting a student's "Completed" would
    // claim work the new school never did.
    status: 'Not Started',
    topics: (source.topics || []).map((topic) => ({ ...topic, completed: false })),
    institutionId,
    sourceChapterId: source.id,
  } as SyllabusChapter & { institutionId: string; sourceChapterId: string };
}

/** The syllabus a school actually sees: platform defaults + its own copies. */
export function visibleSyllabus(
  chapters: SyllabusChapter[],
  institutionId?: string | null,
): SyllabusChapter[] {
  return chapters.filter((chapter) => isChapterVisibleTo(chapter, institutionId));
}

/**
 * A patch to put on the questions of one free-text chapter so they point at the
 * canonical row. The display text is normalised to the official name, which is
 * the visible half of the fix: the coverage report and the picker agree.
 */
export function mappingPatch(
  row: MappingRow,
  target: SyllabusChapter,
): { chapter: string; chapterId: string; subject?: SyllabusChapter['subject']; standardClass?: string } {
  return {
    chapter: target.name,
    chapterId: target.id,
    subject: target.subject,
    standardClass: target.standardClass,
  };
}
