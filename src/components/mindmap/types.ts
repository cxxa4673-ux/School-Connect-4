/**
 * Shapes of the JEE Master Mind Maps dataset (`src/data/jee-chapters.json`,
 * extracted from the supplied standalone design document).
 *
 * A chapter has L1 branches (left/right of the root, each with its own
 * colour/tag), each branch has L2 children, each L2 may have L3 children,
 * each L3 may have L4 children. Deeper nodes inherit `trends`/`ai` from
 * their L1 branch in the notes drawer (see `findMindItem`).
 */

export interface MindTrends {
  period?: string;
  group?: string;
}

export interface MindTable {
  headers: string[];
  rows: string[][];
}

export interface MindAI {
  hinglish?: string;
  mnemonic?: string;
  pyq?: string;
}

export interface MindDetailedSection {
  heading?: string;
  body?: string;
}

export interface MindNode {
  id: string;
  title: string;
  formula?: string;
  overview?: string;
  micro?: string;
  tag?: string;
  side?: 'left' | 'right';
  color?: string;
  trends?: MindTrends;
  table?: MindTable | null;
  workedExample?: string;
  exceptions?: string[];
  ai?: MindAI;
  hinglishBox?: string;
  teacherNote?: string;
  detailedSections?: MindDetailedSection[];
  children?: MindNode[];
}

/** Curated Rapid-Quiz bank entry:
 *  [typeIdx, itemNodeId, distractorNodeId x3, correctChildNodeId?]
 *  typeIdx 0..5 = formula / reverse / situation / meaning / keyrule / structure. */
export type QBANKEntry = [number, string, string, string, string, string?];

export interface MindChapter {
  id: string;
  num: string;
  part: number;
  title: string;
  subtitle?: string;
  formula?: string;
  overview?: string;
  trends?: MindTrends;
  table?: MindTable | null;
  workedExample?: string;
  exceptions?: string[];
  ai?: MindAI;
  teacherNote?: string;
  hinglishBox?: string;
  branches: MindNode[];
  qbank?: QBANKEntry[];
}

/** A node resolved with its drawer context (parent chain, inherited fields). */
export interface ResolvedMindItem {
  node: MindNode | MindChapter;
  level: number; // 0 root, 1..4 branches
  color: string;
  parent: string;
  trends?: MindTrends;
  ai?: MindAI;
}
