/**
 * One-shot Library navigation hand-offs.
 *
 * Study/PYQ pages can send a class/subject/chapter focus. Publishing
 * shortcuts can send an intent to open School Library's manage panel with an
 * optional content type and Book Store setting already selected. The Library
 * consumes each packet once so later visits use the normal default view.
 */
export type LibraryFocus = {
  classLevel: number;
  subject: string;
  chapter: string;
};

export type LibraryManageIntent = {
  /** Material type preselected in the publish panel (for example, "Book"). */
  contentType?: string;
  /** Whether the form should publish the item to the global Book Store. */
  publishToStore?: boolean;
};

const FOCUS_KEY = 'sc:libraryFocus';
const MANAGE_INTENT_KEY = 'sc:libraryManageIntent';

export const setLibraryFocus = (focus: LibraryFocus): void => {
  try {
    sessionStorage.setItem(FOCUS_KEY, JSON.stringify(focus));
  } catch {
    /* storage unavailable (private mode) — Library will open its default */
  }
};

export const takeLibraryFocus = (remove = true): LibraryFocus | null => {
  try {
    const raw = sessionStorage.getItem(FOCUS_KEY);
    if (!raw) return null;
    if (remove) sessionStorage.removeItem(FOCUS_KEY);
    const parsed = JSON.parse(raw) as Partial<LibraryFocus>;
    if (!parsed || !parsed.subject || !parsed.chapter) return null;
    const level = Number(parsed.classLevel);
    return {
      classLevel: Number.isFinite(level) && level >= 6 && level <= 12 ? level : 11,
      subject: String(parsed.subject),
      chapter: String(parsed.chapter),
    };
  } catch {
    return null;
  }
};

export const setLibraryManageIntent = (intent: LibraryManageIntent): void => {
  try {
    sessionStorage.setItem(MANAGE_INTENT_KEY, JSON.stringify(intent));
  } catch {
    /* storage unavailable (private mode) — Library will open its default */
  }
};

export const takeLibraryManageIntent = (remove = true): LibraryManageIntent | null => {
  try {
    const raw = sessionStorage.getItem(MANAGE_INTENT_KEY);
    if (!raw) return null;
    if (remove) sessionStorage.removeItem(MANAGE_INTENT_KEY);
    const parsed = JSON.parse(raw) as Partial<LibraryManageIntent>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      contentType: typeof parsed.contentType === 'string' ? parsed.contentType : undefined,
      publishToStore: typeof parsed.publishToStore === 'boolean' ? parsed.publishToStore : undefined,
    };
  } catch {
    return null;
  }
};

/** Check without consuming, so the student overview can forward deep links. */
export const hasPendingLibraryOpen = (): boolean => {
  try { return Boolean(sessionStorage.getItem(FOCUS_KEY) || sessionStorage.getItem(MANAGE_INTENT_KEY)); }
  catch { return false; }
};
