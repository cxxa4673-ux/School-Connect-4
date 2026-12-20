/**
 * Pass 3 of the legacy-mobile removal.
 *
 * Removes import specifiers that pointed at the deleted mobile modules and are
 * no longer referenced anywhere in the file (imports only — no JSX, no logic).
 *
 * Usage: node scripts/cleanup-legacy-mobile-imports.mjs [--dry]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '@babel/parser';
import _traverse from '@babel/traverse';

const traverse = _traverse.default || _traverse;
const DRY = process.argv.includes('--dry');

const LEGACY_MODULE = /(^|\/)(mobile\/(MobileLayout|MobileTopbar|StudentMobileDashboard|TeacherMobileHeader|InstitutionMobileHeader|AdminMobileHeader|RoleMobilePillStrip|AdminExamVerticalChart|useIsMobileViewport)|layout\/MobileBottomNavigation)$/;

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
walk('src/components');
walk('src/features');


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
  if (!text.includes('mobile/') && !text.includes('layout/MobileBottomNavigation')) continue;
  let ast;
  try {
    ast = parse(text, PARSER_OPTS);
  } catch {
    continue;
  }

  const edits = [];
  const used = collectUsedNames(ast);

  traverse(ast, {
    ImportDeclaration(p) {
      if (!LEGACY_MODULE.test(p.node.source.value)) return;
      const specifiers = p.node.specifiers;
      const keep = specifiers.filter((spec) => {
        if (spec.type !== 'ImportSpecifier') return true; // default / namespace: keep
        const local = spec.local.name;
        return used.has(local);
      });
      if (keep.length === specifiers.length) return;
      if (keep.length === 0) {
        edits.push({ start: p.node.start, end: p.node.end, text: '' });
        return;
      }
      // Rebuild the clause from the surviving specifiers, preserving `import {…} from`.
      const names = keep.map((spec) => {
        const imported = spec.imported.name;
        return imported === spec.local.name ? imported : `${imported} as ${spec.local.name}`;
      });
      edits.push({
        start: p.node.start,
        end: p.node.end,
        text: `import { ${names.join(', ')} } from '${p.node.source.value}';`,
      });
    },
  });

  if (!edits.length) continue;
  let out = text;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  // Tidy the whitespace-only lines the removals leave behind.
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
  console.log(`${DRY ? 'would clean' : 'cleaned'} ${file}`);
  changed += 1;
  if (!DRY) fs.writeFileSync(file, out);
}
console.log(`\n${DRY ? 'DRY RUN — ' : ''}${changed} file(s)`);
