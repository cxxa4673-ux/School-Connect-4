/**
 * DEMO STUDY DATA — sirf un logon ka, jinka role khola jaata hai.
 *
 * WHY THIS FILE CHANGED SHAPE (v2.1.9)
 * ------------------------------------
 * v2.1.8 filled every learner collection, but it filled them for ~20 people at
 * a thin depth each: every class had two or three syllabus records, twenty
 * classmates had one attempt each, and the twelve library uploads per class
 * existed only so a screen was not empty. The demo was wide and shallow.
 *
 * The demo only ever VIEWS four accounts:
 *
 *   • Student A  — the Student lens persona (11-A, PCM, JEE Main)
 *   • Student B  — the parent's second child (8-A). Only the parent lens shows
 *                  this child, so only the parent-visible half exists.
 *   • Teacher T  — the Teacher lens persona (Physics, 11-A class teacher)
 *   • Parent P   — the Parent lens persona
 *
 * So this module builds DEPTH for A and B, and nothing at all for the other
 * 193 students — they stay as roster rows (name, roll, marks, attendance) that
 * the campus console and the teacher's gradebook need, and gain no study
 * history. A learner screen must never be able to open somebody who has no lens.
 *
 * THE COMPLETENESS RULE
 * ---------------------
 * "Har tab 100%" does not mean "every number is 100%". It means a tab is never
 * half-filled: a scorecard carries EVERY subject the paper has, with real marks
 * in each (78/100 Physics, 64/100 Chemistry …), never one subject and a blank
 * row. The same rule runs through syllabus (every chapter has its topics
 * ticked or unticked, never missing), goals (30 days × 2), cards, sessions.
 *
 * Everything is a pure function of the ids passed in. No fetch, no `new Date()`.
 */

import type {
  BookmarkItem,
  DailyGoal,
  Flashcard,
  ForumThread,
  FriendEntry,
  Question,
  ResourceItem,
  StudyGroup,
  StudySession,
  StudentSyllabusProgress,
  SubjectName,
  SyllabusChapter,
  SyllabusTopic,
  Test,
  TestAttempt,
} from '../types';

/** One learner the demo actually shows. */
export interface StudyHero {
  id: string;
  name: string;
  schoolConnectId: string;
  standardClass: string;
  targetExam: string;
  batchId: string;
  batchName: string;
  avatar?: string;
  /** The subjects on this learner's timetable. */
  subjects: string[];
}

/** Minimal shape this module needs from the school builder. */
export interface StudySeedInput {
  prefix: string;
  /** `demo_<hex>` — every id starts here. */
  institutionCode: string;
  institutionName: string;
  /** `YYYY-MM-DD` values, newest first, school days only. */
  days: string[];
  /** The hero student (the Student lens persona). */
  student: StudyHero;
  /** The parent's SECOND child. Parent-lens depth only. */
  sibling: StudyHero;
  /** The hero teacher (Physics, class teacher of the student's section). */
  teacher: { id: string; name: string; schoolConnectId: string };
  /** The hero parent. */
  parent: { id: string; name: string; schoolConnectId: string };
  /** Everyone else in the student's section — names only, no study history. */
  classmates: Array<{ id: string; name: string; schoolConnectId: string; avatar?: string }>;
  /** The staff roster, for store/library authorship. */
  faculty: Array<{ id: string; name: string; schoolConnectId: string; subjects: string[] }>;
  /** The subject teachers of the hero student's section (chat + doubts). */
  subjectTeachers: Array<{ subject: SubjectName; id: string; name: string; schoolConnectId: string }>;
  /**
   * The sections whose curriculum is actually published. Everything else stays
   * unpublished: a class nobody can open does not need 250 syllabus rows.
   */
  focusSections: Array<{ key: string; standardClass: string; subjects: string[] }>;
  /** Deterministic 0…1. */
  random: () => number;
  /** The papers already generated for the campus (snake_case rows). */
  papers: Array<Record<string, unknown>>;
  /** `id(<suffix>)` — the same id helper the school builder uses. */
  id: (suffix: string) => string;
}

export interface DemoStudyData {
  questions: Question[];
  tests: Test[];
  testAttempts: TestAttempt[];
  syllabus: SyllabusChapter[];
  studentSyllabusRecords: StudentSyllabusProgress[];
  bookmarks: BookmarkItem[];
  dailyGoals: DailyGoal[];
  flashcards: Flashcard[];
  studySessions: StudySession[];
  friends: FriendEntry[];
  studyGroups: StudyGroup[];
  forumThreads: ForumThread[];
  marketplaceItems: ResourceItem[];
}

/* -------------------------------------------------------------------------- */
/* Catalogue                                                                   */
/* -------------------------------------------------------------------------- */

const CHAPTERS: Record<'middle' | 'secondary' | 'senior', Record<string, string[]>> = {
  middle: {
    Mathematics: ['Knowing Our Numbers', 'Whole Numbers', 'Playing with Numbers', 'Basic Geometrical Ideas', 'Fractions', 'Decimals', 'Algebra', 'Ratio and Proportion'],
    Science: ['Food: Where Does It Come From?', 'Components of Food', 'Fibre to Fabric', 'Sorting Materials into Groups', 'Separation of Substances', 'Changes Around Us', 'Getting to Know Plants', 'Light, Shadows and Reflections'],
    English: ['A Tale of Two Birds', 'The Friendly Mongoose', 'Taro’s Reward', 'Nouns and Pronouns', 'Tenses', 'Letter Writing', 'Comprehension Passages'],
    'Social Science': ['Resources and Development', 'The Indian Constitution', 'Our Past — Traders and Kings', 'Understanding Secularism', 'Maps and Globes'],
    'Computer Science': ['Introduction to Computers', 'Programming with Python — Basics', 'Loops and Conditions', 'Internet and Email', 'Digital Safety'],
  },
  secondary: {
    Mathematics: ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Triangles', 'Statistics', 'Surface Areas and Volumes', 'Probability'],
    Science: ['Matter in Our Surroundings', 'Atoms and Molecules', 'The Fundamental Unit of Life', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Sound', 'Light — Reflection and Refraction'],
    English: ['The Fun They Had', 'The Sound of Music', 'Grammar — Determiners', 'Writing — Descriptive Paragraph', 'Reading Comprehension', 'Poetry — The Road Not Taken'],
  },
  senior: {
    Physics: ['Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity', 'Moving Charges and Magnetism', 'Ray Optics and Optical Instruments', 'Wave Optics', 'Dual Nature of Radiation and Matter', 'Atoms and Nuclei', 'Semiconductor Electronics'],
    Chemistry: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'The d- and f-Block Elements', 'Coordination Compounds', 'Haloalkanes and Haloarenes', 'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules'],
    Mathematics: ['Relations and Functions', 'Inverse Trigonometric Functions', 'Matrices', 'Determinants', 'Continuity and Differentiability', 'Application of Derivatives', 'Integrals', 'Differential Equations', 'Vector Algebra', 'Three Dimensional Geometry', 'Probability'],
    Biology: ['Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution', 'Human Health and Disease', 'Ecosystem', 'Biotechnology and its Applications'],
    'Computer Science': ['Python Revision', 'Functions', 'File Handling', 'Data Structures — Stack and Queue', 'Database and SQL', 'Computer Networks'],
    English: ['The Last Lesson', 'Lost Spring', 'Deep Water', 'The Rattrap', 'Writing — Notice and Letter', 'Reading — Comprehension'],
  },
};

const TOPIC_NAMES = [
  'Concept + derivation', 'NCERT exercise', 'Numericals practice', 'Diagram / graph', 'Previous-year questions',
  'Mistake notebook review',
];

/**
 * Subjects that carry marks on a report card.
 *
 * `SubjectName` only lists the science stream, but a Class-11 PCM report card has
 * an English paper too — CBSE marks it out of 100 like the rest. The row is a
 * plain record with a `SubjectName`-shaped value, so English is carried the same
 * way and every consumer (`Object.entries`) renders it without a change.
 */
const REPORT_SUBJECTS: string[] = ['Physics', 'Chemistry', 'Mathematics', 'English', 'Computer Science'];

const stageOf = (standardClass: string): 'middle' | 'secondary' | 'senior' =>
  ['Class 6', 'Class 7', 'Class 8'].includes(standardClass)
    ? 'middle'
    : ['Class 9', 'Class 10'].includes(standardClass)
    ? 'secondary'
    : 'senior';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

