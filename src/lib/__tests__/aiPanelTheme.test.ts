import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Connect AI — the panel's own theme contract (2026-10-24).
 *
 * Why this test exists
 * --------------------
 * The assistant was painted with raw Tailwind palette classes and leaned on the
 * app-wide light-mode remap in `src/index.css` to stay readable. That remap
 * matches on SUBSTRINGS (`[class*="text-white"]`), so a class string carrying
 * both `text-slate-100` and `dark:text-white` was read as "white text on a dark
 * fill": the remap force-painted `#fff` and the greeting vanished into the white
 * greeting card in day mode. The same remap turned the header's `bg-white/90`
 * search field white in the dark theme (light ink on white paper), and the
 * dark-theme hero band's `#0f3a29` end left its own header text at 1.35:1.
 *
 * The panel therefore owns its colours now: `--ai-*` tokens, one family per
 * role, in both themes, with no dependency on the global remap. This file is
 * what keeps that true — it fails if a future edit
 *
 *   1. puts a raw palette colour back into either assistant component,
 *   2. adds a `var(--ai-…)` that no stylesheet declares,
 *   3. drops a role (or a token) from either theme,
 *   4. ships a foreground/background pair under 4.5:1,
 *   5. or flattens the type scale back to "everything the same size".
 *
 * The numbers are computed here from the same values the stylesheet declares, so
 * a colour change that breaks contrast fails the build instead of the user's
 * eyes.
 */

const ROOT = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const CSS_FILE = 'src/styles/aiAssistant.css';
const MOBILE = 'src/components/ai/ConnectAIAssistant.tsx';
const DESK = 'src/components/ai/ConnectAIAssistantDesk.tsx';

const css = read(CSS_FILE);
const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

const ROLES = ['student', 'parent', 'teacher', 'institution_admin'] as const;

