/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  platformAdmin: true,
  platformAdminPreview: false,
  currentUser: { id: 'owner-1', name: 'Asha Owner', email: 'asha@example.test', role: 'student' },
  setCurrentView: vi.fn(),
  logoutAccount: vi.fn(),
  theme: 'dark',
  toggleTheme: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => state,
  ROLE_HOME: { student: 'dashboard', parent: 'parent-mirror', teacher: 'teacher-portal', institution_admin: 'institution-portal' },
}));
vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({ theme: state.theme, toggleTheme: state.toggleTheme, setTheme: vi.fn() }),
}));
vi.mock('../AdminOverviewPanel', () => ({ AdminOverviewPanel: () => <div>Overview content</div> }));
vi.mock('../AdminAnalyticsPanel', () => ({ AdminAnalyticsPanel: () => <div>Analytics content</div> }));
vi.mock('../AdminBadgesPanel', () => ({ AdminBadgesPanel: () => <div>Institute controls</div> }));
vi.mock('../AdminCommercePanel', () => ({ AdminCommercePanel: () => <div data-testid="admin-commerce-panel">Protected store workflows</div> }));
vi.mock('../AdminUserDirectory', () => ({ AdminUserDirectory: () => <div data-testid="admin-user-directory">Protected account lookup</div> }));
vi.mock('../AdminReviewModerationPanel', () => ({ AdminReviewModerationPanel: () => <div data-testid="admin-review-moderation">Public institute review moderation</div> }));
vi.mock('../AdminAuditPanel', () => ({ AdminAuditPanel: () => <div data-testid="admin-audit-panel">Commerce audit history</div> }));
vi.mock('../AdminQuestionBankPanel', () => ({ AdminQuestionBankPanel: () => <div>Question bank controls</div> }));
vi.mock('../AdminTestComposerPanel', () => ({ AdminTestComposerPanel: () => <div>Test composer controls</div> }));
vi.mock('../AdminNotesPublisherPanel', () => ({ AdminNotesPublisherPanel: () => <div>Notes publisher controls</div> }));
vi.mock('../BulkContentUpload', () => ({ BulkContentUpload: () => <div>Bulk upload controls</div> }));
vi.mock('../ExamClassManager', () => ({ ExamClassManager: () => <div>Exam catalog controls</div> }));
vi.mock('../QuestionBankManager', () => ({ QuestionBankManager: () => <div>Question bank installer</div> }));
vi.mock('../SyllabusStudio', () => ({ SyllabusStudio: () => <div>Syllabus controls</div> }));
vi.mock('../AdminSystemHealthPanel', () => ({ AdminSystemHealthPanel: () => <div>System health controls</div> }));
vi.mock('../AdminNotificationsPanel', () => ({ AdminNotificationsPanel: () => <div data-testid="notifications-panel">Role-targeted notification composer</div> }));

import { AdminConsoleView } from '../AdminConsoleView';

beforeEach(() => {
  state.platformAdmin = true;
  state.platformAdminPreview = false;
  state.currentUser = { id: 'owner-1', name: 'Asha Owner', email: 'asha@example.test', role: 'student' };
  state.setCurrentView.mockReset();
  state.logoutAccount.mockReset();
  state.theme = 'dark';
  state.toggleTheme.mockReset();
});

afterEach(cleanup);

