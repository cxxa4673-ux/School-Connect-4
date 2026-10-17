import type { MapNode } from './mindMapLayout';

/**
 * A chapter record has two sheets:
 *
 *  - `map`   — the mind map itself: pure theory in short statement chips, the
 *              quick-revision sheet a student traces outward from the centre.
 *  - `guide` — optional plain-language help (story, one worked example, a
 *              self-test, a glossary) kept OUT of the map on purpose: a mind map
 *              is for recall, not for first-time explanation.
 *
 * This module turns a record into the two render trees. It must never lose a
 * branch, so it stays pure and tested rather than being inlined in the UI.
 */

export interface ChapterSectionsSource {
  map: MapNode;
  guide?: MapNode[] | null;
}

export interface MindMapSections {
  /** The classic mind map sheet. */
  map: MapNode;
  /** The study-guide sheet, or null when the chapter has no guide content. */
  guide: MapNode | null;
  mapCount: number;
  guideCount: number;
}

export function splitMindMapSections(source: ChapterSectionsSource): MindMapSections {
  const mapChildren = (source.map?.children || []).filter(
    (c) => c && String(c.label || '').trim(),
  );
  const guideChildren = (source.guide || []).filter((c) => c && String(c.label || '').trim());
  return {
    map: { ...source.map, children: mapChildren },
    guide: guideChildren.length
      ? {
          label: `${source.map.label} — Padho & samjho`,
          note: source.map.note,
          children: guideChildren,
        }
      : null,
    mapCount: mapChildren.length,
    guideCount: guideChildren.length,
  };
}
