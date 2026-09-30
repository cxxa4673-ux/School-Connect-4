/**
 * DIRECT UPI ADAPTER — 0% fee (no Razorpay/Cashfree/PayU cut).
 * =======================================================================
 * Money jaata hai seedha aapke bank account me (UPI ID/VPA ke zariye) — koi
 * beech ka aggregator nahi, isliye koi 2-3% transaction fee nahi lagta.
 * RBI ne UPI ko zero-MDR rakha hai, isliye ye tarika genuinely free hai.
 *
 * Trade-off: card/netbanking nahi chalta (sirf UPI apps — GPay/PhonePe/Paytm
 * etc.), aur payment confirm automatic karne ke liye ek chhota free phone
 * automation app (MacroDroid/Automate) chahiye jo payment-in notification
 * padh kar webhook call kare. Bina automation ke bhi seller khud "Payment
 * received" mark kar sakta hai — store kabhi nahi rukta.
 *
 * ON KARNE KE LIYE (koi code change nahi):
 *   VITE_UPI_VPA=yourname@okhdfcbank   (env — aapka UPI ID)
 *   VITE_UPI_PAYEE_NAME=School Connect (env — optional, checkout par dikhta hai)
 *
 * AUTOMATION (optional, free):
 *   UPI_WEBHOOK_SECRET=<random-string>  (server env)
 *   Phone par MacroDroid/Automate — payment notification aaye to:
 *     POST /api/payments/store/orders/upi-webhook
 *     headers: { "x-upi-webhook-secret": "<same secret>" }
 *     body: { "amountPaise": <amount*100>, "note": "<UPI ref/note agar mila>" }
 *   Setup guide is repo ke saath ke Google Doc me hai.
 */

import type { PaymentGateway, PaymentIntentRequest, PaymentIntentResult } from '../types';

const VPA = String(import.meta.env?.VITE_UPI_VPA || '').trim();
const PAYEE_NAME = String(import.meta.env?.VITE_UPI_PAYEE_NAME || 'School Connect').trim();

export interface UpiCheckoutPayload {
  vpa: string;
  payeeName: string;
  /** Rupees, 2 decimal places, jaisa UPI apps expect. */
  amount: string;
  note: string;
  /** `upi://pay?...` deep link — mobile par UPI app seedha khul jaata hai. */
  link: string;
  /** Free QR image (koi key nahi chahiye) jo `link` ko encode karta hai. */
  qrImage: string;
}

/** Order id se ek chhota, UPI `tn` field ke liye safe note banao. */
const noteFor = (orderId: string): string => `SC-${orderId}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);

/**
 * Note pehle se pata ho (order dobara khola gaya, ya webhook match) to seedha
 * isi se link/QR bana do — dobara naya note mat banao (order.gatewayOrderId
 * hamesha wahi original note hota hai jo checkout ke waqt bana tha).
 */
export const buildUpiCheckoutFromNote = (opts: {
  vpa: string;
  payeeName: string;
  amountPaise: number;
  note: string;
}): UpiCheckoutPayload => {
  const amount = (Math.max(0, opts.amountPaise) / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: opts.vpa,
    pn: opts.payeeName || 'School Connect',
    am: amount,
    cu: 'INR',
    tn: opts.note,
  });
  const link = `upi://pay?${params.toString()}`;
  const qrImage = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(link)}`;
  return { vpa: opts.vpa, payeeName: opts.payeeName || 'School Connect', amount, note: opts.note, link, qrImage };
};

export const buildUpiCheckout = (opts: {
  vpa: string;
  payeeName: string;
  amountPaise: number;
  orderId: string;
}): UpiCheckoutPayload =>
  buildUpiCheckoutFromNote({ ...opts, note: noteFor(opts.orderId) });

export const upiGateway: PaymentGateway = {
  id: 'upi',
  label: 'Direct UPI (0% fee — QR / UPI ID)',

  isConfigured: () => VPA.length > 0,

  createIntent: async (req: PaymentIntentRequest): Promise<PaymentIntentResult> => {
    // Free item: turant settle, jaisa manual/razorpay dono karte hain.
    if (req.amountPaise === 0) {
      return { gateway: 'upi', gatewayOrderId: noteFor(req.orderId), settled: true };
    }
    const payload = buildUpiCheckout({
      vpa: VPA,
      payeeName: PAYEE_NAME,
      amountPaise: req.amountPaise,
      orderId: req.orderId,
    });
    return {
      gateway: 'upi',
      // Yahi note webhook/seller ke liye order dhoondhne ka reference hai.
      gatewayOrderId: payload.note,
      checkout: { provider: 'upi', payload: payload as unknown as Record<string, unknown> },
      settled: false,
    };
  },

  // Client khud verify nahi kar sakta (UPI me koi signature wapas nahi aata) —
  // confirmation seller ke manual mark-paid se ya automation webhook se aata
  // hai. Isliye `verifyPayment` yahan jaan-boojh kar undefined hai.
};