/** `--ai-<name>` declarations of one CSS block, starting at its selector. */
const tokensIn = (selector: string): Record<string, string> => {
  const at = withoutComments.indexOf(selector);
  if (at < 0) return {};
  const end = withoutComments.indexOf('}', at);
  const block = withoutComments.slice(at, end);
  return Object.fromEntries(
    [...block.matchAll(/--ai-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
};

const BASE_DARK = tokensIn(':root {');
const BASE_LIGHT = tokensIn('html.light {');

/** Every token a role override must define, so no family leaks into the next. */
const ROLE_TOKENS = [
  'brand',
  'brand-strong',
  'brand-fill',
  'brand-soft',
  'on-brand',
  'accent',
  'accent-fill',
  'accent-soft',
  'on-accent',
  'band-1',
  'band-2',
  'on-band',
  'bg',
  'surface',
  'surface-2',
  'surface-3',
  'line',
  'line-2',
  'ink',
  'ink-2',
  'muted',
];

const roleBlock = (role: string, theme: 'dark' | 'light') =>
  tokensIn(
    theme === 'light'
      ? `html.light .ai-theme[data-ai-role='${role}'] {`
      : `.ai-theme[data-ai-role='${role}'] {`,
  );

const palette = (role: string, theme: 'dark' | 'light') => ({
  ...(theme === 'light' ? BASE_LIGHT : BASE_DARK),
  ...roleBlock(role, theme),
});

// ── contrast helpers (WCAG 2.1) ─────────────────────────────────────────────
const relativeLuminance = (hex: string): number => {
  const channels = (hex.replace('#', '').match(/[\da-f]{2}/gi) || []).map(
    (channel) => Number.parseInt(channel, 16) / 255,
  );
  const linear = channels.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

const contrastRatio = (foreground: string, background: string): number => {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
};

/**
 * The pairs the panel actually paints, named as the user sees them. `on-brand`
 * on `brand` is the hero band's middle stop, `brand-strong` its ends; `ink` on
 * `surface-*` is every card.
 */
const PAIRS: Array<[foreground: string, background: string, where: string]> = [
  ['ink', 'surface', 'greeting card body text'],
  ['ink', 'surface-2', 'dropdown rows'],
  ['ink', 'surface-3', 'search field / lightbox caption'],
  ['ink', 'bg', 'the hub list behind the cards'],
  ['ink-2', 'surface', 'greeting subtitle'],
  ['ink-2', 'bg', 'section labels'],
  ['muted', 'surface', 'timestamps'],
  ['muted', 'bg', 'footnote'],
  ['muted', 'surface-3', 'disabled composer icon'],
  ['brand', 'surface', 'the name in the greeting'],
  ['brand', 'bg', 'the brand tick'],
  ['brand', 'brand-soft', 'default chip'],
  ['on-brand', 'brand-fill', 'primary button'],
  ['on-brand', 'brand', 'hero band middle'],
  ['on-brand', 'brand-strong', 'launcher / avatar gradient'],
  ['accent', 'surface', 'notice toast'],
  ['accent', 'bg', 'accent label'],
  ['on-accent', 'accent-fill', 'accent button'],
  ['on-band', 'band-1', 'header band edge'],
  ['on-band', 'band-2', 'header band middle'],
];

describe('Connect AI — one token family per role, in both themes', () => {
  it('declares a complete palette for the default (teacher) theme', () => {
    for (const token of ['bg', 'surface', 'surface-2', 'surface-3', 'line', 'ink', 'ink-2', 'muted', ...ROLE_TOKENS, 'ok', 'danger']) {
      expect(BASE_DARK, `dark --ai-${token}`).toHaveProperty(token);
      expect(BASE_LIGHT, `light --ai-${token}`).toHaveProperty(token);
    }
  });

  it.each(ROLES)('%s overrides the brand AND the accent in both themes', (role) => {
    const dark = roleBlock(role, 'dark');
    const light = roleBlock(role, 'light');
    for (const token of ROLE_TOKENS) {
      expect(dark, `${role} dark --ai-${token}`).toHaveProperty(token);
      expect(light, `${role} light --ai-${token}`).toHaveProperty(token);
    }
  });

  it('gives the four roles four distinct brand families', () => {
    for (const theme of ['dark', 'light'] as const) {
      const brands = ROLES.map((role) => palette(role, theme).brand);
      expect(new Set(brands).size, `${theme} brand families`).toBe(ROLES.length);
    }
  });

  it.each(ROLES)('%s keeps every foreground/background pair at 4.5:1 or better', (role) => {
    for (const theme of ['dark', 'light'] as const) {
      const tokens = palette(role, theme);
      for (const [foreground, background, where] of PAIRS) {
        const fg = tokens[foreground];
        const bg = tokens[background];
        expect(bg, `${role}/${theme} --ai-${background}`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(fg, `${role}/${theme} --ai-${foreground}`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(
          contrastRatio(fg, bg),
          `${role} ${theme}: --ai-${foreground} on --ai-${background} (${where})`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('Connect AI — the panel owns its colours', () => {
  const PALETTE_CLASS = /\b(?:bg|text|from|via|to|border|ring|fill|stroke|placeholder)-(?:white|black|slate|gray|blue|cyan|teal|emerald|green|amber|yellow|orange|rose|red|violet|purple|indigo|sky)(?:-\d{2,3})?(?:\/\d{1,3})?\b/;

  it.each([MOBILE, DESK])('%s carries no raw palette colour', (file) => {
    const source = read(file)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*)/.test(line))
      .join('\n');
    const offenders = [...source.matchAll(new RegExp(PALETTE_CLASS.source, 'g'))]
      .map((match) => match[0])
      .filter(
        // Deliberately theme-independent: these sit on a black scrim or a photo
        // in BOTH themes, so they are not palette drift.
        (token) => !/^(?:border|bg)-(?:white|black)\/\d+$/.test(token),
      );
    expect(offenders, `${file} still paints with raw palette classes`).toEqual([]);
  });

  it.each([MOBILE, DESK])('%s mounts the panel with a role, from the signed-in user', (file) => {
    const source = read(file);
    expect(source).toContain('ai-sheet ai-theme fixed');
    expect(source).toMatch(/id="ai-mentor-sheet"\s*\n\s*data-ai-role=\{currentUser\?\.role \?\? 'student'\}/);
  });

  it('every --ai-* token the components use is declared by the stylesheet', () => {
    const declared = new Set(
      [...withoutComments.matchAll(/--ai-([a-z0-9-]+)\s*:/g)].map((match) => match[1]),
    );
    const used = new Set(
      [MOBILE, DESK]
        .flatMap((file) => [...read(file).matchAll(/var\(--ai-([a-z0-9-]+)\)/g)])
        .map((match) => match[1]),
    );
    expect([...used].filter((token) => !declared.has(token))).toEqual([]);
  });
});

describe('Connect AI — the type scale has an order', () => {
  const sizeOf = (selector: string): number => {
    const at = withoutComments.indexOf(selector);
    expect(at, `${selector} must exist`).toBeGreaterThanOrEqual(0);
    const end = withoutComments.indexOf('}', at);
    const block = withoutComments.slice(at, end);
    const rem = block.match(/font-size:\s*([\d.]+)rem/);
    expect(rem, `${selector} must declare a rem font-size`).not.toBeNull();
    return Number.parseFloat(rem![1]);
  };

  it('ranks greeting > section heads > chips, and nothing below the 12px floor', () => {
    const hero = sizeOf('.ai-sheet .ai-hero-title {');
    const section = sizeOf('.ai-sheet .ai-section-title {');
    const cardTitle = sizeOf('.ai-sheet .ai-card-title {');
    const chip = sizeOf('.ai-sheet .ai-chip-label {');
    const body = sizeOf('.ai-sheet .ai-card-body {');

    expect(hero).toBeGreaterThan(section);
    expect(section).toBeGreaterThan(chip);
    expect(cardTitle).toBe(section);
    expect(body).toBe(chip);
    // index.css floors `.text-[11px]` at 0.75rem; the panel must not go under it.
    for (const [name, size] of Object.entries({ hero, section, chip, body })) {
      expect(size, `${name} is below the typography floor`).toBeGreaterThanOrEqual(0.75);
    }
  });
});
