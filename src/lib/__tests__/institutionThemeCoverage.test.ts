import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { designationTeaches } from '../designations';

/**
 * Guard: the campus console cannot slip back onto the old dark shell.
 *
 * The Registrar theme is a *scoped* sheet (`.inst-portal`), and the five dense
 * authoring tools are shared with the platform admin console — rewriting their
 * JSX would repaint the admin console too. The agreed contract is therefore:
 *
 *   • a shared dark widget may only be mounted inside `.inst-legacy`, whose
 *     bridge (institutionPortalExtras.css) maps its utilities onto `--rg-*`;
 *   • a campus screen that has a native re-skin must not mount the old dark
 *     panel any more.
 *
 * This test reads the sources. It is deliberately structural, not visual: a
 * rendered-DOM colour assertion in jsdom would pass even when the stylesheet
 * failed to load, which is the exact failure this guards against.
 */
const root = path.resolve(__dirname, '../../..');
const read = (relative: string) => readFileSync(path.join(root, relative), 'utf8');

describe('institution console theme coverage', () => {
  it('mounts every shared dark authoring tool through the legacy bridge', () => {
    const settings = read('src/components/institution/InstitutionSettings.tsx');
    for (const tool of [
      'ExamClassManager',
      'SyllabusStudio',
      'SyllabusMappingPanel',
      'BulkContentUpload',
      'QuestionBankManager',
    ]) {
      // The wrapper must appear BEFORE the component: `<div className="inst-legacy"> <Tool />`.
      const mount = settings.indexOf(`<${tool} />`);
      expect(mount, `${tool} is not mounted in Settings`).toBeGreaterThan(-1);
      const legacy = settings.lastIndexOf('inst-legacy', mount);
      expect(legacy, `${tool} is mounted outside .inst-legacy`).toBeGreaterThan(-1);
      const between = settings.slice(legacy, mount);
      // Nothing may close the wrapper between the class and the component.
      expect((between.match(/<\/div>/g) || []).length, `${tool} escaped the wrapper`).toBe(0);
    }
  });

  it('keeps the bridge scoped and covers the surfaces the tools actually use', () => {
    const css = read('src/styles/institutionPortalExtras.css');
    const bridgeStart = css.indexOf('the legacy bridge');
    const bridgeEnd = css.indexOf(' * Badges.', bridgeStart);
    expect(bridgeStart).toBeGreaterThan(-1);
    expect(bridgeEnd).toBeGreaterThan(bridgeStart);
    const bridge = css.slice(bridgeStart, bridgeEnd);

    // Every selector in the bridge must hang off `.inst-portal .inst-legacy`.
    const selectors = bridge
      .split('\n')
      .filter((line) => line.trim().endsWith('{') && !line.trim().startsWith('@'))
      .map((line) => line.split('{')[0].trim())
      .filter((selector) => selector && !selector.startsWith('*') && !selector.startsWith('/'));
    expect(selectors.length).toBeGreaterThan(15);
    const unscoped = selectors.filter((selector) =>
      selector.split(',').some((part) => !part.trim().startsWith('.inst-portal .inst-legacy')),
    );
    expect(unscoped, `unscoped bridge selectors: ${unscoped.join(' | ')}`).toEqual([]);

    for (const token of [
      "bg-slate-9",
      "bg-slate-8",
      'border-slate-',
      "[class*='text-white']",
      'button[class]',
      'input[class]',
      'rounded-2xl',
      'uppercase',
    ]) {
      expect(bridge, `bridge lost the ${token} mapping`).toContain(token);
    }
  });

  it('uses native campus screens instead of the old dark panels', () => {
    const profile = read('src/components/institution/InstitutionPublicProfile.tsx');
    const joins = read('src/components/institution/InstitutionJoinRequests.tsx');

    expect(profile).not.toContain('PublicProfilePanel');
    expect(profile).not.toMatch(/bg-slate-(8|9)/);
    expect(joins).not.toContain("from '../dashboard/JoinRequestsPanel'");
    expect(joins).not.toContain('<AffiliationPanel />');
    expect(joins).toContain('<InstitutionAffiliationPanel />');
  });


  it('skins the account sheet only for a campus admin', () => {
    const modal = read('src/components/modals/ProfileModalDesk.tsx');
    expect(modal).toContain("currentUser.role === 'institution_admin' ? ' inst-modal-skin' : ''");

    const sheet = read('src/styles/institutionModalSkin.css');
    const stripped = sheet.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...stripped.matchAll(/([^{}]+)\{/g)]
      .map((match) => match[1].trim())
      .filter((selector) => selector && !selector.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(4);
    for (const selector of selectors) {
      for (const piece of selector.split(',')) {
        expect(piece.trim(), `unscoped modal selector: ${piece.trim()}`).toContain('.inst-modal-skin');
      }
    }
  });


  it('opens the School tools inside the console, on the campus tokens', () => {
    const app = read('src/App.tsx');
    expect(app).toContain('const INSTITUTION_EMBEDDED_VIEWS = new Set<AppView>([');
    for (const view of ["'ncert'", "'book-store'", "'ai-tools'", "'institutes'", "'institute-profile'"]) {
      expect(app, `School tools lost ${view}`).toContain(view);
    }
    expect(app).toContain(
      'INSTITUTION_PORTAL_VIEWS.has(currentView) || INSTITUTION_EMBEDDED_VIEWS.has(currentView)',
    );
    expect(app).toContain(
      'embeddedContent={INSTITUTION_EMBEDDED_VIEWS.has(currentView) ? activeView : undefined}',
    );

    const host = read('src/components/institution/InstitutionEmbeddedScreen.tsx');
    expect(host).toContain('gb-portal inst-embedded');
    expect(host).toContain("import '../../styles/institutionDeskSheets'");

    const css = read('src/styles/institutionPortalExtras.css');
    expect(css).toContain('.inst-portal .inst-embedded.gb-portal');
    const block = css.slice(css.indexOf('.inst-portal .inst-embedded.gb-portal.inst-campus {'));
    const remap = block.slice(0, block.indexOf('/* The desk sheet brings'));
    // The embedded page must follow the console's dark mode, so its core
    // tokens may only point at the Registrar tokens — never at hex values.
    for (const token of ['--bg:', '--surface:', '--ink:', '--line:', '--brand:']) {
      const line = remap.split('\n').find((entry) => entry.trim().startsWith(token));
      expect(line, `${token} is missing from the embedded remap`).toBeTruthy();
      expect(line, `${token} hard-codes a colour`).toMatch(/var\(--rg-/);
    }
  });


  it('gives the School tools the skin of the VIEWER, not of the screen', () => {
    // The rule is the designations matrix, not a per-screen decision: a
    // designation that teaches is faculty too and keeps the desk sheet; one
    // that does not never sees it anywhere, so the tools wear the console.
    for (const teaches of ['owner', 'teacher', 'director'] as const) {
      expect(designationTeaches(teaches), `${teaches} lost the teaching desk`).toBe(true);
    }
    for (const campusOnly of ['principal', 'coordinator', 'administrator'] as const) {
      expect(designationTeaches(campusOnly), `${campusOnly} was given the desk skin`).toBe(false);
    }
    // A legacy admin row with no designation reads as a principal, not a teacher.
    expect(designationTeaches(undefined)).toBe(false);

    const host = read('src/components/institution/InstitutionEmbeddedScreen.tsx');
    expect(host).toContain("import { designationTeaches } from '../../lib/designations'");
    expect(host).toMatch(/designationTeaches\(currentUser\?\.instituteDesignation\)/);
    expect(host).toContain("' inst-campus'");

    const css = read('src/styles/institutionPortalExtras.css');
    // The campus tokens hang off the class, never off `.inst-embedded` alone —
    // otherwise a teaching designation loses the desk it works in all day.
    const base = css.slice(
      css.indexOf('.inst-portal .inst-embedded.gb-portal {'),
      css.indexOf('.inst-portal .inst-embedded.gb-portal.inst-campus {'),
    );
    expect(base.length).toBeGreaterThan(0);
    expect(base, 'the shared host re-points palette tokens').not.toMatch(/^\s*--[a-z-]+:/m);
    expect(css).toContain('.inst-portal .inst-embedded.gb-portal.inst-campus {');
  });

  it('re-points every desk token the School tools can read, except the rail they never draw', () => {
    // The five bodies are token-driven, so "the campus theme covers them" is a
    // countable claim: every palette name the desk sheet defines must be
    // answered by the campus block. A new token added to the desk must not
    // silently leak the paper palette into a principal's library.
    const teacher = read('src/styles/teacherPortal.css');
    const start = teacher.indexOf('\n.gb-portal {');
    expect(start).toBeGreaterThan(-1);
    const block = teacher.slice(start, teacher.indexOf('\n}', start));
    const tokens = [...block.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    expect(tokens.length).toBeGreaterThan(60);

    const css = read('src/styles/institutionPortalExtras.css');
    const campus = new Set<string>();
    for (const rule of css.matchAll(/\.inst-portal \.inst-embedded\.gb-portal\.inst-campus \{([^}]*)\}/g)) {
      for (const token of rule[1].matchAll(/(--[a-z0-9-]+)\s*:/g)) campus.add(token[1]);
    }

    // `--side-*` paints the desk's own rail (the console has its own, and no
    // embedded body renders a rail); `--ease` is motion, same in both skins.
    const exempt = (token: string) => token.startsWith('--side-') || token === '--ease';
    const missed = tokens.filter((token) => !campus.has(token) && !exempt(token));
    expect(missed, `campus skin forgot: ${missed.join(', ')}`).toEqual([]);
  });

  it('paints the sign-up wizard in the campus palette only for a school', () => {
    const page = read('src/components/auth/OnboardingPage.tsx');
    expect(page).toContain("import './institutionOnboardingSkin.css'");
    expect(page).toContain("role === 'institution_admin' || currentUser.role === 'institution_admin'");
    expect(page).toContain("' inst-onboarding-skin'");

    const skin = read('src/components/auth/institutionOnboardingSkin.css');
    const stripped = skin.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...stripped.matchAll(/([^{}]+)\{/g)]
      .map((match) => match[1].trim())
      .filter((selector) => selector && !selector.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors) {
      for (const piece of selector.split(',')) {
        expect(piece.trim(), `unscoped sign-up selector: ${piece.trim()}`).toContain('.inst-onboarding-skin');
      }
    }
  });

  it('never leaves a console button pointing at a learner-only screen', () => {
    // The embedded tools are the learner's own screens. "Study / Meri Study"
    // sat in their headers for every role, so a teacher or an institute admin
    // was offered a button whose only outcome was the guard bouncing them home.
    for (const desk of ['src/components/study/LibraryDesk.tsx', 'src/components/store/BookStoreDesk.tsx']) {
      const source = read(desk);
      expect(source, `${desk} does not check the viewer's own allowlist`).toContain(
        "canUserAccessView(currentUser, 'study')",
      );
      expect(source, `${desk} still jumps to Study without asking`).toMatch(/canOpenStudy/);
    }
    // The store's "Padho" must still open the book for a staff account, just
    // through the file instead of the learner's shelf.
    expect(read('src/components/store/BookStoreDesk.tsx')).toContain('void openFile(item)');

    // The embedded host must inherit the console's theme: pinning
    // data-bs-theme="light" painted a cream page inside a dark console.
    const host = read('src/components/institution/InstitutionEmbeddedScreen.tsx');
    expect(host, 'the embedded host hard-codes a theme again').not.toMatch(/data-bs-theme=["']/);
  });

  it('bridges the dense authoring tools onto the campus palette', () => {
    const css = read('src/styles/institutionPortalExtras.css');
    const start = css.indexOf('.inst-portal .inst-legacy');
    const end = css.indexOf('* Badges.');
    expect(start, 'the .inst-legacy bridge is gone').toBeGreaterThan(-1);
    expect(end, 'the bridge block lost its end marker').toBeGreaterThan(start);
    const bridge = css.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, '');

    // The legacy screens are shared with the platform admin console, so every
    // rule must stay inside the bridge class — no global restyle.
    const selectors = [...bridge.matchAll(/([^{}]+)\{/g)]
      .map((match) => match[1].trim())
      .filter((selector) => selector && !selector.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(20);
    for (const selector of selectors) {
      for (const piece of selector.split(',')) {
        expect(piece.trim(), `selector escaped the bridge: ${piece.trim()}`).toContain('.inst-legacy');
      }
    }

    // Surfaces, ink and the semantic accents all resolve to Registrar tokens,
    // so the tools follow dark mode instead of pinning a navy card.
    for (const token of ['--rg-surface', '--rg-ink', '--rg-good-soft', '--rg-warn-soft', '--rg-bad-soft']) {
      expect(bridge, `the bridge never maps ${token}`).toContain(token);
    }
    // Controls and nested cards must not keep their dark fills.
    expect(bridge).toContain('button[class]');
    expect(bridge).toContain('input[class]');
    expect(bridge).toContain('> section[class]');
  });

  it('keeps the account sheet skin inside its own class', () => {
    // The sheet is shared with the dark app. Every rule must be scoped to the
    // opt-in class, or a student's profile editor turns Registrar teal.
    const css = read('src/styles/institutionModalSkin.css');
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...stripped.matchAll(/([^{}]+)\{/g)]
      .map((match) => match[1].trim())
      .filter((selector) => selector && !selector.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(5);
    for (const selector of selectors) {
      for (const piece of selector.split(',')) {
        expect(piece.trim(), `unscoped account-sheet selector: ${piece.trim()}`).toContain('.inst-modal-skin');
      }
    }
    // …and only an institute account opts in.
    const modal = read('src/components/modals/ProfileModalDesk.tsx');
    expect(modal).toContain("currentUser.role === 'institution_admin' ? ' inst-modal-skin' : ''");
  });

  it('defines every status variant the console emits', () => {
    const css = read('src/styles/institutionPortalExtras.css');
    for (const variant of ['badge-good', 'badge-warn', 'badge-bad', 'badge-info', 'badge-soft']) {
      expect(css, `missing .${variant}`).toContain(`.inst-portal .${variant}`);
    }
    for (const variant of ['notice-ok', 'notice-bad', 'notice-warn']) {
      expect(css, `missing .${variant}`).toContain(`.notice.${variant}`);
    }
  });
});
