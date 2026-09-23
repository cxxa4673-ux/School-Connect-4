import type { Question, SubjectName } from '../types';

/* ExamGoal-parity PYQ browsing helpers ------------------------------------- *
 * Real banks (server/Supabase) carry no unit/must-do/structure metadata, so
 * the chapter flow DERIVES it here instead of demanding a data migration:
 * a chapter→unit map for the common JEE/NEET chapters, tag/difficulty based
 * must-do buckets, questionType based structures. Explicit fields on a
 * question always win. */

const UNIT_MAP: Partial<Record<SubjectName, Record<string, string>>> = {
  Physics: {
    'Units & Measurements': 'MECHANICS',
    'Units and Measurement': 'MECHANICS',
    'Motion in a Straight Line': 'MECHANICS',
    'Motion in a Plane': 'MECHANICS',
    'Laws of Motion': 'MECHANICS',
    'Work, Energy & Power': 'MECHANICS',
    'Work Energy & Power': 'MECHANICS',
    'Rotational Motion': 'MECHANICS',
    'System of Particles & Rotational Motion': 'MECHANICS',
    Gravitation: 'MECHANICS',
    'Ray Optics & Optical Instruments': 'OPTICS & WAVES',
    'Wave Optics': 'OPTICS & WAVES',
    Waves: 'OPTICS & WAVES',
    Oscillations: 'OPTICS & WAVES',
    'Sound Waves': 'OPTICS & WAVES',
    Electrostatics: 'ELECTRODYNAMICS',
    'Current Electricity': 'ELECTRODYNAMICS',
    'Moving Charges & Magnetism': 'ELECTRODYNAMICS',
    'Magnetism & Matter': 'ELECTRODYNAMICS',
    'Electromagnetic Induction': 'ELECTRODYNAMICS',
    'Alternating Current': 'ELECTRODYNAMICS',
    Thermodynamics: 'THERMODYNAMICS & KINETIC',
    'Kinetic Theory': 'THERMODYNAMICS & KINETIC',
    'Thermal Properties of Matter': 'THERMODYNAMICS & KINETIC',
  },
  Chemistry: {
    'Some Basic Concepts of Chemistry': 'PHYSICAL CHEMISTRY',
    Equilibrium: 'PHYSICAL CHEMISTRY',
    'Chemical Thermodynamics': 'PHYSICAL CHEMISTRY',
    Electrochemistry: 'PHYSICAL CHEMISTRY',
    'Chemical Kinetics': 'PHYSICAL CHEMISTRY',
    'Gaseous State': 'PHYSICAL CHEMISTRY',
    'Solutions & Colligative Properties': 'PHYSICAL CHEMISTRY',
    'Basic Principles of Organic Chemistry': 'ORGANIC CHEMISTRY',
    Hydrocarbons: 'ORGANIC CHEMISTRY',
    'Aldehydes, Ketones & Carboxylic Acids': 'ORGANIC CHEMISTRY',
    'Classification of Elements & Periodicity': 'INORGANIC CHEMISTRY',
    'Chemical Bonding & Molecular Structure': 'INORGANIC CHEMISTRY',
    'd- & f-Block Elements': 'INORGANIC CHEMISTRY',
    'Coordination Compounds': 'INORGANIC CHEMISTRY',
  },
  Mathematics: {
    'Sets, Relations & Functions': 'ALGEBRA',
    'Quadratic Equations': 'ALGEBRA',
    'Sequences & Series': 'ALGEBRA',
    'Matrices & Determinants': 'ALGEBRA',
    'Permutations & Combinations': 'ALGEBRA',
    'Binomial Theorem': 'ALGEBRA',
    'Straight Lines': 'COORDINATE GEOMETRY',
    Circles: 'COORDINATE GEOMETRY',
    'Conic Sections': 'COORDINATE GEOMETRY',
    '3D Geometry': 'COORDINATE GEOMETRY',
    'Limits & Derivatives': 'CALCULUS',
    Continuity: 'CALCULUS',
    'Application of Derivatives': 'CALCULUS',
    'Integrals & Area': 'CALCULUS',
    'Differential Equations': 'CALCULUS',
  },
  Biology: {
    'Cell Structure & Function': 'CELL & GENETICS',
    'Principles of Inheritance & Variation': 'CELL & GENETICS',
    'Molecular Basis of Inheritance': 'CELL & GENETICS',
    'Human Physiology': 'PHYSIOLOGY',
    'Breathing & Exchange of Gases': 'PHYSIOLOGY',
    'Body Fluids & Circulation': 'PHYSIOLOGY',
    Photosynthesis: 'PLANT PHYSIOLOGY',
    'Plant Growth & Development': 'PLANT PHYSIOLOGY',
  },
};

/** Unit grouping header (ExamGoal's "MECHANICS"-style section labels). */
export const unitOf = (q: Question): string =>
  q.unit || UNIT_MAP[q.subject]?.[q.chapter] || 'MORE TOPICS';

/** Must-do bucket flag (year-wise "Important Questions" sets). */
export const mustDoOf = (q: Question): boolean =>
  q.mustDo ??
  ((q.tags || []).includes('High Yield PYQ') ||
    (q.tags || []).includes('Must Do'));

