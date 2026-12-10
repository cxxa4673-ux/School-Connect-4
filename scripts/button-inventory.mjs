/**
 * Frontend button inventory + ratchet.
 *
 * Why this exists
 * ---------------
 * The two usability audits removed the hand-rolled button vocabulary from the
 * pages they measured (dashboard, doubt chat) and from the chrome those pages
 * mount. The rest of the app still contains hand-rolled buttons — 698 of them
 * when this script was written — and migrating them all is a per-page job.
 *
 * What must not happen in the meantime is the number going UP: an audit that
 * cleans 100 buttons while the next feature adds 30 has not fixed anything. So
 * this script keeps a per-file budget (`scripts/button-budget.json`) and fails
 * when any file grows. Shrinking is always allowed; re-record with:
 *
 *   node scripts/button-inventory.mjs --write
 *
 * The raw-button ratchet is complemented by a direct-control guard: production
 * screens may not mount `motion.button` or the legacy `AnimatedButton` wrapper
 * directly. Native and motion hosts are limited to shared primitives. Existing
 * CSS-owned TemplateButton uses have a separate non-growing per-file budget;
 * new product controls should use Button or Chip rather than expanding it.
 *
 * The scan uses the TypeScript compiler's own JSX parser rather than a regex: a
 * regex desyncs on an attribute containing `=>`, a template literal or a regex
 * (a `<button>` in this repo has all three), and a desynced scan silently
 * reports "0" for a file that is full of them.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

export const ROOT = path.resolve(import.meta.dirname, '..');
export const BUDGET_FILE = path.join(ROOT, 'scripts', 'button-budget.json');
export const TEMPLATE_BUDGET_FILE = path.join(ROOT, 'scripts', 'template-button-budget.json');
/**
 * The repo has product primitives and two transitional template surfaces:
 *   • the React primitives (`Button`, `Chip`), plus budgeted `TemplateButton`;
 *   • the Gradebook template's own classes — `.btn`, `.seg-btn`, `.side-link`,
 *     `.stat-btn`, `.link-more`, `.dropdown-item`, … — used by the teacher and
 *     student portals, which render plain <button> on purpose so the scoped
 *     template stylesheet owns the look.
 * A raw <button> is therefore allowed only when it visibly belongs to the
 * template vocabulary. Anything else still fails this guard.
 */
const TEMPLATE_BUTTON_CLASSES = [
  'btn',
  'seg-btn',
  'side-link',
  'side-legal-link',
  'side-profile-edit',
  'stat-btn',
  'link-more',
  'link-btn',
  // The class name itself is the link in classes.html; the sheet styles
  // `.class-title-link` right beside it.
  'class-title-link',
  'reg-chip',
  // The faculty desk's page footer (TeacherPager). The campus console's `.pager-btn`
  // is the same control in the Registrar sheet; this is its Gradebook twin,
  // styled by `.gb-portal .gb-pager-btn` in teacherPortalExtras.css.
  'gb-pager-btn',
  // A template tone chip used as a hit target (chapter library material,
  // filter pills). The tone class carries the whole look.
  'chip',
  'dropdown-item',
  'icon-btn',
  'avatar-btn',
  'theme-toggle',
  'exam-switch-btn',
  'streak-chip',
  'goal-row',
  'class-action',
  // A whole card is the hit target (institute directory, class pickers).
  'class-card',
  // The study flashcard: the card IS the surface, so it owns its own class.
  'flip-card',
  // An uploaded map is the hit target: the whole image opens the zoom view.
  'card-media',
  // The lesson-plan board's own footer controls (plans.html): "Edit" inside a
  // plan card and the dashed "Add plan" that closes each day column. Both are
  // template vocabulary — `.gb-portal .plan-edit` / `.plan-add` in
  // teacherPortal.css own their whole look, the same way `side-profile-edit`
  // does — and the per-file budget already counts them as raw buttons.
  'plan-edit',
  'plan-add',
  'brand',
  'gb-',
  // The campus console's template (Registrar) names its own hit targets the
  // same way the faculty sheet does: a prefix plus a handful of one-off
  // controls whose class IS the whole look (`.pager-btn`, `.th-sort`, a
  // notification row, a timetable cell).
  'inst-',
  'pager-btn',
  'th-sort',
  'user-btn',
  'notif',
  'tt-cell-edit',
  'tt-day-btn',
  'sidebar-close',
  // The Registrar pack's own hit targets: a class tile filters the roster, and
  // an empty timetable cell IS the "add a lesson" button.
  'grade-tile',
  'tt-free',
  'tt-lesson',
  'seg-opt',
];