const isoAt = (day: string, hour: number, minute = 0): string =>
  new Date(Date.parse(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`)).toISOString();

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const isoShift = (day: string, offset: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) - offset * 86_400_000).toISOString().slice(0, 10);

/** `count` calendar days ending at `today`, newest first (goals are daily). */
const calendarDays = (today: string, count: number): string[] => {
  const out: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const day = isoShift(today, index);
    if (Number.isFinite(Date.parse(`${day}T00:00:00Z`))) out.push(day);
  }
  return out;
};

/* -------------------------------------------------------------------------- */
/* The generator                                                               */
/* -------------------------------------------------------------------------- */

export function buildDemoStudyData(input: StudySeedInput): DemoStudyData {
  const { id, random, days, student, sibling, teacher, parent, classmates, faculty, papers } = input;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length) % list.length];
  const today = days[0] || new Date().toISOString().slice(0, 10);
  const calendar = calendarDays(today, 30);

  /* ── Curriculum: only the classes a persona can actually open ─────────── */
  const publishedClasses = new Map<string, string[]>();
  for (const section of input.focusSections) {
    const subjects = publishedClasses.get(section.standardClass) || [];
    for (const subject of section.subjects) if (!subjects.includes(subject)) subjects.push(subject);
    publishedClasses.set(section.standardClass, subjects);
  }
  // The sibling's class must always be published: the parent opens it.
  if (!publishedClasses.has(sibling.standardClass)) {
    publishedClasses.set(sibling.standardClass, sibling.subjects);
  }
  // …and the hero student's, even if no section row was passed.
  if (!publishedClasses.has(student.standardClass)) {
    publishedClasses.set(student.standardClass, student.subjects);
  }

  const syllabus: SyllabusChapter[] = [];
  for (const [className, classSubjects] of publishedClasses) {
    const stage = stageOf(className);
    for (const subject of classSubjects) {
      const names = CHAPTERS[stage][subject] || [];
      if (!names.length) continue;
      names.forEach((name, index) => {
        // Four to six micro-topics, not a fixed five: a chapter with more
        // sub-topics moves its subject percentage by a different amount, which
        // is what makes the progress cards differ from each other.
        const topics: SyllabusTopic[] = TOPIC_NAMES.slice(0, 4 + (index % 3)).map((label, topicIndex) => ({
          id: id(`tp_${className.replace(/\s+/g, '').toLowerCase()}_${subject.slice(0, 3).toLowerCase()}_${index + 1}_${topicIndex + 1}`),
          name: `${name} — ${label}`,
          completed: false,
          difficulty: (topicIndex === 2 ? 'Hard' : topicIndex === 1 ? 'Medium' : 'Easy') as SyllabusTopic['difficulty'],
          weightageLevel: (topicIndex === 2 ? 'High' : 'Medium') as SyllabusTopic['weightageLevel'],
          syllabusStatus: 'in' as const,
        }));
        syllabus.push({
          id: id(`ch_${className.replace(/\s+/g, '').toLowerCase()}_${subject.slice(0, 3).toLowerCase()}_${index + 1}`),
          subject: subject as SubjectName,
          name,
          standardClass: className,
          weightagePercent: 4 + ((index * 3) % 9),
          topics,
          status: 'Not Started',
          isHighYield: index < 3,
          formulaSheetAvailable: ['Physics', 'Chemistry', 'Mathematics'].includes(subject),
          expectedQuestions: 2 + (index % 4),
          targetExam: 'CBSE',
          exams: ['CBSE', 'JEE Main'],
          institutionId: input.institutionCode,
        });
      });
    }
  }

  /**
   * A learner's ticks live on THEIR record, never on the shared catalogue.
   *
   * `completionSeed` gives each subject a different depth, so the report card
   * shows a real spread (Physics ahead, Mathematics catching up) instead of one
   * uniform percentage — the point of a progress screen.
   */
  const buildOwnChapters = (hero: StudyHero, completionSeed: number): SyllabusChapter[] =>
    syllabus
      .filter((chapter) => chapter.standardClass === hero.standardClass && hero.subjects.includes(String(chapter.subject)))
      .map((chapter, index) => {
        /**
         * Per-subject targets, so the five progress cards read as a real profile
         * instead of five copies of the same number:
         *   Physics 64 · Chemistry 57 · Mathematics 52 · English 71 · CS 75.
         * A ±1-topic jitter per chapter stops the bars from being a straight line.
         */
        const targetPercent: Record<string, number> = {
          Physics: 64, Chemistry: 57, Mathematics: 52, English: 71, 'Computer Science': 75,
          Science: 61, 'Social Science': 66,
        };
        const subject = String(chapter.subject);
        const total = chapter.topics.length;
        const jitter = ((index + completionSeed) % 3) - 1;
        // Never 0 (an untouched chapter is a blank row) and never the whole list
        // (a finished chapter hides the "keep going" state the screen exists for).
        const completedCount = clamp(
          Math.round(((targetPercent[subject] ?? 55) / 100) * total) + jitter,
          1,
          Math.max(1, total - 1),
        );
        const status: SyllabusChapter['status'] =
          completedCount === chapter.topics.length
            ? 'Completed'
            : completedCount === 0
            ? 'Not Started'
            : (index + completionSeed) % 7 === 0
            ? 'Needs Revision'
            : 'In Progress';
        const topics = chapter.topics.map((topic, topicIndex) => ({
          ...topic,
          completed: topicIndex < completedCount,
          lastRevisedDate: topicIndex < completedCount ? days[Math.min(days.length - 1, index + topicIndex)] : undefined,
        }));
        return { ...chapter, topics, status };
      });

  const progressOf = (chapters: SyllabusChapter[]): StudentSyllabusProgress['subjectProgress'] => {
    const out: StudentSyllabusProgress['subjectProgress'] = {};
    for (const chapter of chapters) {
      const bucket =
        out[chapter.subject] || { totalTopics: 0, completedTopics: 0, percentage: 0, needsRevisionCount: 0, lastActiveDate: today };
      bucket.totalTopics += chapter.topics.length;
      bucket.completedTopics += chapter.topics.filter((topic) => topic.completed).length;
      if (chapter.status === 'Needs Revision') bucket.needsRevisionCount += 1;
      bucket.percentage = Math.round((bucket.completedTopics / Math.max(1, bucket.totalTopics)) * 100);
      bucket.lastActiveDate = days[Math.min(days.length - 1, 2)] || today;
      out[chapter.subject] = bucket;
    }
    return out;
  };

  const studentChapters = buildOwnChapters(student, 1);
  const siblingChapters = buildOwnChapters(sibling, 2);

  const recordFor = (hero: StudyHero, chapters: SyllabusChapter[]): StudentSyllabusProgress => ({
    studentId: hero.id,
    institutionId: input.institutionCode,
    studentName: hero.name,
    schoolConnectId: hero.schoolConnectId,
    avatar: hero.avatar || '',
    targetExam: (hero.targetExam as StudentSyllabusProgress['targetExam']) || 'Boards',
    standardClass: hero.standardClass,
    enrolledBatch: hero.batchId,
    enrolledBatchName: hero.batchName,
    subjectProgress: progressOf(chapters),
    chapters,
  });

  /** TWO records: the hero student and the parent's second child. Nobody else. */
  const studentSyllabusRecords: StudentSyllabusProgress[] = [
    recordFor(student, studentChapters),
    recordFor(sibling, siblingChapters),
  ];

  /* ── Question bank: 180 PYQs over the hero's chapters ──────────────────── */
  const pyqSubjects: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics'];
  const questions: Question[] = [];
  pyqSubjects.forEach((subject) => {
    const chapters = (CHAPTERS.senior[subject] || []).filter((name) =>
      studentChapters.some((chapter) => chapter.subject === subject && chapter.name === name),
    );
    const pool = chapters.length ? chapters : CHAPTERS.senior[subject] || [];
    for (let index = 0; index < 60; index += 1) {
      const chapter = pool[index % pool.length];
      const year = 2019 + (index % 8);
      questions.push({
        id: id(`q_${subject.slice(0, 3).toLowerCase()}_${index + 1}`),
        subject,
        chapter,
        topic: `${chapter} — concept ${1 + (index % 5)}`,
        examType: 'JEE Main',
        year,
        shiftOrSet: `${year} Shift ${1 + (index % 2)}`,
        questionText: `${subject} · ${chapter} (JEE Main ${year}): choose the statement that is correct for the situation described.`,
        questionType: 'single_correct',
        options: ['Statement A is correct', 'Statement B is correct', 'Both A and B are correct', 'Neither is correct'],
        correctOptionIndex: index % 4,
        explanation: `Work through ${chapter} step by step: write the given data, pick the law, then substitute. Option ${String.fromCharCode(65 + (index % 4))} matches the derived result.`,
        formulaUsed: ['E = mc²', 'V = IR', '∫u dv = uv − ∫v du'][index % 3],
        keyConcept: chapter,
        difficulty: (index % 3 === 0 ? 'Hard' : index % 3 === 1 ? 'Medium' : 'Easy') as Question['difficulty'],
        tags: [chapter, subject, `JEE Main ${year}`],
        source: 'pyq',
        syllabusStatus: 'in',
        standardClass: student.standardClass,
        classLevel: student.standardClass,
        unit: subject === 'Mathematics' ? 'ALGEBRA & CALCULUS' : subject === 'Chemistry' ? 'PHYSICAL CHEMISTRY' : 'ELECTRICITY & OPTICS',
      });
    }
  });

  /* ── Papers: classroom + series + PYQ, scoped to the hero's class ─────── */

  /**
   * TEN REAL QUESTIONS PER PAPER.
   *
   * The papers used to ship `questions: []` while still advertising
   * `questionCount: 10` and `status: 'published'`. In demo mode
   * `hydrateTestPaper()` returns early (there is no server to ask), so pressing
   * "Start CBT Test" opened the engine on a paper with no questions — the
   * screen told the visitor to run migration 013. A demo whose one job is to
   * show the CBT engine cannot have a paper that cannot start.
   *
   * The bank is the same generated PYQ set the learner screens already use, so
   * the questions, options and answer key are the ones the rest of the demo
   * shows. `subject: 'All'` (a full mock) draws from the whole bank.
   */
  const paperQuestions = (subject: string, seed: number): Question[] => {
    const pool = subject === 'All' ? questions : questions.filter((q) => q.subject === subject);
    const source = pool.length ? pool : questions;
    if (!source.length) return [];
    const count = Math.min(10, source.length);
    return Array.from({ length: count }, (_, index) => source[(seed * 7 + index) % source.length]);
  };

  const tests: Test[] = papers.map((paper, index) => {
    const questionsForPaper = paperQuestions(String(paper.subject || 'All'), index);
    return {
      id: String(paper.id),
      title: String(paper.title),
      durationMinutes: Number(paper.duration_minutes) || 60,
      totalMarks: Number(paper.total_marks) || 40,
      targetExam: (paper.target_exam as Test['targetExam']) || 'CBSE',
      testType: (paper.test_type as Test['testType']) || 'Institution Assessment',
      subject: (paper.subject as Test['subject']) || 'All',
      instructions: (paper.instructions as string[]) || [],
      questions: questionsForPaper,
      authorName: String(paper.author_name || teacher.name),
      authorId: teacher.schoolConnectId,
      institutionId: input.institutionCode,
      standardClass: String(paper.standard_class || student.standardClass),
      classLevel: String(paper.class_level || student.standardClass),
      batchIds: (paper.batch_ids as string[]) || [],
      status: (paper.status as Test['status']) || 'published',
      scheduledAt: paper.scheduled_at ? String(paper.scheduled_at) : undefined,
      closesAt: paper.closes_at ? String(paper.closes_at) : undefined,
      isPublic: false,
      questionCount: questionsForPaper.length,
      createdAt: String(paper.created_at || isoAt(today, 6)),
      difficulty: 'Moderate',
      attemptsCount: 0,
      avgScore: 0,
    } as unknown as Test;
  });

  const extraPapers: Array<{ title: string; subject: string; marks: number; minutes: number; type: Test['testType']; exam: Test['targetExam'] }> = [
    { title: 'JEE Main 2027 All India Open CBT Mock — 01', subject: 'All', marks: 300, minutes: 180, type: 'Full Mock', exam: 'JEE Main' },
    { title: 'JEE Main 2027 All India Open CBT Mock — 02', subject: 'All', marks: 300, minutes: 180, type: 'Full Mock', exam: 'JEE Main' },
    { title: 'JEE Main PYQ Paper — 2025 Shift 1', subject: 'All', marks: 300, minutes: 180, type: 'PYQ Paper', exam: 'JEE Main' },
    { title: 'JEE Main PYQ Paper — 2024 Shift 2', subject: 'All', marks: 300, minutes: 180, type: 'PYQ Paper', exam: 'JEE Main' },
    { title: 'Physics — Ray Optics Chapter Test', subject: 'Physics', marks: 30, minutes: 45, type: 'Chapter Test', exam: 'Boards' },
    { title: 'Chemistry — Electrochemistry Chapter Test', subject: 'Chemistry', marks: 30, minutes: 45, type: 'Chapter Test', exam: 'Boards' },
    { title: 'Mathematics — Integrals Chapter Test', subject: 'Mathematics', marks: 30, minutes: 45, type: 'Chapter Test', exam: 'Boards' },
    { title: 'Part Test 2 — Mechanics + Optics', subject: 'Physics', marks: 80, minutes: 90, type: 'Part Test', exam: 'JEE Main' },
  ];
  extraPapers.forEach((spec, index) => {
    const questionsForPaper = paperQuestions(spec.subject, 20 + index);
    tests.push({
      id: id(`series_test_${index + 1}`),
      title: spec.title,
      durationMinutes: spec.minutes,
      totalMarks: spec.marks,
      targetExam: spec.exam,
      testType: spec.type,
      seriesTitle: spec.type === 'Full Mock' ? 'All India Open CBT Series' : spec.type === 'PYQ Paper' ? 'Previous Year Papers' : 'School Series',
      subject: spec.subject as Test['subject'],
      instructions: ['All questions are compulsory.', 'Calculators are not allowed.', 'Write answers in the answer sheet provided.'],
      questions: questionsForPaper,
      authorName: teacher.name,
      authorId: teacher.schoolConnectId,
      institutionId: input.institutionCode,
      standardClass: student.standardClass,
      classLevel: student.standardClass,
      batchIds: [student.batchId],
      status: 'published',
      isPublic: true,
      questionCount: questionsForPaper.length,
      createdAt: isoAt(days[Math.min(days.length - 1, 14 + index)], 6),
      difficulty: 'Moderate',
      attemptsCount: 0,
      avgScore: 0,
    } as unknown as Test);
  });

  /* ── Attempts ─────────────────────────────────────────────────────────── */
  const paperFor = (index: number): Test =>
    tests[index % Math.max(1, tests.length)] || tests[0];

  /**
   * A school paper's marks, one row per report-card subject.
   *
   * The rule this encodes: a result is never half a report card. Every attempt
   * below carries all four subjects, each with its own marks — and no subject is
   * ever at 100%, because a perfect demo score makes every trend, weakness
   * panel and "needs support" list impossible to show.
   */
  const subjectScoresFor = (seed: number, maxPerSubject = 25) => {
    const scores: Record<string, { attempted: number; correct: number; score: number; total: number }> = {};
    REPORT_SUBJECTS.forEach((subject, subjectIndex) => {
      const accuracy = clamp(46 + ((seed * 7 + subjectIndex * 13) % 38), 32, 96);
      const attempted = 10;
      const correct = clamp(Math.round((accuracy / 100) * attempted), 2, attempted);
      scores[subject] = {
        attempted,
        correct,
        score: Math.round((correct / attempted) * maxPerSubject),
        total: maxPerSubject,
      };
    });
    return scores as TestAttempt['subjectScores'];
  };

  const responsesFor = (seed: number, correct: number) => {
    const sample = questions.slice((seed * 5) % 60, ((seed * 5) % 60) + 12);
    // `correct` is the count across ALL four subjects (up to 40), but the
    // sample above is twelve questions — comparing the two marked every single
    // response correct, so the student's own mock history held no wrong answer
    // anywhere. That silently emptied the whole weakness story: Revise said
    // "0 wrong in mocks / No weak topics detected yet", the class heatmap had
    // nothing to show, and the AI pack had no evidence. Scale the real
    // accuracy onto the sample and keep at least two wrong, in the same spirit
    // as the "no subject is ever at 100%" rule above.
    const sampleCorrect = clamp(Math.round((correct / 40) * 12), 3, 10);
    return Object.fromEntries(
      sample.map((question, index) => [
        question.id,
        {
          selectedOption: index < sampleCorrect ? question.correctOptionIndex : (question.correctOptionIndex + 1) % 4,
          isMarkedForReview: false,
          status: 'answered',
          timeSpentSeconds: 40 + index * 11,
          isCorrect: index < sampleCorrect,
          subject: question.subject,
          chapter: question.chapter,
          topic: question.topic,
          snippet: String(question.questionText || '').slice(0, 120),
        },
      ]),
    );
  };

  const testAttempts: TestAttempt[] = [];
  const attemptTitles = [
    'Unit Test 1 — Full Syllabus',
    'Unit Test 2 — Full Syllabus',
    'Half-Yearly Examination',
    'Unit Test 3 — Full Syllabus',
    'Pre-Board 1 — Full Syllabus',
    'Term 1 Examination',
    'JEE Main Mock 01 — PCM + Internal',
    'JEE Main Mock 02 — PCM + Internal',
    'Unit Test 4 — Full Syllabus',
    'Term 2 Examination',
    'JEE Main Mock 03 — PCM + Internal',
    'Pre-Board 2 — Full Syllabus',
    'JEE Main Mock 04 — PCM + Internal',
    'Board Pattern Full Test 1',
    'Board Pattern Full Test 2',
    'JEE Main Mock 05 — PCM + Internal',
    'Revision Test — Full Syllabus',
    'JEE Main Mock 06 — PCM + Internal',
    'Half-Yearly Retest',
    'JEE Main Mock 07 — PCM + Internal',
    'Part Test 1 — Full Syllabus',
    'Part Test 2 — Full Syllabus',
    'Pre-Board 3 — Full Syllabus',
    'JEE Main Mock 08 — PCM + Internal',
  ];
  attemptTitles.forEach((title, index) => {
    const paper = paperFor(index);
    const seed = index + 3;
    const subjectScores = subjectScoresFor(seed);
    const rows = Object.values(subjectScores) as Array<{ attempted: number; correct: number; score: number; total: number }>;
    const attempted = rows.reduce((sum, row) => sum + row.attempted, 0);
    const correct = rows.reduce((sum, row) => sum + row.correct, 0);
    const score = rows.reduce((sum, row) => sum + row.score, 0);
    const maxScore = rows.reduce((sum, row) => sum + row.total, 0);
    const day = days[index % days.length] || today;
    testAttempts.push({
      id: id(`try_stu_${index + 1}`),
      testId: paper?.id || id(`try_paper_${index + 1}`),
      testTitle: title,
      userId: student.id,
      userName: student.name,
      userSchoolConnectId: student.schoolConnectId,
      institutionId: input.institutionCode,
      targetExam: (student.targetExam as TestAttempt['targetExam']) || 'JEE Main',
      startedAt: isoAt(day, 9 + (index % 4)),
      completedAt: isoAt(day, 11 + (index % 4)),
      totalQuestions: attempted,
      attemptedQuestions: attempted,
      correctAnswers: correct,
      incorrectAnswers: attempted - correct,
      unattempted: 0,
      score,
      maxScore,
      accuracy: Math.round((correct / Math.max(1, attempted)) * 100),
      percentile: clamp(52 + index * 2 + Math.round(random() * 6), 40, 99),
      timeSpentSeconds: (paper?.durationMinutes || 120) * 60 - 300,
      subjectScores,
      questionResponses: responsesFor(seed, correct),
    } as unknown as TestAttempt);
  });

  /** The sibling's own scorecards — the parent lens switches between the two. */
  const siblingSubjects: string[] = ['Science', 'Mathematics', 'English', 'Computer Science', 'Social Science'];
  for (let index = 0; index < 8; index += 1) {
    const day = days[(index * 2) % days.length] || today;
    const scores = {} as TestAttempt['subjectScores'];
    siblingSubjects.forEach((subject, subjectIndex) => {
      const accuracy = clamp(52 + ((index * 9 + subjectIndex * 11) % 36), 35, 94);
      const attempted = 10;
      const correct = clamp(Math.round((accuracy / 100) * attempted), 3, attempted);
      (scores as Record<string, { attempted: number; correct: number; score: number; total: number }>)[subject] = {
        attempted,
        correct,
        score: Math.round((correct / attempted) * 25),
        total: 25,
      };
    });
    const rows = Object.values(scores) as Array<{ attempted: number; correct: number; score: number; total: number }>;
    const attempted = rows.reduce((sum, row) => sum + row.attempted, 0);
    const correct = rows.reduce((sum, row) => sum + row.correct, 0);
    testAttempts.push({
      id: id(`try_sib_${index + 1}`),
      testId: paperFor(index).id,
      testTitle: `Class 8 — Unit Test ${index + 1}`,
      userId: sibling.id,
      userName: sibling.name,
      userSchoolConnectId: sibling.schoolConnectId,
      institutionId: input.institutionCode,
      targetExam: 'Boards',
      startedAt: isoAt(day, 10),
      completedAt: isoAt(day, 12),
      totalQuestions: attempted,
      attemptedQuestions: attempted,
      correctAnswers: correct,
      incorrectAnswers: attempted - correct,
      unattempted: 0,
      score: rows.reduce((sum, row) => sum + row.score, 0),
      maxScore: rows.reduce((sum, row) => sum + row.total, 0),
      accuracy: Math.round((correct / Math.max(1, attempted)) * 100),
      percentile: null,
      timeSpentSeconds: 90 * 60,
      subjectScores: scores,
      questionResponses: {},
    } as unknown as TestAttempt);
  }

  /**
   * The hero's CLASSMATES: two scorecards each, marks only.
   *
   * The teacher's gradebook, performance tab and class averages are computed
   * from attempts, so a class of one student is not a class. These rows carry no
   * syllabus record and no study sessions — those belong to a learner who has a
   * lens, and none of these classmates does.
   */
  classmates.slice(0, 14).forEach((mate, index) => {
    for (let slot = 0; slot < 2; slot += 1) {
      const seed = index * 3 + slot + 11;
      const subjectScores = subjectScoresFor(seed);
      const rows = Object.values(subjectScores) as Array<{ attempted: number; correct: number; score: number; total: number }>;
      const attempted = rows.reduce((sum, row) => sum + row.attempted, 0);
      const correct = rows.reduce((sum, row) => sum + row.correct, 0);
      const day = days[Math.min(days.length - 1, index + slot)] || today;
      testAttempts.push({
        id: id(`try_mate_${index + 1}_${slot + 1}`),
        testId: paperFor(index).id,
        testTitle: slot === 0 ? 'Unit Test 2 — Full Syllabus' : 'Half-Yearly Examination',
        userId: mate.id,
        userName: mate.name,
        userSchoolConnectId: mate.schoolConnectId,
        institutionId: input.institutionCode,
        targetExam: 'Boards',
        startedAt: isoAt(day, 10),
        completedAt: isoAt(day, 12),
        totalQuestions: attempted,
        attemptedQuestions: attempted,
        correctAnswers: correct,
        incorrectAnswers: attempted - correct,
        unattempted: 0,
        score: rows.reduce((sum, row) => sum + row.score, 0),
        maxScore: rows.reduce((sum, row) => sum + row.total, 0),
        accuracy: Math.round((correct / Math.max(1, attempted)) * 100),
        percentile: null,
        timeSpentSeconds: 110 * 60,
        subjectScores,
        questionResponses: {},
      } as unknown as TestAttempt);
    }
  });

  /* ── Bookmarks: 24, six per subject, with the notes a student writes ──── */
  const bookmarkTags = ['High Yield', 'Tricky', 'Formula', 'Exam Trick', 'Concept', 'Revision'];
  const bookmarks: BookmarkItem[] = [];
  pyqSubjects.forEach((subject, subjectIndex) => {
    const pool = (CHAPTERS.senior[subject] || []).filter((name) =>
      studentChapters.some((chapter) => chapter.subject === subject && chapter.name === name),
    );
    for (let index = 0; index < 8; index += 1) {
      const chapter = (pool.length ? pool : [subject])[index % (pool.length || 1)];
      const question = questions.find((row) => row.subject === subject && row.chapter === chapter) || questions[subjectIndex];
      if (!question) continue;
      bookmarks.push({
        id: id(`bm_${subject.slice(0, 3).toLowerCase()}_${index + 1}`),
        userId: student.id,
        questionId: question.id,
        question,
        note: `${chapter}: ${['sign convention dobara check karo', 'formula yaad rakhna', 'numerical me units likhna', 'PYQ me isi type ka sawaal aaya tha', 'derivation skip nahi karna', 'graph ka shape bhi poochhte hain'][index % 6]}.`,
        tag: bookmarkTags[(index + subjectIndex) % bookmarkTags.length],
        savedAt: isoAt(days[Math.min(days.length - 1, index + subjectIndex)], 18),
      });
    }
  });

  /* ── Daily goals: 30 days × 2, so streaks and trends are real ─────────── */
  const goalSpecs: Array<{ title: string; unit: string; category: DailyGoal['category']; target: number }> = [
    { title: 'Solve PYQs of Ray Optics', unit: 'questions', category: 'PYQs', target: 20 },
    { title: 'Revise Integrals formulas', unit: 'formulas', category: 'Formula Practice', target: 15 },
    { title: 'Read NCERT — Electrochemistry', unit: 'pages', category: 'NCERT Reading', target: 12 },
    { title: 'Attempt one chapter test', unit: 'tests', category: 'Mock Test', target: 1 },
    { title: 'Revise weak topics from last mock', unit: 'topics', category: 'Revision', target: 4 },
    { title: 'Practice Current Electricity numericals', unit: 'questions', category: 'PYQs', target: 15 },
    { title: 'Revise Coordination Compounds notes', unit: 'topics', category: 'Revision', target: 5 },
    { title: 'Solve Matrices and Determinants set', unit: 'questions', category: 'PYQs', target: 18 },
  ];
  const dailyGoals: DailyGoal[] = [];
  for (let dayIndex = 0; dayIndex < 30; dayIndex += 1) {
    for (let slot = 0; slot < 2; slot += 1) {
      const spec = goalSpecs[(dayIndex + slot) % goalSpecs.length];
      const isToday = dayIndex === 0;
      const completed = !isToday ? spec.target : slot === 0 ? spec.target : Math.max(1, Math.floor(spec.target * 0.6));
      dailyGoals.push({
        id: id(`goal_${dayIndex + 1}_${slot + 1}`),
        userId: student.id,
        date: calendar[dayIndex] || today,
        title: spec.title,
        targetCount: spec.target,
        completedCount: completed,
        unit: spec.unit,
        isDone: completed >= spec.target,
        category: spec.category,
      });
    }
  }

  /* ── Flashcards: 12 decks × 5, one deck per chapter group ─────────────── */
  const deckSeeds: Array<[string, SubjectName, string, string, string]> = [
    ['Ray Optics', 'Physics', 'Lens maker formula', '1/f = (μ−1)(1/R1 − 1/R2)', '1/f = (μ−1)(1/R₁−1/R₂)'],
    ['Ray Optics', 'Physics', 'Power of a lens', 'P = 1/f (metres); unit dioptre (D)', 'P = 1/f'],
    ['Ray Optics', 'Physics', 'Focal length of a plane mirror', 'Infinite — it is not a converging surface.', '1/f = 0'],
    ['Ray Optics', 'Physics', 'Magnification of a spherical mirror', 'm = −v/u (sign carries the orientation)', 'm = −v/u'],
    ['Ray Optics', 'Physics', 'Critical angle', 'sin C = 1/μ, denser → rarer', 'sin C = 1/μ'],
    ['Electrostatics', 'Physics', 'Electric field inside a conductor', 'Zero in electrostatic equilibrium.', 'E = 0'],
    ['Electrostatics', 'Physics', 'Capacitance of a parallel plate capacitor', 'C = ε₀A/d; with dielectric kε₀A/d', 'C = ε₀A/d'],
    ['Electrostatics', 'Physics', 'Energy stored in a capacitor', 'U = ½CV² = ½QV = Q²/2C', 'U = ½CV²'],
    ['Electrostatics', 'Physics', 'Series and parallel capacitors', 'Series: 1/C = Σ1/Cᵢ · Parallel: C = ΣCᵢ', '1/C = Σ1/Cᵢ'],
    ['Electrostatics', 'Physics', 'Gauss law', '∮E·dA = q/ε₀', '∮E·dA = q/ε₀'],
    ['Integrals', 'Mathematics', '∫ dx / (x² + a²)', '(1/a) tan⁻¹(x/a) + C', '∫dx/(x²+a²)'],
    ['Integrals', 'Mathematics', 'Integration by parts order', 'ILATE — inverse, log, algebraic, trig, exponential', 'ILATE'],
    ['Integrals', 'Mathematics', '∫ eˣ (f(x) + f′(x)) dx', 'eˣ f(x) + C', 'eˣ(f+f′)'],
    ['Integrals', 'Mathematics', 'King’s property', '∫ₐᵇ f(x)dx = ∫ₐᵇ f(a+b−x)dx', 'King’s property'],
    ['Integrals', 'Mathematics', '∫ dx / (x² − a²)', '(1/2a) log |(x−a)/(x+a)| + C', 'standard form'],
    ['Matrices', 'Mathematics', 'Determinant of a triangular matrix', 'Product of the diagonal entries.', '|A| = Πaᵢᵢ'],
    ['Matrices', 'Mathematics', 'When is a matrix singular?', 'When its determinant is zero — no inverse.', '|A| = 0'],
    ['Matrices', 'Mathematics', '(AB)⁻¹', 'B⁻¹A⁻¹ (order reverses)', '(AB)⁻¹ = B⁻¹A⁻¹'],
    ['Matrices', 'Mathematics', 'Symmetric matrix', 'Aᵀ = A; diagonal entries unconstrained', 'Aᵀ = A'],
    ['Matrices', 'Mathematics', 'Rank and determinant', 'Full rank ⇔ non-zero determinant', 'rank = n ⇔ |A| ≠ 0'],
    ['Kinetics', 'Chemistry', 'Half-life of a first-order reaction', 't₁/₂ = 0.693/k — independent of concentration.', 't½ = 0.693/k'],
    ['Kinetics', 'Chemistry', 'Arrhenius equation', 'k = A e^(−Ea/RT)', 'k = A e^(−Ea/RT)'],
    ['Kinetics', 'Chemistry', 'Order of a reaction', 'Sum of the concentration exponents in the rate law', 'rate = k[A]ᵐ[B]ⁿ'],
    ['Kinetics', 'Chemistry', 'Zero-order half-life', 't₁/₂ = [A]₀/2k', 't½ = [A]₀/2k'],
    ['Kinetics', 'Chemistry', 'Unit of rate constant (first order)', 's⁻¹', 's⁻¹'],
    ['Electrochemistry', 'Chemistry', 'Faraday constant', 'F = 96500 C/mol', 'F = 96500'],
    ['Electrochemistry', 'Chemistry', 'Nernst equation (25 °C)', 'E = E° − (0.0591/n) log Q', 'E = E° − 0.0591/n logQ'],
    ['Electrochemistry', 'Chemistry', 'Relation between ΔG and E°', 'ΔG° = −nFE°', 'ΔG° = −nFE°'],
    ['Electrochemistry', 'Chemistry', 'Kohlrausch law', 'Λ°ₘ = ν₊λ°₊ + ν₋λ°₋', 'Λ°ₘ = ν₊λ°₊+ν₋λ°₋'],
    ['Electrochemistry', 'Chemistry', 'Salt bridge purpose', 'Completes the circuit and keeps the two half-cells neutral', 'ion flow'],
    ['Python', 'Computer Science', 'Difference between list and tuple', 'Tuple is immutable; list is mutable.', 'tuple: ()'],
    ['Python', 'Computer Science', 'What does a function return without return?', 'None', 'None'],
    ['Python', 'Computer Science', 'Mutable default argument trap', 'The default is created once and shared across calls.', 'def f(x=[])'],
    ['Python', 'Computer Science', 'open() modes', '"r" read, "w" truncate, "a" append, "rb"/"wb" binary', 'open(file, mode)'],
    ['Python', 'Computer Science', 'Difference between == and is', '== compares values; is compares identity.', '== vs is'],
  ];
  const flashcards: Flashcard[] = [];
  const deckCount = 12;
  for (let deckIndex = 0; deckIndex < deckCount; deckIndex += 1) {
    for (let cardIndex = 0; cardIndex < 5; cardIndex += 1) {
      const seed = deckSeeds[(deckIndex * 5 + cardIndex) % deckSeeds.length];
      const [deck, subject, front, back, formula] = seed;
      const cardNumber = deckIndex * 5 + cardIndex;
      flashcards.push({
        id: id(`fc_${cardNumber + 1}`),
        userId: student.id,
        deck: `${deck} — Deck ${1 + (deckIndex % 3)}`,
        subject,
        front,
        back,
        formula,
        examTag: subject === 'Computer Science' ? 'Boards' : 'JEE Main',
        difficulty: (cardNumber % 3 === 0 ? 'High Yield' : cardNumber % 3 === 1 ? 'Frequently Asked' : 'Tricky Concept') as Flashcard['difficulty'],
        dueAt: cardNumber % 3 === 0 ? isoAt(today, 8) : isoAt(days[Math.min(days.length - 1, cardNumber % 10)], 9),
        intervalDays: cardNumber % 3 === 0 ? 0 : 2 + (cardNumber % 5),
        repetitions: cardNumber % 3 === 0 ? 0 : 1 + (cardNumber % 4),
        ease: 2.5,
        lapses: cardNumber % 7 === 0 ? 1 : 0,
        lastReviewedAt: cardNumber % 3 === 0 ? undefined : isoAt(days[Math.min(days.length - 1, (cardNumber % 9) + 1)], 20),
        mastered: cardNumber % 5 === 0,
        createdAt: isoAt(days[Math.min(days.length - 1, 14)], 18),
      });
    }
  }

  /* ── Study sessions: 90 blocks over 30 days (the heatmap) ─────────────── */
  const studySessions: StudySession[] = [];
  for (let dayIndex = 0; dayIndex < 30; dayIndex += 1) {
    const day = calendar[dayIndex] || today;
    for (let slot = 0; slot < 3; slot += 1) {
      const startHour = [7, 16, 19, 21][(dayIndex + slot) % 4];
      studySessions.push({
        id: id(`ss_${dayIndex + 1}_${slot + 1}`),
        userId: student.id,
        day,
        startHour,
        weekday: new Date(Date.parse(`${day}T00:00:00Z`)).getUTCDay(),
        minutes: 25 + Math.round(random() * 55),
        subject: pick(['Physics', 'Chemistry', 'Mathematics', 'Physics', 'Mathematics', 'Computer Science'] as SubjectName[]),
        topic: pick(['PYQ practice', 'Revision', 'Numericals', 'Flashcards', 'Concept reading']),
        source: (slot === 0 ? 'focus_timer' : 'study_log') as StudySession['source'],
        startedAt: isoAt(day, startHour),
      });
    }
  }

  /* ── Friends: 12 friends, 2 incoming, 1 outgoing ──────────────────────── */
  const friends: FriendEntry[] = classmates.slice(0, 15).map((mate, index) => ({
    id: `${student.id}--${mate.id}`,
    userId: student.id,
    friendId: mate.id,
    friendName: mate.name,
    friendSchoolConnectId: mate.schoolConnectId,
    friendRole: 'student' as const,
    friendAvatar: mate.avatar || '',
    status: index < 12 ? ('friends' as const) : index < 14 ? ('incoming' as const) : ('outgoing' as const),
    requestedAt: isoAt(days[Math.min(days.length - 1, index + 1)], 17),
    since: index < 12 ? isoAt(days[Math.min(days.length - 1, index + 4)], 17) : undefined,
    todayMinutes: 20 + ((index * 13) % 90),
  }));

  /* ── Study groups: 4, each with members and one announcement ─────────── */
  const groupMembers = classmates.slice(0, 6).map((mate) => ({ id: mate.id, name: mate.name, avatar: mate.avatar || '', role: 'student' as const }));
  const chemistryTeacher = input.subjectTeachers.find((row) => row.subject === 'Chemistry');
  const mathsTeacher = input.subjectTeachers.find((row) => row.subject === 'Mathematics');
  const studyGroups: StudyGroup[] = [
    {
      id: id('sg_physics'),
      userId: student.id,
      name: 'Physics Numericals Squad',
      subject: 'Physics',
      description: 'Roz 10 numericals — Ray Optics aur Current Electricity se shuru.',
      joinCode: 'PHY-2027',
      isPrivate: false,
      memberIds: [student.id, ...groupMembers.map((m) => m.id)],
      members: [
        { id: student.id, name: student.name, avatar: student.avatar || '', role: 'student' as const },
        ...groupMembers,
        { id: teacher.id, name: teacher.name, avatar: '', role: 'teacher' as const },
      ],
      announcements: [
        { id: id('sga_1'), text: 'Kal Current Electricity ke 10 numericals post honge. Copy ready rakho.', authorName: teacher.name, at: isoAt(days[Math.min(days.length - 1, 1)], 19) },
        { id: id('sga_2'), text: 'Weekend par ray diagrams ka group revision.', authorName: student.name, at: isoAt(days[Math.min(days.length - 1, 3)], 20) },
      ],
      targetExam: 'JEE Main',
      createdAt: isoAt(days[Math.min(days.length - 1, 10)], 18),
    },
    {
      id: id('sg_maths'),
      userId: classmates[1]?.id || student.id,
      name: 'Integrals Revision Circle',
      subject: 'Mathematics',
      description: 'Har din 5 integrals, phir doubt discussion.',
      joinCode: 'MAT-INT5',
      isPrivate: false,
      memberIds: [student.id, ...groupMembers.slice(0, 4).map((m) => m.id)],
      members: [{ id: student.id, name: student.name, avatar: student.avatar || '', role: 'student' as const }, ...groupMembers.slice(0, 4)],
      announcements: [
        { id: id('sga_3'), text: 'King property wale questions ka set share kiya.', authorName: classmates[1]?.name || 'Classmate', at: isoAt(days[Math.min(days.length - 1, 2)], 21) },
        { id: id('sga_4'), text: 'Kal 7 baje doubt session — integration by parts.', authorName: mathsTeacher?.name || 'Maths teacher', at: isoAt(days[Math.min(days.length - 1, 1)], 18) },
      ],
      targetExam: 'JEE Main',
      createdAt: isoAt(days[Math.min(days.length - 1, 12)], 19),
    },
    {
      id: id('sg_chem'),
      userId: classmates[2]?.id || student.id,
      name: 'Electrochemistry Doubt Desk',
      subject: 'Chemistry',
      description: 'Nernst equation se lekar titration tak — har doubt yahan.',
      joinCode: 'CHEM-EC',
      isPrivate: false,
      memberIds: [student.id, ...groupMembers.slice(0, 3).map((m) => m.id)],
      members: [
        { id: student.id, name: student.name, avatar: student.avatar || '', role: 'student' as const },
        ...groupMembers.slice(0, 3),
        { id: chemistryTeacher?.id || teacher.id, name: chemistryTeacher?.name || teacher.name, avatar: '', role: 'teacher' as const },
      ],
      announcements: [
        { id: id('sga_5'), text: 'Kal ka test Electrochemistry ke 3 chapters se hoga.', authorName: chemistryTeacher?.name || 'Chemistry teacher', at: isoAt(days[Math.min(days.length - 1, 1)], 15) },
      ],
      targetExam: 'JEE Main',
      createdAt: isoAt(days[Math.min(days.length - 1, 16)], 17),
    },
    {
      id: id('sg_boards'),
      userId: classmates[3]?.id || student.id,
      name: 'Class 11 Boards + JEE Balance',
      subject: 'General',
      description: 'Boards aur JEE dono ka time-table. Har Sunday plan review.',
      joinCode: 'BALANCE',
      isPrivate: true,
      memberIds: [student.id, ...groupMembers.slice(0, 3).map((m) => m.id)],
      members: [{ id: student.id, name: student.name, avatar: student.avatar || '', role: 'student' as const }, ...groupMembers.slice(0, 3)],
      announcements: [
        { id: id('sga_6'), text: 'Sunday 6 baje plan review call.', authorName: classmates[3]?.name || 'Classmate', at: isoAt(days[Math.min(days.length - 1, 4)], 20) },
      ],
      targetExam: 'Boards',
      createdAt: isoAt(days[Math.min(days.length - 1, 18)], 17),
    },
  ];

  /* ── Forum: 8 threads, 26 replies ────────────────────────────────────── */
  const forumThreads: ForumThread[] = [
    {
      id: id('ft_1'),
      userId: student.id,
      title: 'Ray Optics: sign convention me hi galti ho jaati hai — trick batao',
      body: 'Mirror aur lens dono me sign convention me confusion ho jaata hai. Koi simple rule hai jo yaad rahe?',
      category: 'Physics',
      tags: ['Ray Optics', 'JEE Main', 'Concept'],
      authorName: student.name,
      authorRole: 'student',
      authorAvatar: student.avatar || '',
      createdAt: isoAt(days[2], 20),
      upvotes: [classmates[0]?.id || '', classmates[1]?.id || ''].filter(Boolean),
      views: 84,
      isResolved: true,
      replies: [
        {
          id: id('ft_1_r1'),
          authorId: teacher.schoolConnectId,
          authorName: teacher.name,
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_1'),
          text: 'Ek hi rule pakdo: object se incident ray ki direction positive hoti hai. Mirror me pole se, lens me optical centre se measure karo — aur sign usi direction se lo.',
          createdAt: isoAt(days[1], 9),
          upvotes: [classmates[0]?.id || '', classmates[1]?.id || ''].filter(Boolean),
        },
        {
          id: id('ft_1_r2'),
          authorId: classmates[0]?.schoolConnectId || '',
          authorName: classmates[0]?.name || 'Classmate',
          authorRole: 'student',
          authorAvatar: '',
          threadId: id('ft_1'),
          text: 'Maine diagram banane ki practice ki — 20 questions ke baad automatic ho gaya.',
          createdAt: isoAt(days[0], 8),
          upvotes: [student.id],
        },
        {
          id: id('ft_1_r3'),
          authorId: classmates[2]?.schoolConnectId || '',
          authorName: classmates[2]?.name || 'Classmate',
          authorRole: 'student',
          authorAvatar: '',
          threadId: id('ft_1'),
          text: 'Mera trick: har naya question pehle statement me signs likho, phir formula lagao. Galti 80% kam ho gayi.',
          createdAt: isoAt(days[0], 12),
          upvotes: [student.id, classmates[1]?.id || ''].filter(Boolean),
        },
      ],
    },
    {
      id: id('ft_2'),
      userId: classmates[1]?.id || student.id,
      title: 'JEE Main ke liye NCERT kaafi hai ya alag se numericals chahiye?',
      body: 'Boards ke liye NCERT padh raha hoon. JEE Main level ke numericals ke liye kya extra practice karun?',
      category: 'Exam Strategy',
      tags: ['JEE Main', 'Books', 'Strategy'],
      authorName: classmates[1]?.name || 'Classmate',
      authorRole: 'student',
      authorAvatar: '',
      createdAt: isoAt(days[3], 18),
      upvotes: [],
      views: 156,
      replies: [
        {
          id: id('ft_2_r1'),
          authorId: teacher.schoolConnectId,
          authorName: teacher.name,
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_2'),
          text: 'NCERT se concept clear karo, phir har chapter ke 30-40 previous-year questions. Library section me chapter-wise sets hain — wahi se shuru karo.',
          createdAt: isoAt(days[2], 10),
          upvotes: [student.id, classmates[0]?.id || ''].filter(Boolean),
        },
        {
          id: id('ft_2_r2'),
          authorId: classmates[4]?.schoolConnectId || '',
          authorName: classmates[4]?.name || 'Classmate',
          authorRole: 'student',
          authorAvatar: '',
          threadId: id('ft_2'),
          text: 'Maine dono kiya — NCERT ek baar, phir sirf PYQ. Score 40 se 70 pahunch gaya.',
          createdAt: isoAt(days[1], 19),
          upvotes: [student.id],
        },
      ],
    },
    {
      id: id('ft_3'),
      userId: classmates[2]?.id || student.id,
      title: 'Electrochemistry: Nernst equation me 0.0591 kahan se aaya?',
      body: 'Formula yaad hai par derivation samajhna hai. Koi 2-minute me samjha sakta hai?',
      category: 'Chemistry',
      tags: ['Electrochemistry', 'Numericals'],
      authorName: classmates[2]?.name || 'Classmate',
      authorRole: 'student',
      authorAvatar: '',
      createdAt: isoAt(days[4], 19),
      upvotes: [student.id],
      views: 63,
      isResolved: true,
      replies: [
        {
          id: id('ft_3_r1'),
          authorId: chemistryTeacher?.schoolConnectId || '',
          authorName: chemistryTeacher?.name || 'Chemistry teacher',
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_3'),
          text: 'RT/F ko 2.303 se multiply karo aur 298 K daalo — 0.0591 milta hai. Isliye 25 °C par hi wahi number likha jaata hai.',
          createdAt: isoAt(days[3], 9),
          upvotes: [student.id, classmates[1]?.id || ''].filter(Boolean),
        },
        {
          id: id('ft_3_r2'),
          authorId: student.id,
          authorName: student.name,
          authorRole: 'student',
          authorAvatar: student.avatar || '',
          threadId: id('ft_3'),
          text: 'Iska matlab temperature badla to number badlega — isliye question me 25 °C likha hota hai. Clear, thanks!',
          createdAt: isoAt(days[3], 20),
          upvotes: [classmates[2]?.id || ''],
        },
      ],
    },
    {
      id: id('ft_4'),
      userId: faculty[0]?.id || teacher.id,
      title: 'Weekly plan: is hafte ka revision schedule (Class 11 PCM)',
      body: 'Mon–Wed: Integrals + Ray Optics. Thu: Electrochemistry. Fri: full section test. Sat: doubt clearing.',
      category: 'General',
      tags: ['Revision', 'Timetable'],
      authorName: faculty[0]?.name || teacher.name,
      authorRole: 'teacher',
      authorAvatar: '',
      createdAt: isoAt(days[5], 7),
      upvotes: [student.id, classmates[0]?.id || ''].filter(Boolean),
      views: 210,
      isPinned: true,
      replies: [
        {
          id: id('ft_4_r1'),
          authorId: parent.id,
          authorName: parent.name,
          authorRole: 'parent',
          authorAvatar: '',
          threadId: id('ft_4'),
          text: 'Ghar par akele padhne ka time kaise manage karein? Weekly plan ka print mil sakta hai?',
          createdAt: isoAt(days[4], 21),
          upvotes: [student.id],
        },
        {
          id: id('ft_4_r2'),
          authorId: teacher.schoolConnectId,
          authorName: teacher.name,
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_4'),
          text: 'Plan classroom me printed milta hai, aur yahan Library me bhi PDF ke roop me upload hai. Ghar par 2 ghante fixed rakhein — 7–9 pm.',
          createdAt: isoAt(days[4], 22),
          upvotes: [student.id, parent.id],
        },
      ],
    },
    {
      id: id('ft_5'),
      userId: classmates[5]?.id || student.id,
      title: 'Integration by parts me ILATE kab fail hota hai?',
      body: 'Kabhi kabhi ILATE order se ulta lena padta hai. Aisa kyun hota hai?',
      category: 'Mathematics',
      tags: ['Integrals', 'Doubt'],
      authorName: classmates[5]?.name || 'Classmate',
      authorRole: 'student',
      authorAvatar: '',
      createdAt: isoAt(days[6], 20),
      upvotes: [student.id],
      views: 47,
      replies: [
        {
          id: id('ft_5_r1'),
          authorId: mathsTeacher?.schoolConnectId || '',
          authorName: mathsTeacher?.name || 'Maths teacher',
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_5'),
          text: 'ILATE ek shortcut hai, rule nahi. Jab chosen "u" ka derivative simple na ho, order badal do — ∫x·sin x me x ko u lena zyada easy hai.',
          createdAt: isoAt(days[5], 9),
          upvotes: [student.id, classmates[5]?.id || ''].filter(Boolean),
        },
        {
          id: id('ft_5_r2'),
          authorId: classmates[6]?.schoolConnectId || '',
          authorName: classmates[6]?.name || 'Classmate',
          authorRole: 'student',
          authorAvatar: '',
          threadId: id('ft_5'),
          text: 'Maine 30 questions solve kiye, ab pattern samajh aane laga hai.',
          createdAt: isoAt(days[5], 18),
          upvotes: [],
        },
      ],
    },
    {
      id: id('ft_6'),
      userId: student.id,
      title: 'Computer Science: SQL me JOIN aur subquery kab use karein?',
      body: 'Board exam me dono likh sakte hain? Marks katte hain kya?',
      category: 'General',
      tags: ['Computer Science', 'Boards'],
      authorName: student.name,
      authorRole: 'student',
      authorAvatar: student.avatar || '',
      createdAt: isoAt(days[7], 17),
      upvotes: [classmates[0]?.id || ''],
      views: 38,
      isResolved: true,
      replies: [
        {
          id: id('ft_6_r1'),
          authorId: input.subjectTeachers.find((row) => row.subject === 'Computer Science')?.schoolConnectId || '',
          authorName: input.subjectTeachers.find((row) => row.subject === 'Computer Science')?.name || 'CS teacher',
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_6'),
          text: 'Dono valid hain, par question jo maange wahi likho. "JOIN se likhiye" likha ho to subquery par marks kat sakte hain.',
          createdAt: isoAt(days[6], 10),
          upvotes: [student.id],
        },
      ],
    },
    {
      id: id('ft_7'),
      userId: classmates[7]?.id || student.id,
      title: 'Board practical me Physics file kaise banayein (30 experiments)?',
      body: 'Koi format ya sample mil sakta hai jisse file jaldi ban jaye?',
      category: 'Physics',
      tags: ['Boards', 'Practical'],
      authorName: classmates[7]?.name || 'Classmate',
      authorRole: 'student',
      authorAvatar: '',
      createdAt: isoAt(days[8], 16),
      upvotes: [],
      views: 29,
      replies: [
        {
          id: id('ft_7_r1'),
          authorId: teacher.schoolConnectId,
          authorName: teacher.name,
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_7'),
          text: 'Format Library me upload hai: aim, apparatus, formula, observation table, result. Har experiment 1 page — 30 pages me ho jayegi.',
          createdAt: isoAt(days[7], 9),
          upvotes: [student.id, classmates[7]?.id || ''].filter(Boolean),
        },
      ],
    },
    {
      id: id('ft_8'),
      userId: classmates[8]?.id || student.id,
      title: 'Mock test ke baad analysis kaise karein?',
      body: 'Har mock ke baad sirf score dekhta hoon. Analysis ka sahi tareeka kya hai?',
      category: 'Exam Strategy',
      tags: ['Mock', 'Strategy'],
      authorName: classmates[8]?.name || 'Classmate',
      authorRole: 'student',
      authorAvatar: '',
      createdAt: isoAt(days[9], 21),
      upvotes: [student.id],
      views: 71,
      replies: [
        {
          id: id('ft_8_r1'),
          authorId: teacher.schoolConnectId,
          authorName: teacher.name,
          authorRole: 'teacher',
          authorAvatar: '',
          threadId: id('ft_8'),
          text: 'Scorecard me har question ka time aur verdict hota hai. Teen list banao: silly mistakes, concept gaps, time sinks. Har list ka ek fix agle hafte ke liye.',
          createdAt: isoAt(days[9], 22),
          upvotes: [student.id, classmates[8]?.id || ''].filter(Boolean),
        },
        {
          id: id('ft_8_r2'),
          authorId: classmates[9]?.schoolConnectId || '',
          authorName: classmates[9]?.name || 'Classmate',
          authorRole: 'student',
          authorAvatar: '',
          threadId: id('ft_8'),
          text: 'Maine mistake notebook banana shuru kiya — 2 hafte me 15 repeat galtiyan pakdi.',
          createdAt: isoAt(days[8], 20),
          upvotes: [student.id],
        },
        {
          id: id('ft_8_r3'),
          authorId: student.id,
          authorName: student.name,
          authorRole: 'student',
          authorAvatar: student.avatar || '',
          threadId: id('ft_8'),
          text: 'Main bhi yahi karunga. Analytics tab me subject-wise weak list milti hai — wahi use karo.',
          createdAt: isoAt(days[8], 21),
          upvotes: [],
        },
      ],
    },
  ];

  /* ── Book store: 12 listings, four of them the hero teacher's ─────────── */
  const storeSpecs: Array<{ title: string; kind: ResourceItem['contentType']; tag: string; price: string; subject: SubjectName | undefined; free?: boolean }> = [
    { title: 'Ray Optics — 100 High-Yield Questions with Solutions', kind: 'Practice Set', tag: 'Physics · Class 11', price: '₹149', subject: 'Physics' },
    { title: 'Current Electricity — Numericals Workbook', kind: 'Practice Set', tag: 'Physics · Class 11', price: '₹129', subject: 'Physics' },
    { title: 'JEE Main Physics — Chapter-wise PYQ Bank (2015–2026)', kind: 'Practice Set', tag: 'Physics · JEE Main', price: '₹299', subject: 'Physics' },
    { title: 'Physics Practical File — 30 Experiments (Board Format)', kind: 'Guide', tag: 'Physics · Class 11', price: 'Free', subject: 'Physics', free: true },
    { title: 'Integrals — Formula Sheet + 50 Solved Sums', kind: 'Formula Sheet', tag: 'Mathematics · Class 11', price: 'Free', subject: 'Mathematics', free: true },
    { title: 'Electrochemistry — Complete Revision Notes', kind: 'Notes', tag: 'Chemistry · Class 11', price: '₹99', subject: 'Chemistry' },
    { title: 'Organic Chemistry Reaction Map — Wall Chart', kind: 'Concept Map', tag: 'Chemistry · Class 11', price: 'Free', subject: 'Chemistry', free: true },
    { title: 'Class 11 Mathematics — Half-Yearly Sample Papers (5 sets)', kind: 'Practice Set', tag: 'Mathematics · Class 11', price: '₹199', subject: 'Mathematics' },
    { title: 'Python + SQL — Board Exam Question Bank', kind: 'Practice Set', tag: 'Computer Science · Class 11', price: '₹149', subject: 'Computer Science' },
    { title: 'Physics Numericals — Daily Drill (30 days)', kind: 'Revision Paper', tag: 'Physics · Class 11', price: '₹129', subject: 'Physics' },
    { title: 'Class 11 PCM — Full Year Revision Plan (PDF)', kind: 'Guide', tag: 'All subjects · Class 11', price: 'Free', subject: undefined, free: true },
    { title: 'Study Group Starter Kit — Timetable + Goal Sheets', kind: 'Course', tag: 'Study skills', price: 'Free', subject: undefined, free: true },
  ];
  const marketplaceItems: ResourceItem[] = storeSpecs.map((spec, index) => {
    // The first four are the hero teacher's own books — that is what makes the
    // Seller panel show an author with sales instead of an empty shelf.
    const author = index < 4 ? teacher : faculty[(index + 2) % Math.max(1, faculty.length)] || teacher;
    return {
      id: id(`store_${index + 1}`),
      title: spec.title,
      tag: spec.tag,
      price: spec.price,
      downloads: 40 + ((index * 37) % 900),
      rating: Number((4.2 + ((index * 7) % 8) / 10).toFixed(1)),
      authorName: author.name,
      authorId: author.id,
      createdAt: isoAt(days[Math.min(days.length - 1, 8 + (index % 6))], 11),
      contentType: spec.kind,
      subject: spec.subject,
      description: `${spec.title} — prepared by ${author.name} for this school's students.`,
      topics: spec.subject ? [spec.subject] : ['Study skills'],
      isFree: Boolean(spec.free),
      storeVisible: true,
      approvalStatus: 'approved',
      sellerId: author.id,
      classLevel: 'Class 11',
      totalRatings: 10 + ((index * 7) % 60),
      isBundled: false,
    } as unknown as ResourceItem;
  });

  /* ── Library uploads: every chapter of the hero's class ──────────────── */
  const mindMapUrl = (subject: string, chapter: string): string => {
    const esc = (value: string) =>
      value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const branches = [
      ['Definition', '#38bdf8'],
      ['Key formula', '#a78bfa'],
      ['Solved example', '#34d399'],
      ['Common mistake', '#fb7185'],
      ['PYQ link', '#fbbf24'],
    ] as const;
    const nodes = branches
      .map(([label, colour], index) => {
        const x = index % 2 === 0 ? 70 : 830;
        const y = 190 + index * 100;
        return `<g><line x1="450" y1="360" x2="${x + (index % 2 === 0 ? 250 : 0)}" y2="${y}" stroke="${colour}" stroke-width="2" opacity="0.55"/><rect x="${x}" y="${y - 26}" rx="10" width="250" height="52" fill="#0f172a" stroke="${colour}" stroke-width="1.5"/><text x="${x + 125}" y="${y + 5}" fill="${colour}" font-family="Segoe UI,Arial" font-size="17" text-anchor="middle">${esc(label)}</text></g>`;
      })
      .join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1150 720" width="1150" height="720"><rect width="1150" height="720" fill="#020617"/><text x="575" y="52" fill="#94a3b8" font-family="Segoe UI,Arial" font-size="15" text-anchor="middle">${esc(subject)} · one-page revision map · ${esc(input.institutionName)}</text><g><rect x="270" y="315" rx="16" width="610" height="95" fill="#1e1b4b" stroke="#8b5cf6" stroke-width="2"/><text x="575" y="355" fill="#f8fafc" font-family="Segoe UI,Arial" font-size="24" font-weight="bold" text-anchor="middle">${esc(chapter.length > 44 ? `${chapter.slice(0, 43)}…` : chapter)}</text><text x="575" y="385" fill="#c4b5fd" font-family="Segoe UI,Arial" font-size="15" text-anchor="middle">Chapter overview</text></g>${nodes}<text x="575" y="690" fill="#475569" font-family="Segoe UI,Arial" font-size="13" text-anchor="middle">School upload — teacher confirms every diagram before it goes live.</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const teacherFor = (subject: string) =>
    input.subjectTeachers.find((row) => String(row.subject) === subject) || faculty.find((row) => row.subjects?.includes(subject)) || teacher;

  const libraryItems: ResourceItem[] = [];
  studentChapters.forEach((chapter, chapterIndex) => {
    const subject = String(chapter.subject);
    const author = teacherFor(subject);
    const base = `${student.standardClass.toLowerCase().replace(/\s+/g, '')}_${subject.slice(0, 3).toLowerCase()}_${chapterIndex + 1}`;
    const scope = {
      classLevel: student.standardClass,
      chapter: chapter.name,
      chapterNumber: chapterIndex + 1,
      subject: chapter.subject,
      authorName: author.name,
      authorId: author.id,
      audience: 'school' as const,
      schoolId: input.institutionCode,
      institutionId: input.institutionCode,
      isBundled: false,
      isFree: true,
      price: 'Free',
      storeVisible: false,
      createdAt: isoAt(days[Math.min(days.length - 1, 4 + (chapterIndex % 10))], 10),
    };
    libraryItems.push({
      ...scope,
      id: id(`map_${base}`),
      title: `${chapter.name} — mind map`,
      tag: `${subject} · ${student.standardClass}`,
      downloads: 12 + ((chapterIndex * 13) % 90),
      rating: 4.4,
      contentType: 'Concept Map',
      description: `One-page revision map of ${chapter.name} for ${student.standardClass} ${subject}. Print it, stick it over your desk, and tick the five branches you can already explain.`,
      topics: ['Definition', 'Key formula', 'Solved example', 'Common mistake', 'PYQ link'],
      url: mindMapUrl(subject, chapter.name),
    } as unknown as ResourceItem);
    libraryItems.push({
      ...scope,
      id: id(`notes_${base}`),
      title: `${chapter.name} — class notes`,
      tag: `${subject} · ${student.standardClass}`,
      downloads: 18 + ((chapterIndex * 11) % 70),
      rating: 4.5,
      contentType: 'Notes',
      description: `Board-written notes for ${chapter.name}, with the derivations the teacher actually did in class and the examples marked "must revise".`,
      topics: [chapter.name],
      sections: [
        { heading: 'What this chapter is really about', points: [`${chapter.name} in one line`, 'Which earlier chapters it builds on'] },
        { heading: 'Board work', points: ['Main derivation / definition', 'Two solved examples', 'Diagram to redraw from memory'] },
        { heading: 'Before the test', points: ['PYQ pattern', 'Three mistakes to avoid'] },
      ],
    } as unknown as ResourceItem);
    if (['Physics', 'Chemistry', 'Mathematics'].includes(subject)) {
      libraryItems.push({
        ...scope,
        id: id(`formula_${base}`),
        title: `${chapter.name} — formula sheet`,
        tag: `${subject} · ${student.standardClass}`,
        downloads: 25 + ((chapterIndex * 9) % 60),
        rating: 4.7,
        contentType: 'Formula Sheet',
        description: `Every formula of ${chapter.name} on one page: statement, symbol meanings, and the unit each answer must come out in.`,
        topics: [chapter.name],
        sections: [
          { heading: 'Formula', points: ['Main relation', 'Special cases', 'Approximation used in numericals'] },
          { heading: 'Units & dimensions', points: ['SI unit of each quantity'] },
        ],
      } as unknown as ResourceItem);
    }
    if (chapterIndex % 5 === 0) {
      libraryItems.push({
        ...scope,
        id: id(`revision_${base}`),
        title: `${chapter.name} — revision paper (30 marks)`,
        tag: `${subject} · ${student.standardClass}`,
        downloads: 9 + ((chapterIndex * 7) % 40),
        rating: 4.3,
        contentType: 'Revision Paper',
        description: `A 30-mark revision paper on ${chapter.name}, mixed difficulty, with a marking scheme at the end.`,
        topics: [chapter.name],
      } as unknown as ResourceItem);
    }
  });

  // Clearly labelled, readable examples belong only to the generated demo
  // school. They never enter a real user's library or masquerade as purchases.
  const physicsTeacher = teacherFor('Physics');
  const demoReadingScope = {
    classLevel: student.standardClass, subject: 'Physics' as const,
    authorName: physicsTeacher.name, authorId: physicsTeacher.id,
    audience: 'school' as const, schoolId: input.institutionCode,
    institutionId: input.institutionCode, isFree: true, price: 'Free',
    storeVisible: false, createdAt: isoAt(days[0], 10),
    tag: `Demo · Physics · ${student.standardClass}`, downloads: 0, rating: 0,
  };
  libraryItems.push({
    ...demoReadingScope, id: id('demo_reference_measurement'), contentType: 'Book',
    title: 'Demo reference book: Measurement essentials',
    chapter: 'Units and Measurements', topics: ['Units', 'Dimensions'],
    description: 'A short sample reference book for exploring the reader.',
    sections: [
      {heading: 'SI units', body: 'Length is measured in metres, mass in kilograms and time in seconds.', points: ['Speed has SI unit m/s.', 'Acceleration has SI unit m/s².']},
      {heading: 'Dimensional analysis', body: 'Both sides of a physically meaningful equation must have the same dimensions.', points: ['For distance = speed × time, [L] = [L T⁻¹] × [T].']},
    ],
  });
  libraryItems.push({
    ...demoReadingScope, id: id('demo_worksheet_measurement'), contentType: 'Practice Set',
    title: 'Demo worksheet: Units and measurements',
    chapter: 'Units and Measurements', topics: ['Units', 'Dimensions'],
    description: 'Try a short sample worksheet, then check the worked answers below.',
    sections: [
      {heading: 'Questions', points: ['Convert 72 km/h into m/s.', 'What are the dimensions of acceleration?']},
      {heading: 'Answers', points: ['72 km/h = 72 × 5/18 = 20 m/s.', 'Acceleration has dimensions [L T⁻²].']},
    ],
  });

  return {
    questions,
    tests,
    testAttempts,
    syllabus,
    studentSyllabusRecords,
    bookmarks,
    dailyGoals,
    flashcards,
    studySessions,
    friends,
    studyGroups,
    forumThreads,
    marketplaceItems: [...marketplaceItems, ...libraryItems],
  };
}
