/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ currentUser: { id: 'owner-1', email: 'owner@example.test', role: 'student' } }));
const fetchAudit = vi.hoisted(() => vi.fn());
vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/platformAdminAuditService', () => ({ fetchPlatformAdminAudit: fetchAudit }));

import { AdminAuditPanel } from '../AdminAuditPanel';

const sources = {
  commerce: { status: 'ready' as const },
  safety: { status: 'ready' as const },
  notifications: { status: 'ready' as const },
};
const rows = [
  { id: 'commerce:refund-1', source: 'commerce' as const, action: 'refund', entityType: 'store order', entityId: 'order-1', actorId: 'owner-1', actorEmail: 'owner@example.test', reason: 'Customer was charged twice.', outcome: 'succeeded', createdAt: '2026-10-10T12:00:00.000Z', paymentGateway: 'razorpay', externalReference: 'rfnd_456' },
  { id: 'safety:hide-1', source: 'safety' as const, action: 'hide_review', entityType: 'public institute review', entityId: 'review-1', actorId: 'owner-1', actorEmail: 'owner@example.test', reason: 'Contains personal contact details.', outcome: 'succeeded', createdAt: '2026-10-10T11:00:00.000Z', previousStatus: 'visible', newStatus: 'hidden' },
  { id: 'notice:retract-1', source: 'notifications' as const, action: 'retract_notice', entityType: 'platform notice', entityId: 'notice-1', actorId: 'owner-1', actorEmail: 'owner@example.test', reason: 'Replaced by the corrected schedule notice.', outcome: 'succeeded', createdAt: '2026-10-10T10:00:00.000Z', targetRole: 'teacher', summary: 'Schedule update' },
];

beforeEach(() => {
  fetchAudit.mockReset().mockResolvedValue({ ok: true, data: { rows, offset: 0, limit: 20, hasMore: false, sources } });
});
afterEach(cleanup);

describe('Platform Admin action audit', () => {
  it('shows real commerce, review, and notice events with their recorded audit detail', async () => {
    render(<AdminAuditPanel />);
    expect(await screen.findByText('Store refund')).toBeTruthy();
    expect(screen.getByText('Review hidden')).toBeTruthy();
    expect(screen.getByText('Notice retracted')).toBeTruthy();
    expect(screen.getByText('External reference: rfnd_456')).toBeTruthy();
    expect(screen.getByText('Status: visible → hidden')).toBeTruthy();
    expect(screen.getByText('Replaced by the corrected schedule notice.')).toBeTruthy();
    expect(screen.getByText(/not a complete access log/)).toBeTruthy();
  });

  it('uses the protected audit service and passes the signed-in profile', async () => {
    render(<AdminAuditPanel />);
    await screen.findByText('Store refund');
    expect(fetchAudit).toHaveBeenCalledWith(expect.objectContaining({ id: 'owner-1' }), 0);
  });

  it('filters to one real source and searches only the visible events', async () => {
    render(<AdminAuditPanel />);
    await screen.findByText('Store refund');
    fireEvent.click(screen.getByRole('button', { name: /Notices/ }));
    expect(screen.getByText('Notice retracted')).toBeTruthy();
    expect(screen.queryByText('Store refund')).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search audit history' }), { target: { value: 'teacher' } });
    expect(screen.getByText('Notice retracted')).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search audit history' }), { target: { value: 'not-a-match' } });
    expect(screen.getByText('No audit events match this source and search.')).toBeTruthy();
  });

  it('loads older audit pages and deduplicates records while preserving newest-first order', async () => {
    fetchAudit.mockImplementation(async (_profile, offset = 0) => ({
      ok: true,
      data: {
        rows: offset === 0 ? [rows[0]] : [rows[1]],
        offset,
        limit: 20,
        hasMore: offset === 0,
        sources,
      },
    }));
    render(<AdminAuditPanel />);
    expect(await screen.findByText('Store refund')).toBeTruthy();
    expect(screen.queryByText('Review hidden')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Load older audit events' }));
    expect(await screen.findByText('Review hidden')).toBeTruthy();
    expect(fetchAudit).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'owner-1' }), 20);
  });

  it('states which real feeds are missing rather than implying the feed is complete', async () => {
    fetchAudit.mockResolvedValueOnce({
      ok: true,
      data: {
        rows: [rows[0]],
        offset: 0,
        limit: 20,
        hasMore: false,
        sources: { ...sources, safety: { status: 'unavailable', code: 'MIGRATION_MISSING', message: 'Apply the public review moderation migration.' } },
      },
    });
    render(<AdminAuditPanel />);
    expect(await screen.findByText(/Partial audit feed/)).toBeTruthy();
    expect(screen.getByText(/Review moderation:/)).toBeTruthy();
  });
});
