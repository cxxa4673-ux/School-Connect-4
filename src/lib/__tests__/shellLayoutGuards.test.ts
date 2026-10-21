/**
 * Two shells, two skins — and a handful of layout rules whose absence is
 * invisible to a DOM test but very visible in a screenshot.
 *
 * These are source-level assertions on purpose: jsdom has no layout engine, so
 * the only way to pin "the account menu is anchored to its button" or "the
 * account cluster does not shrink past the window" is to pin the rule itself.
 * Each assertion below corresponds to a defect that shipped once.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..', '..');
const read = (relative: string) => readFileSync(join(root, relative), 'utf8');

/** The body of the FIRST rule with exactly this selector. */
const rule = (css: string, selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return match ? match[1] : '';
};

/** The body of the LAST rule with this selector — a later override wins. */
const ruleLast = (css: string, selector: string): string => {
  const at = css.lastIndexOf(selector);
  if (at === -1) return '';
  const open = css.indexOf('{', at);
  const close = css.indexOf('}', open);
  return open === -1 || close === -1 ? '' : css.slice(open + 1, close);
};

describe('console topbar', () => {
  const css = read('src/styles/institutionPortal.css');

  it('anchors its menus to the button that opens them', () => {
    // No Bootstrap JS in this shell, so `[data-bs-popper]` never appears and
    // `.dropdown-menu-end` alone leaves the menu at its static position — a
    // 260px account menu then opened past the right edge of the window.
    const menu = rule(css, '.inst-portal .topbar .dropdown-menu');
    expect(rule(css, '.inst-portal .dropdown-menu')).toMatch(/position:\s*absolute/);
    expect(menu).toMatch(/right:\s*0/);
    expect(menu).toMatch(/top:\s*calc\(100% \+ 6px\)/);
    expect(menu).toMatch(/max-width:\s*calc\(100vw - 24px\)/);
    expect(rule(css, '.inst-portal .topbar .dropdown')).toMatch(/position:\s*relative/);
  });

  it('never lets the account cluster be squeezed out of the window', () => {
    expect(ruleLast(css, '.inst-portal .topbar-actions')).toMatch(/flex:\s*none/);
    expect(ruleLast(css, '.inst-portal .user-text')).toMatch(/min-width:\s*0/);
    const truncation = css.slice(css.indexOf('.inst-portal .user-name,'));
    expect(truncation.slice(0, 260)).toMatch(/text-overflow:\s*ellipsis/);
  });

  it('ellipsises a long school name in the rail', () => {
    const rail = css.slice(css.indexOf('.inst-portal .brand-name,'));
    expect(rail.slice(0, 260)).toMatch(/text-overflow:\s*ellipsis/);
  });

  it('keeps an oversized uploaded avatar inside its tile', () => {
    expect(rule(css, '.inst-portal .avatar img')).toMatch(/object-fit:\s*cover/);
    expect(css).toMatch(/\.inst-portal \.avatar \{\s*overflow:\s*hidden;?\s*\}/);
  });
});

describe('faculty desk topbar', () => {
  const css = read('src/styles/teacherPortalExtras.css');

  it('anchors its menus and keeps the account cluster whole', () => {
    expect(rule(css, '.gb-portal .dropdown-menu.gb-open')).toMatch(/right:\s*0/);
    expect(ruleLast(css, '.gb-portal .topbar-end')).toMatch(/flex:\s*none/);
  });

  it('ellipsises the account name in the rail', () => {
    expect(ruleLast(css, '.gb-portal .side-profile-name')).toMatch(/text-overflow:\s*ellipsis/);
  });
});

describe('the two skins stay separate', () => {
  it('only the embedded host speaks the desk’s vocabulary', () => {
    // `gb-portal` is the faculty sheet's root. The console may put it around a
    // DESK BODY (the School tools) and nowhere else — the host is the one file
    // allowed to name it.
    expect(read('src/components/institution/InstitutionEmbeddedScreen.tsx')).toContain('gb-portal');

    const host = read('src/components/institution/InstitutionPortalShell.tsx');
    expect(host).not.toContain('gb-portal');
    expect(host).toContain('inst-portal');
  });

  it('the faculty desk never wears the console class', () => {
    for (const file of [
      'src/components/teacher/TeacherPortalShell.tsx',
      'src/components/teacher/TeacherOverview.tsx',
    ]) {
      expect(read(file), file).not.toMatch(/inst-portal|inst-campus/);
    }
  });
});
