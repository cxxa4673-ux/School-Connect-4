/**
 * One CSV cell. Quoting alone does not stop a spreadsheet from evaluating a
 * cell, so text that could start a formula gets a leading apostrophe.
 */
export function csvCell(value: unknown): string {
  let text = String(value ?? '');
  // eslint-disable-next-line no-control-regex
  if (typeof value !== 'number' && /^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

/** Save a CSV from data already in memory. The BOM keeps Indian names readable in Excel. */
export function saveCsv(filename: string, csv: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking during the click gives Safari an empty file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
