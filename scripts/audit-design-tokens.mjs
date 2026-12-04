#!/usr/bin/env node
/**
 * Design-system audit for one rendered view (default ?view=dashboard; pass
 * `--view=doubt-chat` for the messenger, `--view=all` for every view we have a
 * scope for).
 *
 * Reproduces the three "consistency" metrics from the usability audit of
 * 2026-09-28 (issues 1–3) from the source tree, so the numbers can be tracked
 * instead of being re-guessed by hand:
 *
 *   1. distinct text colours rendered on the page   (aim ≤ 12)
 *   2. distinct border radii rendered on the page   (aim ≤ 6)
 *   3. distinct button styles rendered on the page  (aim ≤ 5)
 *
 * How the numbers are produced
 * ----------------------------
 * Values are resolved through the BUILT stylesheet (`dist/assets/*.css`), not by
 * reading class names, because the token layer in `src/index.css` overrides the
 * palette/radius utilities: `.text-slate-400` must count as the colour it
 * actually renders. For every class that appears in the page's source files, the
 * script takes the LAST matching declaration in the built CSS (equal
 * specificity → last wins, which is exactly the cascade order Tailwind emits).
 *
 * A "button style" is the tuple of resolved background / text colour / border
 * colour / radius / font-size / padding on a `<button>`-producing element
 * (including the shared `Button` and `Chip` primitives, whose variant and size
 * props are expanded through their own class maps).
 *
 * Run with `npm run check:design` (add `--strict` to fail on regressions).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const STRICT = process.argv.includes('--strict');
const DEBUG = process.argv.includes('--debug');
const buttonSamples = [];

const argValue = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const VIEW = argValue('view', 'dashboard');

/** Shared chrome every signed-in view renders. */
const SHELL_FILES = [
  'src/components/layout/Navbar.tsx',
  'src/components/layout/Sidebar.tsx',
  'src/components/layout/SyncErrorBanner.tsx',
  'src/components/layout/SessionNoticeBanner.tsx',
  'src/components/layout/BlockedViewNotice.tsx',
  'src/components/layout/OfflineIndicator.tsx',
  // Render on every audited page, including the two measured here:
  //  · profile modal — opened by the navbar avatar and the sidebar profile card
  //  · mobile tab bar — the whole navigation on a phone
  'src/components/modals/ProfileModal.tsx',
  'src/components/layout/MobileBottomNavigation.tsx',
];

