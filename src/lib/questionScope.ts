/**
 * Whose question bank is this? — the one rule that keeps platform content paid.
 *
 * The constraint the whole plan hangs on: a school may fill its own syllabus and
 * question bank, but **platform content must never become free through a
 * school**. That is not a UI preference; it is a boundary that has to exist in
 * data. `questions` used to carry only `author_id` / `teacher_id`, so "the
 * platform's bank" and "this school's bank" were the same undifferentiated pile
 * and any picker that filtered by "not mine" could sweep in thousands of paid
 * questions.
 *
 * Three scopes, one meaning each:
 *
 *   platform     — the paid bank. Admin console and student practice only.
 *                  A teacher's picker never lists it, whatever the filter.
 *   institution  — a school's own rows. Visible to that school's staff only.
 *   teacher      — an independent teacher's own rows. Private to them.
 *
 * `legacy` rows (written before the scope columns existed) are judged by their
 * author id alone — never treated as platform, so an old school row cannot leak
 * to every school just because its scope is missing.
 *
 * Pure functions: no React, no Supabase. The migration's trigger enforces the
 * same rule on the server; this is the copy the UI can reason about.
 */

import type { Question, SyllabusChapter } from '../types';

export type QuestionOwnerScope = 'platform' | 'institution' | 'teacher';

/** The minimum a viewer needs to be for scoping decisions. */
export interface QuestionViewer {
  id: string;
  institutionId?: string | null;
  role?: string;
}

/** A question plus the ownership columns (optional on legacy rows). */
type ScopedQuestion = Question & {
  ownerScope?: QuestionOwnerScope;
  ownerId?: string;
  institutionId?: string;
  chapterId?: string;
  topicId?: string;
  source?: 'authored' | 'import' | 'pyq';
  contentHash?: string;
};

const PLATFORM_AUTHOR_ROLES = new Set(['institution_admin', 'admin', 'platform_admin']);

export function questionScopeOf(question: Question): QuestionOwnerScope {
  const scoped = question as ScopedQuestion;
  if (scoped.ownerScope === 'platform' || scoped.ownerScope === 'institution' || scoped.ownerScope === 'teacher') {
    return scoped.ownerScope;
  }
  // Legacy row: no scope column. An institution id is the strongest signal; a
  // row with neither scope nor institution belongs to whoever wrote it.
  if (scoped.institutionId) return 'institution';
  if (question.authorId || (question as Question).teacherId) return 'teacher';
  return 'platform';
}

export function isPlatformQuestion(question: Question): boolean {
  return questionScopeOf(question) === 'platform';
}

/**
 * May this teacher put the question in a paper / see it in their bank?
 *
 * `false` for every platform row — including for an institution admin, who
 * manages the platform bank in the ADMIN console and not in the school's
 * composer. That asymmetry is the whole point: a school paying for seats does
 * not get the bank.
 */
export function canTeacherUse(question: Question, viewer: QuestionViewer): boolean {
  const scope = questionScopeOf(question);
  const scoped = question as ScopedQuestion;

  if (scope === 'platform') return false;

  const authorMatches =
    question.authorId === viewer.id ||
    question.teacherId === viewer.id ||
    scoped.ownerId === viewer.id;
  if (authorMatches) return true;

  if (scope === 'institution') {
    return Boolean(viewer.institutionId) && scoped.institutionId === viewer.institutionId;
  }
  return false;
}

/** What the picker lists: the teacher's own rows plus their school's shared rows. */
export function pickerQuestions(questions: Question[], viewer: QuestionViewer): Question[] {
  return questions.filter((question) => canTeacherUse(question, viewer));
}

/**
 * Stamp ownership before a row is saved.
 *
 * The server stamps the authoritative values from the author's profile, so this
 * is not a security control — it is what makes local/demo mode, optimistic
 * updates and the duplicate check behave the same as the cloud does.
 */
