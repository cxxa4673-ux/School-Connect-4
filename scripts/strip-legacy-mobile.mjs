/**
 * Removes the legacy mobile UI mount points from the React tree.
 *
 * WHAT IT REMOVES
 *  - any JSX element whose name is in REMOVE_ROOTS (the old mobile shells,
 *    mobile headers, mobile dashboards and pill strips), together with the
 *    `{cond && …}` / `{cond ? … : …}` wrapper it was mounted through, so the
 *    file keeps parsing and the surviving branch is untouched.
 *
 * WHAT IT NEVER TOUCHES
 *  - anything outside those subtrees: desktop JSX, hooks, handlers.
 *
 * Usage:  node scripts/strip-legacy-mobile.mjs [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;
const DRY = process.argv.includes('--dry');

const REMOVE_ROOTS = new Set([
  'MobileShell',
  'MobileTopbar',
  'StudentMobileDashboard',
  'TeacherMobileHeader',
  'InstitutionMobileHeader',
  'AdminMobileHeader',
  'RoleMobilePillStrip',
  'MobileLayout',
]);

const PARSER_OPTS = {
  sourceType: 'module',
  errorRecovery: false,
  plugins: ['jsx', 'typescript', 'decorators-legacy', 'classProperties', 'importAttributes'],
};

const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(full);
    } else if (/\.(tsx|jsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
}
walk('src/components');
walk('src/features');

const isRemovable = (node) =>
  node && node.type === 'JSXElement' && node.openingElement?.name?.type === 'JSXIdentifier'
    ? REMOVE_ROOTS.has(node.openingElement.name.name)
    : false;

/** Nearest expression-holding parent we can rewrite whole. */
function containerFor(node, parent) {
  if (parent.type === 'JSXExpressionContainer') return parent;
  return null;
}

function plan(text, ast) {
  const removals = [];
  const replacements = [];
  const REMOVABLE_JSX = /<(MobileShell|MobileTopbar|StudentMobileDashboard|TeacherMobileHeader|InstitutionMobileHeader|AdminMobileHeader|RoleMobilePillStrip)\b/;

  traverse(ast, {
    JSXElement(path) {
      const node = path.node;
      if (!isRemovable(node)) return;
      const parent = path.parent;
      const parentPath = path.parentPath;
      if (!parent || !parentPath) return;

      // 1. `{cond && <MobileShell …/>}`  → drop the whole container.
      if (parent.type === 'LogicalExpression' && parent.right === node) {
        const holder = parentPath.parentPath;
        if (holder?.isJSXExpressionContainer()) {
          removals.push(holder.node);
        } else if (parentPath.parentPath?.isJSXAttribute()) {
          removals.push(parentPath.parentPath.node);
        }
        return;
      }

      // 2. `{cond ? <MobileShell …/> : <DesktopShell …/>}` → keep the survivor.
      if (parent.type === 'ConditionalExpression' && (parent.consequent === node || parent.alternate === node)) {
        const holder = parentPath.parentPath;
        if (!holder?.isJSXExpressionContainer()) return;
        const survivor = parent.consequent === node ? parent.alternate : parent.consequent;
        const survivorIsRemovable = isRemovable(survivor);
        if (survivorIsRemovable || survivor.type === 'NullLiteral' || survivor.type === 'BooleanLiteral') {
          removals.push(holder.node);
        } else {
          replacements.push({ node: holder.node, text: `{${text.slice(survivor.start, survivor.end)}}` });
        }
        return;
      }

      // 3. `return <MobileShell …/>` → `return null;`
      if (parent.type === 'ReturnStatement') {
        replacements.push({ node: parent, text: 'return null;' });
        return;
      }

      // 4. Bare JSX child inside a parent element/fragment → drop the element.
      if (parent.type === 'JSXElement' || parent.type === 'JSXFragment') {
        removals.push(node);
        return;
      }

      // 5. `{<MobileShell …/>}` → drop the container.
      if (parent.type === 'JSXExpressionContainer') {
        removals.push(parent);
      }
    },
  });

  traverse(ast, {
    JSXExpressionContainer(path) {
      const expr = path.node.expression;
      if (expr.type !== 'LogicalExpression' || expr.operator !== '&&') return;
      const left = expr.left;
      const isFlag =
        (left.type === 'Identifier' && left.name === 'isMobileViewport') ||
        (left.type === 'MemberExpression' && left.property?.name === 'isMobileViewport');
      if (!isFlag) return;
      if (!REMOVABLE_JSX.test(text.slice(expr.right.start, expr.right.end))) return;
      removals.push(path.node);
    },
  });

  return { removals, replacements };
}

function apply(text, { removals, replacements }) {
  const edits = [
    ...removals.map((node) => ({ start: node.start, end: node.end, text: '' })),
    ...replacements.map((r) => ({ start: r.node.start, end: r.node.end, text: r.text })),
  ].sort((a, b) => b.start - a.start);

  // Keep the OUTERMOST edit when ranges nest (removing <MobileShell> already
  // removes every legacy mobile header/button inside it).
  const outer = [];
  let lastEnd = -1;
  for (const edit of [...edits].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (edit.start < lastEnd) continue;
    outer.push(edit);
    lastEnd = edit.end;
  }

  let out = text;
  for (const edit of outer.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

console.log(`scanning ${files.length} file(s)`);
let changed = 0;
let failed = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (!REMOVE_ROOTS.size) continue;
  if (![...REMOVE_ROOTS].some((name) => text.includes(`<${name}`))) continue;
  let ast;
  try {
    ast = parse(text, PARSER_OPTS);
  } catch (error) {
    console.error(`PARSE FAIL ${file}: ${error.message}`);
    failed += 1;
    continue;
  }
  const planResult = plan(text, ast);
  if (!planResult.removals.length && !planResult.replacements.length) continue;
  const next = apply(text, planResult);
  try {
    parse(next, PARSER_OPTS);
  } catch (error) {
    console.error(`BROKEN OUTPUT ${file}: ${error.message}`);
    failed += 1;
    continue;
  }
  const removedLines = text.split('\n').length - next.split('\n').length;
  console.log(`${DRY ? 'would strip' : 'stripped'} ${file} (−${removedLines} lines)`);
  changed += 1;
  if (!DRY) fs.writeFileSync(file, next);
}
console.log(`\n${DRY ? 'DRY RUN — ' : ''}${changed} file(s), ${failed} failure(s)`);