/** The files that actually render for each audited view. */
const SCOPES = {
  dashboard: [
    ...SHELL_FILES,
    'src/components/dashboard/StudentDashboard.tsx',
    'src/components/dashboard/LibraryQuickCard.tsx',
    'src/components/dashboard/DailyChallenges.tsx',
    'src/components/dashboard/PerformanceTrendsAnalytics.tsx',
    'src/components/dashboard/RevisionSchedule.tsx',
    'src/components/institution/AffiliationPanel.tsx',
    'src/components/settings/NotificationSettings.tsx',
    'src/components/study/StudyTimer.tsx',
    'src/components/ui/ExportButton.tsx',
    'src/components/ui/HeatmapCalendar.tsx',
    // `?view=dashboard` is role-dependent: a parent session renders this
    // instead of StudentDashboard, so the page is only measured honestly when
    // both role dashboards are in scope (they share the palette, so the union
    // is still the same 9 / 5 / 5).
    'src/components/dashboard/ParentDashboard.tsx',
    'src/components/dashboard/TeacherDashboard.tsx',
    // The campus console is no longer a Tailwind surface: it renders the
    // school's own Registrar pack under `.inst-portal`, which is measured as a
    // separate design layer (`check:buttons` + `portalScope.test.ts`), exactly
    // like the faculty desk.
  ],
  // The dashboard's floating assistant overlay (navbar AI button / mobile orb).
  // Measured as its OWN scope on purpose: the panel is a light+dark surface with
  // its own accent palette, so mixing it into the dashboard numbers would hide
  // both. Its buttons are already on the shared vocabulary; folding its palette
  // is the next instalment (see the fix log's follow-ups).
  'ai-assistant': [...SHELL_FILES, 'src/components/ai/ConnectAIAssistant.tsx'],
  // The sign-in surface: the full-screen page, the shared form it renders (also
  // the modal every signed-in page can open), the OTP forms and the doctor panel.
  auth: [
    'src/components/auth/LoginPage.tsx',
    'src/components/auth/AuthCard.tsx',
    'src/components/auth/AuthForm.tsx',
    'src/components/AuthForm.tsx',
    'src/components/auth/PhoneOtpForm.tsx',
    'src/components/auth/GoogleLoginDoctor.tsx',
    'src/components/modals/AuthModal.tsx',
    'src/components/auth/OnboardingPage.tsx',
  ],
  // The study hub (?view=study) — the one page that merges the old "Study" and
  // "Study Repository" screens, inside the app shell.
  study: [
    'src/components/study/StudyHub.tsx',
    'src/components/layout/Navbar.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileBottomNavigation.tsx',
    'src/components/modals/ProfileModal.tsx',
  ],
  // The mistake notebook (?view=mistakes) — the student's own error log and the
  // weakest-chapter drill, inside the app shell.
  mistakes: [
    'src/components/study/MistakeNotebook.tsx',
    'src/components/layout/Navbar.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileBottomNavigation.tsx',
    'src/components/modals/ProfileModal.tsx',
  ],
  // The community forum (?view=forum), inside the app shell.
  forum: [
    'src/components/forum/ForumView.tsx',
    'src/components/layout/Navbar.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileBottomNavigation.tsx',
    'src/components/modals/ProfileModal.tsx',
  ],
  // The bookmarks shelf (?view=bookmarks), inside the app shell.
  bookmarks: [
    'src/components/bookmarks/BookmarksView.tsx',
    'src/components/layout/Navbar.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileBottomNavigation.tsx',
    'src/components/modals/ProfileModal.tsx',
  ],
  // The CBT test engine (?view=cbt-engine): the exam screen, full-bleed.
  'test-engine': ['src/components/test-engine/CBTTestEngine.tsx'],
  // The flashcards studio (mind maps + cards), behind ?view=mind-maps.
  flashcards: [
    'src/components/study/MapsWithCards.tsx',
    'src/components/layout/Navbar.tsx',
    'src/components/layout/Sidebar.tsx',
    'src/components/layout/MobileBottomNavigation.tsx',
    'src/components/modals/ProfileModal.tsx',
  ],
  // The PYQ feature: the explorer home, the subject and chapter pages and the
  // question card they all render.
  pyq: [
    'src/components/pyq/PYQExplorer.tsx',
    'src/components/pyq/SubjectPage.tsx',
    'src/components/pyq/ChapterPage.tsx',
    'src/components/pyq/QuestionCard.tsx',
  ],
  'doubt-chat': [
    ...SHELL_FILES,
    'src/components/chat/DoubtChatSystem.tsx',
    // The messenger's dialogs. They mount on demand rather than on first paint,
    // but they are what the audited page's own buttons open, so a hand-rolled
    // button inside one is still a style the user meets on this page.
    'src/components/chat/AddClassmateModal.tsx',
    'src/components/chat/AddTeacherModal.tsx',
    'src/components/chat/AddParentModal.tsx',
    'src/components/chat/CallHistoryPanel.tsx',
    'src/components/chat/CallOverlay.tsx',
    'src/components/chat/MediaLightboxModal.tsx',
  ],
};

const THRESHOLDS = { textColours: 12, radii: 6, buttonStyles: 5 };

/* ------------------------------------------------------------------ *
 * 1. Load the built CSS and index declarations by (escaped) class name
 * ------------------------------------------------------------------ */
