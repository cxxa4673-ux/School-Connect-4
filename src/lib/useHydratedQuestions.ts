/**
 * useHydratedQuestions — "this screen is about to SHOW these questions".
 *
 * Cloud mode keeps a compact bank in context (id + tags, no text — see
 * src/services/pyqBank.ts). Any component that renders question text calls
 * this with the rows it displays; the stubs among them are fetched from
 * `questions_safe` (never the answer key) and merged back into the shared
 * `questions` state, so the component simply re-renders with text.
 *
 * Cheap by construction: already-complete rows are skipped, concurrent calls
 * for the same id are de-duplicated, and `limit` caps a runaway list.
 */
import { useEffect } from 'react';
import type { Question } from '../types';
import { useApp } from '../context/AppContext';
import { isQuestionStub } from '../services/pyqBank';

export function useHydratedQuestions(rows: readonly Question[] | null | undefined, limit = 200): void {
  const { hydrateQuestions } = useApp();
  const pending = rows ? rows.filter(isQuestionStub).slice(0, limit) : [];
  const key = pending.map((q) => q.id).join('|');
  useEffect(() => {
    if (!key || typeof hydrateQuestions !== 'function') return;
    void hydrateQuestions(pending).catch(() => {});
    // `pending` is fully described by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hydrateQuestions]);
}
