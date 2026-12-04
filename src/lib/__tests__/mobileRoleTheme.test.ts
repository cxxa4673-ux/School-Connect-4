/**
 * @vitest-environment jsdom
 *
 * Guard rails for the role mobile theme.
 *
 * The theme is a colour table plus a stylesheet that spends it, so the failure
 * modes are structural, not visual: a role missing a token (it silently
 * inherits the PREVIOUS role's colour — the "sab roles ka theme mix" bug), the
 * light palette accidentally reusing a dark value (unreadable paper), a token
 * the stylesheet reads that the table never publishes, or a role's mobile
 * "home" drifting away from `ROLE_HOME` (a phone tab that bounces through the
 * permission guard). Each one is asserted here.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { UserRole } from '../../types';
import {
  ROLE_MOBILE_HOME,
  ROLE_MOBILE_THEME,
  ROLE_MOBILE_TOKEN_PREFIX,
  isMobileThemeRole,
  mobileThemeRole,
  roleMobileVariables,
} from '../mobileRoleTheme';
import { ROLE_HOME } from '../viewRoute';

const ROLES: UserRole[] = ['student', 'parent', 'teacher', 'institution_admin'];
const CSS = readFileSync(resolve(process.cwd(), 'src/styles/roleMobileTheme.css'), 'utf8');

describe('role mobile theme — palette completeness', () => {
  it.each(ROLES)('%s ke paas dark aur light dono me poora palette hai', (role) => {
    for (const mode of ['dark', 'light'] as const) {
      const palette = ROLE_MOBILE_THEME[mode][role];
      const values = Object.values(palette);
      // Every token is a real colour: an empty string would render as the
      // parent element's colour, which is how role leakage looked.
      for (const [token, value] of Object.entries(palette)) {
        expect(value, `${mode}/${role}/${token}`).toMatch(/^(#[0-9a-f]{3,8}|rgba?\()/i);
      }
      expect(values.length).toBeGreaterThanOrEqual(13);
      // The on-brand ink must not equal the brand fill (invisible label).
      expect(palette.onBrand.toLowerCase()).not.toBe(palette.brand.toLowerCase());
      expect(palette.onAccent.toLowerCase()).not.toBe(palette.accent.toLowerCase());
    }
  });

  it('har role ka brand doosre role se alag hai (chaar identity, ek nahi)', () => {
    for (const mode of ['dark', 'light'] as const) {
      const brands = ROLES.map((role) => ROLE_MOBILE_THEME[mode][role].brand.toLowerCase());
      expect(new Set(brands).size).toBe(4);
    }
  });

  it('light palette dark ki copy nahi hai (paper theme asli me alag hai)', () => {
    for (const role of ROLES) {
      const dark = ROLE_MOBILE_THEME.dark[role];
      const light = ROLE_MOBILE_THEME.light[role];
      expect(light.canvas.toLowerCase(), role).not.toBe(dark.canvas.toLowerCase());
      expect(light.surface.toLowerCase(), role).not.toBe(dark.surface.toLowerCase());
      expect(light.ink.toLowerCase(), role).not.toBe(dark.ink.toLowerCase());
    }
  });
});

describe('role mobile theme — CSS contract', () => {
  it('stylesheet sirf wahi tokens padhta hai jo table publish karti hai', () => {
    const published = new Set(
      Object.keys(roleMobileVariables('student', 'dark')).map((name) => name.replace(/^--/, '')),
    );
    const used = new Set([...CSS.matchAll(/var\(\s*(--rm-[a-z-]+)/g)].map((match) => match[1].replace(/^--/, '')));
    expect(used.size).toBeGreaterThan(5);
    for (const token of used) {
      // `--rm-tap-min` and `--rm-focus-ring` are derived in the stylesheet
      // itself (section 0); everything else must come from the JS table.
      if (token === 'rm-tap-min' || token === 'rm-focus-ring') continue;
      expect(published.has(token), `CSS uses ${token} but the table never publishes it`).toBe(true);
    }
  });

  it('theme phone tak seemit hai — desktop breakpoint par skin nahi badalta', () => {
    // Every rule block lives under a max-width gate; a stray desktop rule
    // would repaint the laptop layouts this change is not allowed to touch.
    const mediaQueries = [...CSS.matchAll(/@media\s*\(max-width:\s*([\d.]+)px\)/g)].map((m) => Number(m[1]));
    expect(mediaQueries.length).toBeGreaterThan(3);
    for (const width of mediaQueries) expect(width).toBeGreaterThanOrEqual(767.98);
  });

  it('har role ka apna section hai (student/parent/teacher/institution)', () => {
    for (const role of ROLES) {
      expect(CSS).toContain(`html[data-role-mobile="${role}"]`);
    }
  });

  it('consoles ke mobile strips safe-area aur aria-current dono handle karte hain', () => {
    for (const bar of ['.gb-mobile-tabs', '.inst-mobile-tabs']) {
      expect(CSS).toContain(bar);
    }
    expect(CSS).toContain('env(safe-area-inset-bottom');
    expect(CSS).toContain('[aria-current="page"]');
  });
});

describe('role mobile theme — runtime helpers', () => {
  it('mobileThemeRole unknown role ko student par girata hai, crash nahi karta', () => {
    expect(isMobileThemeRole('student')).toBe(true);
    expect(isMobileThemeRole('principal')).toBe(false);
    expect(isMobileThemeRole(null)).toBe(false);
    expect(mobileThemeRole('principal')).toBe('student');
    expect(mobileThemeRole(undefined)).toBe('student');
  });

  it('variable names ek hi prefix use karte hain aur palette se aate hain', () => {
    const variables = roleMobileVariables('parent', 'light');
    const palette = ROLE_MOBILE_THEME.light.parent as unknown as Record<string, string>;
    for (const [name, value] of Object.entries(variables)) {
      expect(name.startsWith(ROLE_MOBILE_TOKEN_PREFIX)).toBe(true);
      // The published token name must be the camel-cased palette key, so a
      // rename in one place cannot leave the stylesheet reading a stale name.
      const key = name
        .replace(/^--rm-/, '')
        .replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
      expect(value, name).toBe(palette[key]);
    }
  });

  it('har role ka mobile home ROLE_HOME se match karta hai (tab bounce na kare)', () => {
    for (const role of ROLES) {
      expect(ROLE_MOBILE_HOME[role].view).toBe(ROLE_HOME[role]);
    }
  });
});

describe('role mobile theme — hook source', () => {
  it('hook sirf signed-in role par attributes lagata hai aur sign-out par hata deta hai', () => {
    const hook = readFileSync(resolve(process.cwd(), 'src/hooks/useRoleMobileTheme.ts'), 'utf8');
    expect(hook).toContain('isAuthenticated');
    expect(hook).toContain('ROLE_MOBILE_ROOT_ATTRIBUTE');
    // The cleanup is what stops a signed-out browser inheriting the last
    // role's colours on the sign-in screen.
    expect(hook).toMatch(/removeAttribute\(ROLE_MOBILE_ROOT_ATTRIBUTE\)/);
    expect(hook).toContain('roleMobileVariables(role, mode)');
  });
});

describe('role mobile theme — har role ko phone navigation milti hai', () => {
  /**
   * A role's phone bar is assembled in three places: the shared bar (student,
   * parent), the faculty desk's own bar (teacher) and the campus console's own
   * bar (institution). This file asserts the two consoles actually MOUNT their
   * bar and that the shared bar is not hidden for the roles that need it — the
   * exact regression that left a teacher with no one-tap navigation.
   */
  const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

  it('faculty desk apni phone bar mount karta hai aur desk usay wire karta hai', () => {
    const shell = read('src/components/teacher/TeacherPortalShell.tsx');
    const dashboard = read('src/components/dashboard/TeacherDashboard.tsx');
    expect(shell).toContain('<TeacherMobileTabs');
    expect(shell).toContain('mobileTabs');
    expect(dashboard).toContain('mobileTabs={{');
    // The library/store destinations are embedded views, not desk tabs.
    expect(dashboard).toContain("setCurrentView('ncert' as never)");
    expect(dashboard).toContain("setCurrentView('book-store')");
  });

  it('campus console apni phone bar mount karta hai, cap-filtered rail se', () => {
    const shell = read('src/components/institution/InstitutionPortalShell.tsx');
    expect(shell).toContain('<InstitutionMobileTabs');
    expect(shell).toContain('items={items}');
    const bar = read('src/components/institution/InstitutionMobileTabs.tsx');
    // A designation that may not open a tab must not be offered it.
    expect(bar).toContain('const allowed = new Set(items.map((item) => item.id));');
    expect(bar).toContain('PRIORITY.filter((tab) => allowed.has(tab))');
  });

  it('shared bar parent ke liye Library nahi dikhata (role allow-list ke against nahi)', () => {
    const bar = read('src/components/layout/MobileBottomNavigation.tsx');
    expect(bar).toContain("isViewAllowedForRole(libraryTab.view, currentUser.role)");
    expect(bar).toContain("institution-settings");
  });

  it('AppShell theme hook ko har branch se pehle call karta hai', () => {
    const app = read('src/App.tsx');
    expect(app).toContain("import './styles/roleMobileTheme.css'");
    expect(app).toContain('useRoleMobileTheme();');
    // The hook must be declared before the early-return branches, i.e. above
    // the first `if (isAuthLoading)` gate.
    const hookAt = app.indexOf('useRoleMobileTheme();');
    const firstGate = app.indexOf('if (isAuthLoading)');
    expect(hookAt).toBeGreaterThan(0);
    expect(hookAt).toBeLessThan(firstGate);
  });
});
