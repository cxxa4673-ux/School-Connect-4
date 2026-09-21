/**
 * Tiny cross-view handoff: a button in one screen (solution panel, repository
 * card) asks another screen (Study Hub, Mind Maps) to open a specific bundled
 * chapter resource once it mounts. sessionStorage keeps it per-tab and it is
 * consumed exactly once.
 */
export type StudyOpenKind = 'guide' | 'notes' | 'formulas' | 'map';

export interface StudyOpenRequest {
  knowledgeId: string;
  kind: StudyOpenKind;
  /** When true the Mind Maps view should ask the AI to improve the base map. */
  improveWithAI?: boolean;
}

const KEY = 'sc_pending_study_open';

export function requestStudyOpen(req: StudyOpenRequest): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(req));
  } catch {
    /* storage unavailable (private mode) — the user simply lands on the view */
  }
}

export function consumeStudyOpen(): StudyOpenRequest | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw) as Partial<StudyOpenRequest>;
    if (!parsed || typeof parsed.knowledgeId !== 'string' || !parsed.kind) return null;
    return { knowledgeId: parsed.knowledgeId, kind: parsed.kind, improveWithAI: Boolean(parsed.improveWithAI) };
  } catch {
    return null;
  }
}
