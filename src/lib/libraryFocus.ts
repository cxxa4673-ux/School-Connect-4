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

/* -------------------------------------------------------------------------- */
/* Publish-intent hand-off                                                     */
/*                                                                            */
/* "Nayi book publish karo" (Meri Books / Bikri) jaise buttons pehle sirf      */
/* Library kholte the — publishing ka mauka Library ke andar "Upload / manage  */
/* material" toggle ke peeche chhupa tha, jo user ko khud dhundna padta tha.  */
/* Ab ye intent packet Library tak pahunchta hai: School Library section seedha*/
/* khulta hai, publish panel pehle se khula milta hai (chahe to material type */
/* pehle se chuna hua), aur panel viewport me scroll ho jata hai — publish    */
/* karna asli me mumkin ho jata hai.                                          */
/* -------------------------------------------------------------------------- */

export type LibraryManageIntent = {
  /** Publish panel me pehle se chuna hua material type (jaise 'Book'). */
  contentType?: string;
};

const MANAGE_KEY = 'sc:libraryManageIntent';

export const setLibraryManageIntent = (intent: LibraryManageIntent): void => {
  try {
    sessionStorage.setItem(MANAGE_KEY, JSON.stringify(intent));
  } catch {
    /* storage unavailable (private mode) — Library bas default khulegi */
  }
};

export const takeLibraryManageIntent = (): LibraryManageIntent | null => {
  try {
    const raw = sessionStorage.getItem(MANAGE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(MANAGE_KEY);
    const parsed = JSON.parse(raw) as Partial<LibraryManageIntent>;
    if (!parsed) return null;
    return { contentType: parsed.contentType ? String(parsed.contentType) : undefined };
  } catch {
    return null;
  }
};