const SHARED_BUTTON_HOSTS = new Set([
  'src/components/ui/Button.tsx',
  'src/components/ui/TemplateButton.tsx',
  'src/components/ui/Chip.tsx',
  'src/components/ui/animations.tsx',
  // The mobile design kit (src/components/mobile) is a closed primitive
  // family: its compact headers, pill strips and the student mobile
  // dashboard are the mobile design system's own control hosts and
  // hand-roll their compact targets on purpose — exactly like the motion
  // wrappers above. Screens must not hand-roll buttons; these hosts may.
  'src/components/mobile/RoleMobilePillStrip.tsx',
  'src/components/mobile/TeacherMobileHeader.tsx',
  'src/components/mobile/InstitutionMobileHeader.tsx',
  'src/components/mobile/AdminMobileHeader.tsx',
  'src/components/mobile/AdminExamVerticalChart.tsx',
  'src/components/mobile/StudentMobileDashboard.tsx',
  'src/components/mobile/MobileLayout.tsx',
]);

/** Every non-test .tsx file under src/. */
export function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(full, out);
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

/** Every raw lowercase <button> in one file: line number + opening-tag source. */
export function rawButtons(absPath) {
  const source = readFileSync(absPath, 'utf8');
  const file = ts.createSourceFile(absPath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = node.openingElement ?? node;
      const name = opening.tagName;
      if (ts.isIdentifier(name) && name.text === 'button') {
        out.push({
          line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
          text: source.slice(opening.getStart(file), opening.getEnd()),
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return out;
}

/** Count raw lowercase <button> JSX elements in one file (comments excluded). */
export function countRawButtons(absPath) {
  return rawButtons(absPath).map((b) => b.line);
}

/**
 * Production controls that bypass the shared primitives. Only the shared
 * hosts may implement direct native/motion controls.
 */
export function directButtonControls(absPath) {
  const relative = path.relative(ROOT, absPath).split(path.sep).join('/');
  if (SHARED_BUTTON_HOSTS.has(relative)) return [];

  const source = readFileSync(absPath, 'utf8');
  const file = ts.createSourceFile(absPath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = node.openingElement ?? node;
      const name = opening.tagName;
      const isNative = ts.isIdentifier(name) && name.text === 'button';
      const isAnimated = ts.isIdentifier(name) && name.text === 'AnimatedButton';
      const isMotionButton =
        ts.isPropertyAccessExpression(name) &&
        ts.isIdentifier(name.expression) &&
        name.expression.text === 'motion' &&
        name.name.text === 'button';
      // A template-vocabulary button has the design system in its class list.
      const classAttr = opening.attributes?.properties?.find(
        (attr) =>
          ts.isJsxAttribute(attr) &&
          ts.isIdentifier(attr.name) &&
          attr.name.text === 'className',
      );
      const classText = classAttr && classAttr.initializer ? classAttr.initializer.getText(file) : '';
      const usesTemplateVocabulary = TEMPLATE_BUTTON_CLASSES.some((cls) => classText.includes(cls));
      if ((isNative && !usesTemplateVocabulary) || isAnimated || isMotionButton) {
        out.push({
          line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
          control: isNative ? 'button' : isAnimated ? 'AnimatedButton' : 'motion.button',
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return out;
}

export function directControlInventory() {
  return walk(path.join(ROOT, 'src')).flatMap((absPath) =>
    directButtonControls(absPath).map((control) => ({
      file: path.relative(ROOT, absPath).split(path.sep).join('/'),
      ...control,
    })),
  );
}

function hasTextDescendant(node, sf) {
  if (ts.isJsxText(node)) return node.getText(sf).trim().length > 0;
  if (ts.isJsxExpression(node) && node.expression) {
    const txt = node.expression.getText(sf).trim();
    if (!/^<[A-Z]/.test(txt)) return true;
  }
  let found = false;
  ts.forEachChild(node, (child) => {
    if (hasTextDescendant(child, sf)) found = true;
  });
  return found;
}

export function unlabelledIconButtons() {
  const out = [];
  for (const absPath of walk(path.join(ROOT, 'src'))) {
    const relative = path.relative(ROOT, absPath).split(path.sep).join('/');
    if (SHARED_BUTTON_HOSTS.has(relative)) continue;
    const source = readFileSync(absPath, 'utf8');
    const sf = ts.createSourceFile(absPath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node) => {
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        const opening = node.openingElement ?? node;
        const tag = opening.tagName.getText(sf);
        if (tag === 'Button' || tag === 'Chip') {
          const attrs = opening.attributes.properties;
          const hasAria = attrs.some(
            (a) =>
              (ts.isJsxAttribute(a) && ['aria-label', 'aria-labelledby', 'structural'].includes(a.name.getText(sf))) ||
              ts.isJsxSpreadAttribute(a)
          );
          const hasText = ts.isJsxElement(node) && node.children.some((c) => hasTextDescendant(c, sf));
          if (!hasAria && !hasText) {
            out.push({
              file: relative,
              line: sf.getLineAndCharacterOfPosition(opening.getStart(sf)).line + 1,
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return out;
}

/** { 'src/components/x.tsx': count } for the whole tree. */
export function inventory() {
  const out = {};
  for (const abs of walk(path.join(ROOT, 'src'))) {
    const relative = path.relative(ROOT, abs).split(path.sep).join('/');
    if (SHARED_BUTTON_HOSTS.has(relative)) continue;
    const count = countRawButtons(abs).length;
    if (count > 0) out[path.relative(ROOT, abs).split(path.sep).join('/')] = count;
  }
  return out;
}

/** Track CSS-owned transitional controls separately, so their number cannot grow. */
export function templateInventory() {
  const out = {};
  for (const abs of walk(path.join(ROOT, 'src'))) {
    const relative = path.relative(ROOT, abs).split(path.sep).join('/');
    if (SHARED_BUTTON_HOSTS.has(relative)) continue;
    const source = readFileSync(abs, 'utf8');
    const sf = ts.createSourceFile(abs, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    let count = 0;
    const visit = (node) => {
      if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) &&
          (node.openingElement ?? node).tagName.getText(sf) === 'TemplateButton') count++;
      ts.forEachChild(node, visit);
    };
    visit(sf);
    if (count) out[relative] = count;
  }
  return out;
}

export function readTemplateBudget() {
  return existsSync(TEMPLATE_BUDGET_FILE) ? JSON.parse(readFileSync(TEMPLATE_BUDGET_FILE, 'utf8')) : {};
}

export function readBudget() {
  return existsSync(BUDGET_FILE) ? JSON.parse(readFileSync(BUDGET_FILE, 'utf8')) : {};
}

/** Files whose raw-button count grew (or that are newly hand-rolled). */
export function regressions(current = inventory(), budget = readBudget()) {
  return Object.entries(current)
    .filter(([file, count]) => count > (budget[file] ?? 0))
    .map(([file, count]) => ({ file, was: budget[file] ?? 0, now: count }));
}

if (process.argv[1] && process.argv[1].endsWith('button-inventory.mjs')) {
  const current = inventory();
  const total = Object.values(current).reduce((a, b) => a + b, 0);
  const args = process.argv.slice(2);
  if (args.includes('--write')) {
    writeFileSync(BUDGET_FILE, JSON.stringify(current, null, 2) + '\n');
    writeFileSync(TEMPLATE_BUDGET_FILE, JSON.stringify(templateInventory(), null, 2) + '\n');
    console.log(`budget written: ${Object.keys(current).length} files, ${total} raw <button> tags`);
    process.exit(0);
  }
  if (args.includes('--check')) {
    const grew = regressions(current);
    const direct = directControlInventory();
    const templateGrew = regressions(templateInventory(), readTemplateBudget());
    const unlabelled = unlabelledIconButtons();
    if (grew.length || templateGrew.length || direct.length || unlabelled.length) {
      if (grew.length) {
        console.error('Raw <button> count grew — use the shared Button/Chip vocabulary instead:');
        for (const r of grew) console.error(`  ${r.file}: ${r.was} -> ${r.now}`);
      }
      if (templateGrew.length) {
        console.error('Transitional template button count grew — use Button/Chip instead:');
        for (const r of templateGrew) console.error(`  ${r.file}: ${r.was} -> ${r.now}`);
      }
      if (direct.length) {
        console.error('Direct button controls found outside shared primitives:');
        for (const control of direct) console.error(`  ${control.file}:${control.line}  <${control.control}>`);
      }
      if (unlabelled.length) {
        console.error('Icon-only Button/Chip controls missing aria-label:');
        for (const u of unlabelled) console.error(`  ${u.file}:${u.line}`);
      }
      process.exit(1);
    }
    const budget = readBudget();
    const improved = Object.entries(budget)
      .filter(([file, was]) => (current[file] ?? 0) < was)
      .map(([file, was]) => `${file}: ${was} -> ${current[file] ?? 0}`);
    console.log(`raw <button> inventory: ${Object.keys(current).length} files, ${total} tags — no file grew`);
    console.log('direct non-primitive control inventory: 0 controls');
    console.log('unlabelled icon-only Button/Chip inventory: 0 controls');
    console.log(`transitional TemplateButton inventory: ${Object.values(templateInventory()).reduce((a, b) => a + b, 0)} sites — no file grew`);
    if (improved.length) {
      console.log(`under budget in ${improved.length} file(s) (run --write to lock the progress in):`);
      for (const line of improved.slice(0, 8)) console.log(`  ${line}`);
    }
    process.exit(0);
  }
  const rows = Object.entries(current).sort((a, b) => b[1] - a[1]);
  console.log(`raw <button> by file (top 25 of ${rows.length}; total ${total})`);
  for (const [file, count] of rows.slice(0, 25)) console.log(`  ${String(count).padStart(4)}  ${file}`);
}
