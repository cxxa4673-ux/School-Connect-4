/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  currentUser: { id: 'owner-1', name: 'Asha Owner', email: 'owner@example.test', role: 'student' },
}));
const fetchOrders = vi.hoisted(() => vi.fn());
const fetchPayouts = vi.hoisted(() => vi.fn());
const fetchAudit = vi.hoisted(() => vi.fn());
const requestRefund = vi.hoisted(() => vi.fn());
const reconcileRefund = vi.hoisted(() => vi.fn());
const resolveSupport = vi.hoisted(() => vi.fn());
const settlePayout = vi.hoisted(() => vi.fn());

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/platformCommerceService', () => ({
  fetchPlatformCommerceOrders: fetchOrders,
  fetchPlatformCommercePayouts: fetchPayouts,
  fetchPlatformCommerceAudit: fetchAudit,
  requestPlatformRefund: requestRefund,
  reconcilePlatformRefund: reconcileRefund,
  resolvePlatformSupport: resolveSupport,
  settlePlatformPayout: settlePayout,
}));

import { AdminCommercePanel } from '../AdminCommercePanel';

const paidOrder = {
  id: 'ord-paid-1',
  itemId: 'book-1',
  itemTitle: 'Organic Chemistry Notes',
  buyerId: 'student-7',
  buyerName: 'Riya Student',
  sellerId: 'teacher-4',
  amountPaise: 29900,
  currency: 'INR',
  status: 'paid',
  gateway: 'manual',
  createdAt: '2026-10-09T10:00:00.000Z',
};
const uncertainPaidOrder = {
  ...paidOrder,
  gateway: 'razorpay',
  gatewayPaymentId: 'pay_123',
};
const failedOrder = {
  ...paidOrder,
  id: 'ord-failed-1',
  status: 'failed',
  gateway: 'razorpay',
  paymentFailureReason: 'Card was declined by the payment provider',
};
const reviewOrder = {
  ...paidOrder,
  id: 'ord-review-1',
  status: 'refund_review',
  gateway: 'razorpay',
  gatewayOrderId: 'order_123',
  gatewayPaymentId: 'pay_123',
  refundReference: 'rfnd_pending_123',
};
const supportOrder = {
  ...paidOrder,
  id: 'ord-support-1',
  supportStatus: 'open',
  supportNote: 'The ebook access did not appear after payment.',
};
const pendingPayout = {
  id: 'payout-pending-1',
  sellerId: 'teacher-4',
  amountPaise: 125000,
  status: 'pending',
};
const olderPayout = {
  id: 'payout-pending-older',
  sellerId: 'teacher-9',
  amountPaise: 98500,
  status: 'pending',
};

beforeEach(() => {
  fetchOrders.mockReset().mockImplementation(async (view: string) => ({
    ok: true,
    data: { rows: view === 'failed' ? [failedOrder] : view === 'refund_review' ? [reviewOrder] : view === 'support' ? [supportOrder] : view === 'all' ? [paidOrder] : [], offset: 0, limit: 50, hasMore: false },
  }));
  fetchPayouts.mockReset().mockImplementation(async (offset = 0) => ({
    ok: true,
    data: { rows: [pendingPayout], offset, limit: 50, hasMore: false },
  }));
  fetchAudit.mockReset().mockResolvedValue({ ok: true, data: { rows: [] } });
  requestRefund.mockReset().mockResolvedValue({ ok: true, data: { status: 'refunded', auditRecorded: true } });
  reconcileRefund.mockReset().mockResolvedValue({ ok: true, data: { status: 'refunded', auditRecorded: true } });
  resolveSupport.mockReset().mockResolvedValue({ ok: true, data: { supportStatus: 'resolved', auditRecorded: true } });
  settlePayout.mockReset().mockResolvedValue({ ok: true, data: { status: 'paid', auditRecorded: true } });
});

afterEach(cleanup);

