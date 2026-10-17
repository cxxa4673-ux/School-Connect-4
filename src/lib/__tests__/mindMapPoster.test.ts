import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  layoutMindMap,
  measureText,
  wrapLabel,
  LEGEND_ITEMS,
  LEGEND_TITLE,
  type MapNode,
} from '../mindMapLayout';

/**
 * The poster layout is the thing standing between a chapter record and a
 * printable revision sheet, so these tests pin the promises that make it safe
 * to render 100+ chapters unattended:
 *
 *  - deterministic (same record → byte-identical layout, no randomness/clock)
 *  - no chip overlaps any other chip
 *  - no chip touches the header band or the legend strip
 *  - every wrapped line fits inside its own chip
 *  - the legend sits inside the page
 *
 * The real chapter records are read from `data/study-content/*.json` so a
 * content edit that would break the layout fails here rather than on screen.
 */

const ROOT = process.cwd();
const SUBJECT_FILES = ['physics', 'chemistry', 'mathematics', 'biology'];

interface RecordLike {
  id: string;
  chapter: string;
  classLevel: string;
  subject: string;
  map: MapNode;
}

const loadRecords = (): RecordLike[] =>
  SUBJECT_FILES.flatMap((s) =>
    JSON.parse(readFileSync(path.join(ROOT, 'data', 'study-content', `${s}.json`), 'utf8')),
  );

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;

const denseMap = (branches: number): MapNode => ({
  label: 'Dense Chapter Name',
  children: Array.from({ length: branches }, (_, b) => ({
    label: `Branch ${b + 1} — a fairly long topic heading`,
    children: Array.from({ length: 4 }, (_, c) => ({
      label: `Chip ${b + 1}.${c + 1} carrying a fact line of realistic length`,
      note: c % 2 === 0 ? 'x = (-b ± √(b² - 4ac)) / 2a with Δ ≥ 0' : undefined,
      children:
        c % 2 === 0
          ? Array.from({ length: 2 }, (_, g) => ({ label: `Sub-level ${g + 1} of ${b + 1}.${c + 1}` }))
          : undefined,
    })),
  })),
});

describe('mindMapLayout — text measurement', () => {
  it('errs generous, so a chip is never narrower than its own text', () => {
    // A wide face (the app's stack, and DejaVu in server-side renderers) measures
    // broader than the estimate; the estimate must stay above the visible width
    // for plain latin text of every kind we ship.
    const sample = 'Watson-Crick 1953; Chargaff A = T, G ≡ C (WIDE MIX 123)';
    const estimate = measureText(sample, 14.5, true);
    expect(estimate).toBeGreaterThan(sample.length * 14.5 * 0.5);
  });

  it('wraps instead of truncating, and hard-breaks a too-long single token', () => {
    const lines = wrapLabel('aaaa bbbb cccc dddd', 40, 12, true);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measureText(line, 12, true)).toBeLessThanOrEqual(40.01);

    const long = wrapLabel('supercalifragilisticexpialidocious', 40, 12);
    expect(long.length).toBeGreaterThan(1);
    expect(long.join('')).toBe('supercalifragilisticexpialidocious');
  });

  it('keeps every word — nothing is dropped when wrapping', () => {
    const text = 'Triplet, degenerate, unambiguous, universal, non-overlapping, comma-less';
    const lines = wrapLabel(text, 200, 12.5, true);
    expect(lines.join(' ').replace(/\s+/g, ' ')).toBe(text);
  });
});

describe('mindMapLayout — invariants across every bundled chapter', () => {
  const records = loadRecords();

  it('has chapter records to lay out', () => {
    expect(records.length).toBeGreaterThan(30);
  });

  it('never overlaps chips, never leaves the page, never covers header or legend', () => {
    for (const rec of records) {
      const layout = layoutMindMap(rec.map);
      const where = `${rec.id} (${rec.chapter})`;

      for (let i = 0; i < layout.chips.length; i++) {
        for (let j = i + 1; j < layout.chips.length; j++) {
          expect(overlaps(layout.chips[i], layout.chips[j]), `${where}: chip ${i} over ${j}`).toBe(false);
        }
      }

      for (const chip of layout.chips) {
        expect(chip.x, `${where}: ${chip.id} left`).toBeGreaterThanOrEqual(0);
        expect(chip.x + chip.w, `${where}: ${chip.id} right`).toBeLessThanOrEqual(layout.width + 0.01);
        expect(chip.y, `${where}: ${chip.id} above the header band`).toBeGreaterThan(56);
        expect(chip.y + chip.h, `${where}: ${chip.id} under the legend strip`).toBeLessThanOrEqual(
          layout.legend.y + 0.01,
        );
      }

      expect(layout.legend.x).toBeGreaterThanOrEqual(0);
      expect(layout.legend.x + layout.legend.w).toBeLessThanOrEqual(layout.width + 0.01);
      expect(layout.legend.y + layout.legend.h).toBeLessThanOrEqual(layout.height + 0.01);
      expect(layout.legend.title).toBe(LEGEND_TITLE);
      expect(layout.legend.items.map((i) => i.text)).toEqual(LEGEND_ITEMS.map((i) => i.text));
    }
  });

  it('every wrapped label line fits inside its own chip', () => {
    for (const rec of records) {
      const layout = layoutMindMap(rec.map);
      for (const chip of layout.chips) {
        const inner = chip.w - chip.padX * 2;
        for (const line of chip.lines) {
          expect(measureText(line, chip.fontSize, true), `${rec.id}: "${line}" too wide`).toBeLessThanOrEqual(
            inner + 0.01,
          );
        }
        for (const line of chip.noteLines) {
          expect(measureText(line, chip.noteFontSize), `${rec.id}: note "${line}" too wide`).toBeLessThanOrEqual(
            inner + 0.01,
          );
        }
      }
    }
  });

  it('renders every branch of the source map (branches are never dropped)', () => {
    for (const rec of records) {
      const layout = layoutMindMap(rec.map);
      expect(layout.branchCount, `${rec.id} branch count`).toBe((rec.map.children || []).length);
      // Every branch chip appears, and so does its first child when it has one.
      for (const branch of rec.map.children || []) {
        const match = layout.chips.find((c) => c.depth === 1 && c.label === branch.label);
        expect(match, `${rec.id}: branch "${branch.label}" missing`).toBeTruthy();
        if (branch.children?.length) {
          const child = layout.chips.find((c) => c.depth === 2 && c.label === branch.children![0].label);
          expect(child, `${rec.id}: child "${branch.children[0].label}" missing`).toBeTruthy();
        }
      }
    }
  });
});

