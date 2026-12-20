/**
 * Pass 2 of the legacy-mobile removal (paired with strip-legacy-mobile.mjs).
 *
 * 1. Drops every `{isMobileViewport && ( … )}` JSX block — those subtrees only
 *    ever painted below 768px, which is now owned by `NewMobileShell`.
 * 2. Turns `{isMobileViewport ? <mobile/> : <desktop/>}` into the desktop
 *    branch, byte for byte.
 * 3. Removes the now-unreferenced `useIsMobileViewport` import and its
 *    `const isMobileViewport = useIsMobileViewport();` declarator.
 *
 * Desktop JSX is never rewritten: only branches that cannot execute at >= 768px
 * are removed, and the surviving branch is copied verbatim.
 *
 * Usage: node scripts/strip-mobile-viewport-branches.mjs [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;
const DRY = process.argv.includes('--dry');

const PARSER_OPTS = {
  sourceType: 'module',
  plugins: ['jsx', 'typescript', 'decorators-legacy', 'classProperties', 'importAttributes'],
};

const files = [];
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      walk(full);
    } else if (/\.(tsx|jsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
}
walk('src/components');
walk('src/features');

const isNegatedMobileFlag = (node) =>
  node && node.type === 'UnaryExpression' && node.operator === '!' && isMobileFlag(node.argument);

/** `a && b && c` → [a, b, c] (Babel nests left-associatively). */
function flattenAnd(node) {
  const operands = [];
  let current = node;
  while (current && current.type === 'LogicalExpression' && current.operator === '&&') {
    operands.unshift(current.right);
    current = current.left;
  }
  operands.unshift(current);
  return operands;
}

const isMobileFlag = (node) =>
  node &&
  ((node.type === 'Identifier' && node.name === 'isMobileViewport') ||
    (node.type === 'MemberExpression' && node.property?.name === 'isMobileViewport'));

function balanceParens(text, start, end) {
  // `{cond && ( … )}` — the parenthesised right-hand side is copied verbatim by
  // Babel's own node ranges, so nothing to do here. Kept for readability.
  return text.slice(start, end);
}

let changed = 0;
let failed = 0;

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes('isMobileViewport')) continue;

  let ast;
  try {
    ast = parse(text, PARSER_OPTS);
  } catch (error) {
    console.error(`PARSE FAIL ${file}: ${error.message}`);
    failed += 1;
    continue;
  }

  const removals = [];
  const replacements = [];

  traverse(ast, {
    JSXExpressionContainer(p) {
      const expr = p.node.expression;

      // `{isMobileViewport && … && …}` — the whole chain is mobile-only.
      if (expr.type === 'LogicalExpression' && expr.operator === '&&') {
        const operands = flattenAnd(expr);
        // A bare flag anywhere in the chain makes the whole chain mobile-only.
        if (operands.some((operand) => isMobileFlag(operand))) {
          removals.push(p.node);
          return;
        }
        // `!isMobileViewport` operands are desktop-only gates that are now
        // always true, so they simply drop out of the chain.
        const desktopGates = operands.filter((operand) => isNegatedMobileFlag(operand));
        if (desktopGates.length) {
          const rest = operands
            .filter((operand) => !isNegatedMobileFlag(operand))
            .map((operand) => balanceParens(text, operand.start, operand.end));
          if (!rest.length) {
            removals.push(p.node);
          } else {
            replacements.push({ node: p.node, text: `{${rest.join(' && ')}}` });
          }
          return;
        }
      }

      // `{isMobileViewport ? <mobile/> : <desktop/>}` → desktop branch only.
      if (expr.type === 'ConditionalExpression' && isMobileFlag(expr.test)) {
        const surviving = balanceParens(text, expr.alternate.start, expr.alternate.end);
        if (expr.alternate.type === 'NullLiteral') {
          removals.push(p.node);
        } else {
          replacements.push({ node: p.node, text: `{${surviving}}` });
        }
      }
    },
    // `if (isMobileViewport) return <mobile/>;` → the branch is dead.
    IfStatement(p) {
      if (!isMobileFlag(p.node.test)) return;
      const holder = p.parentPath;
      if (holder?.isBlockStatement() || holder?.isProgram()) {
        removals.push(p.node);
      }
    },
  });

  let out = text;
  const edits = [
    ...removals.map((node) => ({ start: node.start, end: node.end, text: '' })),
    ...replacements.map((r) => ({ start: r.node.start, end: r.node.end, text: r.text })),
  ];
  const outer = [];
  let lastEnd = -1;
  for (const edit of [...edits].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (edit.start < lastEnd) continue;
    outer.push(edit);
    lastEnd = edit.end;
  }
  for (const edit of outer.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }

  if (out === text) continue;

  // Re-parse, then drop an import/declarator that is no longer referenced.
  let next;
  try {
    next = parse(out, PARSER_OPTS);
  } catch (error) {
    console.error(`BROKEN OUTPUT ${file}: ${error.message}`);
    failed += 1;
    continue;
  }
  if (!out.includes('isMobileViewport')) {
    // already gone with the removed branches
  } else {
    let referenced = false;
    traverse(next, {
      Identifier(p) {
        if (p.node.name !== 'isMobileViewport') return;
        const parent = p.parent;
        if (parent.type === 'VariableDeclarator' && parent.id === p.node) return;
        if (parent.type === 'ImportSpecifier') return;
        referenced = true;
        p.stop();
      },
    });
    if (!referenced) {
      const dead = [];
      traverse(next, {
        VariableDeclarator(p) {
          if (p.node.id.type === 'Identifier' && p.node.id.name === 'isMobileViewport') {
            const declaration = p.parentPath;
            if (declaration?.isVariableDeclaration() && declaration.node.declarations.length === 1) {
              dead.push(declaration.node);
            } else {
              dead.push(p.node);
            }
          }
        },
        ImportDeclaration(p) {
          const spec = p.node.specifiers.find(
            (s) => s.type === 'ImportSpecifier' && s.imported?.name === 'useIsMobileViewport'
          );
          if (!spec) return;
          if (p.node.specifiers.length === 1) dead.push(p.node);
          else dead.push(spec);
        },
      });
      for (const node of dead.sort((a, b) => b.start - a.start)) {
        out = out.slice(0, node.start) + out.slice(node.end);
      }
      try {
        parse(out, PARSER_OPTS);
      } catch (error) {
        console.error(`BROKEN OUTPUT(after import prune) ${file}: ${error.message}`);
        failed += 1;
        continue;
      }
    }
  }

  const removedLines = text.split('\n').length - out.split('\n').length;
  console.log(`${DRY ? 'would clean' : 'cleaned'} ${file} (−${removedLines} lines)`);
  changed += 1;
  if (!DRY) fs.writeFileSync(file, out);
}

console.log(`\n${DRY ? 'DRY RUN — ' : ''}${changed} file(s), ${failed} failure(s)`);
