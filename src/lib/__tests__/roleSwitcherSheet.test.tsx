/**
 * @vitest-environment jsdom
 *
 * The mobile role switcher must survive being OPENED.
 *
 * Bug: `useState(pendingRole)` sat below `if (!isRoleSheetOpen) return null`, so
 * the component rendered 2 hooks while closed and 3 when the sheet opened.
 * React answers a growing hook list with "Rendered more hooks than during the
 * previous render" and unmounts the overlay. The sheet is only reachable from
 * the Navbar below 768 px, so the desktop sweeps (and jsdom's 1024 px viewport)
 * never opened it: the role switcher crashed on every phone.
 */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  isRoleSheetOpen: false,
  setIsRoleSheetOpen: vi.fn(),
  setIsAuthModalOpen: vi.fn(),
  switchRole: vi.fn(),
  setCurrentView: vi.fn(),
  currentExam: 'JEE Main',
  platformAdmin: false,
  currentUser: {
    id: 'user_1',
    name: 'Vidya Student',
    email: 'vidya@example.com',
    role: 'student',
    targetExam: 'JEE Main',
    schoolConnectId: 'SC-STU-12345678',
    linkedChildIds: [],
  },
}));

vi.mock('../../context/AppContext', () => ({ useApp: () => state }));

import { RoleSwitcherBottomSheet } from '../../components/layout/RoleSwitcherBottomSheet';

afterEach(() => {
  cleanup();
  state.isRoleSheetOpen = false;
});

describe('RoleSwitcherBottomSheet', () => {
  it('opens without changing the hook count', () => {
    const view = render(<RoleSwitcherBottomSheet />);
    // Closed: nothing to see (and the early return is exercised).
    expect(screen.queryByText('Student Aspirant')).toBeNull();

    state.isRoleSheetOpen = true;
    // A rules-of-hooks violation throws HERE, while re-rendering.
    expect(() => view.rerender(<RoleSwitcherBottomSheet />)).not.toThrow();
    expect(screen.getByText('Student Aspirant')).toBeTruthy();
    expect(screen.getByText('Faculty / Teacher')).toBeTruthy();
  });

  it('closes again without a hook-count change', () => {
    state.isRoleSheetOpen = true;
    const view = render(<RoleSwitcherBottomSheet />);
    expect(screen.getByText('Student Aspirant')).toBeTruthy();

    state.isRoleSheetOpen = false;
    expect(() => view.rerender(<RoleSwitcherBottomSheet />)).not.toThrow();
    expect(screen.queryByText('Student Aspirant')).toBeNull();
  });
});
