/**
 * Client-side mirror of the AI Study Tools catalogue.
 *
 * The prompts and the authoritative list live on the server
 * (`src/server/freeaiStudy.ts`) — the browser only needs the id, label, hint and
 * output kind to render the picker and the right result view.
 * `src/server/__tests__/freeaiStudy.test.ts` fails if these two lists ever
 * drift apart, so adding a tool means editing both files (and nothing else).
 */

export const STUDY_TOOL_IDS = [
  'explain',
  'notes',
  'summary',
  'flashcards',
  'quiz',
  'solve',
  'exam-questions',
  'formula-sheet',
  'mnemonics',
  'eli5',
] as const;

export type StudyToolId = (typeof STUDY_TOOL_IDS)[number];

/** `text` = rich text, `quiz` = MCQ cards, `flashcards` = flip cards. */
export type StudyToolKind = 'text' | 'quiz' | 'flashcards';

export interface StudyToolMeta {
  id: StudyToolId;
  label: string;
  hint: string;
  kind: StudyToolKind;
  /** Shown above the input box — what the student should type. */
  placeholder: string;
  /** Only relevant for quiz / flashcards. */
  countable?: boolean;
}

export const STUDY_TOOLS: readonly StudyToolMeta[] = [
  {
    id: 'explain',
    label: 'Explain',
    hint: 'Concept, examples aur common mistake ke saath',
    kind: 'text',
    placeholder: 'e.g. Kirchhoff’s laws, or “why does a body float?”',
  },
  {
    id: 'notes',
    label: 'Note Taker',
    hint: 'Exam-ready structured notes',
    kind: 'text',
    placeholder: 'e.g. Aldehydes and Ketones — full chapter notes',
  },
  {
    id: 'summary',
    label: 'Summary',
    hint: 'Last-minute revision wrap-up',
    kind: 'text',
    placeholder: 'e.g. Photosynthesis — 2 minute revision',
  },
  {
    id: 'flashcards',
    label: 'Flashcards',
    hint: 'Front/back cards — deck me save bhi kar sakte ho',
    kind: 'flashcards',
    placeholder: 'e.g. Periodic table trends',
    countable: true,
  },
  {
    id: 'quiz',
    label: 'Quiz',
    hint: 'MCQs with answers aur explanations',
    kind: 'quiz',
    placeholder: 'e.g. Rotational motion — mixed difficulty',
    countable: true,
  },
  {
    id: 'solve',
    label: 'Step-by-Step Solve',
    hint: 'Numerical ya derivation, har step ke saath',
    kind: 'text',
    placeholder: 'e.g. A block of mass 2 kg on a 30° incline, μ = 0.2. Find acceleration.',
  },
  {
    id: 'exam-questions',
    label: 'Exam Questions',
    hint: 'Exam-pattern practice set with answer key',
    kind: 'text',
    placeholder: 'e.g. Thermodynamics — 5 exam-level questions',
    countable: true,
  },
  {
    id: 'formula-sheet',
    label: 'Formula Sheet',
    hint: 'Saare formulae, symbols aur units ek jagah',
    kind: 'text',
    placeholder: 'e.g. Ray Optics — all formulae',
  },
  {
    id: 'mnemonics',
    label: 'Mnemonics',
    hint: 'Yaad rakhne ke tricks aur stories',
    kind: 'text',
    placeholder: 'e.g. Remember the reactivity series',
  },
  {
    id: 'eli5',
    label: 'Explain Like I’m 5',
    hint: 'Bilkul simple bhasha mein',
    kind: 'text',
    placeholder: 'e.g. What is quantum entanglement?',
  },
] as const;

export function studyToolMeta(id: StudyToolId): StudyToolMeta {
  return (STUDY_TOOLS.find((t) => t.id === id) || STUDY_TOOLS[0]) as StudyToolMeta;
}

export const STUDY_LANGUAGES = [
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'english', label: 'English' },
  { id: 'hindi', label: 'हिंदी' },
] as const;

export type StudyLanguageId = (typeof STUDY_LANGUAGES)[number]['id'];
