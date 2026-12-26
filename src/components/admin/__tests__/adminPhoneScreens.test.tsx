/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  currentUser: { id: 'owner-1', name: 'Asha Owner', email: 'owner@example.test', role: 'student' },
}));
const commerce = vi.hoisted(() => ({
  fetchPlatformCommerceOrders: vi.fn(),
  fetchPlatformCommercePayouts: vi.fn(),
  fetchPlatformCommerceAudit: vi.fn(),
  requestPlatformRefund: vi.fn(),
  reconcilePlatformRefund: vi.fn(),
  resolvePlatformSupport: vi.fn(),
  settlePlatformPayout: vi.fn(),
  fetchPlatformCommerceSummary: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/platformCommerceService', () => commerce);

import { AdminCommercePanel } from '../AdminCommercePanel';
import { AdminPlanPaymentPanel } from '../AdminPlanPaymentPanel';
import { loadMonetizationConfig } from '../../../services/monetizationService';

const order = {
  id: 'ord-1', itemId: 'book-1', itemTitle: 'Organic Chemistry Notes', buyerId: 'student-7', buyerName: 'Riya Student', sellerId: 'teacher-4',
  amountPaise: 29900, currency: 'INR', status: 'paid', gateway: 'manual', createdAt: '2026-10-09T10:00:00.000Z',
};
const page = (rows: unknown[]) => ({ ok: true, data: { rows, offset: 0, limit: 50, hasMore: false, truncated: false } });

const width = window.innerWidth;
beforeAll(() => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 390 }));
afterAll(() => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width }));
beforeEach(() => {
  localStorage.clear();
  Object.values(commerce).forEach((fn) => fn.mockReset());
  commerce.fetchPlatformCommerceOrders.mockResolvedValue(page([order]));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('admin console on a phone', () => {
  it('sends a refund only with a reason and the offline confirmation', async () => {
    commerce.requestPlatformRefund.mockResolvedValue({ ok: true, data: { auditRecorded: true } });
    const { container } = render(<AdminCommercePanel />);
    const phone = await waitFor(() => {
      const shell = container.querySelector('[data-mobile-shell-root]');
      expect(shell?.textContent).toContain('Riya Student');
      return shell as HTMLElement;
    });
    fireEvent.click([...phone.querySelectorAll('button')].find((b) => b.textContent === 'Refund')!);
    const submit = () => [...phone.querySelectorAll('button')].find((b) => b.textContent === 'Record refund') as HTMLButtonElement;
    expect(submit().disabled).toBe(true);
    fireEvent.change(phone.querySelector('input[aria-label="Refund reason"]')!, { target: { value: 'Duplicate payment' } });
    expect(submit().disabled).toBe(true);
    fireEvent.click(phone.querySelector('input[type="checkbox"]')!);
    fireEvent.click(submit());
    await waitFor(() => expect(commerce.requestPlatformRefund).toHaveBeenCalledWith(
      { orderId: 'ord-1', reason: 'Duplicate payment', offlineRefundConfirmed: true }, expect.anything(),
    ));
  });

  it('keeps a paused plan and an edited price after a reload', () => {
    render(<AdminPlanPaymentPanel />);
    const before = loadMonetizationConfig().independentPlans[0];
    fireEvent.click(screen.getAllByRole('button', { name: `${before.durationLabel}: live, tap to pause` })[0]);
    expect(loadMonetizationConfig().independentPlans[0].enabled).toBe(false);
    const price = screen.getAllByLabelText(`Price of ${before.durationLabel}`)[0];
    fireEvent.change(price, { target: { value: String(before.priceInr + 5) } });
    fireEvent.blur(price);
    const after = loadMonetizationConfig().independentPlans[0];
    expect(after.priceInr).toBe(before.priceInr + 5);
    expect(after.enabled).toBe(false);
  });
});
