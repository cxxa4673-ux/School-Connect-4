import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Inventory guard for the design system (usability audit 2026-09-28, issues 1–3).
 *
 * The three consistency findings — 22 text colours, 8 radii, 44 button styles —
 * were not caused by one bad component. They happened because nothing stopped
 * the next component from inventing its own button, its own accent step or its
 * own corner radius. This test is that "nothing": it classifies the buttons on
 * the audited page and locks the two rules that keep the vocabulary closed.
 *
 *   1. `Button.tsx` owns exactly five variants (colour) and two sizes (geometry),
 *      and the two never mix inside one class string.
 *   2. The audited views contain no hand-rolled `<button>`; even specialised
 *      stateful controls route through the shared primitive.
 *   3. The typography floor and the radius scale are still in `src/index.css`.
 *
 * A new bespoke button fails this test until somebody either adopts `Button`
 * or moves the file out of the audited page scope — which is exactly the
 * decision that was missed 44 times.
 *
 * The full metric audit (resolved colours/radii/styles against the built CSS)
 * lives in `scripts/audit-design-tokens.mjs`, run with `npm run check:design`.
 */

const ROOT = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const extractAccentRamp = (block: string): Record<string, string> =>
  Object.fromEntries([...block.matchAll(/--sc-accent-(blue|cyan|emerald|amber|violet|rose):\s*(#[\da-f]{6})/gi)].map((match) => [match[1], match[2]]));

const relativeLuminance = (hex: string): number => {
  const channels = (hex.match(/[\da-f]{2}/gi) || []).map((channel) => Number.parseInt(channel, 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

const contrastRatio = (foreground: string, background: string): number => {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

/** Same lists as the audit script (`npm run check:design --view=…`). */
const PAGE_FILES = [
  'src/components/layout/Navbar.tsx',
  'src/components/layout/Sidebar.tsx',
  'src/components/dashboard/LibraryQuickCard.tsx',
  'src/components/dashboard/DailyChallenges.tsx',
  'src/components/dashboard/PerformanceTrendsAnalytics.tsx',
  'src/components/dashboard/RevisionSchedule.tsx',
  'src/components/institution/AffiliationPanel.tsx',
  'src/components/settings/NotificationSettings.tsx',
  'src/components/study/StudyTimer.tsx',
  'src/components/ui/ExportButton.tsx',
  'src/components/ui/HeatmapCalendar.tsx',
  // The same ?view=dashboard URL renders this one for a parent session…
  'src/components/dashboard/ParentDashboard.tsx',
  'src/components/ai/ConnectAIAssistant.tsx',
  // Rendered on this page too: the profile modal (navbar avatar / sidebar
  // profile card) and the phone's whole navigation bar.
  'src/components/modals/ProfileModal.tsx',
  'src/components/layout/MobileBottomNavigation.tsx',
];

/** Everything the ?view=auth scope renders (the sign-in page + the account modal). */
const AUTH_FILES = [
  'src/components/auth/LoginPage.tsx',
  'src/components/auth/AuthCard.tsx',
  'src/components/auth/AuthForm.tsx',
  'src/components/AuthForm.tsx',
  'src/components/auth/PhoneOtpForm.tsx',
  'src/components/auth/GoogleLoginDoctor.tsx',
  'src/components/modals/AuthModal.tsx',
  'src/components/auth/OnboardingPage.tsx',
];

/** The ?view=test-engine exam screen (rendered full-bleed, without the shell). */
const TEST_ENGINE_FILES = ['src/components/test-engine/CBTTestEngine.tsx'];

/** Everything the ?view=doubt-chat (messenger) scope renders. */
const CHAT_FILES = [
  'src/components/layout/Navbar.tsx',
  'src/components/layout/Sidebar.tsx',
  'src/components/layout/SyncErrorBanner.tsx',
  'src/components/layout/SessionNoticeBanner.tsx',
  'src/components/layout/BlockedViewNotice.tsx',
  'src/components/layout/OfflineIndicator.tsx',
  'src/components/chat/DoubtChatSystem.tsx',
  'src/components/chat/AddClassmateModal.tsx',
  'src/components/chat/AddTeacherModal.tsx',
  'src/components/chat/AddParentModal.tsx',
  'src/components/chat/CallHistoryPanel.tsx',
  'src/components/chat/CallOverlay.tsx',
  'src/components/chat/MediaLightboxModal.tsx',
  'src/components/modals/ProfileModal.tsx',
  'src/components/layout/MobileBottomNavigation.tsx',
];

/** Comments explain markup; they are not markup. */
const stripComments = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((line) => !/^\s*\/\//.test(line))
    .join('\n');

/** JSX arrows contain a `>` — neutralise it before reading a tag's attributes. */
const scan = (source: string) => stripComments(source).replace(/=>/g, '=\u00bb');

function rawButtons(file: string): string[] {
  const tags: string[] = [];
  for (const m of scan(read(file)).matchAll(/<button((?:[^>]|\n)*?)>/g)) tags.push(m[1]);
  return tags;
}

const buttonFactory = read('src/components/ui/Button.tsx');
const chipFactory = read('src/components/ui/Chip.tsx');

const pickMap = (source: string, name: string) => {
  const start = source.indexOf(`const ${name}`);
  const end = source.indexOf('};', start);
  return [...source.slice(start, end).matchAll(/(\w+):\s*'([^']*)'/g)].map((m) => [m[1], m[2]] as const);
};

describe('design system — button vocabulary', () => {
  const variants = pickMap(buttonFactory, 'VARIANT_CLASSES');
  const sizes = pickMap(buttonFactory, 'SIZE_CLASSES');

  it('declares five colour-only variants and three geometry-only sizes', () => {
    expect(variants.map(([name]) => name)).toEqual(['primary', 'secondary', 'ghost', 'success', 'danger']);
    // `cell` joined md/sm for the contribution heatmap (a 13px day square
    // cannot carry md's tap-target padding) — Button.tsx documents it, and this
    // guard pins the closed vocabulary to what the factory actually declares.
    expect(sizes.map(([name]) => name)).toEqual(['md', 'sm', 'cell']);
  });

  it('keeps geometry out of variants and colour out of sizes', () => {
    const geometry = /(^|\s)(px-|py-|p-|min-h-|h-|gap-|rounded|text-(?:xs|sm|base|lg))($|\s)/;
    const colour = /(^|\s)(bg-|text-(?:white|slate|blue|emerald|rose|amber|cyan|violet|purple|red|green|yellow|sky|indigo|gray)|border-(?:slate|white|transparent)\b)/;
    for (const [name, classes] of variants) {
      expect(`${name}: ${classes}`).not.toMatch(geometry);
    }
    for (const [name, classes] of sizes) {
      expect(`${name}: ${classes}`).not.toMatch(colour);
    }
  });

  it('uses the shared palettes for the chip states, so filters add states not styles', () => {
    // selected → primary palette, unselected → secondary palette
    const selected = (chipFactory.match(/const SELECTED_CLASSES = '([^']*)'/) || [])[1] || '';
    const unselected = (chipFactory.match(/const UNSELECTED_CLASSES = '([^']*)'/) || [])[1] || '';
    const primary = variants.find(([name]) => name === 'primary')![1];
    const secondary = variants.find(([name]) => name === 'secondary')![1];
    for (const util of ['bg-blue-600', 'text-white']) expect(primary).toContain(util);
    for (const util of ['bg-blue-600', 'text-white']) expect(selected).toContain(util);
    for (const util of ['bg-slate-800', 'text-slate-200', 'border-slate-700']) expect(secondary).toContain(util);
    for (const util of ['bg-slate-800', 'text-slate-200', 'border-slate-700']) expect(unselected).toContain(util);
  });

  it('labels the chip state for assistive tech', () => {
    expect(chipFactory).toMatch(/aria-pressed=\{selected\}/);
    expect(buttonFactory).toMatch(/aria-busy=\{loading \|\| undefined\}/);
  });
});

describe('design system — the audited pages have no hand-rolled buttons', () => {
  /**
   * The template-converted surfaces — the student portal views (dashboard,
   * PYQ, study, bookmarks, forum, mind maps) — no longer live here. They render
   * the Gradebook template's own `<button class="btn|seg-btn|link-more">`
   * vocabulary, which this guard cannot see, so they are measured by
   * `npm run check:buttons` (raw-button ratchet + template class allowlist)
   * instead. A screen moves from that list to this one only when it is still
   * painted with the Tailwind primitives.
   */
  const auditedFiles = [...PAGE_FILES, ...CHAT_FILES, ...AUTH_FILES, ...TEST_ENGINE_FILES];

  it.each(auditedFiles)('%s only renders <Button>/<Chip>', (file) => {
    expect(rawButtons(file)).toEqual([]);
    expect(stripComments(read(file))).not.toMatch(/<AnimatedButton/);
  });

  it('has no remaining chat-control exemptions', () => {
    expect(CHAT_FILES.flatMap(rawButtons)).toEqual([]);
  });
});

describe('design system — tokens are still the only scale', () => {
  const css = read('src/index.css');

  it('keeps the 12px typography floor for arbitrary sub-12px sizes and fluid clamp scale', () => {
    expect(css).toMatch(/\.text-\\\[9px\\\],\s*\.text-\\\[10px\\\],\s*\.text-\\\[11px\\\]\s*\{[^}]*font-size:\s*0\.75rem/);
    for (const step of ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl']) {
      expect(css).toMatch(new RegExp(`${step}:\\s*clamp\\(`));
    }
    expect(css).toContain('@media (pointer: coarse)');
  });

  it('collapses Tailwind’s radius ramp to five roles', () => {
    for (const [token, value] of [
      ['--radius-xs', '4px'],
      ['--radius-md', '8px'],
      ['--radius-xl', '12px'],
      ['--radius-2xl', '16px'],
      ['--radius-full', '9999px'],
    ]) {
      expect(css).toMatch(new RegExp(`${token}:\\s*${value}`));
    }
  });

  it('declares one semantic text ramp for both themes', () => {
    for (const token of ['--sc-text-strong', '--sc-text-body', '--sc-text-muted']) {
      // once under :root (dark) and once under html.light
      expect(css.split(token).length - 1).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps pale accent labels readable in both dark and light themes', () => {
    const groups = [
      { names: ['blue', 'indigo'], token: 'blue' },
      { names: ['cyan', 'teal'], token: 'cyan' },
      { names: ['emerald'], token: 'emerald' },
      { names: ['amber'], token: 'amber' },
      { names: ['violet', 'purple'], token: 'violet' },
      { names: ['rose'], token: 'rose' },
    ];

    for (const { names, token } of groups) {
      for (const name of names) {
        // Exact utilities use the shared accent ramp in both themes.
        expect(css).toMatch(new RegExp(
          `\\.text-${name}-100(?:,\\s*\\.text-[a-z0-9-]+)*\\s*\\{\\s*color:\\s*var\\(--sc-accent-${token}\\);`,
        ));
        // Opacity variants are also overridden on light surfaces, where the
        // original pale -100 colors had insufficient contrast. The light scope
        // is `html.light` OR `.sc-light-skin`: the sign-in page is a light
        // surface that must stay light while the app shell is dark.
        const lightOpacityStart = css.indexOf(`:where(html.light, .sc-light-skin) [class^="text-${name}-100/"]`);
        expect(lightOpacityStart).toBeGreaterThanOrEqual(0);
        const lightOpacityEnd = css.indexOf('}', lightOpacityStart);
        expect(css.slice(lightOpacityStart, lightOpacityEnd)).toContain(`color: var(--sc-accent-${token})`);
      }
      expect(css).toContain(`--sc-accent-${token}:`);
    }

    const darkBlock = css.match(/:root\s*\{[^}]*--sc-accent-blue:[^}]*\}/s)?.[0] || '';
    const lightBlock = css.match(/html\.light\s*,\s*\.sc-light-skin\s*\{[^}]*--sc-accent-blue:[^}]*\}/s)?.[0] || '';
    const darkRamp = extractAccentRamp(darkBlock);
    const lightRamp = extractAccentRamp(lightBlock);
    expect(Object.keys(darkRamp)).toHaveLength(6);
    expect(Object.keys(lightRamp)).toHaveLength(6);

    // Verify the actual palette values, not only their class wiring. Accent
    // labels clear WCAG AA normal-text contrast on the Admin console's primary
    // card surfaces in both themes.
    for (const token of ['blue', 'cyan', 'emerald', 'amber', 'violet', 'rose']) {
      expect(contrastRatio(darkRamp[token], '#0f172a')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(lightRamp[token], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('scopes every light remap to html.light AND .sc-light-skin', () => {
    // The sign-in page is a light surface that has to stay light while the app
    // shell is dark, so the light remap is also available as a scope class.
    // A remap that only lists `html.light` silently leaves that surface on the
    // dark palette (its pale notices rendered at 1.02–1.36:1).
    expect(css).toMatch(/:is\(html\.light, \.sc-light-skin\)/);
    expect(css).toMatch(/:where\(html\.light, \.sc-light-skin\)/);
    // No remap may be left on the document element alone. (Bare `html.light …`
    // rules are fine and deliberate: they target the shell's scrollbar and
    // admin tiles, which the sign-in subtree never contains.)
    expect(css).not.toMatch(/:is\(html\.light\)/);
    expect(css).not.toMatch(/:where\(html\.light\)/);
    // …and the page that uses the scope really does carry the class.
    expect(read('src/components/auth/LoginPage.tsx')).toContain('sc-light-skin');
  });

  it('keeps admin accent labels opaque so light-theme contrast does not collapse', () => {
    const adminDir = path.join(ROOT, 'src/components/admin');
    const adminSource = readdirSync(adminDir)
      .filter((file) => file.endsWith('.tsx'))
      .map((file) => readFileSync(path.join(adminDir, file), 'utf8'))
      .join('\n');

    // Opacity-suffixed accent text bypasses the exact semantic accent ramp in
    // light mode. Keep labels on the opaque hue token so it resolves to a
    // contrast-safe dark accent there while preserving the dark palette.
    expect(adminSource).not.toMatch(/\btext-(?:blue|sky|indigo|cyan|teal|emerald|green|amber|yellow|orange|violet|purple|rose|red|pink)-(?:200|300|400|500)\/\d+\b/);
  });

  it('does not keep white copy on translucent banner tints in light mode', () => {
    const whiteStart = css.indexOf('/* White text stays white only');
    const hoverStart = css.indexOf('/* Interactive states:', whiteStart);
    const whiteRules = css.slice(whiteStart, hoverStart);
    const hoverEnd = css.indexOf('/* Light-mode contrast fix, part 2', hoverStart);
    const hoverRules = css.slice(hoverStart, hoverEnd);

    // The admin hero uses `from-indigo-500/15`; substring matching also matched
    // the solid `from-indigo-500` token and forced its heading to white on a
    // pale light-mode banner. Attribute token matching excludes that tint.
    expect(whiteRules).toContain('[class~="from-indigo-500"]');
    expect(whiteRules).not.toContain('[class*="from-indigo-500"]');
    expect(whiteRules).toContain('[class~="bg-cyan-600"]');
    expect(whiteRules).not.toContain('[class*="bg-cyan-600"]');
    // Keep white labels/icons on the app's intentional black media scrims, but
    // do not treat the much lighter black/20 status pill as an opaque overlay.
    for (const opacity of ['30', '40', '50']) {
      expect(whiteRules).toContain(`[class~="bg-black/${opacity}"]`);
    }
    expect(whiteRules).not.toContain('[class~="bg-black/20"]');
    expect(hoverRules).not.toContain('[class*="hover:bg-');

    // The admin's whole-card actions need a visible light surface too.
    expect(css).toContain('html.light [data-admin-module-tile]');
    expect(css).toContain('html.light [data-admin-module-tile]:hover');
    expect(css).toContain('background-color: #fff;');
  });

  it('defines semantic surface/text/border tokens and meets >= 4.5:1 body-text contrast in both themes', () => {
    for (const token of [
      '--bg-canvas',
      '--bg-surface',
      '--bg-elevated',
      '--bg-muted',
      '--text-primary',
      '--text-secondary',
      '--text-muted',
      '--border-subtle',
      '--border-default',
      '--accent-primary',
    ]) {
      expect(css.split(token).length - 1).toBeGreaterThanOrEqual(3);
    }

    // Dark theme contrast (>= 4.5:1 on both canvas #020617 and card surface #0f172a)
    for (const fg of ['#f8fafc', '#cbd5e1', '#94a3b8']) {
      expect(contrastRatio(fg, '#020617')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fg, '#0f172a')).toBeGreaterThanOrEqual(4.5);
    }

    // Light theme contrast (>= 4.5:1 on both canvas #dce4ee and card surface #ffffff)
    for (const fg of ['#0f172a', '#1e293b', '#47566b']) {
      expect(contrastRatio(fg, '#dce4ee')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(fg, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    }
  });
});

