import { useEffect, useState } from 'react';
import type { SubjectName } from '../types';

/**
 * Chapter knowledge base — the editorial source behind every bundled study
 * guide, lecture note, formula sheet and concept map.
 *
 * One record per chapter (per subject) lives in `data/study-content/*.json`.
 * The same record is rendered four ways (guide / notes / formula sheet /
 * concept map) by `src/lib/chapterContent.ts`, and is handed to the AI as the
 * base it must improve on rather than replace.
 *
 * The JSON is loaded lazily (dynamic import → its own chunk) because the four
 * files together are a few hundred kilobytes and only the study surfaces need
 * them.
 */

export interface KnowledgeMapNode {
  label: string;
  note?: string;
  children?: KnowledgeMapNode[];
}

export interface KnowledgeFormula {
  name: string;
  expr: string;
  note?: string;
  topicId?: string;
  topic?: string;
  exams?: string[];
  syllabusStatus?: 'in' | 'out' | 'reduced';
  examTag?: string;
}

export interface KnowledgeNoteSection {
  heading: string;
  points: string[];
}

export interface ChapterKnowledge {
  id: string;
  subject: SubjectName;
  chapter: string;
  /** Alternative chapter names used by question banks / syllabi (e.g. "Kinematics"). */
  aliases?: string[];
  classLevel: string;
  exams: string[];
  weightage?: string;
  summary: string;
  /** The mind map: theory only, written for quick revision. */
  map: KnowledgeMapNode;
  /**
   * Optional plain-language help (story, worked example, self-test, glossary).
   * Kept out of `map` on purpose — a mind map is for recall, not first learning.
   */
  guide?: KnowledgeMapNode[];
  formulas: KnowledgeFormula[];
  notes: KnowledgeNoteSection[];
  mistakes: string[];
  strategy: string[];
}

let cache: Promise<ChapterKnowledge[]> | null = null;

/** Loads (once) and returns every bundled chapter record, all subjects. */
export function loadChapterKnowledge(): Promise<ChapterKnowledge[]> {
  if (!cache) {
    cache = Promise.all([
      import('../../data/study-content/physics.json'),
      import('../../data/study-content/chemistry.json'),
      import('../../data/study-content/mathematics.json'),
      import('../../data/study-content/biology.json'),
    ])
      .then((mods) => mods.flatMap((m) => (m as { default: ChapterKnowledge[] }).default as ChapterKnowledge[]))
      .catch((err) => {
        cache = null;
        throw err;
      });
  }
  return cache;
}

/**
 * React hook over `loadChapterKnowledge`. Returns an empty list until the chunk
 * arrives so callers can render their own content first and merge ours after.
 */
export function useChapterKnowledge(): { items: ChapterKnowledge[]; ready: boolean } {
  const [items, setItems] = useState<ChapterKnowledge[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    loadChapterKnowledge()
      .then((list) => {
        if (!alive) return;
        setItems(list);
        setReady(true);
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  return { items, ready };
}
