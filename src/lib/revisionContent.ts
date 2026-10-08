/**
 * Revision content derived from the data that already ships with the app:
 * the editorial chapter knowledge (data/study-content) and the installed
 * question banks. Nothing here is persisted — these are pure builders that
 * the Revise & Flashcards screen renders and that a student can turn into
 * their own flashcards with one click.
 */
import { normalizeIndices } from './multiCorrect';
import type { ChapterKnowledge } from '../data/chapterKnowledge';
import type { Flashcard, Question, SubjectName } from '../types';
import type { PracticeEvent } from './preparation';
import { examMatches } from './pyqExamMatch';
import { mulberry32, shuffled as shuffledCopy } from './shuffle';

export interface LibraryCard {
  /** Stable within its deck — combined with the deck id it gives the card a deterministic id. */
  key: string;
  front: string;
  back: string;
  formula?: string;
  subject: Flashcard['subject'];
  difficulty: Flashcard['difficulty'];
}

export interface LibraryDeck {
  id: string;
  knowledgeId: string;
  /** Deck name used in the student's own collection once imported. */
  deck: string;
  subject: SubjectName;
  chapter: string;
  classLevel: string;
  exams: string[];
  weightage: string;
  summary: string;
  cards: LibraryCard[];
  formulaCards: number;
  conceptCards: number;
}

const bullets = (points: string[]) => points.map((p) => `• ${p}`).join('\n');

/** Turns one chapter's editorial knowledge into a ready-made revision deck. */
export function buildChapterDeck(k: ChapterKnowledge): LibraryDeck {
  const cards: LibraryCard[] = [];
  k.formulas.forEach((f, i) => {
    cards.push({
      key: `f${i}`,
      front: `${k.chapter} — write the relation for: ${f.name}`,
      back: `${f.expr}\n\n${f.note}`.trim(),
      formula: f.expr,
      subject: k.subject,
      difficulty: 'High Yield',
    });
  });
  k.notes.forEach((n, i) => {
    if (!n.points.length) return;
    cards.push({
      key: `n${i}`,
      front: `${k.chapter} → ${n.heading}: recall the key points (${n.points.length}).`,
      back: bullets(n.points),
      subject: k.subject,
      difficulty: 'Frequently Asked',
    });
  });
  if (k.mistakes.length) {
    cards.push({
      key: 'traps',
      front: `${k.chapter}: name the ${Math.min(k.mistakes.length, 5)} most common mistakes students make in this chapter.`,
      back: bullets(k.mistakes.slice(0, 5)),
      subject: k.subject,
      difficulty: 'Tricky Concept',
    });
  }
  if (k.strategy.length) {
    cards.push({
      key: 'strategy',
      front: `${k.chapter}: how should you attempt questions from this chapter in the exam?`,
      back: bullets(k.strategy.slice(0, 5)),
      subject: k.subject,
      difficulty: 'Frequently Asked',
    });
  }
  return {
    id: `lib_${k.id}`,
    knowledgeId: k.id,
    deck: k.chapter,
    subject: k.subject,
    chapter: k.chapter,
    classLevel: k.classLevel,
    exams: k.exams,
    weightage: k.weightage || '',
    summary: k.summary,
    cards,
    formulaCards: k.formulas.length,
    conceptCards: cards.length - k.formulas.length,
  };
}

/** Deterministic id for an imported library card: importing twice never duplicates. */
export const libraryCardId = (userId: string, deckId: string, cardKey: string) => `fc_lib_${userId}_${deckId}_${cardKey}`;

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
