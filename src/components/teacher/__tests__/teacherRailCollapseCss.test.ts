/**
 * @vitest-environment node
 *
 * Teacher rail: the collapse state must actually reach the stylesheet.
 *
 * The bug this pins down — reported as "the sidebar won't open or close":
 * `TeacherPortalShell` renders ONE element that carries both the scope and the
 * state class:
 *
 *     <div className="gb-portal sidebar-collapsed">   ← collapsed rail
 *
 * but the template's collapse rules were written for `<body class="sidebar-collapsed">`
 * and the scoping script prefixed them as a DESCENDANT:
 *
 *     .gb-portal .sidebar-collapsed .sidebar { width: 84px }
 *
 * A descendant selector needs `.sidebar-collapsed` to be INSIDE `.gb-portal`.
 * It never is, so nothing matched: clicking the toggle flipped the class,
 * `aria-expanded`, and localStorage — and the rail stayed exactly 264px wide.
 * No JS test could see it, because the class list was always correct.
 *
 * So these assertions are about the SELECTOR SHAPE and about the JSX/CSS pair,
 * not about pixels: jsdom has no layout engine, and the thing that broke was
 * the link between the two.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../../..');
const CSS_FILES = ['src/styles/teacherPortal.css', 'src/styles/teacherPortalExtras.css'];
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

/** Selectors only — a comment that *describes* the bad shape must not count. */
const selectorsOnly = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('teacher rail collapse — DOM class and CSS selector must agree', () => {
  it('the wrapper really carries both classes on one element', () => {
    const shell = read('src/components/teacher/TeacherPortalShell.tsx');
    // The exact string the shell renders, so moving the state to a child
    // element forces whoever does it to revisit the selectors below.
    expect(shell).toContain("`gb-portal${collapsed ? ' sidebar-collapsed' : ''}");
    // `.app` and `.sidebar` stay INSIDE that wrapper.
    expect(shell).toContain('<div className="app">');
  });

  it('every `sidebar-collapsed` rule is a compound selector, not a descendant', () => {
    for (const file of CSS_FILES) {
      const css = selectorsOnly(read(file));
      const offenders = css
        .split(/[{}]/)
        .filter((chunk) => /\.gb-portal\s+\.sidebar-collapsed/.test(chunk));
      expect(offenders, `${file} scopes the root-state class as a descendant`).toEqual([]);
    }
  });

  it('pins the width rule that makes the rail fold', () => {
    const css = selectorsOnly(read('src/styles/teacherPortal.css'));
    // The control: if this rule is dropped or renamed, collapsing goes silent.
    expect(css).toMatch(/\.gb-portal\.sidebar-collapsed \.sidebar\s*\{[^}]*width:\s*var\(--side-w-mini\)/);
    // …and it has to live in the desktop media query, because below 992px the
    // rail is a drawer (transform), not a width-collapsed column.
    const wideBlock = css.slice(css.indexOf('@media (min-width: 992px)'));
    expect(wideBlock).toContain('.gb-portal.sidebar-collapsed .sidebar');
  });

  it('the sibling root-state pattern (.is-chat-view) stays compound too', () => {
    // Same element, same reason — this one was already written correctly and
    // is the precedent the fix follows.
    expect(selectorsOnly(read('src/styles/teacherPortalExtras.css'))).toContain(
      '.gb-portal.is-chat-view .app-main',
    );
  });

  it('the scoping script rewrites this shape, so a regenerate cannot undo the fix', () => {
    const script = read('scripts/scope-teacher-portal-css.mjs');
    expect(script.includes('ROOT_STATE_CLASSES'), 'no ROOT_STATE_CLASSES in the scoper').toBe(true);
    expect(
      script.includes("'sidebar-collapsed'"),
      'the scoper must list sidebar-collapsed as a root-state class',
    ).toBe(true);
    // The rewrite must produce the compound form, not just strip the prefix.
    expect(
      script.includes('${SCOPE}.${cls}'),
      'the scoper must emit .gb-portal.sidebar-collapsed',
    ).toBe(true);
  });
});