describe('mindMapLayout — behaviour', () => {
  it('is deterministic: identical input gives an identical layout', () => {
    const map = denseMap(6);
    expect(JSON.stringify(layoutMindMap(map))).toBe(JSON.stringify(layoutMindMap(map)));
  });

  it('keeps every bundled chapter readable — A4 when it fits, grown when detailed', () => {
    // The contract: never shrink below the readable floor. A chapter that needs
    // more room gets a taller sheet (print it A3, or zoom in the app) rather
    // than 100 chips at an unreadable size.
    const layouts = loadRecords().map((r) => ({ id: r.id, layout: layoutMindMap(r.map) }));
    for (const { id, layout } of layouts) {
      expect(layout.scale, `${id} scale`).toBeGreaterThanOrEqual(0.84);
      expect(layout.width, `${id} width`).toBeGreaterThanOrEqual(1680);
      expect(layout.height, `${id} height`).toBeGreaterThanOrEqual(1188);
      for (const chip of layout.chips) {
        expect(chip.fontSize, `${id}: ${chip.id} font`).toBeGreaterThanOrEqual(9);
      }
    }
    // The A4 path must still work for maps that fit it.
    expect(layouts.some((l) => l.layout.fitsPage)).toBe(true);
  });

  it('grows the page instead of clipping a map too dense for A4', () => {
    const layout = layoutMindMap(denseMap(14));
    expect(layout.chips.length).toBeGreaterThan(120);
    for (const chip of layout.chips) {
      expect(chip.x + chip.w).toBeLessThanOrEqual(layout.width + 0.01);
      expect(chip.y + chip.h).toBeLessThanOrEqual(layout.height + 0.01);
    }
    if (!layout.fitsPage) expect(layout.height).toBeGreaterThan(1188);
  });

  it('honours a custom page box, but never goes below it to fit', () => {
    const layout = layoutMindMap(denseMap(5), { width: 1200, height: 900 });
    // A page that cannot hold the map at a readable size grows; it never
    // reports a smaller box than the caller asked for.
    expect(layout.width).toBeGreaterThanOrEqual(1200);
    expect(layout.height).toBeGreaterThanOrEqual(900);
    for (const chip of layout.chips) {
      expect(chip.x + chip.w).toBeLessThanOrEqual(layout.width + 0.01);
      expect(chip.y + chip.h).toBeLessThanOrEqual(layout.height + 0.01);
    }
  });

  it('survives an empty map and single-child map', () => {
    expect(layoutMindMap({ label: 'Solo' }).chips).toHaveLength(1);
    const one = layoutMindMap({ label: 'Solo', children: [{ label: 'Only branch' }] });
    expect(one.branchCount).toBe(1);
    expect(one.chips).toHaveLength(2);
  });

  it('ignores blank branch labels instead of drawing empty chips', () => {
    const layout = layoutMindMap({
      label: 'Root',
      children: [{ label: 'Real' }, { label: '   ' }, { label: '' }],
    });
    expect(layout.branchCount).toBe(1);
  });
});

describe('mindMapLayout — readability contract', () => {
  it('never shrinks type below the readable floor; it grows the sheet instead', () => {
    const layout = layoutMindMap(denseMap(12));
    expect(layout.scale).toBeGreaterThanOrEqual(0.84);
    if (!layout.fitsPage) expect(layout.height).toBeGreaterThan(1188);
  });

  it('numbers every branch chip in author order (a student can read 1 → N)', () => {
    const map = denseMap(7);
    const layout = layoutMindMap(map);
    const branchChips = layout.chips.filter((c) => c.depth === 1);
    expect(branchChips.length).toBe(7);
    expect(branchChips.map((c) => c.branchNo).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    // The number follows the source order, not the alternated side order.
    for (const branch of map.children || []) {
      const chip = branchChips.find((c) => c.label === branch.label)!;
      expect(chip.branchNo).toBe((map.children || []).indexOf(branch) + 1);
    }
  });

  it('keeps every chip inside the band above the legend strip on grown sheets', () => {
    const layout = layoutMindMap(denseMap(12));
    for (const chip of layout.chips) {
      expect(chip.y + chip.h).toBeLessThanOrEqual(layout.legend.y + 0.01);
      expect(chip.y).toBeGreaterThan(56);
    }
  });
});
