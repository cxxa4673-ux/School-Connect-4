import { manualGateway } from './manualGateway';
import { upiGateway } from './adapters/upi';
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
 *
 * Priority (jab ek se zyada configured ho): UPI (0% fee, direct bank) pehle,
 * phir Razorpay (automatic, lekin ~2-3% fee). Zyadatar setups me sirf ek hi
 * configured hota hai, to ye order tabhi matter karta hai jab dono ho.
 */
export const getActiveGateway = (): PaymentGateway =>
  [...registry.values()].find((g) => g.id !== manualGateway.id && g.isConfigured()) ||
  registry.get(manualGateway.id) ||
  manualGateway;

registerPaymentGateway(manualGateway);
registerPaymentGateway(upiGateway);
registerPaymentGateway(razorpayGateway);

/**
 * UPI (free, 0% fee) — INACTIVE until `VITE_UPI_VPA` is set (your own UPI
 * ID). Money then goes straight into your bank account, no aggregator cut.
 * Optional automation: `UPI_WEBHOOK_SECRET` + a free phone automation app
 * (MacroDroid/Automate) can auto-confirm orders — see the setup guide.
 *
 * RAZORPAY (automatic, ~2-3% fee) — INACTIVE until these env keys are set:
 *   RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / VITE_RAZORPAY_KEY_ID
 *
 * `getActiveGateway()` only picks a paid/UPI gateway once it is configured,
 * so with everything blank the store keeps using the free manual (offline)
 * gateway automatically — nothing ever breaks.
 */
export * from './types';
export { manualGateway };
