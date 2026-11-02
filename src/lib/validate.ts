/**
 * Pure validation helpers for School-Connect IDs.
 *
 * These are deliberately framework-free so they are trivial to unit test and
 * can be reused by the UI, the data layer, and (eventually) the server.
 *
 * New IDs use eight digits (SC-STU-12345678); legacy four- and six-digit
 * IDs remain valid for existing accounts and links.
 *
 * Roles that may appear in an ID:
 *   STU = student, PAR = parent, TCH = teacher, INS = institution.
 */

export type ScIdRole = 'STU' | 'PAR' | 'TCH' | 'INS';

const ROLE_PREFIXES: Record<ScIdRole, string> = {
  STU: 'student',
  PAR: 'parent',
  TCH: 'teacher',
  INS: 'institution_admin',
};

/** Normalize any typed ID: trim + uppercase. Safe on non-strings. */
export function normalizeId(raw: string): string {
  return String(raw || '').trim().toUpperCase();
}

/**
 * Validate a password against the app's policy (used at sign-up, and for
 * anything that creates credentials). Shared so Login/AuthModal never drift.
 *
 * Policy: at least 8 characters, and must contain at least one letter and one
 * digit (basic complexity so it isn't a single word/number).
 */
export function validatePassword(password: string): { valid: boolean; message: string } {
  if (!password) return { valid: false, message: 'Please enter a password.' };
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters.' };
  }
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  if (!hasLetter || !hasDigit) {
    return { valid: false, message: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true, message: 'Password is strong enough.' };
}

/** Extract the role token (STU/PAR/TCH/INS) from an ID, or null. */
export function getRoleFromId(raw: string): ScIdRole | null {
  const match = normalizeId(raw).match(/^SC-([A-Z]{3})-(?:\d{4}|\d{6}|\d{8})$/);
  if (!match) return null;
  const role = match[1] as ScIdRole;
  return role in ROLE_PREFIXES ? role : null;
}

/** True if the string matches the School-Connect ID pattern. */
export function isValidIdFormat(raw: string): boolean {
  return /^SC-(STU|PAR|TCH|INS)-(?:\d{4}|\d{6}|\d{8})$/.test(normalizeId(raw));
}

/** Map an ID role token to the matching UserRole value, or null. */
export function roleTokenToUserRole(token: ScIdRole | null): string | null {
  return token ? ROLE_PREFIXES[token] : null;
}

/** Alias used by the validator message builder. */
const roleToUserRole = (token: ScIdRole | null): string | null => roleTokenToUserRole(token);

/**
 * Validate a user-supplied linked ID.
 * @param raw       the ID typed by the user
 * @param expected  (optional) restrict to a specific role (e.g. 'STU' for a parent linking a child)
 * @param directory (optional) known valid IDs; in demo mode we validate against this.
 * @returns success flag + a human readable message (shown to the user, never the internals).
 */
export function validateLinkedId(
  raw: string,
  options?: { expected?: ScIdRole; directory?: string[] }
): { valid: boolean; message: string } {
  const id = normalizeId(raw);

  if (!id) return { valid: false, message: 'Please enter a School-Connect ID.' };

  if (!isValidIdFormat(id)) {
    return {
      valid: false,
      message: 'Invalid ID format. Use SC-XXX-12345678 (or a legacy 4/6-digit ID, e.g. SC-STU-4821).',
    };
  }

  const role = getRoleFromId(id);
  if (options?.expected && role !== options.expected) {
    return {
      valid: false,
      message: `This is a ${roleToUserRole(role)} ID — not the type you are trying to link.`,
    };
  }

  // In demo mode, cross-check against the known directory when provided.
  if (options?.directory && options.directory.length > 0) {
    const known = normalizeId(id);
    if (!options.directory.some((d) => normalizeId(d) === known)) {
      return { valid: false, message: 'This ID does not exist. Please verify and try again.' };
    }
  }

  return { valid: true, message: 'ID verified successfully.' };
}

/**
 * True when `value` is safe to put in a link's href / a download target.
 *
 * Marketplace authors attach an external link (item.url) that is rendered as an
 * `<a href target="_blank">`. A `javascript:` / `data:` value must never reach
 * that anchor even though target=_blank + noreferrer already blunts execution
 * in modern browsers — scheme is allow-listed at the write boundary so a
 * crafted or hand-edited row can never turn into a link, and the same predicate
 * guards the render site as defense-in-depth.
 *
 * Rules: empty is allowed (the field is optional); otherwise it must start with
 * a real `http://` or `https://`. Relative paths, mailto:, blob:, javascript:,
 * data: and so on are rejected. Host is intentionally NOT validated (any
 * https site is a legitimate study-resource target); only the scheme is the
 * control here.
 */
export function isSafeExternalUrl(value?: string | null): boolean {
  const v = String(value || '').trim();
  if (!v) return true;
  return /^https?:\/\/\S+$/i.test(v);
}

/** Returns the trimmed URL if it is scheme-safe (and present), else undefined. */
export function safeExternalUrl(value?: string | null): string | undefined {
  const v = String(value ?? '').trim();
  if (!v) return undefined;
  return isSafeExternalUrl(v) ? v : undefined;
}

