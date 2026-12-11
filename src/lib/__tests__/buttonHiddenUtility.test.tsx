/**
 * @vitest-environment jsdom
 *
 * A caller's `hidden` must actually hide a Button / Chip.
 *
 * This is the regression guard for the phone-navbar breakage: the shared
 * `Button` base recipe carries `inline-flex`, and Tailwind v4 emits
 * `.inline-flex` AFTER `.hidden` in the stylesheet (verified against the built
 * CSS — `.hidden` lands first, `.inline-flex` a few hundred bytes later). Equal
 * specificity means the later rule wins, so `class="inline-flex … hidden"`
 * rendered `display:inline-flex` at EVERY breakpoint: stacking the caller's
 * token could never hide the control.
 *
 * The navbar declares six controls as `className="hidden md:inline-flex"` (or
 * `hidden lg:inline-flex`), so on a 360–412px phone they all stayed visible,
 * the header's flex row squeezed them to a few pixels, and each label wrapped
 * one character per line into the overlapping garble that was reported — while
 * the bottom tab bar (a plain `<nav>`, no base display class) hid correctly.
 *
 * The primitive now drops its base display token when the caller asks for
 * `hidden`, so:
 *   - below the breakpoint the control is `display:none`;
 *   - from the breakpoint up, `md:inline-flex` still wins (breakpoint rules are
 *     emitted after every base utility).
 */
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import type { UserProfile } from '../../types';

// The navbar is the surface that broke, so it is rendered for real here (the
// same mocking shape the bottom-bar suite uses) rather than only inspected as
// source text.
const navbarState = vi.hoisted(() => ({
  currentUser: {
    id: 'u_real_1',
    name: 'Kartik Singh',
    email: 'kartik@example.com',
    role: 'student',
    accountType: 'independent',
    schoolConnectId: 'SC-STU-6890',
    targetExam: 'SSC CGL',
    createdAt: '2026-01-01T00:00:00.000Z',
  } as unknown as UserProfile,
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    currentUser: navbarState.currentUser,
    currentView: 'dashboard',
    switchRole: vi.fn(),
    currentExam: 'SSC CGL',
    setCurrentExam: vi.fn(),
    enrollExam: vi.fn(),
    availableExams: ['SSC CGL', 'JEE Main'],
    setCurrentView: vi.fn(),
    isSidebarOpen: false,
    setIsSidebarOpen: vi.fn(),
    toggleSidebar: vi.fn(),
    isAIAssistantOpen: false,
    setIsAIAssistantOpen: vi.fn(),
    setIsProfileModalOpen: vi.fn(),
    setIsAuthModalOpen: vi.fn(),
    setIsRoleSheetOpen: vi.fn(),
    isAuthenticated: true,
    logoutAccount: vi.fn(),
    childDisplayName: 'Aarav',
    institution: null,
    platformAdmin: false,
    dailyGoals: [],
  }),
}));

vi.mock('../../context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn(), setTheme: vi.fn() }),
}));

import { Navbar } from '../../components/layout/Navbar';

/**
 * Tailwind v4's display utilities, in stylesheet order. Everything after
 * `.hidden` beats a stacked `hidden` (equal specificity, later rule). `hidden`
 * itself is at index 3 — see dist/assets/*.css from `npm run build`.
 */
const DISPLAY_UTILITIES_IN_ORDER = [
  'contents',
  'block',
  'flex',
  'grid',
  'hidden',
  'inline',
  'inline-block',
  'inline-flex',
  'table',
];
const BEATS_HIDDEN = DISPLAY_UTILITIES_IN_ORDER.slice(
  DISPLAY_UTILITIES_IN_ORDER.indexOf('hidden') + 1
);

const classTokens = (el: Element): string[] => Array.from(el.classList);

const renderButton = (className: string, extra: Record<string, unknown> = {}) => {
  const { container } = render(
    <Button className={className} {...extra}>
      Connect AI
    </Button>
  );
  return container.querySelector('button')!;
};

const renderGlyphButton = (className: string) => {
  const { container } = render(
    <Button className={className} data-glyph-cell="">
      <span className="w-6 h-6" />
    </Button>
  );
  return container.querySelector('button')!;
};

afterEach(cleanup);

