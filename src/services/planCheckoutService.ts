import { API_REQUEST_TIMEOUT_MS } from '../constants/timeouts';
import { logger } from '../lib/logger';
import { getActiveGateway } from './payments';
import { buildUpiCheckoutFromNote } from './payments/adapters/upi';

/**
 * Plan / booster checkout from the browser.
 *
 * Passes and AI booster packs used to be "orders recorded offline" because the
 * plan dialog never reached a payment gateway — a student could tap "Unlock for
 * ₹199" and get access without any money moving. This wires the same Razorpay
 * checkout the book store already uses to plan purchases.
 *
 * Rules kept from the gateway design:
 *   - the PRICE is decided by the server (`/api/payments/plan/order`); the
 *     browser only says WHICH plan. A tampered body cannot buy a ₹399 pass for
 *     ₹1, because verify re-checks the captured amount against the same price.
 *   - nothing is unlocked until `/api/payments/plan/verify` returns ok.
 *   - when no gateway is configured we say so and keep the offline flow; we
 *     never pretend a card was charged.
 */

export type PlanPurchaseKind = 'plan' | 'booster';

export interface PlanCheckoutResult {
  ok: boolean;
  /** Why it failed, in words a student can act on. */
  error?: string;
  paymentId?: string;
  gatewayOrderId?: string;
  amountInr?: number;
  /** True when no gateway is configured — the caller should use the offline flow. */
  offline?: boolean;
}

type RazorpayHandlerResponse = {
  razorpay_payment_id?: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
};

