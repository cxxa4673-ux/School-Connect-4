/**
 * Revision helpers derived from the installed question banks and the
 * student's own practice history. Nothing here is persisted.
 *
 * (The old ready-made "chapter deck" builder that turned bundled editorial
 * chapters into flashcards was deleted: a student's flashcard collection now
 * only ever contains cards they created, imported from their own
 * bookmarks/mistakes, or generated with AI — plus the demo school's deck.)
 */
import { normalizeIndices } from './multiCorrect';
import type { Question, SubjectName } from '../types';
import type { PracticeEvent } from './preparation';
import { examMatches } from './pyqExamMatch';
import { mulberry32, shuffled as shuffledCopy } from './shuffle';

/** Subjects a student on this exam should see by default (null = every subject). */
export function examStreamSubjects(exam: string | null | undefined): SubjectName[] | null {
  if (!exam) return null;
  if (/NEET/i.test(exam)) return ['Physics', 'Chemistry', 'Biology'];
  if (/JEE/i.test(exam)) return ['Physics', 'Chemistry', 'Mathematics'];
  return null;
}

export interface DrillOptions {
  exam?: string | null;
  subjects?: SubjectName[] | null;
  subject?: SubjectName | 'All';
  chapter?: string;
  count?: number;
  seed?: number;
  /** Prefer questions the student has not answered correctly yet. */
  answeredCorrectly?: Set<string>;
}

/** Picks MCQs for a rapid drill from the installed banks, scoped to the student's exam and subjects. */
export function pickDrillQuestions(questions: Question[], opts: DrillOptions = {}): Question[] {
  const count = Math.max(1, Math.min(opts.count ?? 5, 25));
  const pool = questions.filter((q) => {
    if (q.questionType === 'numerical' || !q.options || q.options.length < 2) return false;
    // multi_correct (Category III) is drillable too — it needs an array key or
    // the legacy scalar one.
    if (q.questionType === 'multi_correct') {
      if (!normalizeIndices(q.correctOptionIndices).length && typeof q.correctOptionIndex !== 'number') return false;
    } else if (typeof q.correctOptionIndex !== 'number') return false;
    if (opts.exam && !examMatches(q.examType, opts.exam)) return false;
    if (opts.subjects && !opts.subjects.includes(q.subject)) return false;
    if (opts.subject && opts.subject !== 'All' && q.subject !== opts.subject) return false;
    if (opts.chapter && q.chapter !== opts.chapter) return false;
    return true;
  });
  // Seeded so a drill is stable within a session but different each attempt.
  const shuffledPool = shuffledCopy(pool, mulberry32(opts.seed ?? Date.now()));
  // Unsolved questions first; already-correct ones only fill the remaining slots.
  const solved = opts.answeredCorrectly;
  const shuffled = solved ? [...shuffledPool.filter((q) => !solved.has(q.id)), ...shuffledPool.filter((q) => solved.has(q.id))] : shuffledPool;
  // Spread across subjects when the pool mixes them, so a 5-question drill is not all one subject.
  const bySubject = new Map<string, Question[]>();
  shuffled.forEach((q) => bySubject.set(q.subject, [...(bySubject.get(q.subject) || []), q]));
  const picked: Question[] = [];
  const buckets = Array.from(bySubject.values());
  let round = 0;
  while (picked.length < count && buckets.some((b) => b.length > round)) {
    for (const b of buckets) {
      if (picked.length >= count) break;
      if (b[round]) picked.push(b[round]);
    }
    round += 1;
  }
  return picked;
}

export interface WrongAnswer {
  question: Question;
  at: string;
  answer: number | number[];
  attempts: number;
}

/** Latest outcome per question; returns the ones whose most recent answer was wrong (newest first). */
export function latestWrongAnswers(events: PracticeEvent[], questions: Question[]): WrongAnswer[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const latest = new Map<string, { event: PracticeEvent; attempts: number }>();
  for (const e of events) {
    const prior = latest.get(e.questionId);
    if (!prior) latest.set(e.questionId, { event: e, attempts: 1 });
    else latest.set(e.questionId, { event: e.at > prior.event.at ? e : prior.event, attempts: prior.attempts + 1 });
  }
  const out: WrongAnswer[] = [];
  latest.forEach(({ event, attempts }) => {
    const q = byId.get(event.questionId);
    if (q && !event.correct) out.push({ question: q, at: event.at, answer: event.answer, attempts });
  });
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/** Questions the student has answered correctly at least once — used to keep drills fresh. */
export function correctlyAnsweredIds(events: PracticeEvent[]): Set<string> {
  const ids = new Set<string>();
  events.forEach((e) => {
    if (e.correct) ids.add(e.questionId);
  });
  return ids;
}

export interface ChapterQuestionGroup {
  subject: SubjectName;
  chapter: string;
  count: number;
  years: number[];
}

/** Chapters present in the installed banks for this exam, with question counts (for PYQ decks). */
export function chapterQuestionGroups(questions: Question[], exam: string | null | undefined, subjects: SubjectName[] | null): ChapterQuestionGroup[] {
  const map = new Map<string, ChapterQuestionGroup>();
  questions.forEach((q) => {
    if (exam && !examMatches(q.examType, exam)) return;
    if (subjects && !subjects.includes(q.subject)) return;
    const key = `${q.subject}|${q.chapter}`;
    const g = map.get(key) || { subject: q.subject, chapter: q.chapter, count: 0, years: [] };
    g.count += 1;
    if (q.year && !g.years.includes(q.year)) g.years.push(q.year);
    map.set(key, g);
  });
  return Array.from(map.values()).sort((a, b) => a.subject.localeCompare(b.subject) || b.count - a.count || a.chapter.localeCompare(b.chapter));
}

/** Short, one-line answer for a question — used on quiz result rows and card backs. */
export function answerLabel(q: Question): string {
  if (q.questionType === 'numerical') {
    return q.numericalAnswer !== undefined && q.numericalAnswer !== null ? String(q.numericalAnswer) : '—';
  }
  if (q.questionType === 'multi_correct') {
    // WBJEE Category III: name every correct option, "(a) x (c) z".
    const key = normalizeIndices(q.correctOptionIndices).length
      ? normalizeIndices(q.correctOptionIndices)
      : normalizeIndices(q.correctOptionIndex);
    if (!key.length) return '—';
    return key.map((i) => `(${String.fromCharCode(97 + i)}) ${q.options?.[i] ?? ''}`.trim()).join(' ');
  }
  if (typeof q.correctOptionIndex !== 'number') return '—';
  const opt = q.options?.[q.correctOptionIndex] ?? '';
  return `(${String.fromCharCode(97 + q.correctOptionIndex)}) ${opt}`;
}
