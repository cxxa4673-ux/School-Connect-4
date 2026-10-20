/**
 * The teacher's question bank — filtering, auto-paper and validation.
 *
 * WHY THIS IS A MODULE AND NOT PART OF THE COMPONENT
 * --------------------------------------------------
 * The composer used to offer exactly one way to get a question into a paper:
 * tick a row from a flat list of the teacher's own rows, searched by substring.
 * A teacher with no questions saw an empty list and had nowhere to go — the
 * screen could not even tell them what was missing. Everything that decides
 * WHICH question is eligible (class through the syllabus, subject, chapter,
 * topic, difficulty, type) and everything that decides WHETHER a new question
 * is publishable lives here, so it can be asserted without a DOM.
 *
 * The rules encoded below are the ones a school actually relies on:
 *
 *   • a chapter belongs to one or more classes; filtering by class must go
 *     through the syllabus, not through guesswork on the chapter's name;
 *   • faceting is "counts ignore their own filter" — the chapter list still
 *     shows how many questions each chapter has while one chapter is picked,
 *     otherwise picking the first chapter empties the list you picked it from;
 *   • a paper must be buildable from a filter in one click (random N) and from
 *     a blueprint (even spread across chapters), because that is the daily job;
 *   • a question is only publishable when its answer key is complete for its
 *     own type — a multi-correct with no key or a numerical without an answer
 *     would reach students as unscoreable.
 *
 * Pure: no React, no storage, no clock. The caller supplies ids and the RNG.
 */
import type { Question, SubjectName, SyllabusChapter } from '../types';

/**
 * `numerical` is the JEE-Advanced one-line answer: a number, auto-scored.
 * `subjective` is a written answer: it is NEVER auto-scored — it lands in the
 * teacher's grading queue with a suggested mark (src/lib/grading.ts).
 */
export type AuthorableType = 'single_correct' | 'multi_correct' | 'assertion_reason' | 'numerical' | 'subjective';

export const AUTHORABLE_TYPES: AuthorableType[] = [
  'single_correct',
  'multi_correct',
  'assertion_reason',
  'numerical',
  'subjective',
];

export const TYPE_LABELS: Record<AuthorableType, string> = {
  single_correct: 'Single correct (MCQ)',
  multi_correct: 'Multi correct (one or more)',
  assertion_reason: 'Assertion–Reason',
  numerical: 'Numerical (student types the answer)',
  subjective: 'Written answer (teacher marks it)',
};

export interface QuestionFilters {
  /** 'All' or a subject. */
  subject?: SubjectName | 'All';
  /** Class labels, e.g. ['Class 11']. Empty = every class. */
  classes?: string[];
  chapters?: string[];
  topics?: string[];
  difficulty?: Question['difficulty'] | 'All';
  types?: AuthorableType[];
  /** Free text over stem, chapter, topic, subject and year. */
  search?: string;
}

/** Chapter (normalised) → the classes the syllabus says it belongs to. */
export type ChapterClassIndex = Map<string, Set<string>>;

/** The faculty desk deals in these chapter classes only. */
const KNOWN_CLASSES = [
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Dropper',
];

/** One comparison form for chapter/topic/subject names. */
export const normaliseKey = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const subjectKey = (value: unknown): string => normaliseKey(value);

/**
 * Build the chapter → classes lookup from the syllabus.
 *
 * A chapter name is matched case/punctuation-insensitively because the bank is
 * free text (`"Ray Optics"`, `"ray-optics"`) while the syllabus row is authored
 * once. The same chapter can legitimately exist in two classes, hence a Set.
 */
export function buildChapterClassIndex(syllabus: SyllabusChapter[]): ChapterClassIndex {
  const index: ChapterClassIndex = new Map();
  for (const chapter of syllabus) {
    const key = normaliseKey(chapter?.name);
    const label = String(chapter?.standardClass || '').trim();
    if (!key || !label) continue;
    const bucket = index.get(key) ?? new Set<string>();
    bucket.add(label);
    index.set(key, bucket);
  }
  return index;
}

