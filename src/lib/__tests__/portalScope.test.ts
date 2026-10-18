/**
 * Each portal's design layer belongs to that portal and nothing else.
 *
 * The faculty template was supplied for the TEACHER role only. Both teacher
 * stylesheets must therefore stay under `.gb-portal`; the student's sheets stay
 * under `.stu-portal`. A single unscoped rule is enough to repaint another
 * role's screen, and the two sheets are loaded in the same document — the
 * shared messenger imports the student sheet, so the desk has the student CSS
 * in memory too.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..', '..');
const read = (relative: string) => readFileSync(join(root, relative), 'utf8');

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Every selector a sheet applies, ignoring at-rule preludes and keyframe steps. */
const selectors = (css: string): string[] => {
  const found: string[] = [];
  for (const match of stripComments(css).matchAll(/([^{}]+)\{/g)) {
    const selector = match[1].trim();
    if (!selector || selector.startsWith('@')) continue;
    for (const part of selector.split(',')) {
      const piece = part.trim();
      if (!piece) continue;
      if (/^(\d+%|from|to)$/.test(piece)) continue; // keyframes
      found.push(piece);
    }
  }
  return found;
};

const sheets: Array<[string, string]> = [
  ['src/styles/teacherPortal.css', '.gb-portal'],
  ['src/styles/teacherPortalExtras.css', '.gb-portal'],
  ['src/styles/studentPortal.css', '.stu-portal'],
  ['src/styles/studentPortalExtras.css', '.stu-portal'],
];

describe('portal design layers stay in their own role', () => {
  it.each(sheets)('%s is fully scoped to %s', (file, scope) => {
    const unscoped = selectors(read(file)).filter((selector) => !selector.includes(scope));
    expect(unscoped, `${file} leaks outside ${scope}: ${unscoped.slice(0, 5).join(', ')}`).toEqual(
      [],
    );
  });

  it('imports the teacher sheets only from teacher surfaces', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) {
          if (entry === '__tests__') continue;
          walk(path);
          continue;
        }
        if (!/\.(tsx?|jsx?)$/.test(entry)) continue;
        const source = readFileSync(path, 'utf8');
        if (!/teacherPortal(Extras)?\.css/.test(source)) continue;
        if (/\/teacher\//.test(path) || /\/TeacherDashboard\.tsx$/.test(path)) continue;
        offenders.push(path);
      }
    };
    walk(join(root, 'src', 'components'));
    expect(offenders).toEqual([]);
  });
});
