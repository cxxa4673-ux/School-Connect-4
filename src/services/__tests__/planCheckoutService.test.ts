/** @vitest-environment jsdom */
/**
 * `purchasePlanOnline` — the browser half of plan checkout.
 *
 * The rules pinned here are the ones a student's money depends on:
 *   1. with no gateway configured nothing is charged and the caller is told to
 *      use the offline flow (`offline: true`) — never a fake success;
 *   2. `activate()` runs ONLY after the server verifies the capture;
 *   3. a dismissed/cancelled window does not resolve as success;
 *   4. a failed verify keeps the plan locked and reports the server's reason.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const gatewayId = vi.hoisted(() => ({ current: 'razorpay' }));

vi.mock('../payments', () => ({
  getActiveGateway: () => ({
    id: gatewayId.current,
    label: gatewayId.current === 'razorpay' ? 'Razorpay' : 'Offline',
  }),
}));

import {
  createUpiPlanIntent,
  planCheckoutAvailable,
  planCheckoutMode,
  purchasePlanOnline,
} from '../planCheckoutService';

type Handler = (response: Record<string, unknown>) => void | Promise<void>;

let handlers: { options: Record<string, any>; handler: Handler } | null = null;

class FakeRazorpay {
  constructor(options: Record<string, any>) {
    handlers = { options, handler: options.handler as Handler };
  }
  open() {
    /* the test drives `handler`/`ondismiss` itself */
  }
}

const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

beforeEach(() => {
  gatewayId.current = 'razorpay';
  handlers = null;
  vi.unstubAllGlobals();
  (window as unknown as { Razorpay?: unknown }).Razorpay = FakeRazorpay;
});

const stubFetch = (routes: Record<string, () => Response>) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const make = routes[url];
      if (!make) throw new Error(`unexpected fetch ${url}`);
      return make();
    }),
  );

const baseArgs = (activate: (p: any) => void) => ({
  planId: 'senior_1m',
  kind: 'plan' as const,
  title: 'Senior 1 Month Pass',
  activate,
});

describe('planCheckoutAvailable', () => {
  it('is true only when the Razorpay adapter is the active gateway', () => {
    expect(planCheckoutAvailable()).toBe(true);
    gatewayId.current = 'manual';
    expect(planCheckoutAvailable()).toBe(false);
  });
});

describe('purchasePlanOnline', () => {
  it('reports the offline path when no gateway is configured', async () => {
    gatewayId.current = 'manual';
    const activate = vi.fn();
    const result = await purchasePlanOnline(baseArgs(activate));
    expect(result).toMatchObject({ ok: false, offline: true });
    expect(activate).not.toHaveBeenCalled();
  });

  it('treats a gateway_not_configured answer as offline, not as an error', async () => {
    stubFetch({
      '/api/payments/plan/order': () => jsonResponse(501, { ok: false, error: 'gateway_not_configured' }),
    });
    const result = await purchasePlanOnline(baseArgs(vi.fn()));
    expect(result).toMatchObject({ ok: false, offline: true });
  });

  it('activates only after the server verifies the capture', async () => {
    stubFetch({
      '/api/payments/plan/order': () =>
        jsonResponse(200, { ok: true, gatewayOrderId: 'order_1', amountPaise: 39900, keyId: 'rzp_key' }),
      '/api/payments/plan/verify': () =>
        jsonResponse(200, { ok: true, paymentId: 'pay_1', amountInr: 399 }),
    });

    const activate = vi.fn();
    const promise = purchasePlanOnline(baseArgs(activate));
    // Checkout options came from the server's order, not from the caller.
    await vi.waitFor(() => expect(handlers).not.toBeNull());
    expect(handlers?.options.order_id).toBe('order_1');
    expect(handlers?.options.amount).toBe(39900);
    expect(activate).not.toHaveBeenCalled();

    await handlers!.handler({ razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1' });
    await expect(promise).resolves.toMatchObject({ ok: true, paymentId: 'pay_1', amountInr: 399 });
    expect(activate).toHaveBeenCalledWith(
      expect.objectContaining({ paymentId: 'pay_1', gatewayOrderId: 'order_1', amountInr: 399 }),
    );
  });

  it('keeps the plan locked when verification fails', async () => {
    stubFetch({
      '/api/payments/plan/order': () =>
        jsonResponse(200, { ok: true, gatewayOrderId: 'order_1', amountPaise: 39900, keyId: 'rzp_key' }),
      '/api/payments/plan/verify': () =>
        jsonResponse(400, { ok: false, error: 'amount_mismatch', message: 'Paid less than the plan price.' }),
    });

    const activate = vi.fn();
    const promise = purchasePlanOnline(baseArgs(activate));
    await vi.waitFor(() => expect(handlers).not.toBeNull());
    await handlers!.handler({ razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1' });

    await expect(promise).resolves.toMatchObject({ ok: false, error: 'Paid less than the plan price.' });
    expect(activate).not.toHaveBeenCalled();
  });

  it('does not resolve as success when the window is dismissed', async () => {
    stubFetch({
      '/api/payments/plan/order': () =>
        jsonResponse(200, { ok: true, gatewayOrderId: 'order_1', amountPaise: 39900, keyId: 'rzp_key' }),
    });
    const promise = purchasePlanOnline(baseArgs(vi.fn()));
    await vi.waitFor(() => expect(handlers).not.toBeNull());
    handlers!.options.modal.ondismiss();
    await expect(promise).resolves.toMatchObject({ ok: false });
  });

  it('reports a broken order instead of opening a checkout for nothing', async () => {
    stubFetch({
      '/api/payments/plan/order': () => jsonResponse(200, { ok: true, keyId: 'rzp_key' }),
    });
    const result = await purchasePlanOnline(baseArgs(vi.fn()));
    expect(result.ok).toBe(false);
    expect(String(result.error)).toMatch(/gateway/i);
  });
});

describe('direct UPI', () => {
  it('reports the upi mode only when the UPI adapter is active', () => {
    gatewayId.current = 'upi';
    expect(planCheckoutMode()).toBe('upi');
    expect(planCheckoutAvailable()).toBe(true);
  });

  it('builds the QR/link from the SERVER-quoted amount and reference', async () => {
    gatewayId.current = 'upi';
    stubFetch({
      '/api/payments/plan/upi-intent': () =>
        jsonResponse(200, {
          ok: true,
          ref: 'SCPABC123',
          amountPaise: 39900,
          upiVpa: 'school@okhdfcbank',
          payeeName: 'School Connect',
          autoConfirm: true,
          title: 'Senior 1 Month Pass',
        }),
    });

    const intent = await createUpiPlanIntent({ planId: 'senior_1m', kind: 'plan' });
    expect(intent.ok).toBe(true);
    expect(intent.amountInr).toBe(399);
    expect(intent.link).toContain('scpabc123'.toUpperCase());
    expect(intent.link).toContain('am=399.00');
    expect(intent.qrImage).toContain('qrserver');
  });

  it('falls back to offline when UPI is not configured on the server', async () => {
    gatewayId.current = 'upi';
    stubFetch({
      '/api/payments/plan/upi-intent': () => jsonResponse(501, { ok: false, error: 'upi_not_configured' }),
    });
    const intent = await createUpiPlanIntent({ planId: 'senior_1m', kind: 'plan' });
    expect(intent).toMatchObject({ ok: false, offline: true });
  });
});