function loadStylesheet() {
  const dir = path.join(ROOT, 'dist', 'assets');
  if (!fs.existsSync(dir)) {
    console.error('dist/assets not found — run `npm run build` first.');
    process.exit(2);
  }
  // The entry stylesheet is the one dist/index.html links (`/assets/index-*.css`).
  // Reading "the first *.css" used to land on a lazily-imported chunk such as
  // `BookStore-*.css`, which has no palette utilities at all — every scope then
  // reported 0 colours and the script passed while measuring nothing.
  const cssFile = fs.readdirSync(dir).find((f) => /^index-[\w-]+\.css$/.test(f));
  if (!cssFile) {
    console.error('No entry stylesheet (assets/index-*.css) found — run `npm run build` first.');
    process.exit(2);
  }
  // Vite also emits per-chunk CSS (a lazily-loaded view brings its own sheet).
  // Counting all of them matches what a browser applies once every view has
  // been visited, which is what this audit is about: system-wide consistency.
  const css = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.css'))
    .sort()
    .map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
    .join('\n');

  // Theme/custom properties (Tailwind v4 emits them in :root) so `var(--radius-md)`
  // can be compared as the 8px it renders.
  const vars = new Map();
  for (const block of css.matchAll(/:(?:root|host)[^{]*\{([^{}]*)\}/g)) {
    for (const decl of block[1].split(';')) {
      const i = decl.indexOf(':');
      if (i > 0 && decl.slice(0, i).trim().startsWith('--')) {
        vars.set(decl.slice(0, i).trim(), decl.slice(i + 1).trim());
      }
    }
  }
  const resolveValue = (value, depth = 0) => {
    if (depth > 4 || !value) return value;
    const m = String(value).match(/^var\((--[\w-]+)\)$/);
    return m ? resolveValue(vars.get(m[1]), depth + 1) : value;
  };

  /** class (escaped form) -> { color, borderRadius, background, ... } */
  const byClass = new Map();
  const ruleRe = /([^{}]+)\{([^{}]*)\}/g;
  let rule;
  while ((rule = ruleRe.exec(css))) {
    const [, selectorList, body] = rule;
    // Only single-class selectors: ".text-slate-400" or ".rounded-md" (a later
    // rule with the same selector wins by source order — that is the point).
    const decls = {};
    for (const decl of body.split(';')) {
      const i = decl.indexOf(':');
      if (i < 0) continue;
      const prop = decl.slice(0, i).trim();
      const value = decl.slice(i + 1).trim();
      if (!prop.startsWith('--')) decls[prop] = resolveValue(value);
    }
    for (const rawSelector of selectorList.split(',')) {
      const selector = rawSelector.trim();
      const m = selector.match(/^\.((?:\\.|[^\s:.[>+~])+)$/);
      if (!m) continue;
      const cls = m[1];
      byClass.set(cls, { ...(byClass.get(cls) || {}), ...decls });
    }
  }
  if (byClass.size === 0) {
    console.error(`No single-class rules found in dist/assets/*.css (read ${cssFile} and its chunks) — refusing to report zeros.`);
    process.exit(2);
  }
  return { byClass, cssFile };
}

/* ------------------------------------------------------------------ *
 * 2. Collect the class names used by the page
 * ------------------------------------------------------------------ */
/**
 * Fold simple string constants:  const button = 'a' + 'b';
 * Some components (AffiliationPanel) build one shared class string and reuse it,
 * which is exactly the pattern the audit wants — so resolve it instead of
 * reporting it as an unknown style.
 */
function foldableConstants(source) {
  const map = new Map();
  for (const m of source.matchAll(/const\s+(\w+)\s*=\s*([\s\S]*?);\n/g)) {
    const expr = m[2];
    if (!expr.includes("'")) continue;
    const parts = [...expr.matchAll(/'([^']*)'/g)].map((x) => x[1]);
    if (parts.length && /^[\s'\n+]*$/.test(expr.replace(/'[^']*'/g, ''))) map.set(m[1], parts.join(' '));
  }
  return map;
}

function classTokensOf(source) {
  const tokens = new Set();
  const found = new Set();
  // className="..."  /  className={`...`}  /  '...' string literals
  for (const m of source.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\})/g)) {
    found.add(m[1] ?? m[2] ?? m[3] ?? '');
  }
  for (const m of source.matchAll(/'([^'\n]*?(?:bg|text|border|rounded|px|py|min-h)-[^'\n]*?)'/g)) {
    found.add(m[1]);
  }
  for (const chunk of found) {
    // Template-literal interpolations are expanded above into their literals,
    // and `${...}` segments are ignored: they contain layout, not colour.
    for (const tok of chunk.split(/\s+/)) {
      if (tok && !tok.includes('${')) tokens.add(tok);
    }
  }
  return tokens;
}

