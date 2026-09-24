import { describe, expect, it } from 'vitest';
import { buildLocalMindMapOutline } from '../mindMapStarter';

describe('local mind-map starter outline', () => {
  it('builds the same honest, editable scaffold for the same topic', () => {
    const first = buildLocalMindMapOutline('  Ray   Optics  ', 'Physics');
    const second = buildLocalMindMapOutline('Ray Optics', 'Physics');

    expect(first).toEqual(second);
    expect(first.title).toBe('Ray Optics');
    // Printed-map anatomy: definitions -> formulae -> graphs -> special cases ->
    // traps -> exam patterns. Physics wording is formula-first.
    expect(first.nodes.map((node) => node.label)).toEqual([
      'Definitions & scope',
      'Formulae & conditions',
      'Graphs & derivations',
      'Special cases',
      'Exceptions & traps',
      'Numerical patterns',
    ]);
    expect(JSON.stringify(first)).toMatch(/Fill in:|Define Ray Optics|v = u \+ at/);
  });

  it('flavours the shape for the subject without inventing subject facts', () => {
    const chemistry = buildLocalMindMapOutline('Chemical Kinetics', 'Chemistry');
    const maths = buildLocalMindMapOutline('Definite Integration', 'Mathematics');

    expect(chemistry.nodes.map((n) => n.label)).toContain('Reactions & reagents');
    expect(maths.nodes.map((n) => n.label)).toContain('Theorems & methods');
    expect(JSON.stringify(chemistry)).not.toMatch(/order of reaction|rate constant/);
  });

  it('uses safe non-empty labels when inputs are blank', () => {
    const outline = buildLocalMindMapOutline('   ', '');
    expect(outline.title).toBe('Untitled topic');
    expect(outline.nodes.every((node) => node.label.trim().length > 0)).toBe(true);
  });
});