const loadRazorpayScript = (): Promise<boolean> =>
  new Promise((resolve) => {
    const w = window as unknown as { Razorpay?: unknown };
    if (w.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

/**
 * Online checkout is only possible when the Razorpay adapter is configured.
 * Direct UPI has no automatic confirmation on a plan purchase (its webhook is
 * built for store orders), so it stays on the offline path instead of showing a
 * QR the app could not verify.
 */
export const planCheckoutMode = (): 'razorpay' | 'upi' | 'offline' => {
  try {
    const id = getActiveGateway().id;
    if (id === 'razorpay') return 'razorpay';
    // Direct UPI has no signature to verify, but the app can create a pending
    // SERVER-side order and confirm it from the UPI automation webhook — so a
    // plan can be paid by UPI and confirmed automatically.
    if (id === 'upi') return 'upi';
    return 'offline';
  } catch {
    return 'offline';
  }
};

export const planCheckoutAvailable = (): boolean => planCheckoutMode() !== 'offline';

const postCheckoutJson = async (
  endpointPath: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const abortController = new AbortController();
  const abortTimer = globalThis.setTimeout(
    () => abortController.abort(),
    API_REQUEST_TIMEOUT_MS,
  );
  try {
    const httpResponse = await fetch(endpointPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: abortController.signal,
    });
    const parsedPayload = (await httpResponse.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    return { ...parsedPayload, httpStatus: httpResponse.status };
  } catch (networkErr) {
    logger.warn('[payments] checkout request failed', { endpointPath });
    return {
      ok: false,
      error: networkErr instanceof Error ? networkErr.message : 'network error',
    };
  } finally {
    globalThis.clearTimeout(abortTimer);
  }
};

const launchRazorpay = (
  options: Record<string, unknown>,
  onDone: (response: RazorpayHandlerResponse) => void,
): boolean => {
  const w = window as unknown as {
    Razorpay?: new (o: Record<string, unknown>) => { open: () => void };
  };
  if (!w.Razorpay) {
    void loadRazorpayScript().then((ok) => {
      if (ok) launchRazorpay(options, onDone);
    });
    return false;
  }
  const checkout = new w.Razorpay({
    ...options,
    handler: (response: RazorpayHandlerResponse) => onDone(response),
    theme: { color: '#4f46e5' },
  });
  checkout.open();
  return true;
};

/**
 * Run the whole online purchase: create a gateway order at the server's price,
 * open checkout, verify what was captured.
 *
 * `activate()` is called ONLY after the server confirms the capture, so a
 * cancelled or failed payment never unlocks anything.
 */
export const purchasePlanOnline = async (opts: {
  planId: string;
  kind: PlanPurchaseKind;
  title: string;
  buyerName?: string;
  buyerEmail?: string;
  activate: (payment: { paymentId: string; gatewayOrderId: string; amountInr: number }) => void;
}): Promise<PlanCheckoutResult> => {
  if (!planCheckoutAvailable()) return { ok: false, offline: true };

  const orderResponse = await postCheckoutJson('/api/payments/plan/order', {
    planId: opts.planId,
    kind: opts.kind,
  });
  if (!orderResponse.ok) {
    const errorCode = String(orderResponse.error || '');
    if (errorCode === 'gateway_not_configured') return { ok: false, offline: true };
    logger.warn('[payments] plan order creation rejected', {
      planId: opts.planId,
      kind: opts.kind,
      errorCode,
    });
    return {
      ok: false,
      error:
        String(orderResponse.message || '') ||
        (errorCode === 'not_purchasable'
          ? 'This plan is not available for purchase right now.'
          : 'The payment could not be started. Please try again.'),
    };
  }

  const gatewayOrderId = String(orderResponse.gatewayOrderId || '');
  const amountPaise = Number(orderResponse.amountPaise) || 0;
  const keyId = String(orderResponse.keyId || '');
  if (!gatewayOrderId || !keyId) {
    return { ok: false, error: 'The payment gateway did not return a usable order. Please try again.' };
  }

  return new Promise<PlanCheckoutResult>((resolve) => {
    let settled = false;
    const finish = (result: PlanCheckoutResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const launched = launchRazorpay(
      {
        key: keyId,
        order_id: gatewayOrderId,
        amount: amountPaise,
        currency: 'INR',
        name: 'School Connect',
        description: opts.title,
        prefill: { name: opts.buyerName || '', email: opts.buyerEmail || '' },
        // A dismissed checkout must not leave the caller waiting forever.
        modal: { ondismiss: () => finish({ ok: false, error: 'Payment window was closed before it finished.' }) },
      },
      async (gatewayResponse) => {
        const verificationResult = await postCheckoutJson('/api/payments/plan/verify', {
          ...gatewayResponse,
          gatewayOrderId,
          planId: opts.planId,
          kind: opts.kind,
        });
        if (!verificationResult.ok) {
          logger.warn('[payments] plan capture verification failed', {
            planId: opts.planId,
            gatewayOrderId,
          });
          finish({
            ok: false,
            error:
              String(verificationResult.message || '') ||
              String(verificationResult.error || '') ||
              'The payment could not be verified, so nothing was unlocked.',
            gatewayOrderId,
          });
          return;
        }
        const paymentId = String(
          verificationResult.paymentId || gatewayResponse.razorpay_payment_id || '',
        );
        const amountInr = Number(verificationResult.amountInr) || amountPaise / 100;
        logger.info('[payments] plan purchase verified', {
          planId: opts.planId,
          kind: opts.kind,
          gatewayOrderId,
        });
        try {
          opts.activate({ paymentId, gatewayOrderId, amountInr });
        } catch (err) {
          // Money is taken and the server said yes; a local write failing here
          // must be reported, not swallowed — the user has paid.
          finish({
            ok: false,
            paymentId,
            gatewayOrderId,
            amountInr,
            error:
              'Payment succeeded but the plan could not be saved on this device: ' +
              (err instanceof Error ? err.message : 'unknown error') +
              '. Contact support with your payment id.',
          });
          return;
        }
        finish({ ok: true, paymentId, gatewayOrderId, amountInr });
      },
    );

    if (!launched) {
      finish({
        ok: false,
        gatewayOrderId,
        error: 'The payment window could not open. Check your connection and try again.',
      });
    }
  });
};

/* ------------------------------------------------------------------ direct UPI */

export interface UpiPlanIntent {
  ok: boolean;
  error?: string;
  offline?: boolean;
  ref?: string;
  amountPaise?: number;
  amountInr?: number;
  upiVpa?: string;
  payeeName?: string;
  title?: string;
  autoConfirm?: boolean;
  /** `upi://pay?...` deep link for the phone. */
  link?: string;
  /** QR image encoding the same link. */
  qrImage?: string;
}

/**
 * Start a UPI plan purchase: the SERVER creates the pending order and hands back
 * a reference that travels in the UPI note. The browser never invents the
 * amount — it renders whatever the server quoted.
 */
export const createUpiPlanIntent = async (opts: {
  planId: string;
  kind: PlanPurchaseKind;
}): Promise<UpiPlanIntent> => {
  const intentResponse = await postCheckoutJson('/api/payments/plan/upi-intent', {
    planId: opts.planId,
    kind: opts.kind,
  });
  if (!intentResponse.ok) {
    const errorCode = String(intentResponse.error || '');
    if (errorCode === 'upi_not_configured') return { ok: false, offline: true };
    return {
      ok: false,
      error:
        String(intentResponse.message || '') || errorCode || 'Could not start the UPI payment.',
    };
  }
  const ref = String(intentResponse.ref || '');
  const amountPaise = Number(intentResponse.amountPaise) || 0;
  const upiVpa = String(intentResponse.upiVpa || '');
  if (!ref || !amountPaise || !upiVpa) {
    return { ok: false, error: 'The payment could not be prepared. Please try again.' };
  }
  const upiQrPayload = buildUpiCheckoutFromNote({
    vpa: upiVpa,
    payeeName: String(intentResponse.payeeName || 'School Connect'),
    amountPaise,
    note: ref,
  });
  return {
    ok: true,
    ref,
    amountPaise,
    amountInr: amountPaise / 100,
    upiVpa,
    payeeName: upiQrPayload.payeeName,
    title: String(intentResponse.title || ''),
    autoConfirm: Boolean(intentResponse.autoConfirm),
    link: upiQrPayload.link,
    qrImage: upiQrPayload.qrImage,
  };
};

/**
 * Poll the server until the UPI payment is confirmed.
 *
 * UPI has no callback in the browser, so the page has to ask. It stops on the
 * caller's abort signal, on a hard timeout, or as soon as the server says
 * `paid` — and it never grants anything itself: the plan is unlocked by the
 * caller only after `paid: true` comes back from the server.
 */
export const waitForUpiPlanPayment = async (
  ref: string,
  opts: { signal?: AbortSignal; timeoutMs?: number; intervalMs?: number } = {},
): Promise<{ paid: boolean; error?: string; amountInr?: number }> => {
  const timeoutMs = opts.timeoutMs ?? 10 * 60 * 1000;
  const intervalMs = opts.intervalMs ?? 4000;
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeoutMs) {
    if (opts.signal?.aborted) return { paid: false, error: 'Cancelled.' };
    try {
      const res = await fetch(`/api/payments/plan/upi-status?ref=${encodeURIComponent(ref)}`, {
        signal: opts.signal,
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (data.ok && data.status === 'paid') {
        return { paid: true, amountInr: (Number(data.amountPaise) || 0) / 100 };
      }
      if (res.status === 404) {
        return { paid: false, error: 'This payment request has expired. Please start again.' };
      }
    } catch (err) {
      if (opts.signal?.aborted) return { paid: false, error: 'Cancelled.' };
      // A transient failure is not a "no": keep polling until the timeout.
      void err;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return {
    paid: false,
    error: 'We have not seen the UPI payment yet. If money was debited, it will be confirmed shortly — reopen this screen and check again.',
  };
};