/** Parse a price string into a non-negative number (₹ / plain). Returns -1 if invalid. */
function parsePrice(price: string): number {
  const raw = (price || '').trim();
  const digits = raw.replace(/[^\d.]/g, '');
  // Stripping the currency symbol is fine, but a string with no digits at all
  // ("free!!", "N/A", "--") used to become "" and Number("") is 0, so garbage
  // prices were silently accepted as a free listing.
  if (!digits || !/\d/.test(digits)) return -1;
  const n = Number(digits);
  return Number.isFinite(n) ? n : -1;
}

/**
 * Read a batch "seats" field typed by a school admin.
 *
 * The two writers disagreed and both were wrong: the profile form did
 * `Math.max(1, Math.round(Number(value)))`, which is `NaN` for "twenty" and got
 * written to Supabase as `null` (breaking every `totalSeats - enrolled` seat
 * count), while the batch form did `Number(value) || 1`, which silently turned
 * a typo into a 1-seat batch. Returns `undefined` when there is nothing usable,
 * so the caller can either keep the field empty or reject it, and never invents
 * a number.
 */
export function parseSeatCount(value: string | number | null | undefined): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 1 ? Math.floor(value) : undefined;
  }
  const digits = String(value ?? '').replace(/[^\d]/g, '');
  if (!digits) return undefined;
  const n = Number(digits);
  return Number.isFinite(n) && n >= 1 ? n : undefined;
}

/**
 * Validate a marketplace item before save (client-side convenience — real
 * enforcement is RLS + DB CHECK constraints). Checks required fields, title
 * length, and non-negative price.
 */
export function validateMarketplaceItem(item: {
  title?: string;
  tag?: string;
  price?: string;
  authorName?: string;
  url?: string;
}): { valid: boolean; message: string } {
  if (!item.title || !item.title.trim()) return { valid: false, message: 'Title is required.' };
  if (item.title.trim().length > 200) return { valid: false, message: 'Title must be 200 characters or fewer.' };
  const price = parsePrice(item.price || '0');
  if (price < 0) return { valid: false, message: 'Price must be a non-negative number.' };
  if (!item.authorName || !item.authorName.trim()) return { valid: false, message: 'Author name is required.' };
  // The attached link is rendered as an anchor (target=_blank) that students
  // open from their library — only http(s) links are allowed at write time.
  if (item.url !== undefined && !isSafeExternalUrl(item.url)) {
    return { valid: false, message: 'The link must start with http:// or https:// (only web links are allowed).' };
  }
  return { valid: true, message: 'OK' };
}

/**
 * Validate a question before save. Required fields, length caps, and (for MCQ)
 * at least 2 options and a valid correct option index.
 */
export function validateQuestion(question: {
  questionText?: string;
  subject?: string;
  chapter?: string;
  questionType?: string;
  options?: string[];
  correctOptionIndex?: number;
  /** `multi_correct` (WBJEE Category III) answer set; ignored for other types. */
  correctOptionIndices?: number[];
  numericalAnswer?: number;
  numericalTolerance?: number;
}): { valid: boolean; message: string } {
  if (!question.questionText || !question.questionText.trim()) return { valid: false, message: 'Question text is required.' };
  if (question.questionText.trim().length > 4000) return { valid: false, message: 'Question text must be 4000 characters or fewer.' };
  if (!question.subject) return { valid: false, message: 'Subject is required.' };
  if (!question.chapter) return { valid: false, message: 'Chapter is required.' };
  const type = question.questionType || 'single_correct';
  if (type === 'numerical') {
    if (question.numericalAnswer === undefined || Number.isNaN(question.numericalAnswer)) {
      return { valid: false, message: 'Numerical answer is required for numerical questions.' };
    }
    // A tolerance that is not a finite number used to pass (`NaN < 0` is false),
    // and every comparison against a NaN tolerance is false — so a teacher who
    // typed "±" or left junk in the field published a question whose correct
    // answer could NEVER be matched.
    if (question.numericalTolerance !== undefined) {
      if (!Number.isFinite(question.numericalTolerance)) {
        return { valid: false, message: 'Tolerance must be a number (use 0 for an exact answer).' };
      }
      if (question.numericalTolerance < 0) {
        return { valid: false, message: 'Tolerance must be >= 0.' };
      }
    }
    return { valid: true, message: 'OK' };
  }
  const opts = question.options || [];
  if (opts.length < 2) return { valid: false, message: 'At least 2 options are required.' };
  if (type === 'multi_correct') {
    // WBJEE Category III: one or more correct options. Indices must be unique,
    // in range, and never empty — an empty key would make the question
    // unanswerable (every tick would grade wrong).
    const key = Array.from(new Set(question.correctOptionIndices ?? []))
      .filter((i) => Number.isInteger(i))
      .sort((a, b) => a - b);
    if (!key.length) {
      return { valid: false, message: 'Tick at least one correct option (multi-correct questions can have several).' };
    }
    if (key.some((i) => i < 0 || i >= opts.length)) {
      return { valid: false, message: 'Correct options must point at existing options.' };
    }
    return { valid: true, message: 'OK' };
  }
  if (question.correctOptionIndex === undefined || question.correctOptionIndex < 0 || question.correctOptionIndex >= opts.length) {
    return { valid: false, message: 'A valid correct option is required.' };
  }
  return { valid: true, message: 'OK' };
}