const cssClass = (token) => token.replace(/[.[\]/#:%()*,>+~!]/g, (c) => '\\' + c);

/**
 * Comments are prose, not markup: a JSDoc block that *mentions* `<button>`
 * (Sidebar.tsx does, to explain an accessibility fix) must not be counted as a
 * rendered control. Block comments go entirely; `//` lines only when they start
 * the line, so URLs inside strings survive.
 */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !/^\s*\/\//.test(line))
    .join('\n');
}

/* ------------------------------------------------------------------ *
 * 3. Expand the shared primitives (Button / Chip) into real classes
 * ------------------------------------------------------------------ */
function primitiveMaps() {
  const src = fs.readFileSync(path.join(ROOT, 'src/components/ui/Button.tsx'), 'utf8');
  const pick = (name) => {
    const start = src.indexOf(`const ${name}`);
    const end = src.indexOf('};', start);
    const block = src.slice(start, end < 0 ? src.length : end);
    const out = {};
    for (const m of block.matchAll(/(\w+):\s*'([^']*)'/g)) out[m[1]] = m[2];
    return out;
  };
  const chip = fs.readFileSync(path.join(ROOT, 'src/components/ui/Chip.tsx'), 'utf8');
  return {
    variant: pick('VARIANT_CLASSES'),
    size: pick('SIZE_CLASSES'),
    base: (src.match(/const BASE_CLASSES =\s*([\s\S]*?);/) || ['', ''])
      .slice(1)
      .join('')
      .match(/'([^']*)'/g)
      ?.map((s) => s.slice(1, -1))
      .join(' ') || '',
    chip,
  };
}

/* ------------------------------------------------------------------ *
 * 4. Metrics
 * ------------------------------------------------------------------ */
const { byClass: styles, cssFile } = loadStylesheet();
const maps = primitiveMaps();

const textColours = new Set();
/** First place each resolved colour was seen (debug attribution). */
const colourSources = new Map();
const radii = new Set();
const buttonStyles = new Set();
/** Toggle switches are a different control (on/off track), not a button style. */
const switchStyles = new Set();
/** Anything the resolver could not resolve — surfaced so the number never lies. */
const unresolvedStyles = new Set();
/** Raw <button> elements — worth seeing on their own. */
const rawButtonStyles = new Set();
/**
 * `data-structural` — full-screen click-catchers: no chrome of their own.
 * `data-surface` — a content surface that is clickable as a whole (the
 * flashcard's flip target): its fill belongs to the content, not to a control.
 * `data-stateful` — a control whose FILL IS ITS STATE (answer options, the
 * exam's question palette): a state the five colour variants cannot express.
 */
const structuralStyles = new Set();
/** `data-glyph-cell` — emoji/reaction cells in dense pickers, deliberately not
 *  part of the button vocabulary (see DoubtChatSystem.tsx). */
const glyphStyles = new Set();


function addRadius(classes, inlineRadius) {
  if (inlineRadius) radii.add(inlineRadius);
  for (const cls of classes) {
    if (/^rounded(?:-[a-z0-9[\]\\]+)?$/.test(cls)) {
      const decl = styles.get(cssClass(cls));
      if (decl?.['border-radius']) radii.add(normaliseLength(decl['border-radius']));
    }
  }
  // Variants such as `rounded-md` inside template strings
  for (const cls of classes) {
    const m = cls.match(/(?:^|:)rounded(?:-[a-z0-9]+)?$/);
    if (m) {
      const decl = styles.get(cssClass(cls));
      if (decl?.['border-radius']) radii.add(normaliseLength(decl['border-radius']));
    }
  }
}

/**
 * Corner radii are expressed in rem, px or 9999px depending on which utility
 * produced them; normalise to px so "the same physical radius" compares equal.
 */
