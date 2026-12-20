/**
 * Pass 4: removes bindings that only existed to feed the deleted mobile UI,
 * once nothing references them any more.
 *
 * Only `const x = <benign mobile helper>(…)` declarators are considered — the
 * helpers are pure reads (a viewport query / a role→tone lookup / a context
 * read), so dropping an unreferenced one cannot change behaviour.
 *
 * Usage: node scripts/prune-dead-mobile-bindings.mjs [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;
const DRY = process.argv.includes('--dry');

const BENIGN_CALLS = new Set(['useIsMobileViewport', 'roleToMobileTone', 'useMobileTone', 'useInsideMobileShell']);
const LEGACY_MODULE = /(^|\/)(mobile\/(MobileLayout|useIsMobileViewport))$/;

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
    } else if (/\.(tsx|jsx|ts)$/.test(entry.name)) {
      files.push(full);
    }
  }
}
walk('src');


/** Names referenced anywhere, JSX element names included. */
function collectUsedNames(ast) {
  const used = new Set();
  traverse(ast, {
    Identifier(p) {
      if (p.isReferencedIdentifier()) used.add(p.node.name);
    },
    JSXIdentifier(p) {
      const parent = p.parent;
      if (!parent) return;
      if (parent.type === 'JSXOpeningElement' || parent.type === 'JSXClosingElement') {
        used.add(p.node.name);
      }
    },
  });
  return used;
}

let changed = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  if (!/useIsMobileViewport|roleToMobileTone|useMobileTone|useInsideMobileShell/.test(text)) continue;
  let ast;
  try {
    ast = parse(text, PARSER_OPTS);
  } catch {
    continue;
  }

  const edits = [];
  traverse(ast, {
    VariableDeclarator(p) {
      const { id, init } = p.node;
      if (id.type !== 'Identifier' || !init) return;
      if (init.type !== 'CallExpression') return;
      if (init.callee.type !== 'Identifier' || !BENIGN_CALLS.has(init.callee.name)) return;
      const binding = p.scope.getBinding(id.name);
      if (!binding || binding.referenced) return;
      const declaration = p.parentPath;
      if (!declaration?.isVariableDeclaration()) return;
      if (declaration.node.declarations.length === 1) edits.push({ node: declaration.node, text: '' });
      else edits.push({ node: p.node, text: '' });
    },
  });

  // Prune import specifiers from the legacy module that are no longer used.
  if (edits.length) {
    const used = collectUsedNames(ast);
    traverse(ast, {
      ImportDeclaration(p) {
        if (!LEGACY_MODULE.test(p.node.source.value)) return;
        const keep = p.node.specifiers.filter((spec) => spec.type !== 'ImportSpecifier' || used.has(spec.local.name));
        if (keep.length === p.node.specifiers.length) return;
        if (!keep.length) edits.push({ node: p.node, text: '' });
        else {
          const names = keep.map((spec) =>
            spec.imported.name === spec.local.name ? spec.imported.name : `${spec.imported.name} as ${spec.local.name}`
          );
          edits.push({ node: p.node, text: `import { ${names.join(', ')} } from '${p.node.source.value}';` });
        }
      },
    });
  }

  if (!edits.length) continue;

  // Merge overlapping edits: declarations win over their inner declarator.
  const unique = [];
  let lastEnd = -1;
  for (const edit of [...edits].sort((a, b) => a.node.start - b.node.start || b.node.end - a.node.end)) {
    if (edit.node.start < lastEnd) continue;
    unique.push(edit);
    lastEnd = edit.node.end;
  }
  let out = text;
  for (const edit of unique.sort((a, b) => b.node.start - a.node.start)) {
    out = out.slice(0, edit.node.start) + edit.text + out.slice(edit.node.end);
  }
  out = out
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
  try {
    parse(out, PARSER_OPTS);
  } catch (error) {
    console.error(`BROKEN ${file}: ${error.message}`);
    continue;
  }
  console.log(`${DRY ? 'would prune' : 'pruned'} ${file}`);
  changed += 1;
  if (!DRY) fs.writeFileSync(file, out);
}
console.log(`\n${DRY ? 'DRY RUN — ' : ''}${changed} file(s)`);