/** Question-structure bucket for the filters sheet. */
export const structureOf = (q: Question): string | undefined =>
  q.structure ??
  (q.questionType === 'assertion_reason' ? 'Assertion Reason' : undefined);

/** Syllabus pill bucket. */
export const syllabusOf = (q: Question): 'in' | 'out' | 'reduced' =>
  q.syllabusStatus ?? 'in';

/* Demo subject -------------------------------------------------------------- *
 * A self-contained, clearly-labelled demo subject so the whole chapter flow
 * (units, must-do sets, structures, syllabus pills, progress tiles) can be
 * explored even on banks that lack rich metadata. Merged by PYQExplorer
 * whenever the bank is non-empty and does not already carry it. No
 * numerical questions on purpose: the PYQ stream's numerical form must stay
 * unique for the automated contracts. */

interface DemoSpec {
  unit: string;
  chapter: string;
  topics: [string, string];
  syllabus?: 'in' | 'out' | 'reduced';
}
const DEMO_SPECS: DemoSpec[] = [
  {
    unit: 'PROGRAMMING FUNDAMENTALS',
    chapter: 'Loops & Control Flow',
    topics: ['For/While Tracing', 'Loop Complexity'],
  },
  {
    unit: 'PROGRAMMING FUNDAMENTALS',
    chapter: 'Arrays & Strings',
    topics: ['Subarray Sums', 'String Reversal Patterns'],
  },
  {
    unit: 'DATA STRUCTURES',
    chapter: 'Stacks & Queues',
    topics: ['Balanced Parentheses', 'Queue Simulation'],
  },
  {
    unit: 'DATA STRUCTURES',
    chapter: 'Trees & Traversals',
    topics: ['Inorder/Preorder', 'Binary Search Trees'],
  },
  {
    unit: 'SYSTEMS & LOGIC',
    chapter: 'Boolean Logic & Gates',
    topics: ['Gate Equivalence', 'Truth Tables'],
    syllabus: 'reduced',
  },
  {
    unit: 'SYSTEMS & LOGIC',
    chapter: 'Number Systems',
    topics: ['Base Conversion', 'Two’s Complement'],
    syllabus: 'out',
  },
];

const mk = (
  n: number,
  spec: DemoSpec,
  topic: string,
  year: number,
  difficulty: 'Easy' | 'Medium' | 'Hard',
  kind: 'single_correct' | 'assertion_reason',
  mustDo: boolean,
  structure?: Question['structure'],
): Question => ({
  id: `demo-cs-${n}`,
  subject: 'Computer Science',
  chapter: spec.chapter,
  topic,
  examType: 'JEE Main',
  year,
  shiftOrSet: `${year} Shift ${(n % 2) + 1}`,
  questionText:
    kind === 'assertion_reason'
      ? `Assertion (A): ${topic} behaves as described in standard references.\nReason (R): The underlying invariant of ${spec.chapter} holds for every input size.`
      : `In ${spec.chapter} (${topic}), which statement is correct for a program traced on the JEE pattern syllabus?`,
  questionType: kind,
  options: [
    `${topic}: option A — linear behaviour`,
    `${topic}: option B — logarithmic behaviour`,
    `${topic}: option C — constant behaviour`,
    `${topic}: option D — quadratic behaviour`,
  ],
  correctOptionIndex: n % 4,
  explanation:
    `Demo solution for ${topic} in ${spec.chapter}: substitute the definition, ` +
    `trace one small example, and compare growth rates. Option ${String.fromCharCode(65 + (n % 4))} follows.`,
  formulaUsed: spec.chapter === 'Loop Complexity' ? 'T(n) = O(n)' : undefined,
  difficulty,
  tags: mustDo ? ['Must Do', 'Demo'] : ['Demo'],
  unit: spec.unit,
  mustDo,
  syllabusStatus: spec.syllabus ?? 'in',
  structure,
});

export const DEMO_SUBJECT: SubjectName = 'Computer Science';

export const DEMO_QUESTIONS: Question[] = (() => {
  const out: Question[] = [];
  let n = 1;
  const years = [2021, 2022, 2023, 2024, 2025, 2026];
  const diffs: Array<'Easy' | 'Medium' | 'Hard'> = [
    'Easy',
    'Medium',
    'Hard',
    'Medium',
  ];
  for (const spec of DEMO_SPECS) {
    for (let y = 0; y < years.length; y++) {
      const topic = spec.topics[y % 2];
      const kind =
        n % 7 === 0 ? ('assertion_reason' as const) : ('single_correct' as const);
      out.push(
        mk(
          n,
          spec,
          topic,
          years[y],
          diffs[(n + y) % 4],
          kind,
          y % 2 === 0,
          n % 5 === 0
            ? 'Matching Table'
            : n % 11 === 0
              ? 'Table Data'
              : undefined,
        ),
      );
      n++;
    }
  }
  return out;
})();

/** Merge the demo subject into a live bank so the whole chapter flow can be
 *  explored even before a real bank exists. PYQExplorer pairs this with an
 *  honest "No questions available yet" notice when the live bank is empty. */
export const mergeDemoQuestions = (bank: Question[]): Question[] =>
  bank.some((q) => q.subject === DEMO_SUBJECT) ? bank : [...bank, ...DEMO_QUESTIONS];
