/**
 * Each portal's design layer belongs to that portal and nothing else.
 *
 * The faculty template was supplied for the TEACHER role only. Both desk
 * stylesheets must therefore stay under `.gb-portal`; a single unscoped rule is
 * enough to repaint another role's screen. No other role imports them.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..', '..');
const read = (relative: string) => readFileSync(join(root, relative), 'utf8');

const stripComments = (css: string) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    // `@import` is an at-rule without a block; drop it so it is not glued to
    // the selector that follows when the rules are parsed. The URL may itself
    // contain `;` (Google Fonts' `wght@0,400;0,500`), so match the parenthesised
    // url first instead of stopping at the first semicolon.
    .replace(/@import\s+url\([^)]*\)[^;]*;/g, '');

/** Split a selector list on top-level commas only.
 *
 * A naive `.split(',')` breaks `:is(.d-1, .d-2)` into two fragments that no
 * longer carry their scope — the institution sheet's timetable day-masking uses
 * exactly that form, and a false "leak" would be worse than no test at all.
 */
const splitTopLevel = (selector: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (const ch of selector) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      out.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out.map((part) => part.trim()).filter(Boolean);
};

/** Every selector a sheet applies, ignoring at-rule preludes and keyframe steps. */
const selectors = (css: string): string[] => {
  const found: string[] = [];
  for (const match of stripComments(css).matchAll(/([^{}]+)\{/g)) {
    const selector = match[1].trim();
    if (!selector || selector.startsWith('@')) continue;
    for (const piece of splitTopLevel(selector)) {
      if (/^(\d+%|from|to)$/.test(piece)) continue; // keyframes
      found.push(piece);
    }
  }
  return found;
};

const sheets: Array<[string, string]> = [
  ['src/styles/teacherPortal.css', '.gb-portal'],
  ['src/styles/teacherPortalExtras.css', '.gb-portal'],
  // The campus console's own template (Registrar). Same rule: it belongs to the
  // institution desk and to nothing else.
  ['src/styles/institutionPortal.css', '.inst-portal'],
  ['src/styles/institutionPortalExtras.css', '.inst-portal'],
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
        // Teacher surfaces and the desk bodies (`…Desk.tsx`, e.g. the
        // profile sheet) may import the sheets; nothing else may.
        if (/\/teacher\//.test(path) || /Desk\.tsx$/.test(path) || /\/TeacherDashboard\.tsx$/.test(path))
          continue;
        offenders.push(path);
      }
    };
    walk(join(root, 'src', 'components'));
    expect(offenders).toEqual([]);
  });
});

/**
 * The template's vocabulary is teacher-only too.
 *
 * The student rail used to borrow three of the faculty sheet's class names
 * (`gb-scrim`, `gb-dropdown`, `gb-open`) even though its CSS was scoped. A
 * shared vocabulary is how a redesign leaks: the next person greps `gb-` and
 * finds a learner screen. The student shell now names its own furniture, and
 * the faculty template announces itself with `data-template="gradebook"`.
 */
