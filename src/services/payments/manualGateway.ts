import type {
  PaymentGateway,
  PaymentIntentRequest,
  PaymentIntentResult,
} from './types';

/**
 * Manual / offline gateway — default.
 *
 * Real gateway (Razorpay/Stripe) configure hone tak kaam karta hai:
 * - Free book: turant settle, student ko access.
 * - Paid book: order `pending` rehta hai aur seller apne panel se
 *   "Payment received" mark karta hai (UPI/cash/offline). Isse paid books
 *   aaj hi bik sakti hain, gateway ka intezaar nahi.
 *
 * Env me gateway key aate hi `getActiveGateway()` isse aage wala gateway
 * khud chun lega — store ka code bilkul nahi badlega.
 */
export const manualGateway: PaymentGateway = {
  id: 'manual',
  label: 'Offline / manual settlement',

  isConfigured: () => true,

  createIntent: async (req: PaymentIntentRequest): Promise<PaymentIntentResult> => ({
    gateway: 'manual',
    gatewayOrderId: `manual_${req.orderId}`,
    settled: req.amountPaise === 0,
  }),
};
