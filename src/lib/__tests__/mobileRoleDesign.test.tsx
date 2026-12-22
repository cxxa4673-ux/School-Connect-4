/**
 * @vitest-environment jsdom
 *
 * Phone layout: the tab rail under the faculty/campus headers, and the parent
 * classroom pages (which used to render only inside the desktop shell).
 */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'p1', role: 'parent' }, toggleSidebar: vi.fn(), setIsProfileModalOpen: vi.fn(), setCurrentView: vi.fn() }),
  useOptionalApp: () => null,
}));

import { TeacherMobileHeader } from '../../components/mobile/TeacherMobileHeader';
import { InstitutionMobileHeader } from '../../components/mobile/InstitutionMobileHeader';
import { ParentOverview } from '../../components/dashboard/ParentOverview';

const noop = () => {};

afterEach(() => {
  cleanup();
  window.innerWidth = 1024;
});

describe('phone role layouts', () => {
  it.each([
    ['Teacher modules', TeacherMobileHeader],
    ['Campus modules', InstitutionMobileHeader],
  ] as const)('%s rail switches tabs', (label, Header) => {
    const onSelectTab = vi.fn();
    const props: any = {
      title: 'Desk', campusName: 'Campus', initials: 'AB', theme: 'dark', onToggleTheme: noop,
      onOpenDrawer: noop, onOpenProfile: noop, activeTab: 'overview', onSelectTab,
      tabs: [{ id: 'overview', label: 'Dashboard' }, { id: 'attendance', label: 'Attendance' }],
    };
    render(<Header {...props} />);
    expect(screen.getByRole('navigation', { name: label })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Attendance' }));
    expect(onSelectTab).toHaveBeenCalledWith('attendance');
  });

  it('opens a classroom page from the parent quick links on a phone', () => {
    window.innerWidth = 390;
    const props: any = {
      linkedId: null, childName: '', roster: [], nameForChild: () => '', attempts: [],
      syllabusPercent: 0, doneTopics: 0, totalTopics: 0, avgAccuracy: 0, testDays: 0, syncLabel: '',
      pendingRequests: 0, chatError: null, reportBusy: false,
    };
    render(<ParentOverview {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Attendance' }));
    expect(screen.getAllByText('Attendance Record').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Quick links')).toBeTruthy();
  });
});