describe('Platform Admin Store & payments', () => {
  it('discloses when a protected order feed reaches its 5,000-row cap', async () => {
    fetchOrders.mockResolvedValueOnce({
      ok: true,
      data: {
        rows: Array.from({ length: 50 }, (_, index) => ({ ...paidOrder, id: `cap-order-${index}` })),
        offset: 4950,
        limit: 50,
        hasMore: false,
        truncated: true,
      },
    });
    render(<AdminCommercePanel />);

    expect(await screen.findByText(/5,000-row cap reached; older matching records may exist/)).toBeTruthy();
  });

  it('loads real failed-payment rows and labels the provider failure reason', async () => {
    render(<AdminCommercePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Failed payments' }));
    expect(await screen.findByText('Card was declined by the payment provider')).toBeTruthy();
    expect(screen.queryByText(/Razorpay ne payment fail confirm kiya/)).toBeNull();
    expect(fetchOrders).toHaveBeenCalledWith('failed', '', 0, expect.objectContaining({ id: 'owner-1' }));
    expect(screen.getByText('Provider failure:')).toBeTruthy();
  });

  it('holds ambiguous refunds for review and submits only an explicitly checked provider result', async () => {
    reconcileRefund.mockResolvedValueOnce({ ok: true, data: { status: 'refunded', auditRecorded: true } });
    render(<AdminCommercePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Refund review' }));
    expect(await screen.findByText('Refund outcome unresolved:')).toBeTruthy();
    expect(screen.getByText('Refund attempt: rfnd_pending_123')).toBeTruthy();
    expect(screen.getByText('Payment: pay_123')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reconcile checked provider result' }));
    expect(screen.getByText(/does not send a refund or query the provider/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Verified provider result'), { target: { value: 'refunded' } });
    fireEvent.change(screen.getByLabelText('Provider reference checked'), { target: { value: 'rfnd_provider_123' } });
    fireEvent.change(screen.getByLabelText('Required reconciliation reason'), { target: { value: 'Provider dashboard shows the refund completed.' } });
    const submit = screen.getByRole('button', { name: 'Save reconciliation' });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect((submit as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(() => expect(reconcileRefund).toHaveBeenCalledWith({
      orderId: 'ord-review-1',
      providerOutcome: 'refunded',
      externalReference: 'rfnd_provider_123',
      reason: 'Provider dashboard shows the refund completed.',
      confirmProviderChecked: true,
    }, expect.objectContaining({ id: 'owner-1' })));
    expect(await screen.findByText('Marked refunded based on the provider record you checked. No additional refund was sent.')).toBeTruthy();
  });

  it('moves a refund with an ambiguous provider result into the review queue immediately', async () => {
    fetchOrders.mockImplementation(async (view: string) => ({
      ok: true,
      data: { rows: view === 'refund_review' ? [reviewOrder] : view === 'all' ? [uncertainPaidOrder] : [], offset: 0, limit: 50, hasMore: false },
    }));
    requestRefund.mockResolvedValueOnce({
      ok: false,
      code: 'REFUND_OUTCOME_UNKNOWN',
      message: 'Gateway result could not be confirmed; order remains in Refund review.',
    });
    render(<AdminCommercePanel />);
    expect(await screen.findByText('Organic Chemistry Notes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start refund' }));
    fireEvent.change(screen.getByLabelText('Admin reason'), { target: { value: 'Support approved a refund review' } });
    fireEvent.click(screen.getByRole('button', { name: 'Process Razorpay refund' }));
    expect(await screen.findByText('Refund outcome unresolved:')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reconcile checked provider result' })).toBeTruthy();
    expect(screen.getByText(/Gateway result could not be confirmed/)).toBeTruthy();
  });

  it('requires reason plus explicit completed-money confirmation before an offline refund', async () => {
    render(<AdminCommercePanel />);
    expect(await screen.findByText('Organic Chemistry Notes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start refund' }));
    const reason = screen.getByLabelText('Admin reason');
    fireEvent.change(reason, { target: { value: 'Support approved a duplicate purchase refund' } });
    const submit = screen.getByRole('button', { name: 'Record refund' });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect((submit as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(() => expect(requestRefund).toHaveBeenCalledWith({
      orderId: 'ord-paid-1',
      reason: 'Support approved a duplicate purchase refund',
      offlineRefundConfirmed: true,
    }, expect.objectContaining({ id: 'owner-1' })));
    expect(await screen.findByText(/School-Connect did not send money/)).toBeTruthy();
  });

  it('keeps failed-payment empty states honest and explains that outages stay pending', async () => {
    fetchOrders.mockResolvedValue({ ok: true, data: { rows: [], offset: 0, limit: 50, hasMore: false } });
    render(<AdminCommercePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Failed payments' }));
    expect(await screen.findByText('No matching store records')).toBeTruthy();
    expect(screen.getByText(/Temporary payment verification failures remain in Pending/)).toBeTruthy();
    expect(screen.queryByText('0 failed payments')).toBeNull();
  });

  it('does not show a successful refund when the protected API fails', async () => {
    requestRefund.mockResolvedValueOnce({ ok: false, message: 'Audit service unavailable.' });
    render(<AdminCommercePanel />);
    expect(await screen.findByText('Organic Chemistry Notes')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start refund' }));
    fireEvent.change(screen.getByLabelText('Admin reason'), { target: { value: 'Reason for offline return' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Record refund' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Audit service unavailable.');
    expect(screen.queryByText(/School-Connect did not send money/)).toBeNull();
  });

  it('lets Platform Admin send an audited resolution for an open store complaint', async () => {
    render(<AdminCommercePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Open complaints' }));
    expect(await screen.findByText('The ebook access did not appear after payment.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reply & resolve' }));
    fireEvent.change(screen.getByLabelText('Buyer-facing resolution'), { target: { value: 'Access restored for the buyer.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save & resolve complaint' }));
    await waitFor(() => expect(resolveSupport).toHaveBeenCalledWith({
      orderId: 'ord-support-1',
      resolution: 'Access restored for the buyer.',
    }, expect.objectContaining({ id: 'owner-1' })));
    expect(await screen.findByText('Complaint resolution was saved for the buyer and the Platform Admin action was logged.')).toBeTruthy();
  });

  it('requires an external transfer reference and attestation before marking a payout paid', async () => {
    render(<AdminCommercePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Seller payouts' }));
    expect(await screen.findByText('payout-pending-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Record external payout' }));
    fireEvent.change(screen.getByLabelText('Bank / UPI / external transfer reference'), { target: { value: 'UTR-123456' } });
    const submit = screen.getByRole('button', { name: 'Confirm & record paid' });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect((submit as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(() => expect(settlePayout).toHaveBeenCalledWith({
      payoutId: 'payout-pending-1',
      settlementReference: 'UTR-123456',
      confirmExternalTransfer: true,
    }, expect.objectContaining({ id: 'owner-1' })));
    expect(await screen.findByText(/School-Connect did not send money/)).toBeTruthy();
  });

  it('loads older payout pages so pending seller records remain actionable', async () => {
    fetchPayouts.mockImplementation(async (offset = 0) => ({
      ok: true,
      data: {
        rows: offset === 0 ? [pendingPayout] : [olderPayout],
        offset,
        limit: 50,
        hasMore: offset === 0,
      },
    }));
    render(<AdminCommercePanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Seller payouts' }));
    expect(await screen.findByText('payout-pending-1')).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: 'Load older payout records' }));
    expect(await screen.findByText('payout-pending-older')).toBeTruthy();
    expect(fetchPayouts).toHaveBeenLastCalledWith(50, expect.objectContaining({ id: 'owner-1' }));
    expect(screen.getAllByRole('button', { name: 'Record external payout' })).toHaveLength(2);
  });
});
