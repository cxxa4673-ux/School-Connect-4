/**
 * DEMO STUDY DATA — the learner's half of the demo school.
 *
 * The school builder (`demoSchool.ts`) already fills the CAMPUS: profiles,
 * register, timetable, coursework, papers and chat. That is what the teacher and
 * Principal lenses read, and it made those two look alive.
 *
 * The student and parent lenses read a completely different set of collections —
 * `tests`, `test_attempts`, `syllabus_chapters`, `student_syllabus_records`,
 * `bookmarks`, `daily_goals`, `flashcards`, `study_sessions`, `study_friends`,
 * `study_groups`, `forum_threads`, `marketplace_items`, chat — and in the demo
 * every one of them was EMPTY. The screens opened (v2.1.7 fixed the crash) but
 * showed "no scorecards yet", "no syllabus data", an empty book store and an
 * empty forum, which reads as a broken product rather than a demo.
 *
 * So this module generates that half, deterministically, from the same seed:
 * the demo student has a real twelve-week study history (marks, accuracy,
 * percentile), a syllabus with honest progress, bookmarked questions, daily
 * goals, flashcards due for revision, study minutes on the heatmap, classmates
 * as friends, three study groups, forum threads with replies, and a book store
 * with free and paid titles by the school's own teachers.
 *
 * Everything is a pure function of the ids passed in. No fetch, no `new Date()`.
 */

