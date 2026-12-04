/**
 * Role-aware mobile theming — ONE table for every phone surface.
 *
 * WHY THIS EXISTS
 * ---------------
 * Each role in this app paints its own desktop palette: the student canvas is
 * midnight blue with cyan/sky accents, the parent portal is warm paper with a
 * gold accent, the faculty desk (Gradebook) is cream with a forest brand, and
 * the campus console is cool grey with a deep teal. On a phone those palettes
 * used to reach ONLY the role's own dashboard: the shared Navbar, the mobile
 * tab bar, the drawer, the secondary-page header and the role consoles' mobile
 * strips stayed generic slate — so a parent's phone signed in as a parent and
 * then looked like a student's (or like a staff tool), and the bottom tab bar's
 * active pill was student-blue on every role.
 *
 * This module is the mobile half of the role system. It publishes a small set
 * of CSS custom properties (prefixed `--rm-`, "role mobile") on `<html>` from
 * the signed-in role, and the mobile stylesheet
 * (`src/styles/roleMobileTheme.css`) spends them on the shared chrome. The CSS
 * therefore never needs a Tailwind variant per role, and a role's colour is
 * written down exactly once — here, next to the token names — instead of being
 * re-typed in five components.
 *
 * DESIGN RULES (do not regress):
 *  - The values are the DESKTOP palettes. The desktop radii, fonts and layouts
 *    are not copied into the phone; this file chooses a phone-appropriate
 *    rhythm (compact header, larger tap targets) but keeps the same identity.
 *  - A role token never depends on another role's token. Each entry below is
 *    self-describing (surface, ink, line, brand, brand-soft, on-brand, accent)
 *    so a broken/missing entry can never leak the previous role's colour.
 *  - Light mode is a full second palette, not an inversion: `html.light` picks
 *    `light` from the same table, because a darkened brand hue is unreadable
 *    on the paper canvas the desktop light theme uses.
 *  - The tokens are also exposed on `body[data-mobile-role]` (via a cascade
 *    rule in the stylesheet) so role consoles that are teleported into a
 *    portal/dialog still resolve them.
 */

import type { UserRole } from '../types';
import type { AppView } from '../context/AppContext';

/** The palette a role's phone chrome paints with. */
export interface RoleMobilePalette {
  /** Page/canvas behind the content column. */
  canvas: string;
  /** The header bar + bottom tab bar + drawer surface. */
  surface: string;
  /** Raised fill inside the surface (chips, the active tab pill's track). */
  surfaceRaised: string;
  /** Hairline border that separates the chrome from content. */
  line: string;
  /** Strong border for controls that must be visible on the surface. */
  lineStrong: string;
  /** Primary ink on the surface. */
  ink: string;
  /** Secondary ink (labels, view titles). */
  inkMuted: string;
  /** The role's brand: active tab, focal control, AI orb. */
  brand: string;
  /** A soft brand tint for the active tab's fill. */
  brandSoft: string;
  /** Ink that sits ON `brand` (a solid fill). */
  onBrand: string;
  /** The role's second accent, used sparingly (badges, progress). */
  accent: string;
  /** Ink for the `accent` badge fill. */
  onAccent: string;
  /** Shadow tint under the bars, so a light bar still separates from the page. */
  shadow: string;
}

export type RoleMobileMode = 'dark' | 'light';

/**
 * The role mobile theme table.
 *
 * Colours are copied from the role's own desktop source of truth (file given
 * per entry) rather than invented, so the phone reads as the same product:
 *   student  → src/components/layout/RoleSidebar.css (--rs-*)
 *   parent   → src/components/dashboard/ParentOverview.css (--po-*)
 *   teacher  → src/styles/teacherPortal.css (.gb-portal --brand/--side-*)
 *   institution → src/styles/institutionPortal.css (.inst-portal --rg-*)
 * The desktop AI panel's per-role brand (src/styles/aiAssistant.css) is
 * matched too, so the phone's AI orb is the same colour as the panel it opens.
 */
