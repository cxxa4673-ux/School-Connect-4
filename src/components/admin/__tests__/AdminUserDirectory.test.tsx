/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  currentUser: { id: 'owner-1', name: 'Asha Owner', email: 'owner@example.test', role: 'student' },
}));
const searchUsers = vi.hoisted(() => vi.fn());

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/platformAdminDirectoryService', () => ({ searchPlatformAdminUsers: searchUsers }));
const suspendUser = vi.hoisted(() => vi.fn());
const restoreUser = vi.hoisted(() => vi.fn());
vi.mock('../../../services/platformAccountStatusService', () => ({ suspendPlatformUser: suspendUser, restorePlatformUser: restoreUser }));

import { AdminUserDirectory } from '../AdminUserDirectory';

beforeEach(() => {
  searchUsers.mockReset().mockResolvedValue({ ok: true, rows: [{
    id: 'profile-1',
    name: 'Riya Student',
    email: 'riya@example.test',
    role: 'student',
    accountType: 'independent',
    schoolConnectId: 'SC-001234',
    institutionName: '',
    createdAt: '2026-10-08T10:00:00.000Z',
  }] });
});

afterEach(cleanup);

describe('Platform Admin user directory', () => {
  it('requires an ID/email search before fetching and renders only the returned minimal record', async () => {
    render(<AdminUserDirectory />);
    expect(searchUsers).not.toHaveBeenCalled();
    const input = screen.getByLabelText('School-Connect ID or email');
    fireEvent.change(input, { target: { value: 'SC-001234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search accounts' }));
    await waitFor(() => expect(searchUsers).toHaveBeenCalledWith('SC-001234', expect.objectContaining({ id: 'owner-1' })));
    expect(await screen.findByText('Riya Student')).toBeTruthy();
    expect(screen.getByText('riya@example.test')).toBeTruthy();
    expect(screen.getByText('SC-001234')).toBeTruthy();
    expect(screen.getByText(/protected server actions/)).toBeTruthy();
    // Lookup stays read-only until the admin deliberately opens Account access.
    expect(screen.queryByRole('button', { name: /Suspend account|Restore account|Change role|Delete/ })).toBeNull();
  });

  it('shows a truthful no-match search result rather than a zero-account total', async () => {
    searchUsers.mockResolvedValueOnce({ ok: true, rows: [] });
    render(<AdminUserDirectory />);
    fireEvent.change(screen.getByLabelText('School-Connect ID or email'), { target: { value: 'unknown@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search accounts' }));
    expect(await screen.findByText('No matching account returned')).toBeTruthy();
    expect(screen.getByText(/This is a search result, not a total account count/)).toBeTruthy();
  });

  it('does not turn a backend error into an empty user directory', async () => {
    searchUsers.mockResolvedValueOnce({ ok: false, message: 'Protected database unavailable.' });
    render(<AdminUserDirectory />);
    fireEvent.change(screen.getByLabelText('School-Connect ID or email'), { target: { value: 'SC-001234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search accounts' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Protected database unavailable.');
    expect(screen.queryByText('No matching account returned')).toBeNull();
  });

  it('suspends only from the collapsed Account access panel, with reason + confirmation', async () => {
    suspendUser.mockResolvedValue({ ok: true, suspended: true, auditRecorded: true, message: 'Account suspended indefinitely. The user cannot sign in until a Platform Admin restores it.' });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<AdminUserDirectory />);
    fireEvent.change(screen.getByLabelText('School-Connect ID or email'), { target: { value: 'SC-001234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search accounts' }));
    expect(await screen.findByText('Riya Student')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Account access' }));
    const btn = screen.getByRole('button', { name: 'Suspend account' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true); // no reason yet
    fireEvent.change(screen.getByLabelText('Reason for suspending Riya Student'), { target: { value: 'Verified abuse reports' } });
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    await waitFor(() => expect(suspendUser).toHaveBeenCalledWith({ userId: 'profile-1', reason: 'Verified abuse reports' }));
    expect(await screen.findByText(/Suspended · sign-in blocked/)).toBeTruthy();
  });
});
