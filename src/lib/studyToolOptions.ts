/**
 * Where the Subject and Level dropdowns get their values from.
 *
 * Nothing about a student's subjects or class is hardcoded. The options are
 * derived from what the app already knows about the signed-in user:
 *
 *   - `profile.subjects`        subjects picked at onboarding
 *   - `syllabus` chapters       subjects they are actually tracking
 *   - `profile.standardClass`   their class ("Class 12", "Dropper Batch", …)
 *   - `profile.targetExam`      their exam ("JEE Main", "NEET UG", …)
 *
 * …plus anything the student adds themselves. Custom entries persist in
 * localStorage, keyed per user, so one account's additions never leak into
 * another's.
 *
 * These are pure functions (storage injected/guarded) so they can be unit-tested
 * without a browser.
 */

export interface StudyOptionSource {
  /** `UserProfile.subjects` — set at onboarding (usually only for teachers). */
  profileSubjects?: readonly (string | undefined | null)[];
  /** `UserProfile.subject` — a teacher's single primary subject. */
  profileSubject?: string | null;
  /** Subject keys of `subjectScores` across the student's test attempts. */
  attemptSubjects?: readonly (string | undefined | null)[];
  /** Subjects of the PYQ / question bank rows on file. */
  questionSubjects?: readonly (string | undefined | null)[];
  /** `UserProfile.standardClass` — "Class 12", "Dropper Batch", … */
  standardClass?: string | null;
  /** `UserProfile.targetExam` — "JEE Main", "NEET UG", … */
  targetExam?: string | null;
  /** `subject` fields of the syllabus chapters on file. */
  syllabusSubjects?: readonly (string | undefined | null)[];
  /** `standardClass` fields of the syllabus chapters on file. */
  syllabusClasses?: readonly (string | undefined | null)[];
}

export interface CustomStudyOptions {
  subjects: string[];
  levels: string[];
}

const MAX_LABEL = 40;

/** Trim, cap and drop empties — a custom entry is free text from the student. */
function clean(value: unknown): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_LABEL);
}

/** Case-insensitive de-duplication that keeps the first spelling seen. */
function uniquePush(list: string[], value: unknown): void {
  const cleaned = clean(value);
  if (!cleaned) return;
  if (list.some((item) => item.toLowerCase() === cleaned.toLowerCase())) return;
  list.push(cleaned);
}

/**
 * Subjects the student actually studies: profile + syllabus, then their own
 * additions. Empty when the app knows nothing — the UI then asks them to add
 * one rather than showing a generic hardcoded list.
 */
/**
 * Ordered so the most personal evidence comes first: what the student picked,
 * what they are tracking in the syllabus, what they have actually been tested
 * on, then their own additions.
 */
export function deriveSubjects(source: StudyOptionSource, custom: readonly string[] = []): string[] {
  const out: string[] = [];
  uniquePush(out, source.profileSubject);
  (source.profileSubjects || []).forEach((s) => uniquePush(out, s));
  (source.syllabusSubjects || []).forEach((s) => uniquePush(out, s));
  (source.attemptSubjects || []).forEach((s) => uniquePush(out, s));
  (source.questionSubjects || []).forEach((s) => uniquePush(out, s));
  custom.forEach((s) => uniquePush(out, s));
  return out;
}

/**
 * Levels for this student: their class first, then their target exam, then any
 * class their syllabus is tagged with, then their own additions.
 */
export function deriveLevels(source: StudyOptionSource, custom: readonly string[] = []): string[] {
  const out: string[] = [];
  uniquePush(out, source.standardClass);
  uniquePush(out, source.targetExam);
  (source.syllabusClasses || []).forEach((c) => uniquePush(out, c));
  custom.forEach((c) => uniquePush(out, c));
  return out;
}

// ---------------------------------------------------------------------------
// localStorage persistence for the student's own additions
// ---------------------------------------------------------------------------
const STORAGE_PREFIX = 'sc_ai_study_options_';

function storageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}${userId || 'anon'}`;
}

function readStorage(userId?: string | null): CustomStudyOptions {
  try {
    if (typeof localStorage === 'undefined') return { subjects: [], levels: [] };
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return { subjects: [], levels: [] };
    const parsed = JSON.parse(raw) as Partial<CustomStudyOptions>;
    return {
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects.map(clean).filter(Boolean) : [],
      levels: Array.isArray(parsed.levels) ? parsed.levels.map(clean).filter(Boolean) : [],
    };
  } catch {
    // Private mode / disabled storage / corrupt JSON: start fresh, never crash.
    return { subjects: [], levels: [] };
  }
}

function writeStorage(userId: string | null | undefined, options: CustomStudyOptions): CustomStudyOptions {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey(userId), JSON.stringify(options));
    }
  } catch {
    /* storage unavailable — the option still works for this session */
  }
  return options;
}

/** Custom subjects + levels this student has added. */
export function loadCustomOptions(userId?: string | null): CustomStudyOptions {
  return readStorage(userId);
}

/** Add a subject (case-insensitive dedupe). Returns the full custom list. */
export function addCustomSubject(userId: string | null | undefined, subject: string): string[] {
  const current = readStorage(userId);
  const next: string[] = [];
  current.subjects.forEach((s) => uniquePush(next, s));
  uniquePush(next, subject);
  return writeStorage(userId, { ...current, subjects: next }).subjects;
}

/** Add a level/class. Returns the full custom list. */
export function addCustomLevel(userId: string | null | undefined, level: string): string[] {
  const current = readStorage(userId);
  const next: string[] = [];
  current.levels.forEach((l) => uniquePush(next, l));
  uniquePush(next, level);
  return writeStorage(userId, { ...current, levels: next }).levels;
}

// ---------------------------------------------------------------------------
// Remember the last thing the student picked (tool / language / count), so
// reopening the page does not reset them to defaults.
// ---------------------------------------------------------------------------
export interface LastStudySelection {
  toolId?: string;
  language?: string;
  count?: number;
}

const LAST_KEY = (userId?: string | null) => `${STORAGE_PREFIX}last_${userId || 'anon'}`;

export function loadLastSelection(userId?: string | null): LastStudySelection {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LAST_KEY(userId));
    const parsed = raw ? (JSON.parse(raw) as LastStudySelection) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLastSelection(userId: string | null | undefined, selection: LastStudySelection): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_KEY(userId), JSON.stringify(selection));
    }
  } catch {
    /* storage unavailable — the choice just won't be remembered */
  }
}

/** Test hook / "reset" affordance. */
export function clearCustomOptions(userId?: string | null): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey(userId));
  } catch {
    /* nothing to clear */
  }
}