export function scopeQuestion(question: Question, viewer: QuestionViewer): ScopedQuestion {
  const institutionId = viewer.institutionId || undefined;
  const ownerScope: QuestionOwnerScope = institutionId ? 'institution' : 'teacher';
  return {
    ...(question as ScopedQuestion),
    ownerScope,
    ownerId: institutionId || viewer.id,
    ...(institutionId ? { institutionId } : {}),
  };
}

/**
 * A teacher may edit/withdraw their own row and, as a school admin, their
 * school's rows. Never a platform row — those are edited in the admin console
 * with an audit trail.
 */
export function canManageQuestion(question: Question, viewer: QuestionViewer): boolean {
  const scoped = question as ScopedQuestion;
  const isAuthor =
    question.authorId === viewer.id || question.teacherId === viewer.id || scoped.ownerId === viewer.id;
  if (isAuthor) return true;
  if (!viewer.institutionId) return false;
  const manages = PLATFORM_AUTHOR_ROLES.has(String(viewer.role || ''));
  return manages && questionScopeOf(question) === 'institution' && scoped.institutionId === viewer.institutionId;
}

/**
 * Is this question already in the bank — the same stem AND the same options?
 *
 * Used by the authoring form and the PDF importer. Deliberately simple and
 * exact: near-duplicate detection lives in questionBank.ts (similarity), this
 * answers "will this create a literal second copy?".
 */
export function sameQuestion(a: Pick<Question, 'questionText' | 'options'>, b: Pick<Question, 'questionText' | 'options'>): boolean {
  const normal = (value: string) =>
    String(value || '')
      .toLowerCase()
      .replace(/<[^>]*>/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  if (normal(a.questionText) !== normal(b.questionText)) return false;
  const left = (a.options || []).map(normal);
  const right = (b.options || []).map(normal);
  return left.length === right.length && left.every((option, index) => option === right[index]);
}

export interface ChapterCoverage {
  chapter: string;
  subject: string;
  standardClass: string;
  count: number;
}

/**
 * "What do I have, and what is missing?" — per syllabus chapter, how many
 * questions this teacher can use.
 *
 * A zero count is the useful number: it is the next thing to author. Chapters
 * are matched on the normalised name, the same comparison the picker uses, so a
 * coverage row and a filter chip always agree.
 */
export function chapterCoverage(
  questions: Question[],
  syllabus: SyllabusChapter[],
  viewer?: QuestionViewer,
): ChapterCoverage[] {
  const usable = viewer ? questions.filter((question) => canTeacherUse(question, viewer)) : questions;
  const counts = new Map<string, number>();
  for (const question of usable) {
    const key = normaliseChapter(question.chapter);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const rows = new Map<string, ChapterCoverage>();
  for (const chapter of syllabus) {
    const key = normaliseChapter(chapter.name);
    if (!key || rows.has(key)) continue;
    rows.set(key, {
      chapter: chapter.name,
      subject: String(chapter.subject || ''),
      standardClass: String(chapter.standardClass || ''),
      count: counts.get(key) || 0,
    });
  }
  // Questions tagged with a chapter the syllabus does not list still exist —
  // they are what a teacher authored outside the official list.
  for (const [key, count] of counts) {
    if (rows.has(key)) continue;
    const example = usable.find((question) => normaliseChapter(question.chapter) === key);
    rows.set(key, {
      chapter: example?.chapter || key,
      subject: String(example?.subject || ''),
      standardClass: String((example as ScopedQuestion)?.standardClass || ''),
      count,
    });
  }

  return Array.from(rows.values()).sort((a, b) => {
    if (a.count !== b.count) return a.count - b.count; // empty chapters first: they are the to-do list
    return a.chapter.localeCompare(b.chapter);
  });
}

/** Chapters with nothing in them — the teacher's authoring to-do list. */
export function emptyChapters(coverage: ChapterCoverage[]): ChapterCoverage[] {
  return coverage.filter((row) => row.count === 0);
}

function normaliseChapter(value: unknown): string {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
