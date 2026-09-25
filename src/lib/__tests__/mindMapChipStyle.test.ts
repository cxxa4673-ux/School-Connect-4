import { describe, expect, it } from 'vitest';
import { nodeSize, wrapNodeLabel } from '../mindMapLayout';

/**
 * The canvas follows the printed chapter maps this project was calibrated
 * against: a branch label may wrap onto a second line and a formula-shaped note
 * gets its own line under it. These tests pin that behaviour — the number the
 * width maths uses and the number of lines the renderer draws must agree.
 */
describe('mind-map chip wrapping (printed-map style)', () => {
  it('keeps a short label on one line', () => {
    expect(wrapNodeLabel('Friction', 1)).toEqual(['Friction']);
  });

  it('wraps a formula-style branch label instead of cutting it at 34 characters', () => {
    const lines = wrapNodeLabel('Time of flight T = 2u sin(theta) / g', 1);
    expect(lines.length).toBe(2);
    expect(lines.join(' ')).toContain('2u');
    expect(lines.every((line) => line.length <= 26)).toBe(true);
  });

  it('never silently drops a long label — it ellipsises the overflow', () => {
    const lines = wrapNodeLabel('x'.repeat(200), 2);
    expect(lines.length).toBe(1);
    expect(lines[0].endsWith('…')).toBe(true);
  });

  it('grows the chip for a wrapped label and again for a formula note', () => {
    const plain = nodeSize('Kinematics 1D', 1);
    const wrapped = nodeSize('Projectile on an inclined plane range', 1);
    const withNote = nodeSize('Time of flight', 1, 'T = 2u sin(theta) / g');

    expect(wrapped.h).toBeGreaterThan(plain.h);
    expect(withNote.h).toBeGreaterThan(nodeSize('Time of flight', 1).h);
    expect(withNote.w).toBeGreaterThan(0);
  });

  it('keeps the ring safe: runaway labels and the root node stay clamped', () => {
    expect(nodeSize('x'.repeat(400), 2).w).toBeLessThanOrEqual(210);
    // The root chip carries the chapter summary note but stays one fixed size.
    expect(nodeSize('Rotational Motion', 0, 'editorial summary').h).toBe(nodeSize('Rotational Motion', 0).h);
  });
});