function normaliseLength(value) {
  const v = String(value).trim();
  if (v.endsWith('rem')) return `${Math.round(parseFloat(v) * 16)}px`;
  if (v.endsWith('px')) return v;
  return v;
}

function addTextColour(classes, where = '') {
  for (const cls of classes) {
    if (!/^(?:text-(?:slate|gray|white|blue|sky|indigo|cyan|teal|emerald|green|amber|yellow|orange|violet|purple|rose|red|pink)[-\w]*)$/.test(cls)) continue;
    const decl = styles.get(cssClass(cls));
    if (decl?.color) {
      textColours.add(decl.color);
      if (DEBUG) colourSources.set(decl.color, `${colourSources.get(decl.color) || `${where} ${cls}`}`);
    }
  }
}

/**
 * A button is VISUAL (part of the button-style vocabulary) when it paints at
 * least a surface or a border of its own. Click-catchers, emoji cells and inline
 * text actions paint neither, so they cannot drift the visual language.
 */
function isVisualButton(classes) {
  return classes.some((cls) => {
    const decl = styles.get(cssClass(cls));
    if (!decl) return false;
    const bg = decl['background-color'];
    return (bg && bg !== '#0000' && bg !== 'transparent') || Boolean(decl['border-color'] && decl['border-color'] !== '#0000') || Boolean(decl['border-width'] && decl['border-width'] !== '0px');
  });
}

function signatureOf(classes) {
  const sig = [];
  for (const prop of ['background-color', 'color', 'border-color', 'border-width', 'border-radius', 'font-size', 'padding-inline', 'min-height']) {
    for (const cls of classes) {
      const decl = styles.get(cssClass(cls));
      if (decl && decl[prop] !== undefined) {
        sig.push(`${prop}:${decl[prop]}`);
        break;
      }
    }
  }
  return sig.join('|') || 'default';
}

const PAGE_FILES = SCOPES[VIEW];
if (!PAGE_FILES) {
  console.error(`Unknown --view=${VIEW}. Known scopes: ${Object.keys(SCOPES).join(', ')}`);
  process.exit(2);
}

