/**
 * Three layout bugs that made working screens look broken.
 *
 * These are CSS facts, not component facts: Vitest has no layout engine, so
 * the regressions can only be pinned by reading the sheet — the same approach
 * `teacherRailCollapseCss.test.ts` uses for the rail.
 *
 *   1. The lesson-plan board forced 5 × 206px into the page and hid Friday
 *      behind a horizontal scrollbar. A week at a glance has to fit.
 *   2. `.br-list` (assessment breakdown) grew without bound, so twenty papers
 *      stretched the row and pushed the two cards below the fold.
 *   3. The desk and the console both claimed `min-height: 100vh` while sitting
 *      BELOW the demo strip: the sidebar stopped one strip short and left a
 *      band of empty page underneath.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../../../..');
const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');

/** Only selectors and declarations — comments must not satisfy an assertion. */
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('desk layout regressions', () => {
  it('keeps the five-day lesson board inside the page', () => {
    const css = withoutComments(read('src/styles/teacherPortal.css'));
    const board = css.match(/\.gb-portal \.board \{([\s\S]*?)\}/)?.[1] || '';
    expect(board).toContain('repeat(5, minmax(0, 1fr))');
    expect(board).not.toContain('minmax(206px');
    expect(board).toContain('overflow: visible');
    // A narrower page slot WRAPS the week instead of hiding Friday behind a
    // sideways scroll, so the rule has to survive as a container query.
    expect(css).toContain('container-type: inline-size');
    expect(css).toMatch(/@container \(max-width: 999px\) \{\s*\.gb-portal \.board \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
  });

  it('bounds the assessment breakdown instead of stretching the row', () => {
    const css = withoutComments(read('src/styles/teacherPortal.css'));
    const list = css.match(/\.gb-portal \.br-list \{([\s\S]*?)\}/)?.[1] || '';
    expect(list).toContain('max-height');
    expect(list).toContain('overflow-y: auto');
  });

  it('sizes both portals against the strip above them, not 100vh', () => {
    const desk = withoutComments(read('src/styles/teacherPortal.css'));
    const console_ = withoutComments(read('src/styles/institutionPortal.css'));

    expect(desk).toContain('.gb-portal .app { min-height: calc(100dvh - var(--portal-offset, 0px)); }');
    expect(desk).toMatch(/\.gb-portal \.sidebar \{[\s\S]*?height: calc\(100dvh - var\(--portal-offset, 0px\)\)/);
    expect(console_).toContain(
      '.inst-portal .app { min-height: calc(100dvh - var(--portal-offset, 0px)); }',
    );
    expect(console_).toMatch(
      /\.inst-portal \.sidebar-inner \{[\s\S]*?height: calc\(100dvh - var\(--portal-offset, 0px\)\)/,
    );
  });

  it('keeps the seller panel rows un-nested and the catalogue bounded', () => {
    const css = withoutComments(read('src/styles/teacherPortalExtras.css'));
    expect(css).toMatch(/\.gb-portal \.seller-list \{[\s\S]*?max-height[\s\S]*?overflow-y: auto/);
    expect(css).toMatch(/\.gb-portal \.seller-catalogue \{[\s\S]*?max-height[\s\S]*?overflow-y: auto/);
    // A row is a hairline, not a box in a box.
    expect(css).toContain('.gb-portal .seller-list > li + li { border-top: 1px solid var(--line-soft); }');
  });
});