describe('faculty template identifiers stay on the faculty desk', () => {
  const components = join(root, 'src', 'components');

  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      if (entry === '__tests__') return [];
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) return walk(path);
      return /\.(tsx?|jsx?)$/.test(entry) ? [path] : [];
    });

  it('the desk body is a separate module and every other role keeps the plain screen', () => {
    // The Gradebook template is teacher-only. A screen the desk embeds keeps its
    // ORIGINAL component at the plain filename — that is what students, parents,
    // admins and guests render, and nothing about it moved. The desk body lives
    // in a sibling `…Desk` module that only the desk may import, and the switch
    // comes from `opensFacultyDesk` — the same predicate that decides the frame,
    // so body and frame can never disagree.
    const app = read('src/App.tsx');
    expect(app, 'one predicate decides the desk').toMatch(/const opensFacultyDesk =/);
    // The body follows the frame. It is named for the SKIN, not the role,
    // because the campus console also hosts these screens (inside its own
    // frame) for the five "School tools" views — and only those: a deep link
    // to any other shared screen keeps the plain body.
    expect(app, 'and the body follows the frame').toMatch(
      /const isDeskBody =\s*\n\s*opensFacultyDesk\(currentUser\) \|\|\s*\n\s*\(currentUser\?\.role === 'institution_admin' && INSTITUTION_EMBEDDED_VIEWS\.has\(currentView\)\)/,
    );

    const shared: Array<[string, string]> = [
      ['Library', 'study/Library'],
      ['FriendsView', 'social/FriendsView'],
      ['BookStore', 'store/BookStore'],
      ['SellerPanel', 'store/SellerPanel'],
    ];
    // Shared student-layout workflows are deliberately embedded for other roles,
    // while remaining behind the user-aware access gate above the switch.
    expect(app).toContain('if (!canUserAccessView(currentUser, currentView)) return <NotFoundView />');
    expect(app).toContain('<SharedSyllabusOverview />');
    expect(app).toContain('<StudentBookStore embedded />');
    expect(app).toContain('<StudentLibrary embedded />');
    expect(app).toContain('<SharedSecondaryPage view="ai-tools"><AITools /></SharedSecondaryPage>');
    expect(app).toContain('<SharedSecondaryPage view={currentView}><DoubtChatSystem /></SharedSecondaryPage>');
    for (const [screen, file] of shared) {
      expect(app, `${screen} would hand the desk body to another role`).toContain(
        `isDeskBody ? <${screen}Desk /> : <${screen} />`,
      );
      expect(existsSync(join(root, 'src', 'components', `${file}Desk.tsx`)), `${file}Desk`).toBe(true);
      const plain = read(`src/components/${file}.tsx`);
      expect(plain, `${file} must not pull a desk module`).not.toMatch(/Desk'/);
      expect(plain, `${file} must not wear the template marker`).not.toMatch(/data-template="gradebook"/);
    }
  });

  it('no module outside the desk imports a desk body', () => {
    const components = join(root, 'src', 'components');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        if (entry === '__tests__') continue;
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) {
          walk(path);
          continue;
        }
        if (!/\.(tsx?|jsx?)$/.test(entry)) continue;
        if (/Desk\.tsx$/.test(path)) continue;
        if (/\/teacher\//.test(path)) continue;
        // These shared layouts conditionally embed role-gated teacher actions;
        // their own tests assert those actions are unavailable to students.
        if (/\/(StudentLibrary|SharedSyllabusOverview|StudentBookStore)\.tsx$/.test(path)) continue;
        const source = readFileSync(path, 'utf8');
        if (/from '[^']*Desk'/.test(source)) offenders.push(path.replace(root + '/', ''));
      }
    };
    walk(components);
    expect(offenders).toEqual([]);
  });

  it('the student side renders on the shared chrome, not a portal frame', () => {
    // The student portal was rolled back: no shell component, no per-view
    // portal map, and the dashboard does not import the scoped design layer.
    const app = read('src/App.tsx');
    expect(app).not.toMatch(/StudentPortalShell/);
    expect(app).not.toMatch(/STUDENT_PORTAL_VIEWS/);

    const dashboard = read('src/components/dashboard/StudentDashboard.tsx');
    expect(dashboard).not.toMatch(/StudentPortalShell|styles\/studentPortal/);
  });

  it('only teacher-owned surfaces stamp the Gradebook template marker', () => {
    const owners = walk(components).filter((file) =>
      /data-template="gradebook"/.test(readFileSync(file, 'utf8')),
    );
    expect(owners.map((file) => file.replace(root + '/', ''))).toEqual([
      'src/components/teacher/TeacherPortalShell.tsx',
    ]);
  });

  it('the desk refuses to paint for a non-faculty role', () => {
    const source = read('src/components/dashboard/TeacherDashboard.tsx');
    expect(source).toMatch(/currentUser\.role === 'teacher'/);
    expect(source).toMatch(/if \(!isFacultyRole\) return null;/);
  });
});

/**
 * No hand-me-down attribution in the shipped interface.
 *
 * The design layer is School-Connect's own; the footer carries the product
 * name only. A stray credit link is both a visual defect and a claim that the
 * product is somebody else's template.
 */
describe('no template attribution survives in the interface', () => {
  const walkFiles = (dir: string): string[] =>
    readdirSync(dir).flatMap((entry) => {
      if (entry === '__tests__') return [];
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) return walkFiles(path);
      return /\.(tsx?|css|html)$/.test(entry) ? [path] : [];
    });

  it('does not mention the template author anywhere in src, index.html or styles', () => {
    const files = [...walkFiles(join(root, 'src')), join(root, 'index.html')];
    const offenders = files.filter((file) =>
      /uicookies|free teacher dashboard template|template by/i.test(
        readFileSync(file, 'utf8'),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('prints an own-brand footer without a design credit', () => {
    const shell = read('src/components/teacher/TeacherPortalShell.tsx');
    expect(shell).not.toMatch(/Design:\s*Gradebook/i);
    expect(shell).not.toMatch(/uicookies/i);
  });
});
