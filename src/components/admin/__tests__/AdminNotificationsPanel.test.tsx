/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { fetchAdminNotifications, publishPlatformNotification, retractPlatformNotification } = vi.hoisted(() => ({
  fetchAdminNotifications: vi.fn(),
  publishPlatformNotification: vi.fn(),
  retractPlatformNotification: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'owner-1', name: 'Asha', email: 'owner@example.test', role: 'student' } }),
}));
vi.mock('../../../services/platformNotificationService', () => ({
  fetchAdminNotifications: (...args: unknown[]) => fetchAdminNotifications(...args),
  publishPlatformNotification: (...args: unknown[]) => publishPlatformNotification(...args),
  retractPlatformNotification: (...args: unknown[]) => retractPlatformNotification(...args),
}));

import { AdminNotificationsPanel } from '../AdminNotificationsPanel';

afterEach(cleanup);
beforeEach(() => {
  fetchAdminNotifications.mockReset().mockResolvedValue({ ok: true, data: { notifications: [] } });
  publishPlatformNotification.mockReset().mockResolvedValue({
    ok: true,
    data: { notification: {
      id: 'notice-1', title: 'Paper is live', body: 'Try the new mock test.', target_role: 'student',
      click_url: '/?view=test-series', created_at: '2026-10-10T08:00:00.000Z', expires_at: '2026-10-17T08:00:00.000Z',
    } },
  });
  retractPlatformNotification.mockReset().mockResolvedValue({ ok: true, message: 'Notice retracted. Future inbox syncs will stop; an alert already delivered cannot be recalled.', data: { notification: {} } });
});

describe('admin platform notification composer', () => {
  it('publishes a role-targeted notice after explicit confirmation', async () => {
    render(<AdminNotificationsPanel />);
    await waitFor(() => expect(fetchAdminNotifications).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('No notifications sent yet')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: /Students/ }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Paper is live' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Try the new mock test.' } });
    fireEvent.change(screen.getByLabelText('Optional in-app link'), { target: { value: '/?view=test-series' } });
    const reviewButton = screen.getByRole('button', { name: 'Review notification' }) as HTMLButtonElement;
    expect(reviewButton.disabled).toBe(false);
    fireEvent.click(reviewButton);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm send' }));

    await waitFor(() => expect(publishPlatformNotification).toHaveBeenCalledWith({
      title: 'Paper is live',
      body: 'Try the new mock test.',
      targetRole: 'student',
      clickUrl: '/?view=test-series',
      expiresInDays: 7,
    }, { id: 'owner-1', email: 'owner@example.test', role: 'student' }));
    expect(await screen.findByText(/Students ke liye notification publish ho gayi/)).toBeTruthy();
    expect(screen.getByText('Paper is live')).toBeTruthy();
  });

  it('loads older notification history so active notices beyond the first page remain manageable', async () => {
    const profile = { id: 'owner-1', email: 'owner@example.test', role: 'student' };
    const notice = (id: string, title: string) => ({
      id, title, body: 'Saved message', target_role: 'all' as const, click_url: '/',
      created_at: new Date(Date.now() - 60_000).toISOString(), expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    });
    const firstPage = Array.from({ length: 12 }, (_, index) => notice(`notice-${index + 1}`, `Notice ${index + 1}`));
    const olderNotice = notice('notice-13', 'Older still-active notice');
    fetchAdminNotifications
      .mockResolvedValueOnce({ ok: true, data: { notifications: firstPage, offset: 0, limit: 12, hasMore: true } })
      .mockResolvedValueOnce({ ok: true, data: { notifications: [olderNotice], offset: 12, limit: 12, hasMore: false } });
    render(<AdminNotificationsPanel />);

    expect(await screen.findByText('Notice 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load older notices' }));
    expect(await screen.findByText('Older still-active notice')).toBeTruthy();
    expect(fetchAdminNotifications).toHaveBeenNthCalledWith(1, profile, 0);
    expect(fetchAdminNotifications).toHaveBeenNthCalledWith(2, profile, 12);
    expect(screen.getAllByRole('button', { name: 'Retract notice' })).toHaveLength(13);
  });

  it('discloses when older notice history exists beyond the 5,000-row cap', async () => {
    const notices = Array.from({ length: 12 }, (_, index) => ({
      id: `notice-${index}`,
      title: `Saved notice ${index}`,
      body: 'Saved message',
      target_role: 'all' as const,
      click_url: '/',
      created_at: '2026-10-10T08:00:00.000Z',
      expires_at: '2026-10-17T08:00:00.000Z',
    }));
    fetchAdminNotifications.mockResolvedValueOnce({
      ok: true,
      data: { notifications: notices, offset: 4988, limit: 12, hasMore: false, truncated: true },
    });
    render(<AdminNotificationsPanel />);

    expect(await screen.findByText('Saved notice 0')).toBeTruthy();
    expect(screen.getByText(/5,000-row cap reached; older notices may exist/)).toBeTruthy();
  });

  it('retracts an active persisted notice with a required reason and keeps its audit detail in history', async () => {
    const active = {
      id: 'notice-live', title: 'Class timing update', body: 'The evening batch now starts at 6 PM.', target_role: 'all' as const,
      click_url: '/', created_at: new Date(Date.now() - 60_000).toISOString(), expires_at: new Date(Date.now() + 3 * 86_400_000).toISOString(),
      created_by: 'owner-1',
    };
    const retracted = {
      ...active,
      expires_at: new Date().toISOString(),
      retracted_at: new Date().toISOString(),
      retracted_by: 'owner-1',
      retracted_by_email: 'owner@example.test',
      retraction_reason: 'The schedule was corrected in the follow-up notice.',
    };
    fetchAdminNotifications.mockResolvedValueOnce({ ok: true, data: { notifications: [active] } });
    retractPlatformNotification.mockResolvedValueOnce({
      ok: true,
      message: 'Notice retracted. Future inbox syncs will stop; an alert already delivered cannot be recalled.',
      data: { notification: retracted },
    });
    render(<AdminNotificationsPanel />);

    expect(await screen.findByText('Class timing update')).toBeTruthy();
    expect(screen.getByText('Active', { exact: true })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retract notice' }));
    fireEvent.change(screen.getByLabelText(/Why retract/), { target: { value: retracted.retraction_reason } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm retract' }));

    await waitFor(() => expect(retractPlatformNotification).toHaveBeenCalledWith({
      notificationId: 'notice-live',
      reason: retracted.retraction_reason,
    }, { id: 'owner-1', email: 'owner@example.test', role: 'student' }));
    expect(await screen.findByText(/Future inbox syncs will stop/)).toBeTruthy();
    expect(screen.getByText('Retracted', { exact: true })).toBeTruthy();
    expect(screen.getByText(/Retraction reason:/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retract notice' })).toBeNull();
  });

  it('keeps publishing disabled when the protected notice service cannot confirm readiness', async () => {
    fetchAdminNotifications.mockResolvedValueOnce({
      ok: false,
      code: 'MIGRATION_MISSING',
      message: 'Apply the notification migration.',
    });
    render(<AdminNotificationsPanel />);
    expect(await screen.findByText(/The protected notice service could not confirm readiness/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Review notification' }) as HTMLButtonElement).disabled).toBe(true);
    expect(publishPlatformNotification).not.toHaveBeenCalled();
  });
});
