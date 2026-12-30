import type { MindChapter, MindNode, ResolvedMindItem } from './types';
import { TEACHER_NOTES } from './teacherNotes';

/** Expand a dataset teacher-note code ("TN2") to its full step-by-step text,
 *  mirroring the supplied design's runtime dictionary lookup. Plain text
 *  (non-code) values pass through unchanged. */
export function expandTeacherNote(raw?: string | null): string {
  if (!raw) return '';
  const m = /^TN(\d+)$/.exec(raw.trim());
  if (!m) return raw;
  return TEACHER_NOTES[parseInt(m[1], 10)] ?? '';
}

const DETAILED_HEADINGS = [
  '1. Formula First — Formula of This Node',
  '2. Concept Points — What It Means',
  '3. Example Points — How It Works',
  '4. Solving Points — Step by Step',
];

/** Heading for a node's detailed section, mirroring the design's runtime
 *  assignment when the dataset section carries no heading of its own. */
export function detailedSectionHeading(node: MindNode, index: number): string {
  const existing = node.detailedSections?.[index]?.heading;
  if (existing) return existing;
  if (index < 4) return DETAILED_HEADINGS[index];
  return node.children?.length ? '5. Sub-Topic Points — What Is Inside?' : '5. Trap + Revision Points';
}

/** Worked example for a node, falling back to the example points section
 *  (second bullet of the third detailed section) as in the supplied design. */
export function getWorkedExample(node: MindNode): string {
  if (node.workedExample) return node.workedExample;
  const body = node.detailedSections?.[2]?.body;
  if (!body) return '';
  const parts = body.split('•');
  return parts.length > 1 ? parts[1].trim() : '';
}

/**
 * Library taxonomy + pure helpers for the JEE Master Mind Maps dataset.
 * Mirrors the supplied design's subject/class mapping: parts 1-8 map to
 * class+subject, and the 9 mixed "Web Added" (part 8) chapters are
 * distributed to their real subject.
 */

export interface LibraryPartInfo {
  subject: string;
  cls: string;
}

export const LIBRARY_PARTS: Record<number, LibraryPartInfo> = {
  1: { subject: 'Chemistry', cls: 'Class XI' },
  2: { subject: 'Mathematics', cls: 'Class XI' },
  3: { subject: 'Physics', cls: 'Class XI' },
  4: { subject: 'Physics', cls: 'Class XII' },
  5: { subject: 'Chemistry', cls: 'Class XII' },
  6: { subject: 'Chemistry', cls: 'Class XII' },
  7: { subject: 'Mathematics', cls: 'Class XII' },
  8: { subject: 'Web Added / Extra', cls: 'Class XII' },
};

const WEB_SUBJECT: Record<string, string> = {
  xii_ext_1: 'Physics',
  xii_ext_2: 'Physics',
  xii_ext_3: 'Physics',
  xii_ext_4: 'Physics',
  xii_ext_5: 'Chemistry',
  xii_ext_6: 'Chemistry',
  xii_ext_7: 'Chemistry',
  xii_ext_8: 'Mathematics',
  xii_ext_9: 'Physics',
};

export const SUBJECT_FILTERS = ['All', 'Chemistry', 'Computer Science', 'Mathematics', 'Physics'] as const;
export type SubjectFilter = (typeof SUBJECT_FILTERS)[number];

export interface LibrarySection {
  subject: string;
  cls: string;
  parts: number[];
  key: string;
}

export const LIBRARY_SECTIONS: LibrarySection[] = [
  { subject: 'Chemistry', cls: 'Class XI', parts: [1], key: 'Class XI Chemistry' },
  { subject: 'Chemistry', cls: 'Class XII', parts: [5, 6, 8], key: 'Class XII Chemistry' },
  { subject: 'Physics', cls: 'Class XI', parts: [3], key: 'Class XI Physics' },
  { subject: 'Physics', cls: 'Class XII', parts: [4, 8], key: 'Class XII Physics' },
  { subject: 'Mathematics', cls: 'Class XI', parts: [2], key: 'Class XI Mathematics' },
  { subject: 'Mathematics', cls: 'Class XII', parts: [7, 8], key: 'Class XII Mathematics' },
];

export function librarySubjectOf(ch: Pick<MindChapter, 'id' | 'part'>): string {
  if (WEB_SUBJECT[ch.id]) return WEB_SUBJECT[ch.id];
  return LIBRARY_PARTS[ch.part]?.subject ?? 'Chemistry';
}

export function libraryClassOf(ch: Pick<MindChapter, 'id' | 'part'>): string {
  return LIBRARY_PARTS[ch.part]?.cls ?? 'Class XII';
}

export function libraryClassLabel(ch: MindChapter): string {
  return libraryClassOf(ch) === 'Class XI' ? 'Class 11' : 'Class 12';
}

/**
 * Chapters for one library section, in chapter-number order. Web-added
 * chapters carry their real subject, so a part-8 chapter only appears in
 * its own subject's section.
 */
