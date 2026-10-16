import type { MapNode } from './mindMapLayout';

/**
 * A detailed chapter map carries two kinds of branches:
 *
 *  - the subject branches (concepts, formulas, traps), which are the classic
 *    mind map a student traces outward from the centre, and
 *  - the "learning" branches every chapter now ships with — the plain-language
 *    story, a solved example, a self-test and a glossary.
 *
 * Reading both on one very tall sheet is tiring, so the library shows them as
 * two sheets: the map and the study guide. Printing still works for whichever
 * sheet is open. Splitting must never lose content, so this stays a pure,
 * tested function rather than an inline filter.
 */

/** Branch labels that belong to the "Padho & samjho" study guide sheet. */
export const GUIDE_BRANCH_PREFIXES = [
  'Chapter ki kahani',
  'Ek solved example',
  'Khud ko test karo',
  'Mushkil shabd',
] as const;

export function isGuideBranch(label: string): boolean {
  const text = String(label || '').trim();
  return GUIDE_BRANCH_PREFIXES.some((prefix) => text.startsWith(prefix));
}

export interface MindMapSections {
  /** Concept/formula branches — the classic map. */
  map: MapNode;
  /** Plain-language learning branches, or null when a chapter has none. */
  guide: MapNode | null;
  mapCount: number;
  guideCount: number;
}

/** Split a chapter map into the map sheet and the study-guide sheet. */
export function splitMindMapSections(root: MapNode): MindMapSections {
  const children = (root?.children || []).filter((c) => c && String(c.label || '').trim());
  const mapChildren = children.filter((c) => !isGuideBranch(c.label));
  const guideChildren = children.filter((c) => isGuideBranch(c.label));
  return {
    map: { ...root, children: mapChildren },
    guide: guideChildren.length
      ? { label: `${root.label} — Padho & samjho`, note: root.note, children: guideChildren }
      : null,
    mapCount: mapChildren.length,
    guideCount: guideChildren.length,
  };
}
