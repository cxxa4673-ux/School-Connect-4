import type { GeneratedMindNode } from '../services/aiService';

export interface LocalMindMapOutline {
  title: string;
  nodes: GeneratedMindNode[];
}

/**
 * Honest offline scaffold for concept-map generation.
 *
 * The shape follows the printed chapter revision maps this project was
 * calibrated against (108 real JEE mind maps, see docs/JEE_MINDMAP_CHAPTER_READING.md):
 * eight topic branches, formula-carrying chips, one branch for special cases and
 * one for exam traps — the anatomy a student already recognises.
 *
 * The labels stay prompts, not invented subject facts: on a provider outage the
 * user gets a useful editable skeleton that clearly says what to fill in. The
 * same topic/subject always yields the same tree.
 */

/** Subject-flavoured wording for the middle branches — no facts, only framing. */
const SUBJECT_SHAPE: Record<string, { laws: string; visuals: string; patterns: string }> = {
  physics: { laws: 'Formulae & conditions', visuals: 'Graphs & derivations', patterns: 'Numerical patterns' },
  chemistry: { laws: 'Reactions & reagents', visuals: 'Structures & trends', patterns: 'Reaction patterns' },
  maths: { laws: 'Theorems & methods', visuals: 'Graphs & forms', patterns: 'Standard problems' },
  biology: { laws: 'Processes & rules', visuals: 'Diagrams & stages', patterns: 'NCERT line patterns' },
};

function shapeFor(subject: string) {
  const key = subject.trim().toLowerCase();
  if (key.startsWith('phys')) return SUBJECT_SHAPE.physics;
  if (key.startsWith('chem')) return SUBJECT_SHAPE.chemistry;
  if (key.startsWith('math')) return SUBJECT_SHAPE.maths;
  if (key.startsWith('bio')) return SUBJECT_SHAPE.biology;
  return SUBJECT_SHAPE.physics;
}

export function buildLocalMindMapOutline(topic: string, subject: string): LocalMindMapOutline {
  const cleanTopic = String(topic || '').trim().replace(/\s+/g, ' ').slice(0, 90) || 'Untitled topic';
  const cleanSubject = String(subject || '').trim().replace(/\s+/g, ' ').slice(0, 40) || 'General';
  const shape = shapeFor(cleanSubject);

  return {
    title: cleanTopic,
    nodes: [
      {
        label: 'Definitions & scope',
        note: `Fill in: what ${cleanTopic} means, in one line`,
        children: [
          { label: `Define ${cleanTopic}` },
          { label: 'Symbols, units & sign convention' },
          { label: `Where it is used in ${cleanSubject}` },
        ],
      },
      {
        label: shape.laws,
        note: 'Fill in: the first master formula with its condition',
        children: [
          { label: 'Master formula — write it here', note: 'e.g. v = u + at' },
          { label: 'Condition where it is valid' },
          { label: 'Second related formula' },
        ],
      },
      {
        label: shape.visuals,
        note: 'Fill in: the one graph the examiner asks',
        children: [
          { label: 'Key graph shape' },
          { label: 'Slope / area meaning' },
          { label: 'How the result is derived' },
        ],
      },
      {
        label: 'Special cases',
        note: 'Fill in: what changes at the boundary',
        children: [
          { label: 'Limiting case 1' },
          { label: 'Limiting case 2' },
          { label: 'Symmetry or identity shortcut' },
        ],
      },
      {
        label: 'Exceptions & traps',
        note: 'This branch is where marks are lost — be exact',
        children: [
          { label: 'Assumption that breaks' },
          { label: 'Frequent mistake' },
          { label: 'Sign / unit / wording trap' },
        ],
      },
      {
        label: shape.patterns,
        note: 'Fill in: how this topic is actually asked',
        children: [
          { label: 'Typical 1-mark recall' },
          { label: 'Standard numerical setup' },
          { label: 'Link to the next chapter' },
        ],
      },
    ],
  };
}
