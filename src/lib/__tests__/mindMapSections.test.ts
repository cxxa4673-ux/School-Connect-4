import { describe, expect, it } from 'vitest';
import { splitMindMapSections } from '../mindMapSections';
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
  it('keeps the map sheet pure theory and serves the guide separately', () => {
    const record = records.find((r) => r.id === 'chem-biomolecules')!;
    const sections = splitMindMapSections(record);
    expect(sections.guide).not.toBeNull();
    // The map carries no learning branches any more.
    const mapLabels = sections.map.children!.map((c: any) => String(c.label));
    expect(mapLabels.some((l) => l.startsWith('Ek solved example'))).toBe(false);
    expect(mapLabels.some((l) => l.startsWith('Khud ko test karo'))).toBe(false);
    expect(mapLabels.some((l) => l.startsWith('Mushkil shabd'))).toBe(false);
    // And every authored map branch survives.
    expect(sections.mapCount).toBe(record.map.children!.length);
    // The guide sheet prints as one readable A4 sheet.
    const guide = layoutMindMap(sections.guide!);
    expect(guide.height).toBeLessThan(1600);
    const plan = planPrintSheets(guide.width, guide.height);
    expect(plan.pageSize).toBe('A4');
    expect(plan.sheets).toBe(1);
    expect(plan.sliceHeight).toBeLessThanOrEqual(plan.boxHeight + 1e-6);
  });

  it('returns no guide when a chapter has no guide content', () => {
    const sections = splitMindMapSections({
      map: {
        label: 'Plain chapter',
        children: [{ label: 'Only concept branch', children: [{ label: 'chip' }] }],
      },
    });
    expect(sections.guide).toBeNull();
    expect(sections.guideCount).toBe(0);
    expect(sections.mapCount).toBe(1);
  });

  it('renders every guide branch when a guide exists', () => {
    let withGuide = 0;
    for (const record of records) {
      const sections = splitMindMapSections(record);
      if (!sections.guide) continue;
      withGuide += 1;
      const layout = layoutMindMap(sections.guide);
      const shown = new Set(layout.chips.map((c: any) => c.branchNo).filter(Boolean));
      expect(shown.size, `${record.id} guide branches shown`).toBe(sections.guideCount);
      expect(sections.guide.children!.every((c: any) => c.children?.length), `${record.id} guide chips`).toBe(
        true,
      );
    }
    expect(withGuide).toBeGreaterThan(0);
  });

  it('keeps every map sheet free of worked-example and quiz branches', () => {
    for (const record of records) {
      const labels: string[] = (record.map.children || []).map((c: any) => String(c.label));
      expect(labels.some((l) => l.startsWith('Ek solved example')), `${record.id} example`).toBe(false);
      expect(labels.some((l) => l.startsWith('Khud ko test karo')), `${record.id} quiz`).toBe(false);
      expect(labels.some((l) => l.startsWith('Mushkil shabd')), `${record.id} glossary`).toBe(false);
      expect(labels.some((l) => l.startsWith('Chapter ki kahani')), `${record.id} story`).toBe(false);
    }
  });
});
