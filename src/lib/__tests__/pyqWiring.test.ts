import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * PYQ wiring contract — "sara kuch functional, koi dead button nahi".
 *
 * Every control in the PYQ flow — the shared <Button>/<Chip> vocabulary and
 * the few marked raw <button>s — must carry an onClick handler (the single
 * exception is the numerical-answer submit, which is a type="submit" inside a
 * <form onSubmit>), and every persistence path must go through a real
 * store: PreparationContext rows (Supabase preparation_records), AppContext
 * bookmarks/attempts, or the authorized /api/pyq/check scoring route.
 */
const read = (p: string) =>
  readFileSync(join(process.cwd(), 'src/components/pyq', p), 'utf8');

const buttonsWithoutOnClick = (src: string): number[] => {
  const lines: number[] = [];
  const re = /<(?:button|Button|Chip|ChipChoice)\b[^>]*>/g;
  for (const m of src.matchAll(re)) {
    const wired = m[0].includes('onClick') || m[0].includes('type="submit"');
    if (!wired) lines.push(src.slice(0, m.index).split('\n').length);
  }
  return lines;
};

describe('PYQ buttons are all wired', () => {
  const files = [
    'PYQExplorer.tsx',
    'SubjectPage.tsx',
    'ChapterPage.tsx',
    'QuestionCard.tsx',
  ] as const;

  for (const f of files) {
    it(`${f}: every button has a handler (onClick or form onSubmit)`, () => {
      const src = read(f);
      const orphan = buttonsWithoutOnClick(src);
      if (f === 'QuestionCard.tsx') {
        // the numerical "Check answer" submit is form-driven (type="submit")
        expect(src).toContain('onSubmit=');
      }
      expect(orphan).toEqual([]);
    });
  }

  it('chapter page persists through real stores: session, reset, notes, practice', () => {
    const src = read('ChapterPage.tsx');
    expect(src).toContain("put('reset'");
    expect(src).toContain("put('session'");
    expect(src).toContain("put('note'");
    expect(src).toContain('startPractice');
    expect(src).toContain('runTest');
    expect(src).toContain('runPractice');
    expect(src).toContain('confirmSession');
  });

  it('home persists resets and launches real tests via the builder', () => {
    const src = read('PYQExplorer.tsx');
    expect(src).toContain("put('reset'");
    expect(src).toContain('startPractice');
    expect(src).toContain('CustomTestBuilder');
    expect(src).toContain('runPaper');
  });

  it('question card checks answers server-side and bookmarks for real', () => {
    const src = read('QuestionCard.tsx');
    expect(src).toMatch(/authorizedFetch\(\s*'\/api\/pyq\/check'/);
    expect(src).toContain('toggleBookmark');
    expect(src).toContain('recordAnswer');
  });

  it('subject page wires navigation, search, pills and sort', () => {
    const src = read('SubjectPage.tsx');
    expect(src).toContain('onOpenChapter');
    expect(src).toContain('setPill');
    expect(src).toContain('setSort');
    expect(src).toContain('setSearch');
  });

  it('database schema accepts every prep kind the flow writes', () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        'supabase/migrations/20260923090000_preparation_kinds_session_reset_note.sql',
      ),
      'utf8',
    );
    for (const kind of ['session', 'reset', 'note']) {
      expect(sql).toContain(`'${kind}'`);
    }
  });
});
