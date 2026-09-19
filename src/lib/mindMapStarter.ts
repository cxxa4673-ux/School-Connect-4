import type { GeneratedMindNode } from '../services/aiService';

export interface LocalMindMapOutline {
  title: string;
  nodes: GeneratedMindNode[];
}

/**
 * Honest offline scaffold for concept-map generation.
 *
 * The labels are prompts, not invented subject facts. This means a provider
 * outage still opens a useful editable map while the UI can clearly call it a
 * local starter outline. The same topic/subject always yields the same tree.
 */
export function buildLocalMindMapOutline(topic: string, subject: string): LocalMindMapOutline {
  const cleanTopic = String(topic || '').trim().replace(/\s+/g, ' ').slice(0, 90) || 'Untitled topic';
  const cleanSubject = String(subject || '').trim().replace(/\s+/g, ' ').slice(0, 40) || 'General';
  return {
    title: cleanTopic,
    nodes: [
      {
        label: 'Fundamentals',
        children: [
          { label: `Define ${cleanTopic}` },
          { label: `Prerequisites from ${cleanSubject}` },
          { label: 'Symbols, terms and units' },
        ],
      },
      {
        label: 'Key ideas',
        children: [
          { label: 'Main idea — add detail' },
          { label: 'Cause and effect — add detail' },
          { label: 'Compare related ideas' },
        ],
      },
      {
        label: 'Rules and relationships',
        children: [
          { label: 'Formula or rule — add detail' },
          { label: 'Conditions and exceptions' },
          { label: 'Diagram or process link' },
        ],
      },
      {
        label: 'Worked example',
        children: [
          { label: 'Given information' },
          { label: 'Method / steps' },
          { label: 'Check the result' },
        ],
      },
      {
        label: 'Common mistakes',
        children: [
          { label: 'Frequent misconception' },
          { label: 'Sign, unit or wording trap' },
          { label: 'How to self-check' },
        ],
      },
      {
        label: 'Revision prompts',
        children: [
          { label: 'Explain it in one minute' },
          { label: 'Create one exam question' },
          { label: 'Link to the next topic' },
        ],
      },
    ],
  };
}
