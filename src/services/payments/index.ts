import { manualGateway } from './manualGateway';
import type { PaymentGateway } from './types';

/**
 * Gateway registry.
 *
 * Naya gateway jodne ke 2 step (aur kuch nahi badalta):
 *   1. `src/services/payments/adapters/razorpay.ts` banao jo `PaymentGateway`
 *      implement kare — ready-made skeleton `razorpay.template.ts` me hai.
 *   2. Neeche ek line add karo:
 *      `registerPaymentGateway(razorpayGateway);`
 *
 * Phir `getActiveGateway()` wahi chunega (jiski env keys mili hui hain) aur
 * saare books usi se bikne lagenge — student ko wahi checkout dikhega.
 */
const registry = new Map<string, PaymentGateway>();

export const registerPaymentGateway = (gateway: PaymentGateway): void => {
  registry.set(gateway.id, gateway);
};

export const clearPaymentGateways = (): void => {
  registry.clear();
  registry.set(manualGateway.id, manualGateway);
};

export const listPaymentGateways = (): PaymentGateway[] => [...registry.values()];

/**
 * Sabse pehle wahi gateway jo configured hai; warna manual (offline) gateway.
 * Isliye gateway key na hone par bhi store chalta rehta hai.
 */
export const getActiveGateway = (): PaymentGateway =>
  [...registry.values()].find((g) => g.id !== manualGateway.id && g.isConfigured()) ||
  registry.get(manualGateway.id) ||
  manualGateway;

registerPaymentGateway(manualGateway);

/**
 * RAZORPAY ON KARNE KE LIYE (sirf 2 line):
 *   import { razorpayGateway } from './adapters/razorpay';
 *   registerPaymentGateway(razorpayGateway);
 * Server routes (`src/server/paymentRoutes.ts`) pehle se taiyar hain — bas env
 * me RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / VITE_RAZORPAY_KEY_ID daal do.
 * Bina keys ke wahi gateway skip ho jata hai (manual chalta rehta hai).
 */
export * from './types';
export { manualGateway };
