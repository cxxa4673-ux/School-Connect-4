/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  currentUser: { id: 'admin-1', name: 'Asha Admin', email: 'asha@example.test', role: 'student' },
}));
const fetchAdminListings = vi.hoisted(() => vi.fn());
const fetchPlatformAnalytics = vi.hoisted(() => vi.fn());
const fetchPlatformCommerceOrders = vi.hoisted(() => vi.fn());

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/discoveryService', () => ({ fetchAdminListings }));
vi.mock('../../../services/platformContentService', () => ({ fetchPlatformAnalytics }));
vi.mock('../../../services/platformCommerceService', () => ({ fetchPlatformCommerceOrders }));

import { AdminOverviewPanel } from '../AdminOverviewPanel';

const analytics = {
  students: 120,
  independentStudents: 78,
  connectedStudents: 42,
  teachers: 18,
  institutes: 7,
  attempts: 640,
  attempts30: 92,
  questions: 1200,
  officialItems: 34,
  teacherItems: 12,
  totalDownloads: 56,
  attemptsByExam: { 'JEE Main': 70, 'NEET UG': 22 },
  userActivityBuckets: { zero: 30, light: 50, active: 30, heavy: 10 },
  topTests: [],
};

beforeEach(() => {
  fetchPlatformAnalytics.mockReset().mockResolvedValue({ ok: true, data: { analytics } });
  fetchPlatformCommerceOrders.mockReset().mockResolvedValue({
    ok: true,
    data: { rows: [], offset: 0, limit: 50, hasMore: false, truncated: false },
  });
  fetchAdminListings.mockReset().mockResolvedValue({
    ok: true,
    data: { pendingConfigured: true, listings: [
      { id: 'one', listingStatus: 'pending' },
      { id: 'two', listingStatus: 'pending' },
      { id: 'three', listingStatus: 'approved' },
    ] },
  });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      status: 'healthy',
      environment: 'test',
      timestamp: '2026-10-09T08:00:00.000Z',
      ai: { configured: true, activeProvider: 'groq', lastSuccessProvider: 'groq' },
      queue: { enqueued: 10, completed: 10, failed: 0, pending: 0 },
    }),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('platform admin overview', () => {
  it('uses live platform metrics and approval counts, not fabricated dashboard totals', async () => {
    render(<AdminOverviewPanel onNavigate={vi.fn()} />);

    expect(await screen.findByText('Namaste, Asha 👋')).toBeTruthy();
    expect(await screen.findByText('120')).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('92')).toBeTruthy();
    expect(screen.getByText('2 waiting for review')).toBeTruthy();
    expect(screen.getByText('JEE Main')).toBeTruthy();
    expect(screen.getByText('NEET UG')).toBeTruthy();
    expect(screen.getByTestId('admin-overview-exam-columns').querySelectorAll('.sc-vbar-anim').length).toBe(2);
  });

  it('surfaces the real refund-review page and routes admins to provider reconciliation', async () => {
    fetchPlatformCommerceOrders.mockResolvedValueOnce({
      ok: true,
      data: {
        rows: [{ id: 'refund-1' }, { id: 'refund-2' }],
        offset: 0,
        limit: 50,
        hasMore: true,
        truncated: false,
      },
    });
    const onNavigate = vi.fn();
    render(<AdminOverviewPanel onNavigate={onNavigate} />);

    expect(await screen.findByText('2 orders in first page · more available')).toBeTruthy();
    expect(screen.getByText('4+')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Review queue' }));
    expect(onNavigate).toHaveBeenCalledWith('commerce');
    expect(fetchPlatformCommerceOrders).toHaveBeenCalledWith(
      'refund_review',
      '',
      0,
      expect.objectContaining({ id: 'admin-1' }),
    );
  });

  it('shows unavailable metrics as a dash when the backend cannot provide analytics', async () => {
    fetchPlatformAnalytics.mockResolvedValueOnce({ ok: false, message: 'Analytics service unavailable.' });
    render(<AdminOverviewPanel onNavigate={vi.fn()} />);

    expect(await screen.findByText(/Analytics unavailable: Analytics service unavailable/)).toBeTruthy();
    await waitFor(() => expect(fetchPlatformAnalytics).toHaveBeenCalledTimes(1));
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('0 students')).toBeNull();
  });

  it('routes quick actions to the existing content workflows', async () => {
    const onNavigate = vi.fn();
    render(<AdminOverviewPanel onNavigate={onNavigate} />);
    fireEvent.click(await screen.findByRole('button', { name: /Manage questions/ }));
    expect(onNavigate).toHaveBeenCalledWith('questions');
  });
});
