import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '../csv';

describe('CSV formula safety (shared helper)', () => {
  it('neutralises every spreadsheet formula trigger with a leading apostrophe', () => {
    for (const payload of ['=HYPERLINK("http://x")', '+1+1', '-2+3', '@SUM(A1)', '\t=cmd', ' =1+1', '\r=2']) {
      const cell = csvCell(payload);
      expect(cell.startsWith(`"'`)).toBe(true);
    }
  });

  it('leaves ordinary text and real numbers untouched', () => {
    expect(csvCell('Aarav Sharma')).toBe('"Aarav Sharma"');
    expect(csvCell(-3)).toBe('"-3"'); // numbers are never prefixed
    expect(csvCell(42)).toBe('"42"');
  });

  it('keeps quotes escaped so a name cannot break the row', () => {
    expect(csvCell('Rao, "Anita"')).toBe('"Rao, ""Anita"""');
  });

  it('builds rows where a hostile student name stays inside its own cell', () => {
    const csv = toCsv(['Student', 'Average %'], [['=IMPORTXML("evil")', 81]]);
    expect(csv).toBe('"Student","Average %"\r\n"\'=IMPORTXML(""evil"")","81"');
  });
});
