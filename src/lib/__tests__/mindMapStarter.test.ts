import { describe, expect, it } from 'vitest';
import { buildLocalMindMapOutline } from '../mindMapStarter';

describe('local mind-map starter outline', () => {
  it('builds the same honest, editable scaffold for the same topic', () => {
    const first = buildLocalMindMapOutline('  Ray   Optics  ', 'Physics');
    const second = buildLocalMindMapOutline('Ray Optics', 'Physics');

    expect(first).toEqual(second);
    expect(first.title).toBe('Ray Optics');
    expect(first.nodes.map((node) => node.label)).toEqual([
      'Fundamentals',
      'Key ideas',
      'Rules and relationships',
      'Worked example',
      'Common mistakes',
      'Revision prompts',
    ]);
    expect(JSON.stringify(first)).toMatch(/add detail|Define Ray Optics|Create one exam question/i);
  });

  it('uses safe non-empty labels when inputs are blank', () => {
    const outline = buildLocalMindMapOutline('   ', '');
    expect(outline.title).toBe('Untitled topic');
    expect(outline.nodes.every((node) => node.label.trim().length > 0)).toBe(true);
  });
});
