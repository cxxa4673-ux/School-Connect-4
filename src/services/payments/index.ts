import { manualGateway } from './manualGateway';
import { razorpayGateway } from './adapters/razorpay';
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
registerPaymentGateway(razorpayGateway);

/**
 * RAZORPAY — registered above, but stays INACTIVE until env keys are set:
 *   RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / VITE_RAZORPAY_KEY_ID
 * `getActiveGateway()` only picks it when `isConfigured()` is true, so
 * until those env vars exist in Vercel (or your local .env), the store
 * keeps using the free manual (offline/UPI) gateway automatically.
 */
export * from './types';
export { manualGateway };
