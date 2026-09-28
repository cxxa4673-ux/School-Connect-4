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
  /** A specific saved map to select (e.g. the one a weak-topic pack built); falls back to `knowledgeId`. */
  mapId?: string;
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
    return {
      knowledgeId: parsed.knowledgeId,
      kind: parsed.kind,
      improveWithAI: Boolean(parsed.improveWithAI),
      mapId: typeof parsed.mapId === 'string' ? parsed.mapId : undefined,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* PYQ Explorer handoff: open the explorer pre-filtered to a chapter.  */
/* ------------------------------------------------------------------ */
export interface PyqOpenRequest {
  subject?: string;
  chapter?: string;
  /** Free-text search to apply (e.g. the opening words of one question to retry). */
  search?: string;
}

const PYQ_KEY = 'sc_pending_pyq_open';

export function requestPyqOpen(req: PyqOpenRequest): void {
  try {
    sessionStorage.setItem(PYQ_KEY, JSON.stringify(req));
  } catch {
    /* storage unavailable — the explorer opens unfiltered */
  }
}

export function consumePyqOpen(): PyqOpenRequest | null {
  try {
    const raw = sessionStorage.getItem(PYQ_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PYQ_KEY);
    const parsed = JSON.parse(raw) as Partial<PyqOpenRequest>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      subject: typeof parsed.subject === 'string' ? parsed.subject : undefined,
      chapter: typeof parsed.chapter === 'string' ? parsed.chapter : undefined,
      search: typeof parsed.search === 'string' ? parsed.search.slice(0, 120) : undefined,
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Revision handoff: land on a specific Revise & Flashcards tab/deck.  */
/* ------------------------------------------------------------------ */
export type RevisionTab = 'weak' | 'flashcards' | 'formulas' | 'mistakes' | 'quick-quiz' | 'shortnotes';

export interface RevisionOpenRequest {
  tab: RevisionTab;
  /** Flashcard deck to select (the studio auto-selects it once it exists). */
  deck?: string;
  /** Chapter knowledge id to focus (formula sheet / notes / deck library). */
  knowledgeId?: string;
  /** Weak-topic tab: start building/updating the AI pack as soon as it mounts. */
  autoBuild?: boolean;
}

const REVISION_KEY = 'sc_pending_revision_open';
/** Deck the studio should focus next time it mounts (shared with the AI generator). */
export const LAST_DECK_KEY = 'sc_last_ai_deck';

/** Open a flashcard deck in the Mind Map & Flashcards section (no revision-tab request). */
export function requestDeckOpen(deck: string): void {
  try {
    sessionStorage.setItem(LAST_DECK_KEY, deck);
  } catch {
    /* ignore */
  }
}

export function requestRevisionOpen(req: RevisionOpenRequest): void {
  try {
    sessionStorage.setItem(REVISION_KEY, JSON.stringify(req));
    if (req.deck) sessionStorage.setItem(LAST_DECK_KEY, req.deck);
  } catch {
    /* ignore */
  }
}

export function consumeRevisionOpen(): RevisionOpenRequest | null {
  try {
    const raw = sessionStorage.getItem(REVISION_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(REVISION_KEY);
    const parsed = JSON.parse(raw) as Partial<RevisionOpenRequest>;
    if (!parsed || typeof parsed.tab !== 'string') return null;
    return {
      tab: parsed.tab as RevisionTab,
      deck: typeof parsed.deck === 'string' ? parsed.deck : undefined,
      knowledgeId: typeof parsed.knowledgeId === 'string' ? parsed.knowledgeId : undefined,
      autoBuild: Boolean(parsed.autoBuild),
    };
  } catch {
    return null;
  }
}
