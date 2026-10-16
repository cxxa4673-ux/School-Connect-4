import { describe, expect, it } from 'vitest';
import { splitMindMapSections, isGuideBranch } from '../mindMapSections';
import { layoutMindMap } from '../mindMapLayout';
import { planPrintSheets } from '../mindMapPrint';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(__dirname, '../../../data/study-content');
const records = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

describe('mind map sections', () => {
  it('splits a chapter into the map sheet and the study guide without losing a branch', () => {
    const record = records.find((r) => r.id === 'chem-biomolecules')!;
    const sections = splitMindMapSections(record.map);
    expect(sections.guide).not.toBeNull();
    expect(sections.mapCount + sections.guideCount).toBe(record.map.children!.length);
    // Every child lands in exactly one sheet, in author order.
    expect(sections.guide!.children!.map((c: any) => c.label)).toEqual(
      record.map.children!.filter((c: any) => isGuideBranch(c.label)).map((c: any) => c.label),
    );
    expect(sections.map.children!.every((c: any) => !isGuideBranch(c.label))).toBe(true);
    // Guide sheet prints as one readable A4 sheet (scaled to fit if a hair tall).
    const guide = layoutMindMap(sections.guide!);
    expect(guide.height).toBeLessThan(1600);
    const plan = planPrintSheets(guide.width, guide.height);
    expect(plan.pageSize).toBe('A4');
    expect(plan.sheets).toBe(1);
    expect(plan.sliceHeight).toBeLessThanOrEqual(plan.boxHeight + 1e-6);
  });

  it('returns no guide when a chapter has no learning branches', () => {
    const sections = splitMindMapSections({
      label: 'Plain chapter',
      children: [{ label: 'Only concept branch', children: [{ label: 'chip' }] }],
    });
    expect(sections.guide).toBeNull();
    expect(sections.guideCount).toBe(0);
    expect(sections.mapCount).toBe(1);
  });

  it('spots each learning branch family by its label prefix', () => {
    expect(isGuideBranch('Chapter ki kahani — ek nazar me')).toBe(true);
    expect(isGuideBranch('Ek solved example, step by step')).toBe(true);
    expect(isGuideBranch('Khud ko test karo (jawab saath)')).toBe(true);
    expect(isGuideBranch('Mushkil shabd, simple matlab')).toBe(true);
    expect(isGuideBranch('Confusions aur exam traps')).toBe(false);
    // A formula-recap branch belongs on the map sheet, not the guide.
    expect(isGuideBranch('Formulas ek nazar me')).toBe(false);
    expect(isGuideBranch('Real life aur industry')).toBe(false);
  });

  it('every chapter that ships learning branches renders a complete guide sheet', () => {
    let withGuide = 0;
    for (const record of records) {
      const sections = splitMindMapSections(record.map);
      if (!sections.guide) continue;
      withGuide += 1;
      // Nothing dropped, nothing duplicated.
      expect(sections.mapCount + sections.guideCount, `${record.id} branch count`).toBe(
        record.map.children.length,
      );
      const layout = layoutMindMap(sections.guide);
      // A guide sheet must show every branch it holds.
      const shown = new Set(layout.chips.map((c: any) => c.branchNo).filter(Boolean));
      expect(shown.size, `${record.id} guide branches shown`).toBe(sections.guideCount);
    }
    expect(withGuide).toBeGreaterThan(0);
  });
});
