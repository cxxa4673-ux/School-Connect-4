import { describe, expect, it } from 'vitest';
import { layoutMindMap } from '../mindMapLayout';
import { planPrintSheets } from '../mindMapPrint';
import fs from 'node:fs';
import path from 'node:path';

function loadRecords() {
  const dir = path.resolve(__dirname, '../../../data/study-content');
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}

describe('mind map print planning', () => {
  it('prints a chapter that fits A4 as one A4 landscape sheet, scaled to fit', () => {
    const plan = planPrintSheets(1680, 1188);
    expect(plan.pageSize).toBe('A4');
    expect(plan.sheets).toBe(1);
    expect(plan.sliceHeight).toBeLessThanOrEqual(plan.boxHeight + 1e-6);
    expect(plan.sliceWidth).toBeLessThanOrEqual(plan.boxWidth + 1e-6);
    expect(plan.sheets * plan.bandUnits).toBeGreaterThanOrEqual(1188);
  });

  it('puts a grown (detailed) chapter on A3 and never clips the bottom', () => {
    // A3 landscape is wider, so a sheet covers fewer poster units vertically.
    const plan = planPrintSheets(1680, 3211);
    expect(plan.pageSize).toBe('A3');
    expect(plan.sheets).toBeGreaterThan(1);
    // The union of all sheets must reach past the bottom of the poster.
    expect(plan.sheets * plan.bandUnits).toBeGreaterThanOrEqual(3211);
    // One sheet short of the total must NOT reach the bottom (no wasted sheet).
    expect((plan.sheets - 1) * plan.bandUnits).toBeLessThan(3211);
  });

  it('draws the poster at a single fixed width scale on every sheet', () => {
    const plan = planPrintSheets(1680, 2588);
    // Tiled poster is drawn at the full printable width on every sheet.
    expect(plan.mmPerUnit * 1680).toBeCloseTo(plan.boxWidth, 6);
    expect(plan.sliceWidth).toBeCloseTo(plan.boxWidth, 6);
    // Visible band height never exceeds the printable box.
    expect(plan.bandUnits * plan.mmPerUnit).toBeLessThanOrEqual(plan.boxHeight + 1e-6);
  });

  it('every bundled chapter gets a lossless plan', () => {
    const records = loadRecords();
    expect(records.length).toBeGreaterThanOrEqual(50);
    for (const record of records) {
      const layout = layoutMindMap(record.map);
      const plan = planPrintSheets(layout.width, layout.height);
      expect(plan.sheets, `${record.id} sheets`).toBeGreaterThanOrEqual(1);
      expect(plan.sheets * plan.bandUnits, `${record.id} coverage`).toBeGreaterThanOrEqual(
        layout.height,
      );
      const single = layout.height <= (layout.width / (297 / 210)) * 1.05 + 1;
      if (single) {
        expect(plan.pageSize, `${record.id} page size`).toBe('A4');
        expect(plan.sheets, `${record.id} sheets on A4`).toBe(1);
        // Scaled to fit, never clipped.
        expect(plan.sliceHeight, `${record.id} slice height`).toBeLessThanOrEqual(
          plan.boxHeight + 1e-6,
        );
      } else {
        expect(plan.pageSize, `${record.id} grown sheet uses A3`).toBe('A3');
        expect(plan.sheets, `${record.id} A3 sheets`).toBeGreaterThan(1);
      }
    }
  });
});
