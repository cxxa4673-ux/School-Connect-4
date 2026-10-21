import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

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
    const block = css.slice(css.indexOf('.inst-portal .inst-embedded.gb-portal'));
    const remap = block.slice(0, block.indexOf('/* The desk sheet brings'));
    // The embedded page must follow the console's dark mode, so its core
    // tokens may only point at the Registrar tokens — never at hex values.
    for (const token of ['--bg:', '--surface:', '--ink:', '--line:', '--brand:']) {
      const line = remap.split('\n').find((entry) => entry.trim().startsWith(token));
      expect(line, `${token} is missing from the embedded remap`).toBeTruthy();
      expect(line, `${token} hard-codes a colour`).toMatch(/var\(--rg-/);
    }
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
