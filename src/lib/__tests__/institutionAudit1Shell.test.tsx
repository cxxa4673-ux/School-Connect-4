/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { InstitutionRailItem } from '../../components/institution/InstitutionPortalShell';

/**
 * The campus frame's own rules.
 *
 * The rail is the designation's menu: an item the account may not open must
 * not be rendered, because a visible-but-dead tab is worse than an absent one.
 * Everything else here is frame behaviour the template promises — collapse,
 * dark mode, `/` to search — and it has to survive React.
 */

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'admin-1',
    name: 'Eleanor Hughes',
    email: 'eleanor@example.com',
    role: 'institution_admin',
    accountType: 'institution',
    schoolConnectId: 'SC-INS-9001',
    instituteDesignation: 'principal' as string,
    avatar: '',
  },
  setCurrentView: vi.fn(),
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ currentUser: state.currentUser, setCurrentView: state.setCurrentView }),
}));

import InstitutionPortalShell from '../../components/institution/InstitutionPortalShell';

const ITEMS: InstitutionRailItem[] = [
  { id: 'overview', label: 'Dashboard', cap: null },
  { id: 'students', label: 'Students', count: 3, cap: 'C2' },
  { id: 'faculty', label: 'Faculty', cap: 'C4' },
  { id: 'batches', label: 'Batches', cap: 'C1' },
  { id: 'tests', label: 'Examinations', cap: 'C3' },
  { id: 'attendance', label: 'Attendance', cap: null },
  { id: 'timetable', label: 'Timetable', cap: null },
  { id: 'public-profile', label: 'Public profile', cap: 'C5' },
  { id: 'join-requests', label: 'Join requests', count: 2, cap: 'C5' },
  { id: 'settings', label: 'Settings', cap: 'C6' },
  { id: 'audit', label: 'Activity log', cap: 'C6' },
];

const renderShell = (overrides: Partial<React.ComponentProps<typeof InstitutionPortalShell>> = {}) =>
  render(
    <InstitutionPortalShell
      activeTab="overview"
      onTabChange={vi.fn()}
      institutionName="Harbourview Academy"
      institutionCode="SC-INS-9001"
      roleLabel="Principal"
      person={{ name: 'Eleanor Hughes', email: 'eleanor@example.com', initials: 'EH' }}
      sessionLabel="Kolkata · School"
      items={ITEMS}
      notifications={[]}
      onSearch={vi.fn()}
      {...overrides}
    >
      <p>tab body</p>
    </InstitutionPortalShell>,
  );

beforeEach(() => {
  window.localStorage.clear();
  document.body.innerHTML = '';
});

afterEach(cleanup);

describe('campus rail follows the designation', () => {
  it('offers every tab to a principal', () => {
    renderShell();
    for (const label of [
      'Dashboard',
      'Students',
      'Faculty',
      'Batches',
      'Examinations',
      'Attendance',
      'Timetable',
      'Public profile',
      'Join requests',
      'Settings',
      'Activity log',
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(label) }), label).toBeTruthy();
    }
  });

  it('hides faculty, the public listing and the audit log from a coordinator', () => {
    state.currentUser = { ...state.currentUser, instituteDesignation: 'coordinator' };
    renderShell();
    expect(screen.queryByRole('link', { name: /Faculty/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Public profile/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Activity log/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Students/ })).toBeTruthy();
    state.currentUser = { ...state.currentUser, instituteDesignation: 'principal' };
  });

  it('leaves an administrator with only the roster', () => {
    state.currentUser = { ...state.currentUser, instituteDesignation: 'administrator' };
    renderShell();
    expect(screen.getByRole('link', { name: /Students/ })).toBeTruthy();
    for (const absent of [/Faculty/, /Batches/, /Examinations/, /Settings/]) {
      expect(screen.queryByRole('link', { name: absent })).toBeNull();
    }
    state.currentUser = { ...state.currentUser, instituteDesignation: 'principal' };
  });
});

describe('frame behaviour', () => {
  it('reports the tab it wants and renders its body', () => {
    const onTabChange = vi.fn();
    renderShell({ onTabChange });
    fireEvent.click(screen.getByRole('link', { name: /Batches/ }));
    expect(onTabChange).toHaveBeenCalledWith('batches');
    expect(screen.getByText('tab body')).toBeTruthy();
  });

  it('remembers a collapsed rail', () => {
    renderShell();
    fireEvent.click(screen.getByLabelText('Toggle sidebar'));
    expect(window.localStorage.getItem('sc-institution-sidebar')).toBe('collapsed');
    fireEvent.click(screen.getByLabelText('Toggle sidebar'));
    expect(window.localStorage.getItem('sc-institution-sidebar')).toBe('expanded');
  });

  it('remembers dark mode on the portal container only', () => {
    const { container } = renderShell();
    const portal = container.querySelector('.inst-portal') as HTMLElement;
    expect(portal.getAttribute('data-bs-theme')).toBe('light');
    fireEvent.click(screen.getByLabelText('Switch to dark mode'));
    expect(portal.getAttribute('data-bs-theme')).toBe('dark');
    expect(window.localStorage.getItem('sc-institution-theme')).toBe('dark');
    // The app around the portal is untouched: the attribute is not on <html>.
    expect(document.documentElement.getAttribute('data-bs-theme')).toBeNull();
  });

  it('focuses the search on `/`', () => {
    renderShell();
    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement?.id).toBe('institution-search');
  });

  it('opens the notification menu without Bootstrap JS', () => {
    renderShell({
      notifications: [
        { id: 'n1', title: '2 students waiting to join', meta: 'Join requests', tone: 'warning', tab: 'join-requests' },
      ],
    });
    const toggle = screen.getByLabelText(/Notifications/);
    const menu = toggle.parentElement?.querySelector('.dropdown-menu') as HTMLElement;
    // Bootstrap's CSS hides a menu without `.show`; the markup is always there.
    expect(menu.className).not.toContain('show');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(menu.className).toContain('show');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('2 students waiting to join')).toBeTruthy();
  });

  it('closes the mobile drawer and open menus on Escape or mobile bottom-nav selection, and syncs theme changes', () => {
    const { container } = renderShell();
    const portal = container.querySelector('.inst-portal') as HTMLElement;
    const menuBtn = screen.getByLabelText('Open menu');
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');

    // Bottom-nav tap closes the off-canvas drawer immediately
    act(() => {
      window.dispatchEvent(
        new CustomEvent('sc:mobile-nav-select', {
          detail: { role: 'institution_admin', view: 'institution-tests', kind: 'tab', isHome: false },
        }),
      );
    });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    // Escape also closes menus/drawer
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    // Theme sync event from ProfileModalDesk updates the Registrar container
    act(() => {
      window.dispatchEvent(new CustomEvent('sc:institution-theme-change', { detail: { theme: 'dark' } }));
    });
    expect(portal.getAttribute('data-bs-theme')).toBe('dark');
  });
});