import type {
  BookmarkItem,
  Question,
  DailyGoal,
  Flashcard,
  ForumThread,
  FriendEntry,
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

/** Minimal shape this module needs from the school builder. */
export interface StudySeedInput {
  prefix: string;
  /** `demo_<hex>` — every id starts here. */
  institutionCode: string;
  institutionName: string;
  /** `YYYY-MM-DD` values, newest first, school days only. */
  days: string[];
  /** The demo student (the persona the Student lens wears). */
  student: { id: string; name: string; schoolConnectId: string; standardClass: string; targetExam: string; batchId: string; batchName: string; avatar?: string };
  /** The demo teacher (Physics). */
  teacher: { id: string; name: string; schoolConnectId: string };
  /** The demo parent. */
  parent: { id: string; name: string; schoolConnectId: string };
  /** Classmates: everyone else in the demo student's section. */
  classmates: Array<{ id: string; name: string; schoolConnectId: string; avatar?: string }>;
  /** The teachers of this school, for the store/forum authors. */
  faculty: Array<{ id: string; name: string; schoolConnectId: string; subjects: string[] }>;
  sections: Array<{ key: string; name: string; standardClass: string; subjects: string[] }>;
  /** Deterministic 0…1. */
  random: () => number;
  /** The papers already generated for the campus (snake_case rows). */
  papers: Array<Record<string, unknown>>;
  /** `id(<suffix>)` — the same id helper the school builder uses. */
  id: (suffix: string) => string;
}

export interface DemoStudyData {
  /** A small, honest question bank so PYQ / revise / analytics have rows. */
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

/**
 * Chapters per subject, split by school stage. These are real NCERT chapter
 * names, so the syllabus tracker, the NCERT hub and the parent's "what is my
 * child studying" report all agree with each other.
 */
const CHAPTERS: Record<'middle' | 'secondary' | 'senior', Record<string, string[]>> = {
  middle: {
    Mathematics: ['Knowing Our Numbers', 'Whole Numbers', 'Playing with Numbers', 'Basic Geometrical Ideas', 'Fractions', 'Decimals', 'Algebra', 'Ratio and Proportion'],
    Science: ['Food: Where Does It Come From?', 'Components of Food', 'Fibre to Fabric', 'Sorting Materials into Groups', 'Separation of Substances', 'Changes Around Us', 'Getting to Know Plants', 'Light, Shadows and Reflections'],
    English: ['A Tale of Two Birds', 'The Friendly Mongoose', 'Taro’s Reward', 'Nouns and Pronouns', 'Tenses', 'Letter Writing', 'Comprehension Passages'],
    Hindi: ['वह चिड़िया जो', 'बचपन', 'नादान दोस्त', 'संज्ञा और सर्वनाम', 'विशेषण', 'पत्र लेखन', 'अपठित गद्यांश'],
    'Social Science': ['What, Where, How and When?', 'On the Trail of the Earliest People', 'In the Earliest Cities', 'Understanding Diversity', 'Government and Democracy', 'Maps and Globes', 'Our Environment'],
    'Computer Science': ['Computer Fundamentals', 'Input and Output Devices', 'MS Word Formatting', 'Scratch Programming', 'Internet Basics', 'Digital Safety'],
    Sanskrit: ['शब्दार्थ लेखन', 'सन्धि', 'सुबन्त प्रकरण', 'तिङन्त प्रकरण', 'गद्यांश अनुवाद', 'श्लोक पाठ'],
  },
  secondary: {
    Mathematics: ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Triangles', 'Statistics', 'Surface Areas and Volumes', 'Probability'],
    Science: ['Matter in Our Surroundings', 'Atoms and Molecules', 'The Fundamental Unit of Life', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Sound', 'Light — Reflection and Refraction'],
    English: ['The Fun They Had', 'The Sound of Music', 'Grammar — Determiners', 'Writing — Descriptive Paragraph', 'Reading Comprehension', 'Poetry — The Road Not Taken'],
    Hindi: ['दो बैलों की कथा', 'ल्हासा की ओर', 'उपभोक्तावाद की संस्कृति', 'संधि और समास', 'अनुच्छेद लेखन', 'पत्र लेखन'],
    'Social Science': ['The French Revolution', 'Socialism in Europe', 'Nazism and the Rise of Hitler', 'India — Size and Location', 'Democracy and Diversity', 'Poverty as a Challenge'],
    'Computer Science': ['Python Basics', 'Conditional Statements', 'Loops and Iteration', 'Lists and Dictionaries', 'Database Concepts', 'SQL Queries'],
  },
  senior: {
    Physics: ['Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity', 'Moving Charges and Magnetism', 'Ray Optics and Optical Instruments', 'Wave Optics', 'Dual Nature of Radiation and Matter', 'Atoms and Nuclei', 'Semiconductor Electronics'],
    Chemistry: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'The d- and f-Block Elements', 'Coordination Compounds', 'Haloalkanes and Haloarenes', 'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules'],
    Mathematics: ['Relations and Functions', 'Inverse Trigonometric Functions', 'Matrices', 'Determinants', 'Continuity and Differentiability', 'Application of Derivatives', 'Integrals', 'Differential Equations', 'Vector Algebra', 'Three Dimensional Geometry', 'Probability'],
    Biology: ['Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution', 'Human Health and Disease', 'Ecosystem', 'Biotechnology and its Applications'],
    Accountancy: ['Accounting for Partnership Firms', 'Reconstitution of a Partnership Firm', 'Admission of a Partner', 'Retirement of a Partner', 'Company Accounts — Share Capital', 'Financial Statement Analysis'],
    'Business Studies': ['Nature and Significance of Management', 'Principles of Management', 'Business Environment', 'Planning', 'Organising', 'Marketing Management', 'Consumer Protection'],
    Economics: ['Introduction to Microeconomics', 'Consumer Equilibrium', 'Producer Behaviour and Supply', 'National Income Accounting', 'Money and Banking', 'Determination of Income and Employment'],
    English: ['The Last Lesson', 'Lost Spring', 'Deep Water', 'The Rattrap', 'Writing — Notice and Letter', 'Reading — Comprehension'],
    'Computer Science': ['Python Revision', 'Functions', 'File Handling', 'Data Structures — Stack and Queue', 'Database and SQL', 'Computer Networks'],
  },
};

/** A human reason a chapter is "high yield" — used by the tracker badges. */
const HIGH_YIELD_HINT = 'Appears in board papers every year';

const TOPIC_NAMES = [
  'Concept + derivation', 'NCERT exercise', 'Numericals practice', 'Diagram / graph', 'Previous-year questions',
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

const isoAt = (day: string, hour: number, minute = 0): string =>
  new Date(Date.parse(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`)).toISOString();

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** A stable, readable question object for bookmarks (the bank itself is shared). */
function demoQuestion(id: string, subject: SubjectName, chapter: string, index: number): Question {
  const stems = [
    `A {subject} question on ${chapter}: which of the following statements is correct?`,
    `In ${chapter}, a standard problem asks you to find the value that satisfies the given condition.`,
    `Which option best explains the concept tested in ${chapter}?`,
  ];
  const stem = stems[index % stems.length];
  return {
    id,
    subject,
    chapter,
    question: stem.replace('{subject}', String(subject)),
    options: ['Option A', 'Option B', 'Option C', 'Option D'],
    correctOption: index % 4,
    difficulty: (index % 3 === 0 ? 'Hard' : index % 3 === 1 ? 'Moderate' : 'Easy') as Question['difficulty'],
    explanation: `Step-by-step working for this ${chapter} question is shown in the solution panel.`,
    targetExam: 'CBSE',
    marks: 4,
  } as unknown as Question;
}

/* -------------------------------------------------------------------------- */
/* The generator                                                               */
/* -------------------------------------------------------------------------- */

export function buildDemoStudyData(input: StudySeedInput): DemoStudyData {
  const { id, random, days, student, teacher, parent, classmates, faculty, sections, papers } = input;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length) % list.length];
  const today = days[0] || new Date().toISOString().slice(0, 10);
  const stage: 'middle' | 'secondary' | 'senior' = ['Class 6', 'Class 7', 'Class 8'].includes(student.standardClass)
    ? 'middle'
    : ['Class 9', 'Class 10'].includes(student.standardClass)
    ? 'secondary'
    : 'senior';

  /* — Syllabus: this class + every other class, so the campus and the parent's
       child tracker both have a full curriculum ---------------------------- */
  const syllabus: SyllabusChapter[] = [];
  sections.forEach((section) => {
    const sectionStage: 'middle' | 'secondary' | 'senior' = ['Class 6', 'Class 7', 'Class 8'].includes(section.standardClass)
      ? 'middle'
      : ['Class 9', 'Class 10'].includes(section.standardClass)
      ? 'secondary'
      : 'senior';
    section.subjects.forEach((subject) => {
      const names = CHAPTERS[sectionStage][subject] || CHAPTERS[sectionStage].Science || [];
      names.forEach((name, index) => {
        const topics: SyllabusTopic[] = TOPIC_NAMES.map((label, topicIndex) => ({
          id: id(`tp_${section.key}_${subject.slice(0, 3).toLowerCase()}_${index + 1}_${topicIndex + 1}`),
          name: `${name} — ${label}`,
          completed: false,
          difficulty: (topicIndex === 2 ? 'Hard' : topicIndex === 1 ? 'Medium' : 'Easy') as SyllabusTopic['difficulty'],
          weightageLevel: (topicIndex === 2 ? 'High' : 'Medium') as SyllabusTopic['weightageLevel'],
          syllabusStatus: 'in' as const,
        }));
        syllabus.push({
          id: id(`ch_${section.key}_${subject.slice(0, 3).toLowerCase()}_${index + 1}`),
          subject: subject as SubjectName,
          name,
          standardClass: section.standardClass,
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
    });
  });

  /** The demo student's own copy: honest, uneven progress. */
  const studentChapters: SyllabusChapter[] = syllabus
    .filter((chapter) => chapter.standardClass === student.standardClass)
    .map((chapter, index) => {
      const done = index % 5 === 0 ? 'Completed' : index % 3 === 0 ? 'In Progress' : index % 7 === 0 ? 'Needs Revision' : index % 2 === 0 ? 'In Progress' : 'Not Started';
      const topics = chapter.topics.map((topic, topicIndex) => ({
        ...topic,
        completed: done === 'Completed' ? true : done === 'In Progress' ? topicIndex < 3 : done === 'Needs Revision' ? topicIndex < 4 : false,
        lastRevisedDate: done === 'Not Started' ? undefined : days[Math.min(days.length - 1, index + topicIndex)],
      }));
      return { ...chapter, id: id(`sch_${index + 1}`), topics, status: done as SyllabusChapter['status'] };
    });

  const subjectProgress: StudentSyllabusProgress['subjectProgress'] = {};
  for (const chapter of studentChapters) {
    const bucket = subjectProgress[chapter.subject] || {
      totalTopics: 0, completedTopics: 0, percentage: 0, needsRevisionCount: 0, lastActiveDate: today,
    };
    bucket.totalTopics += chapter.topics.length;
    bucket.completedTopics += chapter.topics.filter((topic) => topic.completed).length;
    bucket.needsRevisionCount += chapter.status === 'Needs Revision' ? 1 : 0;
    bucket.lastActiveDate = days[Math.min(days.length - 1, 3)] || today;
    bucket.percentage = Math.round((bucket.completedTopics / Math.max(1, bucket.totalTopics)) * 100);
    subjectProgress[chapter.subject] = bucket;
  }

  const studentSyllabusRecords: StudentSyllabusProgress[] = [
    {
      studentId: student.id,
      institutionId: input.institutionCode,
      studentName: student.name,
      schoolConnectId: student.schoolConnectId,
      avatar: student.avatar || '',
      targetExam: (student.targetExam as StudentSyllabusProgress['targetExam']) || 'Boards',
      standardClass: student.standardClass,
      enrolledBatch: student.batchId,
      enrolledBatchName: student.batchName,
      subjectProgress,
      chapters: studentChapters,
    },
    // Classmates: a tracker for everyone in the section, so the teacher's and
    // the principal's "syllabus progress" panels are not one row.
    ...classmates.slice(0, 14).map((mate, index) => {
      const own = studentChapters.map((chapter, chapterIndex) => ({
        ...chapter,
        id: id(`sch_${index + 2}_${chapterIndex + 1}`),
        status: (chapterIndex < 2 + (index % 4) ? 'Completed' : chapterIndex % 3 === 0 ? 'In Progress' : 'Not Started') as SyllabusChapter['status'],
      }));
      return {
        studentId: mate.id,
        institutionId: input.institutionCode,
        studentName: mate.name,
        schoolConnectId: mate.schoolConnectId,
        avatar: mate.avatar || '',
        targetExam: 'Boards' as const,
        standardClass: student.standardClass,
        enrolledBatch: student.batchId,
        enrolledBatchName: student.batchName,
        subjectProgress: {},
        chapters: own,
      } satisfies StudentSyllabusProgress;
    }),
  ];

  /* — Papers: the campus already built a handful; add a full series, then
       give the demo student a real twelve-week history --------------------- */
  const tests: Test[] = papers.map((paper) => ({
    id: String(paper.id),
    title: String(paper.title),
    durationMinutes: Number(paper.duration_minutes) || 60,
    totalMarks: Number(paper.total_marks) || 40,
    targetExam: (paper.target_exam as Test['targetExam']) || 'CBSE',
    testType: (paper.test_type as Test['testType']) || 'Unit Test',
    subject: (paper.subject as Test['subject']) || 'All',
    instructions: (paper.instructions as string[]) || [],
    questions: [],
    authorName: String(paper.author_name || teacher.name),
    authorId: teacher.schoolConnectId,
    institutionId: input.institutionCode,
    standardClass: String(paper.standard_class || student.standardClass),
    classLevel: String(paper.class_level || student.standardClass),
    batchIds: (paper.batch_ids as string[]) || [],
    status: 'published',
    isPublic: false,
    questionCount: 10,
    createdAt: String(paper.created_at || isoAt(today, 6)),
    difficulty: 'Moderate',
    attemptsCount: 0,
    avgScore: 0,
  } as unknown as Test));

  const extraPapers: Array<{ title: string; subject: string; marks: number; minutes: number; type: Test['testType']; exam: Test['targetExam'] }> = [
    { title: 'JEE Main 2027 All India Open CBT Mock — 01', subject: 'All', marks: 300, minutes: 180, type: 'Full Mock', exam: 'JEE Main' },
    { title: 'JEE Main 2027 All India Open CBT Mock — 02', subject: 'All', marks: 300, minutes: 180, type: 'Full Mock', exam: 'JEE Main' },
    { title: 'NEET UG 2027 Full Length Mock — 01', subject: 'All', marks: 720, minutes: 200, type: 'Full Mock', exam: 'NEET UG' },
    { title: 'Physics — Ray Optics Chapter Test', subject: 'Physics', marks: 30, minutes: 45, type: 'Chapter Test', exam: 'Boards' },
    { title: 'Chemistry — Electrochemistry Chapter Test', subject: 'Chemistry', marks: 30, minutes: 45, type: 'Chapter Test', exam: 'Boards' },
    { title: 'Mathematics — Integrals Chapter Test', subject: 'Mathematics', marks: 30, minutes: 45, type: 'Chapter Test', exam: 'Boards' },
    { title: 'JEE Main PYQ Paper — 2025 Shift 1', subject: 'All', marks: 300, minutes: 180, type: 'PYQ Paper', exam: 'JEE Main' },
    { title: 'JEE Main PYQ Paper — 2024 Shift 2', subject: 'All', marks: 300, minutes: 180, type: 'PYQ Paper', exam: 'JEE Main' },
    { title: 'AI Booster — Weak Topics (Physics)', subject: 'Physics', marks: 20, minutes: 15, type: 'AI Booster', exam: 'Boards' },
    { title: 'Part Test 2 — Mechanics + Optics', subject: 'Physics', marks: 80, minutes: 90, type: 'Part Test', exam: 'JEE Main' },
  ];
  extraPapers.forEach((spec, index) => {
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
      questions: [],
      authorName: teacher.name,
      authorId: teacher.schoolConnectId,
      institutionId: input.institutionCode,
      standardClass: student.standardClass,
      classLevel: student.standardClass,
      batchIds: [student.batchId],
      status: 'published',
      isPublic: true,
      questionCount: 10,
      createdAt: isoAt(days[Math.min(days.length - 1, 20 + index)], 6),
      difficulty: 'Moderate',
      attemptsCount: 0,
      avgScore: 0,
    } as unknown as Test);
  });

  /** Twelve weeks of attempts for the demo student — the analytics screens
      compute growth, accuracy and percentile straight off these rows. */
  const testAttempts: TestAttempt[] = [];
  const attemptPapers = tests.filter((test) => (test.batchIds || []).includes(student.batchId) || test.testType === 'Full Mock' || test.testType === 'PYQ Paper');
  // Every school day in the window: a real twelve-day history is what makes the
  // analytics, the scorecard list and the parent's reports mean something.
  /* — Question bank -------------------------------------------------------
       The demo has no server-side PYQ import, so the bank used to be the seven
       sample questions from mockData — "0% of 7 questions" on the analytics
       page and an empty PYQ explorer. Ninety questions across the three senior
       subjects is enough to exercise search, chapter filters, bookmarks and
       the coverage maths. */
  const questionChapters: Record<string, string[]> = {
    Physics: ['Ray Optics and Optical Instruments', 'Current Electricity', 'Electrostatic Potential and Capacitance', 'Wave Optics', 'Moving Charges and Magnetism', 'Dual Nature of Radiation and Matter'],
    Chemistry: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'Coordination Compounds', 'Aldehydes, Ketones and Carboxylic Acids', 'Biomolecules'],
    Mathematics: ['Integrals', 'Application of Derivatives', 'Matrices', 'Determinants', 'Three Dimensional Geometry', 'Probability'],
  };
  const questions: Question[] = [];
  (['Physics', 'Chemistry', 'Mathematics'] as SubjectName[]).forEach((subject) => {
    const chapters = questionChapters[subject];
    for (let index = 0; index < 30; index += 1) {
      const chapter = chapters[index % chapters.length];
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
        standardClass: 'Class 11',
        classLevel: 'Class 11',
        unit: subject === 'Mathematics' ? 'ALGEBRA & CALCULUS' : subject === 'Chemistry' ? 'PHYSICAL CHEMISTRY' : 'ELECTRICITY & OPTICS',
      });
    }
  });

  const historyDays = days.slice(0, 15);
  historyDays.forEach((day, index) => {
    const paper = attemptPapers[index % Math.max(1, attemptPapers.length)];
    if (!paper) return;
    const total = paper.totalMarks || 100;
    const accuracyBase = 52 + Math.round(random() * 30) + Math.min(10, index * 2);
    const accuracy = clamp(accuracyBase, 35, 96);
    const attempted = 10;
    const correct = clamp(Math.round((accuracy / 100) * attempted), 2, attempted);
    const score = Math.round((correct / attempted) * total);
    testAttempts.push({
      id: id(`try_stu_${index + 1}`),
      testId: paper.id,
      testTitle: paper.title,
      userId: student.id,
      userName: student.name,
      userSchoolConnectId: student.schoolConnectId,
      institutionId: input.institutionCode,
      // The student's OWN track, not the paper's: an attempt shows up in the
      // JEE Main analytics only if it is tagged with the exam they are on.
      targetExam: (student.targetExam as TestAttempt['targetExam']) || paper.targetExam,
      startedAt: isoAt(day, 9 + (index % 4)),
      completedAt: isoAt(day, 11 + (index % 4)),
      totalQuestions: attempted,
      attemptedQuestions: attempted,
      correctAnswers: correct,
      incorrectAnswers: attempted - correct,
      unattempted: 0,
      score,
      maxScore: total,
      accuracy,
      percentile: clamp(48 + index * 3 + Math.round(random() * 8), 40, 99),
      timeSpentSeconds: (paper.durationMinutes || 60) * 60 - 300,
      subjectScores: {
        Physics: { attempted: 4, correct: Math.min(4, correct), score: Math.round((Math.min(4, correct) / 4) * 25), total: 25 },
        Chemistry: { attempted: 3, correct: Math.max(0, correct - 2), score: Math.round((Math.max(0, correct - 2) / 3) * 25), total: 25 },
        Mathematics: { attempted: 3, correct: Math.max(0, correct - 4), score: Math.round((Math.max(0, correct - 4) / 3) * 25), total: 25 },
      },
      /**
       * A filled response sheet. The analytics page derives "PYQ coverage" and
       * "latest-answer accuracy" from these ids — an empty object meant every
       * coverage counter read 0% no matter how many attempts existed.
       */
      questionResponses: Object.fromEntries(
        questions
          .filter((question) => question.subject === (paper.subject === 'All' ? 'Physics' : (paper.subject as SubjectName)))
          .slice(0, 10)
          .map((question, responseIndex) => [
            question.id,
            {
              selectedOption: responseIndex < correct ? question.correctOptionIndex : (question.correctOptionIndex + 1) % 4,
              isMarkedForReview: false,
              status: 'answered',
              timeSpentSeconds: 45 + responseIndex * 12,
              isCorrect: responseIndex < correct,
            },
          ])
      ),
    } as unknown as TestAttempt);
  });

  // Classmates: a spread of attempts, so the school's analytics are not one row.
  classmates.slice(0, 20).forEach((mate, index) => {
    const paper = attemptPapers[index % Math.max(1, attemptPapers.length)];
    if (!paper) return;
    const accuracy = clamp(40 + Math.round(random() * 50), 30, 98);
    const correct = Math.max(1, Math.round((accuracy / 100) * 10));
    testAttempts.push({
      id: id(`try_mate_${index + 1}`),
      testId: paper.id,
      testTitle: paper.title,
      userId: mate.id,
      userName: mate.name,
      userSchoolConnectId: mate.schoolConnectId,
      institutionId: input.institutionCode,
      targetExam: paper.targetExam,
      startedAt: isoAt(days[Math.min(days.length - 1, index + 1)], 10),
      completedAt: isoAt(days[Math.min(days.length - 1, index + 1)], 12),
      totalQuestions: 10,
      attemptedQuestions: 10,
      correctAnswers: correct,
      incorrectAnswers: 10 - correct,
      unattempted: 0,
      score: Math.round((correct / 10) * (paper.totalMarks || 100)),
      maxScore: paper.totalMarks || 100,
      accuracy,
      percentile: clamp(40 + Math.round(random() * 55), 35, 99),
      timeSpentSeconds: (paper.durationMinutes || 60) * 60 - 420,
      subjectScores: {},
      questionResponses: {},
    } as TestAttempt);
  });

  /* — Bookmarks: real-looking PYQ saves with notes ------------------------- */
  const bookmarkSpecs: Array<{ subject: SubjectName; chapter: string; note: string; tag: string }> = [
    { subject: 'Physics', chapter: 'Ray Optics and Optical Instruments', note: 'Sign convention yaad rakhna — mirror aur lens dono.', tag: 'High Yield' },
    { subject: 'Physics', chapter: 'Current Electricity', note: 'Wheatstone bridge ka balanced condition.', tag: 'Tricky' },
    { subject: 'Physics', chapter: 'Wave Optics', note: 'YDSE fringe width ka formula.', tag: 'Formula' },
    { subject: 'Chemistry', chapter: 'Electrochemistry', note: 'Nernst equation — concentration cell me sign.', tag: 'Formula' },
    { subject: 'Chemistry', chapter: 'Chemical Kinetics', note: 'First order half-life independent of concentration.', tag: 'High Yield' },
    { subject: 'Mathematics', chapter: 'Integrals', note: 'King property: ∫a→b f(x) = ∫a→b f(a+b−x).', tag: 'Exam Trick' },
    { subject: 'Mathematics', chapter: 'Application of Derivatives', note: 'Maxima/minima: second derivative test.', tag: 'Concept' },
    { subject: 'Mathematics', chapter: 'Three Dimensional Geometry', note: 'Shortest distance between skew lines.', tag: 'Revision' },
    { subject: 'Physics', chapter: 'Electrostatic Potential and Capacitance', note: 'Series/parallel capacitor shortcut.', tag: 'Formula' },
    { subject: 'Chemistry', chapter: 'Coordination Compounds', note: 'CFSE aur colour — ligand strength order.', tag: 'Tricky' },
  ];
  const bookmarks: BookmarkItem[] = bookmarkSpecs.map((spec, index) => ({
    id: id(`bm_${index + 1}`),
    userId: student.id,
    questionId: id(`bm_q_${index + 1}`),
    question: demoQuestion(id(`bm_q_${index + 1}`), spec.subject, spec.chapter, index),
    note: spec.note,
    tag: spec.tag,
    savedAt: isoAt(days[Math.min(days.length - 1, index + 1)], 18),
  }));

  /* — Daily goals: this week, mixed done/pending -------------------------- */
  const goalTitles: Array<{ title: string; unit: string; category: DailyGoal['category']; target: number }> = [
    { title: 'Solve PYQs of Ray Optics', unit: 'questions', category: 'PYQs', target: 20 },
    { title: 'Revise Integrals formulas', unit: 'formulas', category: 'Formula Practice', target: 15 },
    { title: 'Read NCERT — Electrochemistry', unit: 'pages', category: 'NCERT Reading', target: 12 },
    { title: 'Attempt one chapter test', unit: 'tests', category: 'Mock Test', target: 1 },
    { title: 'Revise weak topics from last mock', unit: 'topics', category: 'Revision', target: 4 },
  ];
  /**
   * Two goals a day for the last week: every past day COMPLETE (so the streak
   * is a real, visible number), today honest — one done, one half-way, which is
   * also the state that shows what "Mark done" does when a visitor clicks it.
   * A demo where every counter reads 0 teaches nothing about the feature.
   */
  const dailyGoals: DailyGoal[] = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    for (let slot = 0; slot < 2; slot += 1) {
      const spec = goalTitles[(dayIndex + slot) % goalTitles.length];
      const target = spec.target;
      const isToday = dayIndex === 0;
      const completed = !isToday ? target : slot === 0 ? target : Math.max(1, Math.floor(target * 0.6));
      dailyGoals.push({
        id: id(`goal_${dayIndex + 1}_${slot + 1}`),
        userId: student.id,
        date: days[dayIndex] || today,
        title: spec.title,
        targetCount: target,
        completedCount: completed,
        unit: spec.unit,
        isDone: completed >= target,
        category: spec.category,
      });
    }
  }

  /* — Flashcards: three decks, some due for revision ---------------------- */
  const cardSpecs: Array<[string, SubjectName, string, string, string]> = [
    ['Ray Optics', 'Physics', 'Focal length of a plane mirror?', 'Infinite — it is not a converging surface.', '1/f = 0'],
    ['Ray Optics', 'Physics', 'Lens maker formula', '1/f = (μ−1)(1/R1 − 1/R2)', '1/f = (μ−1)(1/R1 − 1/R2)'],
    ['Ray Optics', 'Physics', 'Power of a lens', 'P = 1/f (metres), unit dioptre (D)', 'P = 1/f'],
    ['Electrostatics', 'Physics', 'Electric field inside a conductor', 'Zero in electrostatic equilibrium.', 'E = 0'],
    ['Electrostatics', 'Physics', 'Capacitance of a parallel plate capacitor', 'C = ε₀A/d (with dielectric: kε₀A/d)', 'C = ε₀A/d'],
    ['Electrostatics', 'Physics', 'Energy stored in a capacitor', 'U = ½CV² = ½QV = Q²/2C', 'U = ½CV²'],
    ['Integrals', 'Mathematics', '∫ dx / (x² + a²)', '(1/a) tan⁻¹(x/a) + C', '∫ dx/(x²+a²)'],
    ['Integrals', 'Mathematics', 'Integration by parts order', 'ILATE — inverse, log, algebraic, trig, exponential', 'ILATE'],
    ['Integrals', 'Mathematics', '∫ eˣ (f(x) + f′(x)) dx', 'eˣ f(x) + C', 'eˣ(f + f′)'],
    ['Matrices', 'Mathematics', 'Determinant of a triangular matrix', 'Product of the diagonal entries.', '|A| = Π aᵢᵢ'],
    ['Matrices', 'Mathematics', 'When does a matrix have no inverse?', 'When its determinant is zero (singular).', '|A| = 0'],
    ['Kinetics', 'Chemistry', 'Half-life of a first-order reaction', 't₁/₂ = 0.693/k — independent of concentration.', 't½ = 0.693/k'],
    ['Kinetics', 'Chemistry', 'Arrhenius equation', 'k = A e^(−Ea/RT)', 'k = A e^(−Ea/RT)'],
    ['Electrochemistry', 'Chemistry', 'Faraday constant', 'F = 96500 C/mol', 'F = 96500'],
    ['Electrochemistry', 'Chemistry', 'Nernst equation (25 °C)', 'E = E° − (0.0591/n) log Q', 'E = E° − 0.0591/n log Q'],
    ['Organic', 'Chemistry', 'Markovnikov rule', 'H adds to the carbon with more hydrogens.', 'Markovnikov'],
  ];
  const flashcards: Flashcard[] = cardSpecs.map(([deck, subject, front, back, formula], index) => ({
    id: id(`fc_${index + 1}`),
    userId: student.id,
    deck,
    subject,
    front,
    back,
    formula,
    examTag: 'JEE Main',
    difficulty: (index % 3 === 0 ? 'High Yield' : index % 3 === 1 ? 'Frequently Asked' : 'Tricky Concept') as Flashcard['difficulty'],
    dueAt: index % 4 === 0 ? isoAt(today, 8) : isoAt(days[Math.min(days.length - 1, index + 1)], 9),
    intervalDays: index % 4 === 0 ? 0 : 2 + (index % 5),
    repetitions: index % 4 === 0 ? 0 : 1 + (index % 4),
    ease: 2.5,
    lapses: index % 4 === 0 ? 1 : 0,
    lastReviewedAt: index % 4 === 0 ? undefined : isoAt(days[Math.min(days.length - 1, index + 2)], 20),
    mastered: index % 5 === 0,
    createdAt: isoAt(days[Math.min(days.length - 1, 20)], 18),
  }));

  /* — Study sessions: the heatmap needs a month of effort ----------------- */
  const studySessions: StudySession[] = [];
  for (let dayIndex = 0; dayIndex < 30; dayIndex += 1) {
    const day = days[Math.min(days.length - 1, dayIndex)] || today;
    const count = 1 + (dayIndex % 2);
    for (let slot = 0; slot < count; slot += 1) {
      const startHour = [7, 16, 19, 21][(dayIndex + slot) % 4];
      const minutes = 25 + Math.round(random() * 65);
      const subject = pick(['Physics', 'Chemistry', 'Mathematics', 'Physics', 'Mathematics'] as SubjectName[]);
      studySessions.push({
        id: id(`ss_${dayIndex + 1}_${slot + 1}`),
        userId: student.id,
        day,
        startHour,
        weekday: new Date(Date.parse(`${day}T00:00:00Z`)).getUTCDay(),
        minutes,
        subject,
        topic: pick(['PYQ practice', 'Revision', 'Numericals', 'Flashcards', 'Concept reading']),
        source: (slot === 0 ? 'focus_timer' : 'study_log') as StudySession['source'],
        startedAt: isoAt(day, startHour),
      });
    }
  }

  /* — Friends: classmates, accepted + one pending ------------------------ */
  const friends: FriendEntry[] = classmates.slice(0, 9).map((mate, index) => ({
    id: `${student.id}--${mate.id}`,
    userId: student.id,
    friendId: mate.id,
    friendName: mate.name,
    friendSchoolConnectId: mate.schoolConnectId,
    friendRole: 'student' as const,
    friendAvatar: mate.avatar || '',
    status: index === 8 ? ('outgoing' as const) : ('friends' as const),
    requestedAt: isoAt(days[Math.min(days.length - 1, index + 1)], 17),
    since: index === 8 ? undefined : isoAt(days[Math.min(days.length - 1, index + 4)], 17),
    todayMinutes: 20 + ((index * 13) % 90),
  }));

  /* — Study groups ------------------------------------------------------- */
  const groupMembers = classmates.slice(0, 6).map((mate) => ({ id: mate.id, name: mate.name, avatar: mate.avatar || '', role: 'student' as const }));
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
        { id: id('sga_1'), text: 'Kal Current Electricity ke 10 numericals post honge. Cop y ready rakho.', authorName: teacher.name, at: isoAt(days[Math.min(days.length - 1, 1)], 19) },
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
      ],
      targetExam: 'JEE Main',
      createdAt: isoAt(days[Math.min(days.length - 1, 12)], 19),
    },
    {
      id: id('sg_boards'),
      userId: classmates[2]?.id || student.id,
      name: 'Class 11 Boards + JEE Balance',
      subject: 'General',
      description: 'Boards aur JEE dono ka time-table. Har Sunday plan review.',
      joinCode: 'BALANCE',
      isPrivate: true,
      memberIds: [student.id, ...groupMembers.slice(0, 3).map((m) => m.id)],
      members: [{ id: student.id, name: student.name, avatar: student.avatar || '', role: 'student' as const }, ...groupMembers.slice(0, 3)],
      announcements: [],
      targetExam: 'Boards',
      createdAt: isoAt(days[Math.min(days.length - 1, 18)], 17),
    },
  ];

  /* — Forum: threads with real replies ----------------------------------- */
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
      createdAt: isoAt(days[Math.min(days.length - 1, 2)], 20),
      upvotes: [classmates[0]?.id || '', classmates[1]?.id || ''].filter(Boolean),
      views: 84,
      isPinned: false,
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
          createdAt: isoAt(days[Math.min(days.length - 1, 1)], 9),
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
          createdAt: isoAt(days[Math.min(days.length - 1, 0)], 8),
          upvotes: [student.id],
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
      createdAt: isoAt(days[Math.min(days.length - 1, 4)], 18),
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
          createdAt: isoAt(days[Math.min(days.length - 1, 3)], 10),
          upvotes: [student.id, classmates[0]?.id || ''].filter(Boolean),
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
      createdAt: isoAt(days[Math.min(days.length - 1, 5)], 19),
      upvotes: [student.id],
      views: 63,
      replies: [],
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
      createdAt: isoAt(days[Math.min(days.length - 1, 6)], 7),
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
          text: 'Ghara akele padhne ka time kaise manage karein? Weekly plan ka print mil sakta hai?',
          createdAt: isoAt(days[Math.min(days.length - 1, 5)], 21),
          upvotes: [student.id],
        },
      ],
    },
  ];

  /* — Book store: the school's own teachers sell (and give away) material -- */
  const storeSpecs: Array<{ title: string; kind: ResourceItem['contentType']; tag: string; price: string; subject: SubjectName | undefined; free?: boolean }> = [
    { title: 'Ray Optics — 100 High-Yield Questions with Solutions', kind: 'Practice Set', tag: 'Physics · Class 12', price: '₹149', subject: 'Physics' },
    { title: 'Integrals — Formula Sheet + 50 Solved Sums', kind: 'Formula Sheet', tag: 'Mathematics · Class 12', price: 'Free', subject: 'Mathematics', free: true },
    { title: 'Electrochemistry — Complete Revision Notes', kind: 'Notes', tag: 'Chemistry · Class 12', price: '₹99', subject: 'Chemistry' },
    { title: 'JEE Main Physics — Chapter-wise PYQ Bank (2015–2026)', kind: 'Practice Set', tag: 'JEE Main', price: '₹299', subject: 'Physics' },
    { title: 'Class 11 Mathematics — Half-Yearly Sample Papers (5 sets)', kind: 'Practice Set', tag: 'Mathematics · Class 11', price: '₹199', subject: 'Mathematics' },
    { title: 'Organic Chemistry Reaction Map — Wall Chart', kind: 'Concept Map', tag: 'Chemistry', price: 'Free', subject: 'Chemistry', free: true },
    { title: 'Class 10 Science — Board Pattern Sample Papers', kind: 'Practice Set', tag: 'Science · Class 10', price: '₹149', subject: 'Science' },
    { title: 'English Writing Skills — Letters, Notices, Reports', kind: 'Guide', tag: 'English · Classes 6–12', price: '₹79', subject: undefined },
    { title: 'NEET Biology — Diagram Practice Book', kind: 'Book', tag: 'Biology · NEET', price: '₹249', subject: 'Biology' },
    { title: 'Class 11 PCM — Full Year Revision Plan (PDF)', kind: 'Guide', tag: 'All subjects · Class 11', price: 'Free', subject: undefined, free: true },
    { title: 'Physics Numericals — Daily Drill (30 days)', kind: 'Revision Paper', tag: 'Physics · Class 11', price: '₹129', subject: 'Physics' },
    { title: 'Study Group Starter Kit — Timetable + Goal Sheets', kind: 'Course', tag: 'Study skills', price: 'Free', subject: undefined, free: true },
  ];
  const marketplaceItems: ResourceItem[] = storeSpecs.map((spec, index) => {
    const author = faculty[index % Math.max(1, faculty.length)] || teacher;
    return {
      id: id(`store_${index + 1}`),
      title: spec.title,
      tag: spec.tag,
      price: spec.price,
      downloads: 40 + ((index * 37) % 900),
      rating: Number((4.2 + ((index * 7) % 8) / 10).toFixed(1)),
      authorName: author.name,
      authorId: author.id,
      createdAt: isoAt(days[Math.min(days.length - 1, 8 + index)], 11),
      contentType: spec.kind,
      subject: spec.subject,
      description: `${spec.title} — prepared by ${author.name} for this school's students.`,
      topics: spec.subject ? [spec.subject] : ['Study skills'],
      isFree: Boolean(spec.free),
      /**
       * The Store's browse rule is `storeVisible === true` + not rejected
       * (`lib/storeScope.ts`). Without these two flags the twelve items existed
       * and were invisible — the Book Store said "0 materials" while the library
       * behind it was full.
       */
      storeVisible: true,
      approvalStatus: 'approved',
      sellerId: author.id,
      classLevel: spec.tag.match(/Class (\d+)/)?.[0] || 'Class 11',
      totalRatings: 10 + ((index * 7) % 60),
      isBundled: false,
    } as unknown as ResourceItem;
  });

  /* — Teacher / institute library uploads --------------------------------
     Library and Mind Maps read `marketplaceItems` and show only real uploads
     (never bundled rows). The twelve store listings above are one upload per
     subject at best, so both screens still said "no mind map yet". Every
     chapter the school actually teaches gets an upload here — a one-page
     concept map drawn as an inline SVG, plus notes and (for PCM) a formula
     sheet. School-scoped: only this school's students can read them. */
  const CLASS_STAGE: Array<{ classLevel: string; stage: 'middle' | 'secondary' | 'senior' }> = [
    { classLevel: 'Class 6', stage: 'middle' },
    { classLevel: 'Class 7', stage: 'middle' },
    { classLevel: 'Class 8', stage: 'middle' },
    { classLevel: 'Class 9', stage: 'secondary' },
    { classLevel: 'Class 10', stage: 'secondary' },
    { classLevel: 'Class 11', stage: 'senior' },
    { classLevel: 'Class 12', stage: 'senior' },
  ];
  const LIBRARY_SUBJECTS = {
    middle: ['Science', 'Mathematics'],
    secondary: ['Science', 'Mathematics'],
    senior: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  } as const;

  /**
   * A mind map is really an uploaded image. The demo has no file storage, so
   * the picture is drawn as an SVG data URL — it renders in the same <img>,
   * zooms the same way, and needs no network. Text is escaped because chapter
   * titles contain `&` and `?`.
   */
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
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1150 720" width="1150" height="720"><rect width="1150" height="720" fill="#020617"/><text x="575" y="52" fill="#94a3b8" font-family="Segoe UI,Arial" font-size="15" text-anchor="middle">${esc(subject)} · one-page revision map · Sunrise Public School (Demo)</text><g><rect x="270" y="315" rx="16" width="610" height="95" fill="#1e1b4b" stroke="#8b5cf6" stroke-width="2"/><text x="575" y="355" fill="#f8fafc" font-family="Segoe UI,Arial" font-size="24" font-weight="bold" text-anchor="middle">${esc(chapter.length > 44 ? `${chapter.slice(0, 43)}…` : chapter)}</text><text x="575" y="385" fill="#c4b5fd" font-family="Segoe UI,Arial" font-size="15" text-anchor="middle">Chapter overview</text></g>${nodes}<text x="575" y="690" fill="#475569" font-family="Segoe UI,Arial" font-size="13" text-anchor="middle">Demo upload — teacher confirms every diagram before it goes live.</text></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  const libraryItems: ResourceItem[] = [];
  CLASS_STAGE.forEach(({ classLevel, stage }) => {
    (LIBRARY_SUBJECTS[stage] as readonly string[]).forEach((subject) => {
      const chapters = CHAPTERS[stage][subject] || [];
      chapters.forEach((chapter, chapterIndex) => {
        const author = faculty[(chapterIndex + classLevel.length) % Math.max(1, faculty.length)] || teacher;
        const base = `${classLevel.toLowerCase().replace(/\s+/g, '')}_${subject.slice(0, 3).toLowerCase()}_${chapterIndex + 1}`;
        const scope = {
          classLevel,
          chapter,
          chapterNumber: chapterIndex + 1,
          subject: subject as SubjectName,
          authorName: author.name,
          authorId: author.id,
          audience: 'school' as const,
          schoolId: input.institutionCode,
          institutionId: input.institutionCode,
          isBundled: false,
          isFree: true,
          price: 'Free',
          storeVisible: false, // library uploads, not shop listings
          createdAt: isoAt(days[Math.min(days.length - 1, 4 + (chapterIndex % 10))], 10),
        };
        libraryItems.push({
          ...scope,
          id: id(`map_${base}`),
          title: `${chapter} — mind map`,
          tag: `${subject} · ${classLevel}`,
          downloads: 12 + ((chapterIndex * 13) % 90),
          rating: 4.4,
          contentType: 'Concept Map',
          description: `One-page revision map of ${chapter} for ${classLevel} ${subject}. Print it, stick it over your desk, and tick the five branches you can already explain.`,
          topics: ['Definition', 'Key formula', 'Solved example', 'Common mistake', 'PYQ link'],
          url: mindMapUrl(subject, chapter),
        } as unknown as ResourceItem);
        libraryItems.push({
          ...scope,
          id: id(`notes_${base}`),
          title: `${chapter} — class notes`,
          tag: `${subject} · ${classLevel}`,
          downloads: 18 + ((chapterIndex * 11) % 70),
          rating: 4.5,
          contentType: 'Notes',
          description: `Board-written notes for ${chapter}, with the derivations the teacher actually did in class and the examples marked "must revise".`,
          topics: [chapter],
          sections: [
            { heading: 'What this chapter is really about', points: [`${chapter} in one line`, 'Which earlier chapters it builds on'] },
            { heading: 'Board work', points: ['Main derivation / definition', 'Two solved examples', 'Diagram to redraw from memory'] },
            { heading: 'Before the test', points: ['PYQ pattern', 'Three mistakes to avoid'] },
          ],
        } as unknown as ResourceItem);
        if (stage === 'senior' && ['Physics', 'Chemistry', 'Mathematics'].includes(subject)) {
          libraryItems.push({
            ...scope,
            id: id(`formula_${base}`),
            title: `${chapter} — formula sheet`,
            tag: `${subject} · ${classLevel}`,
            downloads: 25 + ((chapterIndex * 9) % 60),
            rating: 4.7,
            contentType: 'Formula Sheet',
            description: `Every formula of ${chapter} on one page: statement, symbol meanings, and the unit each answer must come out in.`,
            topics: [chapter],
            sections: [
              { heading: 'Formula', points: ['Main relation', 'Special cases', 'Approximation used in numericals'] },
              { heading: 'Units & dimensions', points: ['SI unit of each quantity'] },
            ],
          } as unknown as ResourceItem);
        }
      });
    });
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
