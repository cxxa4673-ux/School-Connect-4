/** One-shot catalog focus when navigating from the student Study overview. */
const KEY = 'sc_ncert_subject_focus';
export interface NcertFocus { subject?: string; classLevel?: number; query?: string }
export function requestNcertFocus(focus: NcertFocus): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(focus)); } catch { /* storage unavailable */ }
}
export function consumeNcertFocus(remove = true): NcertFocus | null {
  try {
    const raw = sessionStorage.getItem(KEY); if (remove) sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return { subject: typeof value?.subject === 'string' ? value.subject : undefined,
      classLevel: typeof value?.classLevel === 'number' ? value.classLevel : undefined,
      query: typeof value?.query === 'string' ? value.query : undefined };
  } catch { return null; }
}