describe('Button — a caller\'s `hidden` wins over the base display token', () => {
  it('drops the base `inline-flex` for a `hidden md:inline-flex` control', () => {
    const btn = renderButton('hidden md:inline-flex');
    const tokens = classTokens(btn);
    // The caller's utilities are intact…
    expect(tokens).toContain('hidden');
    expect(tokens).toContain('md:inline-flex');
    // …and nothing that Tailwind emits after `.hidden` survives to defeat it.
    for (const utility of BEATS_HIDDEN) {
      expect(tokens).not.toContain(utility);
    }
  });

  it('keeps the rest of the base recipe — only the display token is dropped', () => {
    const btn = renderButton('hidden md:inline-flex');
    const tokens = classTokens(btn);
    for (const kept of ['relative', 'items-center', 'justify-center', 'rounded-md', 'font-semibold', 'whitespace-nowrap']) {
      expect(tokens).toContain(kept);
    }
  });

  it('still hides a control that re-shows at a later breakpoint', () => {
    const btn = renderButton('hidden lg:inline-flex');
    expect(classTokens(btn)).toContain('hidden');
    expect(classTokens(btn)).toContain('lg:inline-flex');
    for (const utility of BEATS_HIDDEN) {
      expect(classTokens(btn)).not.toContain(utility);
    }
  });

  it('leaves the base `inline-flex` alone when the caller does not hide the control', () => {
    const plain = renderButton('min-w-0');
    expect(classTokens(plain)).toContain('inline-flex');
    expect(classTokens(plain)).not.toContain('hidden');
  });

  it('leaves the base `inline-flex` alone for a `md:hidden`-only caller', () => {
    // Nothing to override below the breakpoint, so the base stays — and
    // `md:hidden` (emitted after every base utility) still hides it from md up.
    const btn = renderButton('shrink-0 md:hidden');
    const tokens = classTokens(btn);
    expect(tokens).toContain('md:hidden');
    expect(tokens).toContain('inline-flex');
  });

  it('applies the same rule to a glyph cell (its own base recipe)', () => {
    const btn = renderGlyphButton('hidden md:inline-flex');
    const tokens = classTokens(btn);
    expect(tokens).toContain('hidden');
    for (const utility of BEATS_HIDDEN) {
      expect(tokens).not.toContain(utility);
    }
  });
});

describe('Chip — a caller\'s `hidden` wins over the base display token', () => {
  it('drops the base `inline-flex` for a hidden chip', () => {
    const { container } = render(
      <Chip className="hidden md:inline-flex" selected={false}>
        Filter
      </Chip>
    );
    const tokens = classTokens(container.querySelector('button')!);
    expect(tokens).toContain('hidden');
    for (const utility of BEATS_HIDDEN) {
      expect(tokens).not.toContain(utility);
    }
  });

  it('keeps the base `inline-flex` for an ordinary chip', () => {
    const { container } = render(<Chip>Filter</Chip>);
    expect(classTokens(container.querySelector('button')!)).toContain('inline-flex');
  });
});

describe('Navbar — the phone header contract', () => {
  // The primitive fix is the load-bearing change; this pins the call sites so
  // nobody "tidies" the responsive classes away and silently re-opens the bug.
  const navbarPath = join(
    dirname(fileURLToPath(import.meta.url)),
    '../../components/layout/Navbar.tsx'
  );
  const source = readFileSync(navbarPath, 'utf8');

  it('declares the desktop-only header controls as hidden', () => {
    // Brand lockup, streak pill, parent pill, ID pill, Connect AI, theme toggle.
    const hiddenDeclarations = source.match(/className="hidden (?:md|lg):inline-flex[^"]*"/g) ?? [];
    expect(hiddenDeclarations.length).toBeGreaterThanOrEqual(6);
  });

  it('keeps the phone location title out of the global navbar', () => {
    // Role mobile headers (StudentMobileDashboard, TeacherMobileHeader,
    // InstitutionMobileHeader, AdminMobileHeader, ParentDashboard) own the
    // phone title now — the legacy centred md:hidden bar collided with them,
    // so the global Navbar must not carry one anymore.
    expect(source).not.toContain('MOBILE_VIEW_TITLES');
  });

  it('renders the desktop-only controls without a display token that beats `hidden`', () => {
    // End-to-end on the real component: every control the phone header must not
    // show (brand lockup, ID pill, Connect AI, theme toggle) has to come out of
    // the DOM as `hidden …` with no bare display utility stacked on top —
    // otherwise Tailwind v4's ordering keeps it visible on a 360px phone.
    const { container } = render(<Navbar />);
    const hiddenButtons = Array.from(container.querySelectorAll('button')).filter((btn) =>
      btn.classList.contains('hidden')
    );
    expect(hiddenButtons.length).toBeGreaterThanOrEqual(4);
    for (const btn of hiddenButtons) {
      for (const utility of BEATS_HIDDEN) {
        expect(btn.classList.contains(utility)).toBe(false);
      }
    }
  });

  it('still renders the phone header: hamburger, avatar, sign-out (no location title)', () => {
    const { container, getByLabelText } = render(<Navbar />);
    expect(container.querySelector('#sidebar-hamburger-toggle-button')).not.toBeNull();
    expect(getByLabelText('Toggle Side Navigation Bar')).not.toBeNull();
    expect(getByLabelText('Sign Out')).not.toBeNull();
    expect(getByLabelText(/Edit profile for/)).not.toBeNull();
    // The centred location title moved to the role mobile headers — the global
    // Navbar must not print one (it collided with those headers at <768px).
    expect(container.textContent).not.toContain('Dashboard');
  });
});
