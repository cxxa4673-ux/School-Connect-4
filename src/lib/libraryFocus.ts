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
