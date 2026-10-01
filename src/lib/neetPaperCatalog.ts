import { parseCsv } from './bulkUpload';
import type { NeetPaperReference } from '../services/neetPyqCatalogService';
import catalogCsv from '../../data/neet-pyq/paper-catalog-2013-2026.csv?raw';

/** Research dates/labels only. This CSV has no question text or answer key. */
export const neetPaperCatalogCsv = catalogCsv;
const [header, ...data] = parseCsv(catalogCsv);
export const neetPaperReferences: NeetPaperReference[] = data.map((row) => {
  const record = Object.fromEntries(header.map((field, i) => [field, row[i] || '']));
  return { ...record, year: Number(record.year), printedQuestionSlots: Number(record.printedQuestionSlots) } as unknown as NeetPaperReference;
});
