/**
 * Class / exam scoping for the bundled chapter-knowledge records
 * (Short Notes, Formula Sheets, Revision Hub decks, Mind-map handoffs).
 *
 * Every screen that lists `ChapterKnowledge` used to:
 *   • default the class chip only for Class 11/12 (everyone else got "All"),
 *   • ignore `k.exams` entirely — so JEE ↔ NEET only swapped subject chips,
 *     and the heading "every {exam} chapter" was simply untrue.
 * These helpers give all of them the same rules.
 */
import { examMatches } from './pyqExamMatch';

export type KnowledgeLike = { id?: string; classLevel?: string; exams?: string[] };

export const normalizeClassLabel = (raw: string | null | undefined): string | null => {
  const m = String(raw || '').match(/\b(1[0-2]|[1-9])\b/);
  return m ? `Class ${m[1]}` : null;
};

/** Distinct class labels present in the records, numeric order, 'All' first. */
export function knowledgeClassOptions(items: readonly KnowledgeLike[]): string[] {
  const set = new Set<string>();
  for (const k of items) {
    const label = normalizeClassLabel(k.classLevel);
    if (label) set.add(label);
  }
  const list = [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return ['All', ...list];
}

/**
 * The class chip a learner should start on: their own class when the bundled
 * content has that class, otherwise 'All' (never silently Class 11/12).
 */
export function defaultKnowledgeClass(
  standardClass: string | null | undefined,
  items: readonly KnowledgeLike[],
): string {
  const own = normalizeClassLabel(standardClass);
  if (!own) return 'All';
  return items.some((k) => normalizeClassLabel(k.classLevel) === own) ? own : 'All';
}

/**
 * Exam predicate for the records.
 *
 * When the bundle carries chapters tagged for the current exam, only those are
 * shown. When it carries NONE (e.g. WBJEE / NDA / Boards today — the content
 * set is JEE Main + NEET UG), nothing is hidden: an empty page helps nobody,
 * and the caller can show `knowledgeExamCovered` = false as a notice instead.
 */
export function knowledgeExamFilter<T extends KnowledgeLike>(
  items: readonly T[],
  exam: string | null | undefined,
): { covered: boolean; matches: (k: T) => boolean } {
  const want = String(exam || '').trim();
  if (!want || want === 'All') return { covered: true, matches: () => true };
  const tagged = (k: KnowledgeLike) => Array.isArray(k.exams) && k.exams.length > 0;
  const hit = (k: KnowledgeLike) => tagged(k) && k.exams!.some((e) => examMatches(e, want));
  const covered = items.some(hit);
  if (!covered) return { covered: false, matches: () => true };
  // Untagged records are exam-agnostic — keep them.
  return { covered: true, matches: (k) => !tagged(k) || hit(k) };
}