export const ROLE_MOBILE_THEME: Record<RoleMobileMode, Record<UserRole, RoleMobilePalette>> = {
  dark: {
    student: {
      canvas: '#030c1b',
      surface: '#071426',
      surfaceRaised: '#0d2036',
      line: '#1b2f4a',
      lineStrong: '#253b55',
      ink: '#edf5ff',
      inkMuted: '#a5b8ce',
      brand: '#62cfff',
      brandSoft: '#103959',
      onBrand: '#04191f',
      accent: '#a9c8ff',
      onAccent: '#04101f',
      shadow: 'rgba(2, 8, 20, 0.55)',
    },
    parent: {
      canvas: '#101921',
      surface: '#15212a',
      surfaceRaised: '#22313b',
      line: '#2c3a44',
      lineStrong: '#3a4a51',
      ink: '#f5f1e9',
      inkMuted: '#bec7c8',
      brand: '#f4c576',
      brandSoft: '#493b2a',
      onBrand: '#21170a',
      accent: '#86d6a9',
      onAccent: '#06231a',
      shadow: 'rgba(6, 12, 16, 0.55)',
    },
    teacher: {
      canvas: '#111714',
      surface: '#15201b',
      surfaceRaised: '#1d2621',
      line: '#2c3832',
      lineStrong: '#3a4841',
      ink: '#ede6d6',
      inkMuted: '#9ea79f',
      brand: '#83c9a2',
      brandSoft: '#1f3a2d',
      onBrand: '#0d1f16',
      accent: '#ee9d79',
      onAccent: '#1d0f08',
      shadow: 'rgba(5, 10, 8, 0.55)',
    },
    institution_admin: {
      canvas: '#0f1516',
      surface: '#131f1f',
      surfaceRaised: '#1b2626',
      line: '#293838',
      lineStrong: '#374a4a',
      ink: '#e8f1f1',
      inkMuted: '#95a5a5',
      brand: '#6fc9c3',
      brandSoft: '#123637',
      onBrand: '#04201f',
      accent: '#efb342',
      onAccent: '#231603',
      shadow: 'rgba(3, 10, 10, 0.55)',
    },
  },
  light: {
    student: {
      canvas: '#eef4fa',
      surface: '#ffffff',
      surfaceRaised: '#f2f7fd',
      line: '#d8e3f0',
      lineStrong: '#c3d3e4',
      ink: '#172c47',
      inkMuted: '#526880',
      brand: '#036eaa',
      brandSoft: '#e2f2ff',
      onBrand: '#ffffff',
      accent: '#1d4ed8',
      onAccent: '#ffffff',
      shadow: 'rgba(23, 44, 71, 0.1)',
    },
    parent: {
      canvas: '#f6f0e6',
      surface: '#fdfbf7',
      surfaceRaised: '#f6efe3',
      line: '#eae1d3',
      lineStrong: '#dbcbb6',
      ink: '#29231e',
      inkMuted: '#6d655c',
      brand: '#875614',
      brandSoft: '#fbead2',
      onBrand: '#ffffff',
      accent: '#0e6f4d',
      onAccent: '#ffffff',
      shadow: 'rgba(41, 35, 30, 0.1)',
    },
    teacher: {
      canvas: '#f3ede1',
      surface: '#fffcf5',
      surfaceRaised: '#f6efe2',
      line: '#e4dac7',
      lineStrong: '#d4c7ae',
      ink: '#1e2a23',
      inkMuted: '#5f6961',
      brand: '#1d5a41',
      brandSoft: '#e1ece3',
      onBrand: '#fdf8ec',
      accent: '#a64a28',
      onAccent: '#fffaf2',
      shadow: 'rgba(30, 42, 35, 0.12)',
    },
    institution_admin: {
      canvas: '#eef3f3',
      surface: '#fdfefe',
      surfaceRaised: '#edf3f3',
      line: '#d9e5e5',
      lineStrong: '#c5d5d5',
      ink: '#142424',
      inkMuted: '#4f6363',
      brand: '#0e5e61',
      brandSoft: '#dcecec',
      onBrand: '#ffffff',
      accent: '#8a5a00',
      onAccent: '#fffaf2',
      shadow: 'rgba(20, 36, 36, 0.1)',
    },
  },
};

/** Tokens newer than this table (older Chromium/WebViews) fall back gracefully. */
export const ROLE_MOBILE_TOKEN_PREFIX = '--rm-';

/**
 * The CSS custom properties for one role in one mode.
 *
 * Exported so the stylesheet's design-audit script and the preview page can
 * read the SAME numbers without duplicating them in a second table.
 */
export function roleMobileVariables(role: UserRole, mode: RoleMobileMode): Record<string, string> {
  const palette = ROLE_MOBILE_THEME[mode][role];
  return {
    '--rm-canvas': palette.canvas,
    '--rm-surface': palette.surface,
    '--rm-surface-raised': palette.surfaceRaised,
    '--rm-line': palette.line,
    '--rm-line-strong': palette.lineStrong,
    '--rm-ink': palette.ink,
    '--rm-ink-muted': palette.inkMuted,
    '--rm-brand': palette.brand,
    '--rm-brand-soft': palette.brandSoft,
    '--rm-on-brand': palette.onBrand,
    '--rm-accent': palette.accent,
    '--rm-on-accent': palette.onAccent,
    '--rm-shadow': palette.shadow,
  };
}

/** Where the theme is published: the root element, so every fixed layer reads it. */
export const ROLE_MOBILE_ROOT_ATTRIBUTE = 'data-role-mobile';

/**
 * The role's mobile "home" destination and label.
 *
 * Kept beside the palette so the phone's Home tab, the drawer's first entry and
 * a refused deep link cannot disagree about where "home" is for a role. The
 * values mirror `ROLE_HOME` in viewRoute.ts (that module owns the permission
 * rule; this one owns presentation, and a test pins them together).
 */
export const ROLE_MOBILE_HOME: Record<UserRole, { view: AppView; label: string; barLabel: string }> = {
  student: { view: 'dashboard', label: 'Dashboard', barLabel: 'Home' },
  parent: { view: 'parent-mirror', label: 'Child Overview', barLabel: 'Child' },
  teacher: { view: 'teacher-portal', label: 'Faculty Desk', barLabel: 'Faculty' },
  institution_admin: { view: 'institution-portal', label: 'Campus', barLabel: 'Campus' },
};

/** True for the four roles the app ships; guards a malformed session role. */
export function isMobileThemeRole(role: string | null | undefined): role is UserRole {
  return role === 'student' || role === 'parent' || role === 'teacher' || role === 'institution_admin';
}

/** Resolve a possibly-unknown role to a palette role (student is the app default). */
export function mobileThemeRole(role: string | null | undefined): UserRole {
  return isMobileThemeRole(role) ? role : 'student';
}