/** True when the question is taught in ANY of the requested classes. */
function inClasses(question: Question, classes: string[], index: ChapterClassIndex): boolean {
  if (!classes.length) return true;
  // An explicit class on the question wins — a teacher may tag a question that
  // the syllabus has not listed yet.
  const own = String((question as Question & { standardClass?: string }).standardClass || '').trim();
  if (own) return classes.includes(own);
  const mapped = index.get(normaliseKey(question.chapter));
  if (!mapped || mapped.size === 0) return false;
  return classes.some((cls) => mapped.has(cls));
}

export function filterQuestions(
  questions: Question[],
  filters: QuestionFilters = {},
  index: ChapterClassIndex = new Map(),
): Question[] {
  const subject = filters.subject && filters.subject !== 'All' ? subjectKey(filters.subject) : '';
  const chapterKeys = new Set((filters.chapters || []).map(normaliseKey).filter(Boolean));
  const topicKeys = new Set((filters.topics || []).map(normaliseKey).filter(Boolean));
  const classes = (filters.classes || []).map((c) => String(c).trim()).filter(Boolean);
  const typeSet = new Set((filters.types || []) as string[]);
  const difficulty = filters.difficulty && filters.difficulty !== 'All' ? filters.difficulty : '';
  const search = normaliseKey(filters.search);

  return questions.filter((question) => {
    if (!question || !question.questionText) return false;
    if (subject && subjectKey(question.subject) !== subject) return false;
    if (chapterKeys.size && !chapterKeys.has(normaliseKey(question.chapter))) return false;
    if (topicKeys.size && !topicKeys.has(normaliseKey(question.topic))) return false;
    if (difficulty && question.difficulty !== difficulty) return false;
    if (typeSet.size && !typeSet.has(question.questionType)) return false;
    if (classes.length && !inClasses(question, classes, index)) return false;
    if (search) {
      const haystack = normaliseKey(
        `${question.questionText} ${question.subject} ${question.chapter} ${question.topic} ${question.year ?? ''}`,
      );
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

export interface FacetCount {
  value: string;
  count: number;
}

export interface QuestionFacets {
  total: number;
  subjects: FacetCount[];
  chapters: FacetCount[];
  topics: FacetCount[];
  difficulties: FacetCount[];
  types: FacetCount[];
}

const tally = (values: string[]): FacetCount[] => {
  const counts = new Map<string, { label: string; count: number }>();
  for (const raw of values) {
    const label = String(raw || '').trim();
    if (!label) continue;
    const key = normaliseKey(label);
    const bucket = counts.get(key);
    if (bucket) bucket.count += 1;
    else counts.set(key, { label, count: 1 });
  }
  return Array.from(counts.values())
    .map((entry) => ({ value: entry.label, count: entry.count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
};

/**
 * Counts for every facet, each computed with its OWN filter removed.
 *
 * Without that, picking "Mechanics" would leave the chapter list showing only
 * Mechanics — and a teacher could never switch chapters without clearing the
 * filter first. This is the standard faceted-search rule, and the reason it is
 * a function rather than three ad-hoc `.filter()` calls in the component.
 */
export function facetCounts(
  questions: Question[],
  filters: QuestionFilters = {},
  index: ChapterClassIndex = new Map(),
): QuestionFacets {
  const without = (patch: QuestionFilters): QuestionFilters => ({ ...filters, ...patch });
  const bySubject = filterQuestions(questions, without({ subject: 'All' }), index);
  const byChapter = filterQuestions(questions, without({ chapters: [] }), index);
  const byTopic = filterQuestions(questions, without({ topics: [] }), index);
  const byDifficulty = filterQuestions(questions, without({ difficulty: 'All' }), index);
  const byType = filterQuestions(questions, without({ types: [] }), index);

  return {
    total: filterQuestions(questions, filters, index).length,
    subjects: tally(bySubject.map((q) => String(q.subject))),
    chapters: tally(byChapter.map((q) => q.chapter)),
    topics: tally(byTopic.map((q) => q.topic)),
    difficulties: tally(byDifficulty.map((q) => q.difficulty)),
    types: tally(byType.map((q) => q.questionType)),
  };
}

/** Uniformly random subset. Fisher–Yates on a copy; never mutates the pool. */
export function pickRandom<T>(pool: T[], count: number, rand: () => number = Math.random): T[] {
  const wanted = Math.max(0, Math.min(Math.floor(count), pool.length));
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, wanted);
}

/**
 * An even paper from a pool: questions are taken round-robin across chapters,
 * hardest last, so a 20-question paper from 4 chapters is 5 each rather than
 * 18 from whatever happened to sort first.
 *
 * Within a chapter the order is shuffled once (caller-supplied RNG), which
 * keeps repeated builds of the same blueprint from being identical.
 */
export function autoPaper(
  pool: Question[],
  options: { total: number; preferDifficulty?: Question['difficulty'] },
  rand: () => number = Math.random,
): Question[] {
  const total = Math.max(0, Math.floor(options.total));
  if (!total || pool.length === 0) return [];

  const groups = new Map<string, Question[]>();
  for (const question of pool) {
    const key = normaliseKey(question.chapter) || '__none__';
    const bucket = groups.get(key);
    if (bucket) bucket.push(question);
    else groups.set(key, [question]);
  }

  const prefer = options.preferDifficulty;
  const queues = Array.from(groups.values()).map((group) => {
    const shuffled = pickRandom(group, group.length, rand);
    if (!prefer) return shuffled;
    // Stable partition: preferred difficulty first, everything else after.
    return [...shuffled.filter((q) => q.difficulty === prefer), ...shuffled.filter((q) => q.difficulty !== prefer)];
  });

  const picked: Question[] = [];
  let progressed = true;
  while (picked.length < total && progressed) {
    progressed = false;
    for (const queue of queues) {
      const next = queue.shift();
      if (!next) continue;
      picked.push(next);
      progressed = true;
      if (picked.length >= total) break;
    }
  }
  return picked;
}

/* ------------------------------------------------------------------------- */
/* Authoring                                                                  */
/* ------------------------------------------------------------------------- */

export interface QuestionDraft {
  subject: SubjectName;
  chapter: string;
  topic: string;
  /** Optional: overrides the syllabus mapping for this one question. */
  standardClass?: string;
  difficulty: Question['difficulty'];
  questionType: AuthorableType;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  correctOptionIndices: number[];
  numericalAnswer: string;
  numericalTolerance: string;
  /** Subjective only: what a full-mark answer should contain. */
  modelAnswer?: string;
  /** Subjective only: marks this question alone is worth. */
  subjectiveMarks?: string;
  explanation: string;
}

export function blankDraft(subject: SubjectName = 'Physics'): QuestionDraft {
  return {
    subject,
    chapter: '',
    topic: '',
    standardClass: '',
    difficulty: 'Medium',
    questionType: 'single_correct',
    questionText: '',
    options: ['', '', '', ''],
    correctOptionIndex: -1,
    correctOptionIndices: [],
    numericalAnswer: '',
    numericalTolerance: '',
    modelAnswer: '',
    subjectiveMarks: '',
    explanation: '',
  };
}

/** The four NTA assertion–reason choices, pre-filled so the key is unambiguous. */
export const ASSERTION_OPTIONS = [
  'Both A and R are true and R is the correct explanation of A',
  'Both A and R are true but R is NOT the correct explanation of A',
  'A is true but R is false',
  'A is false but R is true',
];

export interface DraftValidation {
  ok: boolean;
  errors: string[];
  /** Trimmed values, safe to persist — only present when `ok`. */
  clean?: {
    questionText: string;
    options: string[];
    correctOptionIndex: number;
    correctOptionIndices: number[];
    numericalAnswer?: number;
    numericalTolerance?: number;
    modelAnswer?: string;
    subjectiveMarks?: number;
    explanation: string;
    chapter: string;
    topic: string;
  };
}

const sortedUnique = (values: number[]): number[] =>
  Array.from(new Set(values.filter((n) => Number.isInteger(n) && n >= 0))).sort((a, b) => a - b);

/**
 * Everything that must be true before a question may enter a paper.
 *
 * The type is the contract: a single-correct needs exactly one key, a
 * multi-correct at least one (and its FULL list), an assertion–reason needs the
 * four standard choices, and a numerical needs a finite answer with a
 * non-negative tolerance. Publishing a question that fails this is how students
 * end up with an unscoreable paper — so this runs before save, and the same
 * shape is what the server validates on submit.
 */
export function validateQuestionDraft(draft: QuestionDraft): DraftValidation {
  const errors: string[] = [];
  const questionText = String(draft.questionText || '').trim();
  const chapter = String(draft.chapter || '').trim();
  const topic = String(draft.topic || '').trim();
  const explanation = String(draft.explanation || '').trim();

  if (questionText.length < 5) errors.push('Write the question (at least 5 characters).');
  if (!draft.subject) errors.push('Choose a subject.');
  if (!chapter) errors.push('Choose or type a chapter.');

  if (draft.questionType === 'subjective') {
    const model = String(draft.modelAnswer ?? '').trim();
    const marksRaw = String(draft.subjectiveMarks ?? '').trim();
    const marks = marksRaw === '' ? 5 : Number(marksRaw);
    if (model.length < 10) {
      errors.push('Write the model answer — it is what the suggested mark is based on.');
    }
    if (!Number.isFinite(marks) || marks <= 0) {
      errors.push('Marks for a written question must be greater than 0.');
    }
    if (errors.length) return { ok: false, errors };
    return {
      ok: true,
      errors,
      clean: {
        questionText,
        options: [],
        correctOptionIndex: 0,
        correctOptionIndices: [],
        modelAnswer: model,
        subjectiveMarks: marks,
        explanation,
        chapter,
        topic,
      },
    };
  }

  if (draft.questionType === 'numerical') {
    const raw = String(draft.numericalAnswer ?? '').trim();
    const answer = Number(raw);
    if (!raw || !Number.isFinite(answer)) errors.push('Enter the correct numerical answer.');
    const tolRaw = String(draft.numericalTolerance ?? '').trim();
    const tolerance = tolRaw === '' ? 0 : Number(tolRaw);
    if (!Number.isFinite(tolerance) || tolerance < 0) {
      errors.push('Tolerance must be 0 or a positive number.');
    }
    if (errors.length) return { ok: false, errors };
    return {
      ok: true,
      errors,
      clean: {
        questionText,
        options: [],
        correctOptionIndex: 0,
        correctOptionIndices: [],
        numericalAnswer: Number(raw),
        numericalTolerance: tolerance,
        explanation,
        chapter,
        topic,
      },
    };
  }

  // Option-based types. Assertion–Reason owns its four fixed choices.
  const source = draft.questionType === 'assertion_reason' ? ASSERTION_OPTIONS : draft.options;
  const options = source.map((option) => String(option ?? '').trim());

  if (draft.questionType === 'assertion_reason' && options.length !== 4) {
    errors.push('Assertion–Reason needs exactly the four standard choices.');
  }
  const filled = options.filter(Boolean);
  if (filled.length < 2) errors.push('Fill at least two options.');
  if (filled.length !== options.length) errors.push('Options cannot have gaps — fill or remove them.');
  const seen = new Set<string>();
  for (const option of filled) {
    const key = normaliseKey(option);
    if (seen.has(key)) {
      errors.push('Two options are identical.');
      break;
    }
    seen.add(key);
  }

  let correctOptionIndex = draft.correctOptionIndex;
  let correctOptionIndices: number[] = [];
  if (draft.questionType === 'multi_correct') {
    correctOptionIndices = sortedUnique(draft.correctOptionIndices);
    if (!correctOptionIndices.length) errors.push('Tick at least one correct option.');
    if (correctOptionIndices.some((i) => !options[i] || !options[i].trim())) {
      errors.push('A ticked correct option is empty.');
    }
    correctOptionIndex = correctOptionIndices[0] ?? -1;
  } else {
    correctOptionIndex = Number.isInteger(draft.correctOptionIndex) ? draft.correctOptionIndex : -1;
    if (correctOptionIndex < 0 || correctOptionIndex >= options.length || !options[correctOptionIndex]) {
      errors.push('Choose the correct option.');
    }
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    errors,
    clean: {
      questionText,
      options,
      correctOptionIndex,
      correctOptionIndices,
      explanation,
      chapter,
      topic,
    },
  };
}

/** Turn a validated draft into the app's `Question` shape. */
export function buildQuestion(
  draft: QuestionDraft,
  meta: { id: string; authorId: string; authorName?: string; examType: Question['examType']; year?: number },
): Question | null {
  const validation = validateQuestionDraft(draft);
  if (!validation.ok || !validation.clean) return null;
  const clean = validation.clean;

  return {
    id: meta.id,
    subject: draft.subject,
    chapter: clean.chapter,
    topic: clean.topic || clean.chapter,
    examType: meta.examType,
    year: meta.year ?? new Date().getFullYear(),
    questionText: clean.questionText,
    questionType: draft.questionType,
    options: clean.options,
    correctOptionIndex: clean.correctOptionIndex,
    ...(draft.questionType === 'multi_correct' ? { correctOptionIndices: clean.correctOptionIndices } : {}),
    ...(draft.questionType === 'numerical'
      ? { numericalAnswer: clean.numericalAnswer, numericalTolerance: clean.numericalTolerance }
      : {}),
    ...(draft.questionType === 'subjective'
      ? { modelAnswer: clean.modelAnswer, subjectiveMarks: clean.subjectiveMarks }
      : {}),
    explanation: clean.explanation,
    difficulty: draft.difficulty,
    tags: [normaliseKey(draft.subject), normaliseKey(clean.chapter)].filter(Boolean),
    authorId: meta.authorId,
    teacherId: meta.authorId,
    ...(meta.authorName ? { authorName: meta.authorName } : {}),
    ...(draft.standardClass ? { standardClass: draft.standardClass } : {}),
    // Dedupe at rest: the same normalised stem + options has one hash, so the
    // database (and the importer) can find a literal duplicate without
    // re-reading every row through a similarity pass.
    contentHash: questionFingerprint({
      questionText: clean.questionText,
      options: clean.options,
      questionType: draft.questionType,
    }),
    source: 'authored' as const,
  } as Question;
}

/* ------------------------------------------------------------------------- */
/* Duplicates                                                                 */
/* ------------------------------------------------------------------------- */

/**
 * A stable 32-bit fingerprint of a question's meaning.
 *
 * Stem + the option set, normalised hard (`"Ray Optics"` == `"ray-optics"`), so
 * the same NCERT question typed by three teachers produces one fingerprint.
 * Not cryptographic — it only has to be stable across browsers and sessions, and
 * it is stored next to the question, never used as a security boundary.
 */
export function questionFingerprint(
  question: Pick<Question, 'questionText' | 'options' | 'questionType'>,
): string {
  const stem = normaliseKey(
    String(question.questionText || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\$[^$]*\$/g, ' ')
      .replace(/\\[a-zA-Z]+/g, ' '),
  );
  const options = (question.options || [])
    .map(normaliseKey)
    .filter(Boolean)
    .sort()
    .join('|');
  const payload = `${question.questionType}|${stem}|${options}`;
  let hash = 5381;
  for (let i = 0; i < payload.length; i += 1) {
    hash = ((hash << 5) + hash + payload.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

const tokens = (value: string): Set<string> =>
  new Set(normaliseKey(value).split(' ').filter((token) => token.length > 2));

/** Jaccard similarity of the two stems, 0…1. Used only to WARN, never to block. */
export function stemSimilarity(a: string, b: string): number {
  const left = tokens(a);
  const right = tokens(b);
  if (!left.size || !right.size) return 0;
  let shared = 0;
  for (const token of left) if (right.has(token)) shared += 1;
  return shared / (left.size + right.size - shared);
}

export interface DuplicateHit {
  question: Question;
  exact: boolean;
  similarity: number;
}

/**
 * The closest existing question to a new one, if it is worth mentioning.
 *
 * Exact fingerprint → "this already exists". ≥ 0.82 stem similarity → "looks
 * very similar". The threshold is deliberately high: a false warning trains
 * teachers to click through it, which is worse than no warning.
 */
export function findDuplicate(
  candidate: Pick<Question, 'questionText' | 'options' | 'questionType'>,
  existing: Question[],
  threshold = 0.82,
): DuplicateHit | null {
  const fingerprint = questionFingerprint(candidate);
  let best: DuplicateHit | null = null;
  for (const question of existing) {
    if (!question || !question.questionText) continue;
    if (questionFingerprint(question) === fingerprint) {
      return { question, exact: true, similarity: 1 };
    }
    const similarity = stemSimilarity(candidate.questionText, question.questionText);
    if (similarity >= threshold && (!best || similarity > best.similarity)) {
      best = { question, exact: false, similarity };
    }
  }
  return best;
}

/** Classes the picker can offer, restricted to the ones the desk knows. */
export const QUESTION_CLASSES = KNOWN_CLASSES;
