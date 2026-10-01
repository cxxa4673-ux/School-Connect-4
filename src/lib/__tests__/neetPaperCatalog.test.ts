import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../bulkUpload';
import { parseBulkImport } from '../../services/platformContentService';

const catalog = readFileSync(new URL('../../../data/neet-pyq/paper-catalog-2013-2026.csv', import.meta.url), 'utf8');
const questionHeader = readFileSync(new URL('../../../data/neet-pyq/question-import-template.csv', import.meta.url), 'utf8');
const [header, ...rows] = parseCsv(catalog);
const papers = rows.map((row) => Object.fromEntries(header.map((key, i) => [key, row[i]])));

describe('NEET PYQ paper reference (metadata, not actual questions)', () => {
  it('contains each of the 23 sittings exactly once with date, status and historic exam', () => {
    expect(papers).toHaveLength(23);
    expect(new Set(papers.map((p) => p.paperId)).size).toBe(23);
    expect(new Set(papers.map((p) => p.shiftOrSet)).size).toBe(23);
    expect(papers.filter((p) => p.historicalExam === 'AIPMT')).toHaveLength(3);
    expect(papers.filter((p) => p.historicalExam === 'NEET-UG')).toHaveLength(20);
    expect(papers.filter((p) => p.status === 'cancelled').map((p) => p.examDate)).toEqual(['2015-05-03', '2026-05-03']);
    expect(papers.filter((p) => p.status === 'conducted')).toHaveLength(21);
    for (const p of papers) {
      expect(p.examType).toBe('NEET UG');
      expect(p.examDate.slice(0, 4)).toBe(p.year);
      expect(p.shiftOrSet).toContain(p.examDate);
      expect(p.shiftOrSet.length).toBeLessThanOrEqual(120);
      expect(p.paperSourceUrl).toMatch(/^https:\/\//);
      if (p.officialNoticeUrl) expect(p.officialNoticeUrl).toMatch(/^https:\/\//);
    }
  });

  it('labels 2021–24 as 200 printed slots incl optional questions; counts are not imported PYQs', () => {
    expect(papers.filter((p) => Number(p.year) >= 2021 && Number(p.year) <= 2024).every((p) => p.printedQuestionSlots === '200')).toBe(true);
    expect(papers.reduce((total, p) => total + Number(p.printedQuestionSlots), 0)).toBe(4280);
    expect(header).not.toContain('questionText');
    expect(parseBulkImport(catalog).items).toEqual([]);
  });

  it('provides a blank per-question template rather than fabricated questions', () => {
    const lines = parseCsv(questionHeader);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('shiftOrSet');
    expect(lines[0]).toContain('correctOption');
    expect(parseBulkImport(questionHeader).items).toEqual([]);
  });
});
