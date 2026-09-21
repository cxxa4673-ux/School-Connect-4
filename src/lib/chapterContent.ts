import type { ResourceItem, SubjectName } from '../types';
import type { ChapterKnowledge, KnowledgeFormula, KnowledgeMapNode } from '../data/chapterKnowledge';

/**
 * Pure helpers that turn a chapter knowledge record into the shapes the app
 * already renders: repository `ResourceItem`s (guide / notes / formula sheet /
 * concept map), an editable mind-map tree, an outline the AI can improve on,
 * and the "concept + formulas" block shown above a question's solution.
 */

export const EDITORIAL_AUTHOR = 'School Connect Editorial';
const EDITORIAL_DATE = '2026-09-20T00:00:00.000Z';

/* ------------------------------------------------------------------ */
/* Chapter-name matching                                                */
/* ------------------------------------------------------------------ */

/** "Work, Energy & Power" → "work energy and power"; strips articles/dashes. */
export function normalizeChapterKey(name: string | undefined | null): string {
  return String(name || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[–—-]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(the|of|in|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function keysFor(k: ChapterKnowledge): string[] {
  return [k.chapter, ...(k.aliases || [])].map(normalizeChapterKey).filter(Boolean);
}

/**
 * Finds the knowledge record for a chapter name as it appears in a question
 * bank or syllabus. Exact/alias match first, then containment either way
 * ("Ray Optics" ⊂ "Ray Optics and Optical Instruments"), longest key wins.
 */
export function findChapterKnowledge(
  items: ChapterKnowledge[],
  subject: string | undefined,
  chapter: string | undefined
): ChapterKnowledge | undefined {
  const target = normalizeChapterKey(chapter);
  if (!target) return undefined;
  const pool = subject ? items.filter((k) => k.subject === subject) : items;
  let exact: ChapterKnowledge | undefined;
  let partial: { k: ChapterKnowledge; len: number } | undefined;
  for (const k of pool) {
    for (const key of keysFor(k)) {
      if (key === target) exact = exact || k;
      else if (key.length >= 6 && (target.includes(key) || key.includes(target)) && Math.min(key.length, target.length) >= 6) {
        if (!partial || key.length > partial.len) partial = { k, len: key.length };
      }
    }
  }
  return exact || partial?.k;
}

/* ------------------------------------------------------------------ */
/* Repository items                                                     */
/* ------------------------------------------------------------------ */

const mapPoints = (node: KnowledgeMapNode): string[] =>
  (node.children || []).map((c) => {
    const inner = (c.children || []).map((g) => g.label).join(' · ');
    return inner ? `${c.label} → ${inner}` : c.label;
  });

const examTag = (k: ChapterKnowledge) => `${k.exams.slice(0, 2).join(' / ')} • ${k.classLevel}`;

const base = (k: ChapterKnowledge, suffix: string, contentType: ResourceItem['contentType']): ResourceItem => ({
  id: `sc_${k.id}_${suffix}`,
  title: '',
  tag: examTag(k),
  price: 'Free',
  downloads: 0,
  rating: 0,
  authorName: EDITORIAL_AUTHOR,
  createdAt: EDITORIAL_DATE,
  contentType,
  subject: k.subject,
  isBundled: true,
  topics: [k.chapter.toLowerCase(), ...(k.aliases || []).map((a) => a.toLowerCase()), ...(k.map.children || []).map((c) => c.label.toLowerCase())],
});

/** Guide = how to study the chapter: summary, weightage, map of ideas, traps, plan. */
export function buildGuide(k: ChapterKnowledge): ResourceItem {
  return {
    ...base(k, 'guide', 'Guide'),
    title: `${k.chapter}: Complete Study Guide`,
    description: `${k.summary}${k.weightage ? ` Weightage: ${k.weightage}.` : ''}`,
    sections: [
      { heading: 'What this chapter is really testing', body: k.summary, points: (k.map.children || []).map((c) => c.label) },
      ...(k.map.children || []).slice(0, 8).map((branch) => ({ heading: branch.label, body: branch.note, points: mapPoints(branch) })),
      { heading: 'Mistakes that cost marks', points: k.mistakes },
      { heading: 'How to prepare it', points: k.strategy },
    ],
  };
}

/** Lecture notes = the explanatory sections, then the formula list for reference. */
export function buildNotes(k: ChapterKnowledge): ResourceItem {
  return {
    ...base(k, 'notes', 'Notes'),
    title: `${k.chapter}: Lecture Notes`,
    description: `Class-style notes for ${k.chapter} (${k.classLevel}) — concepts explained section by section, with the formulas you need beside them.`,
    sections: [
      { heading: 'Overview', body: k.summary },
      ...k.notes.map((n) => ({ heading: n.heading, points: n.points })),
      { heading: 'Formulas used in these notes', points: k.formulas.map((f) => `${f.name}: ${f.expr}`) },
      { heading: 'Common errors', points: k.mistakes },
    ],
  };
}

/** Formula sheet = every relation with the condition under which it holds. */
export function buildFormulaSheet(k: ChapterKnowledge): ResourceItem {
  return {
    ...base(k, 'formulas', 'Formula Sheet'),
    title: `${k.chapter}: Formula Sheet`,
    description: `${k.formulas.length} relations for ${k.chapter} with the condition each one needs — revise in 10 minutes before a test.`,
    sections: k.formulas.map((f) => ({ heading: f.name, body: f.expr, points: f.note ? [f.note] : undefined })),
  };
}

/** Concept map = the branch tree flattened into sections (one per branch). */
export function buildConceptMap(k: ChapterKnowledge): ResourceItem {
  return {
    ...base(k, 'map', 'Concept Map'),
    title: `${k.chapter}: Concept Map`,
    description: `${(k.map.children || []).length} branches radiating from “${k.map.label}”. Open it in Mind Maps to edit, or let the AI extend it — the AI builds on this map instead of starting blank.`,
    sections: (k.map.children || []).map((branch) => ({ heading: branch.label, body: branch.note, points: mapPoints(branch) })),
  };
}

export function buildChapterResources(k: ChapterKnowledge): ResourceItem[] {
  return [buildGuide(k), buildNotes(k), buildFormulaSheet(k), buildConceptMap(k)];
}

export function buildAllChapterResources(items: ChapterKnowledge[]): ResourceItem[] {
  return items.flatMap(buildChapterResources);
}

/** The knowledge record a repository item was generated from, if any. */
export function knowledgeIdOfResource(item: Pick<ResourceItem, 'id'>): string | null {
  const m = /^sc_(.+)_(guide|notes|formulas|map)$/.exec(item.id);
  return m ? m[1] : null;
}

/* ------------------------------------------------------------------ */
/* Mind maps                                                            */
/* ------------------------------------------------------------------ */

export interface OutlineNode {
  label: string;
  note?: string;
  children?: OutlineNode[];
}

/** The editorial tree in the same shape the AI returns (`{label, children}`) plus notes. */
export function knowledgeToOutline(k: ChapterKnowledge): { title: string; nodes: OutlineNode[] } {
  const walk = (n: KnowledgeMapNode): OutlineNode => ({
    label: n.label,
    ...(n.note ? { note: n.note } : {}),
    ...(n.children?.length ? { children: n.children.map(walk) } : {}),
  });
  return { title: k.map.label || k.chapter, nodes: (k.map.children || []).map(walk) };
}

/** Plain-text outline sent to the AI as the base map it must improve. */
export function knowledgeOutlineText(k: ChapterKnowledge, maxChars = 3500): string {
  const lines: string[] = [`${k.map.label || k.chapter}`];
  const walk = (n: KnowledgeMapNode, depth: number) => {
    lines.push(`${'  '.repeat(depth)}- ${n.label}${n.note ? ` (${n.note})` : ''}`);
    (n.children || []).forEach((c) => walk(c, depth + 1));
  };
  (k.map.children || []).forEach((c) => walk(c, 1));
  return lines.join('\n').slice(0, maxChars);
}

/* ------------------------------------------------------------------ */
/* Question-solution support                                            */
/* ------------------------------------------------------------------ */

const STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'which', 'when', 'then', 'than', 'into', 'are', 'was', 'were',
  'has', 'have', 'its', 'their', 'per', 'each', 'other', 'find', 'given', 'value', 'equal', 'following', 'respectively',
  'number', 'formula', 'note', 'only', 'also', 'will', 'can', 'not', 'any', 'all', 'one', 'two', 'three',
]);

const tokens = (s: string): Set<string> =>
  new Set(
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
  );

/**
 * Formulas from the chapter that share vocabulary with the question/topic —
 * the "concept box" above a solution. Falls back to the first few chapter
 * formulas when nothing matches (still relevant: same chapter).
 */
export function relatedFormulas(k: ChapterKnowledge, topic: string | undefined, questionText: string | undefined, limit = 4): KnowledgeFormula[] {
  const q = tokens(`${topic || ''} ${questionText || ''}`);
  const scored = k.formulas
    .map((f) => {
      const ft = tokens(`${f.name} ${f.note || ''}`);
      let score = 0;
      ft.forEach((w) => {
        if (q.has(w)) score += 1;
      });
      return { f, score };
    })
    .sort((a, b) => b.score - a.score);
  const hits = scored.filter((s) => s.score > 0).slice(0, limit).map((s) => s.f);
  return hits.length ? hits : k.formulas.slice(0, Math.min(3, limit));
}

/**
 * Turns a plain written solution into the structured markdown the answer
 * renderer already understands (headings, numbered steps, final-answer card).
 * Solutions authored with their own `###` headings are returned unchanged.
 */
export function structureSolution(explanation: string, finalAnswer?: string): string {
  const text = String(explanation || '').trim();
  if (!text) return '';
  if (/(^|\n)\s*#{1,4}\s/.test(text) || /(^|\n)\s*\*\*(Concept|Step|Solution|Final answer)/i.test(text)) return text;

  // Split into steps on line breaks, then on sentence ends when a line is long.
  const rawLines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const steps: string[] = [];
  for (const line of rawLines) {
    if (line.length <= 160) {
      steps.push(line);
      continue;
    }
    const parts = line.split(/(?<=[.!?])\s+(?=[A-Z(∴⇒])/);
    parts.forEach((p) => p.trim() && steps.push(p.trim()));
  }
  const body = steps.length > 1 ? steps.map((s, i) => `${i + 1}. ${s}`).join('\n') : steps[0] || text;
  const answer = finalAnswer ? `\n\n**Final answer:** ${finalAnswer}` : '';
  return `### Step-by-step solution\n${body}${answer}`;
}

export type { SubjectName };
