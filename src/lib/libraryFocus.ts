/**
 * Library focus hand-off.
 *
 * Baaki pages (jaise PYQ ka chapter page) student ko Library me usi
 * class/subject/chapter par le jate hain — isliye chhota sa focus packet
 * sessionStorage se pass hota hai. Library use ek hi baar padhti hai aur
 * clear kar deti hai, taaki baad me normal jagah khule.
 */
export type LibraryFocus = {
  classLevel: number;
  subject: string;
  chapter: string;
};

const KEY = 'sc:libraryFocus';
const MANAGE_KEY = 'sc:libraryManage';

/** Next Library visit should land directly in the staff upload/publish form. */
export const requestLibraryManage = (): void => {
  try {
    sessionStorage.setItem(MANAGE_KEY, '1');
  } catch {
    /* storage unavailable — Library will still open normally */
  }
};

/** One-shot handoff: consume the publish intent so later Library visits are normal. */
export const takeLibraryManageRequest = (): boolean => {
  try {
    const requested = sessionStorage.getItem(MANAGE_KEY) === '1';
    sessionStorage.removeItem(MANAGE_KEY);
    return requested;
  } catch {
    return false;
  }
};

export const setLibraryFocus = (focus: LibraryFocus): void => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(focus));
  } catch {
    /* storage unavailable (private mode) — Library bas default khulegi */
  }
};

export const takeLibraryFocus = (): LibraryFocus | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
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
