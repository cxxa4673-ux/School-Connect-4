/**
 * downloadLifecycle — a CSV/backup download must actually produce a file.
 *
 * Two failures were live:
 *   • `URL.revokeObjectURL(url)` immediately after `a.click()`. Safari (and
 *     anything reading the blob asynchronously) then writes an EMPTY file, so
 *     the user got "CSV exported." over a 0-byte download.
 *   • the anchor was never added to the document, which Firefox ignores.
 *
 * Split across two behaviours: the shared helper already did this correctly, the
 * two ad-hoc copies did not.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

const DOWNLOADERS = [
  'src/components/bookmarks/BookmarksView.tsx',
  'src/components/teacher/TeacherGradebook.tsx',
  'src/components/institution/InstitutionUi.tsx',
  'src/components/admin/AdminPlanPaymentPanel.tsx',
  'src/components/admin/AdminNeetPaperCatalog.tsx',
];

describe('file downloads', () => {
  for (const file of DOWNLOADERS) {
    it(`${file} revokes the object URL after the click, not during it`, () => {
      const src = read(file);
      expect(src).toMatch(/createObjectURL/);
      // No synchronous revoke: the revoke must be inside a timer.
      // A synchronous revoke would sit right after the click (the timer wrapper
      // is what makes the later revoke safe).
      const clickAt = src.indexOf('click();');
      const revokeAt = src.indexOf('URL.revokeObjectURL');
      expect(clickAt).toBeGreaterThan(-1);
      expect(revokeAt).toBeGreaterThan(clickAt);
      expect(src.slice(clickAt, revokeAt)).not.toMatch(/^\s*URL\.revokeObjectURL/);
      expect(src).toMatch(/setTimeout\(\(\) => URL\.revokeObjectURL/);
    });
  }
});
