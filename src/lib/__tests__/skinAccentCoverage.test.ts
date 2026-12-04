import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Guard: the two handwritten auth skins must repaint EVERY accent family the
 * components inside them can paint.
 *
 * Both skins flip the app's dark-first utilities onto light surfaces, but each
 * one grew its remap list incrementally — and every gap shipped the same bug:
 * a glyph or label in a colour authored for the dark shell, landing on the
 * skin's near-white surface, effectively invisible.
 *
 *   • `.school-login-content` (LoginPage.css) missed rose/amber/emerald — the
 *     login-error strip, the OAuth panels and the dev-code chip rendered
 *     pastel-on-pastel; its dark bg-slate-800/900 panels stayed dark while
 *     the text ramp darkened their labels (dark-on-dark), and `text-white`
 *     had no flip at all.
 *   • `.inst-onboarding-skin` missed purple/amber — the role cards' Teacher
 *     and Institution icons vanished on the light Registrar surfaces, and its
 *     "white stays white" rule covered `[aria-pressed='true']`, whose cards
 *     repaint LIGHT — the selected role card's title was white-on-pale-teal.
 *
 * Structural on purpose (same rationale as institutionThemeCoverage): a
 * rendered-DOM colour assertion in jsdom would pass even when the stylesheet
 * failed to load.
 */
const root = path.resolve(__dirname, '../../..');
const read = (relative: string) => readFileSync(path.join(root, relative), 'utf8');
const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Every Tailwind accent hue that can carry a text/icon colour. */
const ACCENT_HUES = [
  'blue', 'sky', 'cyan', 'teal', 'emerald', 'green', 'amber', 'yellow',
  'orange', 'red', 'rose', 'pink', 'fuchsia', 'purple', 'violet', 'indigo', 'lime',
] as const;

/** The accent hue families used as text colours across the given sources. */
function accentFamiliesUsed(files: string[]): Set<string> {
  const used = new Set<string>();
  for (const file of files) {
    const src = read(file);
    for (const m of src.matchAll(/text-([a-z]+)-\d{2,3}\b/g)) {
      if ((ACCENT_HUES as readonly string[]).includes(m[1])) used.add(m[1]);
    }
  }
  return used;
}

/** The skin remaps a family when any of its rules mentions `text-<hue>-`. */
function familiesMissedBySkin(css: string, used: Set<string>): string[] {
  const flat = stripComments(css);
  return [...used].filter((hue) => !flat.includes(`text-${hue}-`));
}

describe('auth skin accent coverage', () => {
  it('the login skin remaps every accent family its screens can paint', () => {
    // Everything that renders inside `.school-login-content`: the AuthCard,
    // its Google-doctor/dev diagnostics, the deployment notice, the OAuth
    // handshake panels in LoginPage itself, and the opt-in standalone card.
    const used = accentFamiliesUsed([
      'src/components/auth/AuthCard.tsx',
      'src/components/auth/LoginPage.tsx',
      'src/components/auth/GoogleLoginDoctor.tsx',
      'src/components/auth/DeploymentNotice.tsx',
      'src/components/AuthForm.tsx',
    ]);
    // Sanity: the scan must actually see the families behind the bug report.
    for (const expected of ['rose', 'amber', 'emerald', 'blue', 'cyan']) {
      expect(used.has(expected), `the source scan lost ${expected}`).toBe(true);
    }
    const css = read('src/components/auth/LoginPage.css');
    expect(familiesMissedBySkin(css, used)).toEqual([]);
  });

  it('the onboarding skin remaps every accent family the wizard can paint', () => {
    const used = accentFamiliesUsed(['src/components/auth/OnboardingPage.tsx']);
    // The four role-card accents are the regression this guards.
    for (const expected of ['blue', 'emerald', 'purple', 'amber']) {
      expect(used.has(expected), `the source scan lost ${expected}`).toBe(true);
    }
    const css = read('src/components/auth/institutionOnboardingSkin.css');
    expect(familiesMissedBySkin(css, used)).toEqual([]);
  });

  it('the login skin lightens its dark panels and flips text-white with filled-fill exceptions', () => {
    const css = stripComments(read('src/components/auth/LoginPage.css'));
    // The dark panels (OTP "code sent to" strip, OAuth panels, standalone
    // card) become the skin's light surface …
    expect(css).toMatch(/div\[class\*="bg-slate-9"\][\s\S]{0,120}div\[class\*="bg-slate-8"\]/);
    // … and white text flips to ink …
    expect(css).toMatch(/\.school-login-content \[class\*="text-white"\] \{ color: var\(--login-ink\) !important; \}/);
    // … except on saturated fills that stay dark in every theme. Exact tokens
    // only — a translucent bg-blue-500/10 tint is NOT a dark fill.
    expect(css).toMatch(/\[class~="bg-blue-600"\][\s\S]{0,600}\[class\*="text-white"\] \{ color: #ffffff !important; \}/);
    expect(css).toMatch(/\[class\*="bg-gradient"\][\s\S]{0,400}\[class\*="text-white"\]/);
    expect(css).not.toMatch(/\[class\*="bg-blue-5"\]/);
  });

  it('the onboarding skin keeps white only on genuinely dark fills', () => {
    const css = stripComments(read('src/components/auth/institutionOnboardingSkin.css'));
    // A pressed chip repaints to the LIGHT primary-soft, so the blanket
    // `[aria-pressed='true'] [class*='text-white']` keep-white rule is gone —
    // it made the selected role card's title white-on-pale-teal.
    expect(css).not.toMatch(/\[aria-pressed='true'\] \[class\*='text-white'\]/);
    // The dark fills that remain (gradient tile, semantic fill buttons) keep
    // white, and only while unpressed.
    expect(css).toMatch(/\[class\*='bg-gradient'\] \[class\*='text-white'\]/);
    expect(css).toMatch(/button\[class\*='bg-blue-6'\]:not\(\[aria-pressed='true'\]\) \[class\*='text-white'\]/);
  });
});