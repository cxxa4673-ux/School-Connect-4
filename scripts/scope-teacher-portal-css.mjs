#!/usr/bin/env node
/**
 * Scope the faculty desk's design stylesheet into `.gb-portal`.
 *
 * The teacher portal reuses the template's design layer almost verbatim, but
 * School-Connect is a Tailwind app: the template's Bootstrap 5 reset, `.btn`,
 * `.form-control`, grid utilities and design tokens must never leak into the
 * student / parent / institution screens. This script prefixes every selector
 * with `.gb-portal` and rewrites the few root-level selectors the template uses:
 *
 *   :root / html / body          -> .gb-portal
 *   [data-bs-theme="dark"] ...   -> .gb-portal[data-bs-theme="dark"] ...
 *   html:not(.js) ...            -> dropped (the portal always runs JS)
 *
 * Output: src/styles/teacherPortal.css (committed; regenerate with this file).
 *
 * Usage:
 *   node scripts/scope-teacher-portal-css.mjs <bootstrap.min.css> <style.css>
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const [, , bootstrapPath, templatePath, ...flags] = process.argv;
if (!bootstrapPath || !templatePath) {
  console.error(
    'Usage: node scripts/scope-teacher-portal-css.mjs <bootstrap.min.css> <style.css> [--scope=.stu-portal] [--out=src/styles/studentPortal.css] [--label="student portal"]'
  );
  process.exit(1);
}
const flag = (name, fallback) => {
  const hit = flags.find((f) => f.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const SCOPE = flag('scope', '.gb-portal');
/**
 * The shipped stylesheet carries OUR header, not the template's.
 *
 * The pack's licence wants no attribution in the product (and `portalScope`
 * checks for exactly that), so the generator drops the author/licence banner
 * lines while leaving Bootstrap's own MIT header — that one is a real licence
 * obligation, not a design credit.
 */
const stripTemplateCredits = (css) =>
  css
    .replace(/^[^\n]*uicookies[^\n]*\n?/gim, '')
    .replace(/^[^\n]*(template|design|theme) by[^\n]*\n?/gim, '');


const DARK = '[data-bs-theme="dark"]';
const DARK_UNQUOTED = '[data-bs-theme=dark]';

/** Split a selector list on top-level commas (ignores commas inside (), [], strings). */
function splitSelectors(selector) {
  const out = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (let i = 0; i < selector.length; i += 1) {
    const ch = selector[i];
    if (quote) {
      current += ch;
      if (ch === quote && selector[i - 1] !== '\\') quote = '';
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
      if (current.trim()) out.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/** Rewrite one selector so it can only match inside the portal wrapper. */
function scopeSelector(selector) {
  let sel = selector.trim();
  if (!sel) return '';

  // The template's no-JS fallbacks are meaningless inside a React island.
  if (/^html:not\(\.js\)/.test(sel)) return '';

  // Root tokens become the wrapper's tokens.
  if (/^:root\b/.test(sel)) sel = sel.replace(/^:root/, SCOPE);
  else if (/^html\b/.test(sel)) sel = sel.replace(/^html/, SCOPE);
  else if (/^body\b/.test(sel)) sel = sel.replace(/^body/, SCOPE);

  // Dark theme is an attribute on the wrapper itself, not on <html>.
  if (sel.startsWith(DARK)) sel = SCOPE + DARK + sel.slice(DARK.length);
  else if (sel.startsWith(DARK_UNQUOTED)) sel = SCOPE + DARK + sel.slice(DARK_UNQUOTED.length);

  // ROOT-STATE CLASSES.
  //
  // The template puts some state on <body>: `<body class="sidebar-collapsed">`,
  // which is why its own stylesheet writes `.sidebar-collapsed .sidebar` and
  // relies on ANCESTRY. In the React shell that state lives on the SAME element
  // as `.gb-portal` (`className="gb-portal sidebar-collapsed"`), so prefixing it
  // as a descendant — `.gb-portal .sidebar-collapsed .sidebar` — matches
  // nothing at all: the toggle flipped the class and `aria-expanded`, and the
  // rail never moved. The scoped form has to be compound, the same way
  // `.gb-portal.is-chat-view` already is in teacherPortalExtras.css.
  //
  // Every class in this list is rendered on the wrapper, never inside it.
  const ROOT_STATE_CLASSES = ['sidebar-collapsed'];
  for (const cls of ROOT_STATE_CLASSES) {
    const asDescendant = `${SCOPE} .${cls}`;
    if (sel === asDescendant || sel.startsWith(`${asDescendant} `)) {
      sel = `${SCOPE}.${cls}${sel.slice(asDescendant.length)}`;
    }
  }

  // Anything already scoped, or rooted at the scope, is left alone.
  if (sel === SCOPE || sel.startsWith(`${SCOPE} `) || sel.startsWith(`${SCOPE}.`) || sel.startsWith(`${SCOPE}[`) || sel.startsWith(`${SCOPE}:`)) {
    return sel;
  }

  // Bare root-level selectors that no longer match anything after the rewrite.
  if (sel === 'html' || sel === 'body') return SCOPE;

  return `${SCOPE} ${sel}`;
}

/** Walk every rule, including rules nested in @media/@supports (but not @keyframes). */
function scopeRoot(root) {
  root.walkRules((rule) => {
    const parent = rule.parent;
    if (parent && parent.type === 'atrule' && /keyframes$/i.test(parent.name)) return;
    if (!rule.selector || rule.selector.trim().startsWith('@')) return;

    const selectors = splitSelectors(rule.selector)
      .map(scopeSelector)
      .filter(Boolean);

    if (selectors.length === 0) {
      rule.remove();
      return;
    }
    rule.selector = selectors.join(',\n');
  });
}

const readCss = (file) =>
  readFileSync(file, 'utf8').replace(/\/\*# sourceMappingURL=[^*]*\*\//g, '').trim();

const bootstrap = readCss(bootstrapPath);
const template = readCss(templatePath);

const label = flag('label', 'teacher portal');
const header = `/*!
 * School-Connect ${label} — design layer, scoped.
 *
 * Part of the School-Connect interface. Bootstrap 5.3.8 is bundled below.
 * Every selector is scoped to \`${SCOPE}\` by
 * scripts/scope-teacher-portal-css.mjs — do not edit by hand.
 */\n`;

const scopedBootstrap = postcss([scopeRoot]).process(bootstrap, { from: bootstrapPath }).css;
const scopedTemplate = postcss([scopeRoot]).process(template, { from: templatePath }).css;

const out = `${header}\n/* ===== 1. Bootstrap 5.3.8 (scoped) ===== */\n${scopedBootstrap}\n\n/* ===== 2. School-Connect design layer (scoped) ===== */\n${stripTemplateCredits(scopedTemplate)}\n`;

const outPath = path.resolve(flag('out', 'src/styles/teacherPortal.css'));
mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, out);
console.log(`Wrote ${outPath} (${(out.length / 1024).toFixed(1)} kB)`);