describe('platform admin workspace navigation', () => {
  it('opens a dedicated owner workspace with a live overview by default', () => {
    render(<AdminConsoleView />);
    expect(screen.getByTestId('platform-admin-workspace')).toBeTruthy();
    expect(screen.getByText('Overview content')).toBeTruthy();
    expect(screen.getByText('Platform admin')).toBeTruthy();
  });

  it('keeps a theme switch available in the standalone admin workspace', () => {
    render(<AdminConsoleView />);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(state.toggleTheme).toHaveBeenCalledTimes(1);
  });

  it('describes the protected diagnostics checks without implying the API is missing', () => {
    render(<AdminConsoleView />);
    fireEvent.click(screen.getByRole('button', { name: /Insights/ }));

    expect(screen.getByText(/Diagnostics report configuration, connectivity, and read-only database or storage probes/)).toBeTruthy();
    expect(screen.getByText(/They do not perform sign-ins, charges, email sends, or transfers/)).toBeTruthy();
    expect(screen.queryByText(/protected diagnostics APIs are added/)).toBeNull();
  });

  it('groups the former long tab list into a short sidebar and opens Store & payments workflows', () => {
    render(<AdminConsoleView />);
    const nav = screen.getByRole('navigation', { name: 'Admin sections' });
    expect(nav.querySelectorAll('button')).toHaveLength(6);
    expect(nav.className).not.toMatch(/overflow-x-auto/);

    fireEvent.click(screen.getByRole('button', { name: /Operations/ }));
    fireEvent.click(screen.getByRole('button', { name: /Store & payments/ }));
    expect(screen.getByTestId('admin-commerce-panel')).toBeTruthy();
    expect(screen.getByText('Protected store workflows')).toBeTruthy();
  });

  it('opens the role-targeted notification sender from Communications', () => {
    render(<AdminConsoleView />);
    fireEvent.click(screen.getByRole('button', { name: /Communications/ }));
    expect(screen.getByText(/landing pages, FAQs, or legal copy/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Website & notices/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Notices & notifications/ }));
    expect(screen.getByTestId('notifications-panel')).toBeTruthy();
  });

  it('opens the protected user account lookup inside the People workspace', () => {
    render(<AdminConsoleView />);
    fireEvent.click(screen.getByRole('button', { name: /People/ }));
    expect(screen.getByRole('button', { name: 'Open Users & roles' }).hasAttribute('data-admin-module-tile')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Users & roles/ }));
    expect(screen.getByTestId('admin-user-directory')).toBeTruthy();
    expect(screen.getByText('Protected account lookup')).toBeTruthy();
  });

  it('opens real public review moderation instead of the former safety preview', () => {
    render(<AdminConsoleView />);
    const nav = screen.getByRole('navigation', { name: 'Admin sections' });
    fireEvent.click(within(nav).getByRole('button', { name: /Operations/ }));
    fireEvent.click(screen.getByRole('button', { name: /Review moderation/ }));
    expect(screen.getByTestId('admin-review-moderation')).toBeTruthy();
    expect(screen.getByText('Public institute review moderation')).toBeTruthy();
  });

  it('keeps complaint handling inside Store & payments without a duplicate Operations destination', () => {
    render(<AdminConsoleView />);
    const nav = screen.getByRole('navigation', { name: 'Admin sections' });
    fireEvent.click(within(nav).getByRole('button', { name: /Operations/ }));
    expect(screen.queryByRole('button', { name: /Support inbox/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Store & payments/ }));
    expect(screen.getByTestId('admin-commerce-panel')).toBeTruthy();
  });

  it('opens the scoped admin action audit from Operations', () => {
    render(<AdminConsoleView />);
    const nav = screen.getByRole('navigation', { name: 'Admin sections' });
    fireEvent.click(within(nav).getByRole('button', { name: /Operations/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Action audit' }));
    expect(screen.getByTestId('admin-audit-panel')).toBeTruthy();
  });

  it('returns to the signed-in user\'s role home from the bottom account shortcut', () => {
    render(<AdminConsoleView />);
    fireEvent.click(screen.getByRole('button', { name: 'Return to Student account' }));
    expect(state.setCurrentView).toHaveBeenCalledWith('dashboard');
  });

  it('renders an explicit local-only preview without claiming owner access or adding fake records', () => {
    state.platformAdmin = false;
    state.platformAdminPreview = true;
    render(<AdminConsoleView />);

    expect(screen.getByTestId('platform-admin-workspace')).toBeTruthy();
    expect(screen.getByText('Preview-only access · local development')).toBeTruthy();
    expect(screen.getByText(/Protected server data and actions still require a server-authorized Platform Admin account/)).toBeTruthy();
    expect(screen.queryByText('Owner access')).toBeNull();
    expect(screen.queryByText('Platform admin access required')).toBeNull();
  });

  it('does not render the owner workspace for a non-admin account without local preview', () => {
    state.platformAdmin = false;
    state.platformAdminPreview = false;
    render(<AdminConsoleView />);
    expect(screen.getByText('Platform admin access required')).toBeTruthy();
    expect(screen.queryByTestId('platform-admin-workspace')).toBeNull();
  });

  it('has no legacy mobile admin header or area pill strips at any width', () => {
    // < 768px is owned by `NewMobileShell` (public/mobile-app.html), which swaps
    // the whole React tree for the shell document. The old phone header
    // (AdminMobileHeader: "Exit Admin" + horizontal area/module pill strips) is
    // deleted, so this desktop console must never paint it again — at 390px or
    // anywhere else.
    const prevWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 390 });
    window.dispatchEvent(new Event('resize'));

    render(<AdminConsoleView />);
    const workspace = screen.getByTestId('platform-admin-workspace');
    expect(within(workspace).queryByRole('button', { name: 'Exit Admin' })).toBeNull();
    expect(within(workspace).queryByRole('navigation', { name: 'Admin areas' })).toBeNull();
    expect(within(workspace).queryByRole('navigation', { name: 'Operations modules' })).toBeNull();
    // The area rail itself still works by clicking (desktop nav survives).
    expect(within(workspace).getAllByRole('button').length).toBeGreaterThan(0);

    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1280 });
    fireEvent.resize(window);
    expect(within(workspace).queryByRole('button', { name: 'Exit Admin' })).toBeNull();
    expect(within(workspace).queryByRole('navigation', { name: 'Admin areas' })).toBeNull();

    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: prevWidth });
  });
});
