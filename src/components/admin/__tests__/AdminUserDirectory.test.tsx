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
    expect(screen.getByText(/Read-only lookup/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Suspend|Change role|Delete/ })).toBeNull();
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
});