export function chaptersInSection(chapters: MindChapter[], sec: LibrarySection): MindChapter[] {
  return chapters
    .filter((c) => sec.parts.includes(c.part) && librarySubjectOf(c) === sec.subject)
    .slice()
    .sort((a, b) => String(a.num).localeCompare(String(b.num), undefined, { numeric: true }));
}

export function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Word-wrap helper ported from the supplied design's canvas text layout. */
export function wrapLines(text: string | undefined, maxChars: number, maxLines: number): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (test.length <= maxChars) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length > maxLines) lines.length = maxLines;
  if (lines.length === maxLines && lines.length > 0) {
    const last = lines[lines.length - 1];
    if (last.length > maxChars - 2) lines[lines.length - 1] = `${last.slice(0, maxChars - 2)}…`;
  }
  return lines;
}

const ROOT_PARENT_BY_PART: Record<number, string> = {
  1: 'Class XI JEE Chemistry · ',
  2: 'Class XI JEE Maths · ',
  3: 'Class XI JEE Physics · ',
  4: 'Class XII JEE Physics · ',
  5: 'Class XII JEE Chem Vol 1 · ',
  6: 'Class XII JEE Chem Vol 2 · ',
  7: 'Class XII JEE Maths · ',
  8: 'Class XII JEE Web Added · ',
};

/** Resolve a node id (`root` or any branch/node id) with drawer context. */
export function findMindItem(ch: MindChapter, id: string): ResolvedMindItem | null {
  if (id === 'root') {
    return {
      node: ch,
      level: 0,
      color: '#d97706',
      parent: `${ROOT_PARENT_BY_PART[ch.part] || 'JEE · '}${ch.num}`,
      trends: ch.trends,
      ai: ch.ai,
    };
  }
  for (const b of ch.branches) {
    if (b.id === id) {
      return { node: b, level: 1, color: b.color || '#0284c7', parent: `${ch.num} · ${ch.title}`, trends: b.trends, ai: b.ai || ch.ai };
    }
    for (const c of b.children || []) {
      if (c.id === id) {
        return { node: c, level: 2, color: b.color || '#0284c7', parent: b.title, trends: b.trends, ai: b.ai || ch.ai };
      }
      for (const l3 of c.children || []) {
        if (l3.id === id) {
          return { node: l3, level: 3, color: b.color || '#0284c7', parent: `${b.title} › ${c.title}`, trends: b.trends, ai: b.ai || ch.ai };
        }
        for (const l4 of l3.children || []) {
          if (l4.id === id) {
            return { node: l4, level: 4, color: b.color || '#0284c7', parent: `${b.title} › ${c.title} › ${l3.title}`, trends: b.trends, ai: b.ai || ch.ai };
          }
        }
      }
    }
  }
  return null;
}

export interface FlatNode {
  node: MindNode;
  level: number;
  branchColor: string;
}

/** Every branch node in the chapter (L1..L4), in reading order. */
export function flattenNodes(ch: MindChapter): FlatNode[] {
  const out: FlatNode[] = [];
  const walk = (node: MindNode, level: number, color: string) => {
    out.push({ node, level, branchColor: color });
    (node.children || []).forEach((k) => walk(k, level + 1, color));
  };
  ch.branches.forEach((b) => walk(b, 1, b.color || '#0284c7'));
  return out;
}

/** Flashcard deck nodes for a chapter: L2 and L3 topics (design rule). */
export function deckNodes(ch: MindChapter): MindNode[] {
  const out: MindNode[] = [];
  const walk = (node: MindNode, level: number) => {
    if (level >= 2 && level <= 3) out.push(node);
    (node.children || []).forEach((k) => walk(k, level + 1));
  };
  ch.branches.forEach((b) => walk(b, 1));
  return out;
}

export interface QuizQuestion {
  prompt: string;
  correct: string;
  opts: string[];
  explain: string;
}

/** Rapid 5-question quiz from chapter formulas (design behaviour). */
export function buildMindQuiz(ch: MindChapter): QuizQuestion[] {
  const pool = flattenNodes(ch)
    .filter((f) => f.node.formula)
    .map((f) => ({
      title: f.node.title,
      formula: f.node.formula as string,
      note: f.node.overview || f.node.hinglishBox || '',
      ex: f.node.workedExample || '',
    }));
  const picked = shuffle(pool).slice(0, Math.min(5, pool.length));
  return picked.map((item, idx) => {
    const distractors = shuffle(pool.filter((p) => p.title !== item.title && p.formula !== item.formula))
      .slice(0, 3)
      .map((p) => p.formula);
    return {
      prompt: `Q${idx + 1}. "${item.title}" ka sahi NCERT / JEE formula ya relation kaunsa hai?`,
      correct: item.formula,
      opts: shuffle([item.formula, ...distractors]),
      explain: `${item.note.slice(0, 260)}${item.ex ? ` | Example: ${item.ex}` : ''}`,
    };
  });
}