for (const file of PAGE_FILES) {
  // JSX arrows contain a `>` that would otherwise close a tag match early and
  // hide every attribute after it (that is how an earlier version of this script
  // missed every glyph cell and every prop placed after an onClick). The arrow
  // is rewritten to a look-alike that is not a `>` before scanning.
  const source = stripComments(fs.readFileSync(path.join(ROOT, file), 'utf8')).replace(/=>/g, '=\u00bb');
  const tokens = [...classTokensOf(source)].filter((t) => !t.includes('{'));
  addTextColour(tokens, path.basename(file));
  addRadius(tokens, null);

  // Inline radii (chart tooltips, progress bars) count too.
  for (const m of source.matchAll(/borderRadius:\s*(\d+)/g)) radii.add(`${m[1]}px`);

  const constants = foldableConstants(source);

  // <button ...> with a plain className (or a folded shared constant)
  for (const m of source.matchAll(/<button((?:[^>]|\n)*?)>/g)) {
    const tag = m[1];
    const cm = tag.match(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{\s*([\w.]+)(\s*\+\s*'[^']*')?\s*\})/);
    let classString = cm?.[1] ?? cm?.[2] ?? '';
    if (!classString && cm?.[3]) {
      classString = constants.get(cm[3].split('.').pop()) || '';
      const extra = (cm[4] || '').match(/'([^']*)'/g)?.map((x) => x.slice(1, -1)).join(' ') || '';
      classString = `${classString} ${extra}`;
    }
    const classes = classString.split(/\s+/).filter((c) => c && !c.includes('${'));
    addTextColour(classes, path.basename(file));
    addRadius(classes, null);
    // `role="switch"` toggles (NotificationSettings) ride the same class list as
    // buttons but are a different control: counted on their own line.
    const rawSig = signatureOf(classes);
    if (/role="switch"/.test(tag)) switchStyles.add(rawSig);
    else if (/data-glyph-cell/.test(tag)) glyphStyles.add(rawSig);
    else if (/data-structural|data-surface|data-stateful/.test(tag) || !isVisualButton(classes)) structuralStyles.add(rawSig);
    else { rawButtonStyles.add(rawSig); buttonStyles.add(rawSig); }
  }

  // <Button variant="…" size="…" className="…"> and <Chip selected …>
  for (const m of source.matchAll(/<(Button|Chip)\b([\s\S]*?)\/?>/g)) {
    const [comp, tag] = [m[1], m[2]];
    if (tag.includes('</')) continue;
    const variant = (tag.match(/variant="(\w+)"/) || [, 'secondary'])[1];
    const size = (tag.match(/size="(\w+)"/) || [, 'md'])[1];
    const cm = tag.match(/className=(?:"([^"]*)"|\{`([^`]*)`\})/);
    const extra = (cm?.[1] ?? cm?.[2] ?? '').split(/\s+/).filter(Boolean);
    // Chip reuses the shared geometry and the primary/secondary palettes, so it
    // is expanded through the same maps (selected → primary, else secondary).
    const resolvedVariant = comp === 'Chip' ? (tag.includes('selected={') || tag.includes('selected ') ? 'primary' : 'secondary') : variant;
    const classes = [maps.base, maps.variant[resolvedVariant] || '', maps.size[size] || '', ...extra]
      .join(' ')
      .split(/\s+/)
      .filter(Boolean);
    addTextColour(classes, path.basename(file));
    addRadius(classes, null);
    const sig = signatureOf(classes);
    if (sig === 'default') unresolvedStyles.add(`${path.basename(file)} ${comp}:${variant}/${size}`);
    else buttonStyles.add(sig);
    if (DEBUG) buttonSamples.push(`${path.basename(file)} ${comp}:${resolvedVariant}/${size}  ${sig}`);
  }
}

if (DEBUG) {
  console.log('  text colours  :', [...textColours].join(' · '));
  if (DEBUG) for (const [value, src] of colourSources) console.log(`      ${value}  ← ${src}`);
  console.log('  border radii  :', [...radii].join(' · '));
  console.log('  button styles :\n    ' + buttonSamples.join('\n    '));
  console.log('  raw <button>  :\n    ' + [...rawButtonStyles].join('\n    '));
  console.log();
}

const report = [
  ['text colours', textColours.size, THRESHOLDS.textColours],
  ['border radii', radii.size, THRESHOLDS.radii],
  ['button styles', buttonStyles.size, THRESHOLDS.buttonStyles],
];

const extras = [
  ['toggle switches', switchStyles.size],
  ['glyph cells', glyphStyles.size],
  ['structural only', structuralStyles.size],
];

const VIEW_LABEL = {
  dashboard: '(every signed-in role)',
  'doubt-chat': '(messenger, student)',
  'ai-assistant': '(AI mentor overlay, dashboard)',
  auth: '(sign-in page + the account modal + the post-signup flow)',
  pyq: '(previous-year questions: explorer → subject → chapter)',
  flashcards: '(the flashcards studio: mind map + cards)',
  'test-engine': '(the CBT exam engine)',
  bookmarks: '(the saved-questions shelf)',
  forum: '(the community forum)',
  mistakes: '(the mistake notebook + weakest-chapter drill)',
  study: '(the study hub, inside the app shell)',
};
console.log(`Design audit — ?view=${VIEW} ${VIEW_LABEL[VIEW] || ''}`.trimEnd() + '\n');
let failed = false;
for (const [label, value, limit] of report) {
  const ok = value <= limit;
  if (!ok) failed = true;
  console.log(`  ${ok ? '✔' : '✘'} ${label.padEnd(14)} ${String(value).padStart(3)}  (aim ≤ ${limit})`);
}
for (const [label, value] of extras) {
  console.log(`  · ${label.padEnd(14)} ${String(value).padStart(3)}  (not part of the button-style count)`);
}
if (unresolvedStyles.size) {
  console.log(`  ! unresolved   ${String(unresolvedStyles.size).padStart(3)}  ${[...unresolvedStyles].join(' · ')}`);
}
console.log(`\nValues resolved from ${cssFile} and every chunk in dist/assets; see the script header for method.`);

if (STRICT && failed) process.exit(1);
